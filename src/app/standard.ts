/**
 * Standardwerte: Eingaben, die das Programm beim Anlegen vorbelegt und die der Nutzer noch nicht geändert oder bestätigt
 * hat. Sie werden in der Oberfläche gekennzeichnet, damit man keine Annahme übersieht. Werte, die aus einem anderen Schritt
 * übernommen oder berechnet werden (Entwurf, Gestaltung), sind keine Standardwerte.
 *
 * Gespeichert wird je Objekt (Projekt, Querschnitt) eine Liste `standard`: Pfad → vorbelegter Wert. Ein Wert gilt als
 * Standardwert, solange er gleich dem vorbelegten ist. Ändert der Nutzer ihn, wird der Eintrag entfernt (siehe
 * `bereinigeStandard`), ebenso beim Bestätigen über die Markierung.
 *
 * Pfade: Punkte trennen Felder, `#id` wählt ein Listenelement nach seiner Kennung (z. B. `entwurf.lasten#ab12.beta`).
 */

export type Standardwerte = Record<string, unknown>;

/** Wert an einem Pfad */
export function lies(obj: unknown, pfad: string): unknown {
  let v: unknown = obj;
  for (const teil of pfad.split('.')) {
    if (v === null || v === undefined) return undefined;
    const [feld, id] = teil.split('#');
    if (feld) v = (v as Record<string, unknown>)[feld];
    if (id !== undefined) v = Array.isArray(v) ? v.find((x) => x?.id === id) : undefined;
  }
  return v;
}

export const gleich = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Einträge für die Pfade, deren aktueller Wert gleich dem Vorgabewert ist (ohne Vorgabe: jeder Wert) */
export function eintraege(obj: unknown, pfade: string[], vorgabe?: unknown, praefix = ''): Standardwerte {
  const out: Standardwerte = {};
  for (const pf of pfade) {
    const v = lies(obj, pf);
    if (v === undefined) continue;
    if (vorgabe !== undefined && !gleich(v, lies(vorgabe, pf))) continue;
    out[praefix + pf] = v;
  }
  return out;
}

/** true, wenn der angezeigte Wert noch der vorbelegte Standardwert ist */
export function istStandard(std: Standardwerte | undefined, key: string, wert: unknown): boolean {
  return !!std && key in std && gleich(std[key], wert);
}

export function ohne(std: Standardwerte | undefined, keys: string[]): Standardwerte {
  const out = { ...std };
  for (const k of keys) delete out[k];
  return out;
}

/**
 * Entfernt Einträge, deren Wert sich gegenüber dem vorigen Stand geändert hat (Eingabe des Nutzers oder Übernahme aus
 * einem anderen Schritt). Neu hinzugekommene oder neu gesetzte Einträge bleiben erhalten.
 */
export function bereinigeStandard(
  altStd: Standardwerte | undefined,
  neuStd: Standardwerte | undefined,
  alt: unknown,
  neu: unknown,
): Standardwerte | undefined {
  if (!neuStd || !altStd) return neuStd;
  const weg = Object.keys(neuStd).filter((k) => {
    if (!(k in altStd) || !gleich(altStd[k], neuStd[k])) return false;
    const a = lies(alt, k);
    return a !== undefined && !gleich(a, lies(neu, k));
  });
  return weg.length ? ohne(neuStd, weg) : neuStd;
}

/** Markierung für ein Eingabefeld */
export interface StandardMarke {
  aktiv: boolean;
  /** Standardwert bewusst übernehmen */
  ok: () => void;
}

/** Erzeugt Markierungen für die Felder eines Objekts mit Liste `standard` */
export function markierer(std: Standardwerte | undefined, setze: (std: Standardwerte) => void) {
  return (key: string, wert: unknown): StandardMarke => ({
    aktiv: istStandard(std, key, wert),
    ok: () => setze(ohne(std, [key])),
  });
}

/** Schlüssel der noch ungeprüften Standardwerte, deren Pfad zum Filter passt */
export function offeneStandardKeys(std: Standardwerte | undefined, obj: unknown, passt: (key: string) => boolean = () => true): string[] {
  return Object.keys(std ?? {}).filter((k) => passt(k) && istStandard(std, k, lies(obj, k)));
}
