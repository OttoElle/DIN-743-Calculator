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

/**
 * Geprüfte oder geänderte Standardwerte: Der Eintrag wandert unter `~pfad`. So bleibt der Vorgabewert erhalten und das
 * Feld lässt sich später auf ihn zurücksetzen.
 */
export const GEPRUEFT = '~';
const vorgabeKey = (k: string) => GEPRUEFT + k;

export function ohne(std: Standardwerte | undefined, keys: string[]): Standardwerte {
  const out = { ...std };
  for (const k of keys) {
    if (!(k in out)) continue;
    out[vorgabeKey(k)] = out[k];
    delete out[k];
  }
  return out;
}

/** Vorgabewert eines Felds, auch wenn er schon geprüft oder geändert wurde */
export function vorgabe(std: Standardwerte | undefined, key: string): unknown {
  if (!std) return undefined;
  return key in std ? std[key] : std[vorgabeKey(key)];
}

/** Schreibt einen Wert an einen Pfad (unveränderlich, Listenelemente über `#id`) */
export function schreibe<T>(obj: T, pfad: string, wert: unknown): T {
  const [teil, ...rest] = pfad.split('.');
  const [feld, id] = teil.split('#');
  const o = (obj ?? {}) as Record<string, unknown>;
  const weiter = (alt: unknown) => (rest.length ? schreibe(alt, rest.join('.'), wert) : wert);
  if (id === undefined) return { ...o, [feld]: weiter(o[feld]) } as T;
  const liste = (feld ? o[feld] : obj) as { id?: string }[] | undefined;
  const neu = (liste ?? []).map((x) => (x?.id === id ? weiter(x) : x));
  return (feld ? { ...o, [feld]: neu } : neu) as T;
}

/** Schlüssel der Felder, die vom Vorgabewert abweichen und sich zurücksetzen lassen */
export function geaenderteStandardKeys(std: Standardwerte | undefined, obj: unknown, passt: (key: string) => boolean = () => true): string[] {
  return Object.keys(std ?? {})
    .filter((k) => k.startsWith(GEPRUEFT))
    .map((k) => k.slice(GEPRUEFT.length))
    .filter((k) => passt(k) && !(k in std!) && lies(obj, k) !== undefined && !gleich(lies(obj, k), std![vorgabeKey(k)]));
}

/** Patch, der die Felder auf ihre Vorgabewerte zurücksetzt; sie gelten danach wieder als ungeprüfte Standardwerte */
export function zuruecksetzen(obj: object, std: Standardwerte | undefined, keys: string[]): Record<string, unknown> {
  let neu = obj as Record<string, unknown>;
  const standard = { ...std };
  for (const k of keys) {
    const v = vorgabe(std, k);
    if (v === undefined) continue;
    neu = schreibe(neu, k, structuredClone(v));
    standard[k] = v;
    delete standard[vorgabeKey(k)];
  }
  const patch: Record<string, unknown> = { standard };
  for (const k of keys) {
    const top = k.split(/[.#]/)[0];
    patch[top] = neu[top];
  }
  return patch;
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
  /** Wert weicht vom Standardwert ab: auf ihn zurücksetzen (mit Anzeigetext des Standardwerts) */
  zurueck?: { text: string; setze: () => void };
}

const zeigeVorgabe = (v: unknown) =>
  typeof v === 'number' ? String(v).replace('.', ',') : typeof v === 'boolean' ? (v ? 'ja' : 'nein') : '';

/**
 * Erzeugt Markierungen für die Felder eines Objekts mit Liste `standard`. `setze` bekommt einen Patch für das Objekt
 * (immer mit `standard`, beim Zurücksetzen zusätzlich das betroffene Feld).
 */
export function markierer(obj: object, std: Standardwerte | undefined, setze: (patch: Record<string, unknown>) => void) {
  return (key: string, wert: unknown): StandardMarke => {
    const v = vorgabe(std, key);
    const abweichend = v !== undefined && !(key in (std ?? {})) && wert !== undefined && !gleich(v, wert);
    return {
      aktiv: istStandard(std, key, wert),
      ok: () => setze({ standard: ohne(std, [key]) }),
      zurueck: abweichend ? { text: zeigeVorgabe(v), setze: () => setze(zuruecksetzen(obj, std, [key])) } : undefined,
    };
  };
}

/** Schlüssel der noch ungeprüften Standardwerte, deren Pfad zum Filter passt */
export function offeneStandardKeys(std: Standardwerte | undefined, obj: unknown, passt: (key: string) => boolean = () => true): string[] {
  return Object.keys(std ?? {}).filter((k) => !k.startsWith(GEPRUEFT) && passt(k) && istStandard(std, k, lies(obj, k)));
}

/** Standardwerte eines kopierten Listenelements: Einträge mit altem Präfix unter neuem Präfix */
export function kopiereStandard(std: Standardwerte | undefined, alt: string, neu: string): Standardwerte {
  const out: Standardwerte = {};
  for (const [k, v] of Object.entries(std ?? {})) {
    if (k.startsWith(alt)) out[neu + k.slice(alt.length)] = v;
    else if (k.startsWith(GEPRUEFT + alt)) out[GEPRUEFT + neu + k.slice(GEPRUEFT.length + alt.length)] = v;
  }
  return out;
}
