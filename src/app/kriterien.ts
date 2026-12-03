import type { RwdrErgebnis } from '../core';

/**
 * Nachweiskriterien aller Module nach einem Muster: vorhandener Wert, geforderter Wert, Vergleich und Auslastung.
 * Auslastung = Anteil der zulässigen Grenze (1 = gerade erfüllt), für „≥“ Soll/Ist, für „≤“ Ist/Soll.
 */
export interface Kriterium {
  name: string;
  ist: number;
  soll: number;
  vergleich: '≥' | '≤';
  einheit?: string;
  /** Nachkommastellen für Ist und Soll */
  digits?: number;
  /** Sicherheitszahl statt Wert (Darstellung wie S) */
  sicherheit?: boolean;
  /** Ist und Soll als Text, wenn der Nachweis kein Zahlenvergleich ist */
  text?: string;
  auslastung?: number;
  ok: boolean;
  /** erfüllt mit Vorbehalt */
  vorbehalt?: boolean;
  quelle?: string;
}

type Optionen = Partial<Pick<Kriterium, 'einheit' | 'digits' | 'sicherheit' | 'quelle' | 'ok'>>;

const EPS = 1e-9;

/** Ist ≥ Soll (z. B. Sicherheit, Lebensdauer) */
export function mindestens(name: string, ist: number, soll: number, o: Optionen = {}): Kriterium {
  return { name, ist, soll, vergleich: '≥', auslastung: ist > 0 ? (Number.isFinite(ist) ? soll / ist : 0) : Infinity, ok: ist >= soll * (1 - EPS), ...o };
}

/** Ist ≤ Soll (z. B. Pressung, Geschwindigkeit, Temperatur) */
export function hoechstens(name: string, ist: number, soll: number, o: Optionen = {}): Kriterium {
  return { name, ist, soll, vergleich: '≤', auslastung: soll > 0 ? ist / soll : Infinity, ok: ist <= soll * (1 + EPS), ...o };
}

/** Prüfung ohne Zahlenvergleich (z. B. Beständigkeit) */
export function pruefung(name: string, ok: boolean, text: string, vorbehalt?: boolean): Kriterium {
  return { name, ist: NaN, soll: NaN, vergleich: '≥', text, ok, vorbehalt };
}

/** maßgebendes Kriterium (größte Auslastung; ein nicht erfülltes Textkriterium geht vor) */
export function massgebendesKriterium(k: Kriterium[]): Kriterium | undefined {
  const zahl = k.filter((x) => x.auslastung !== undefined && !Number.isNaN(x.auslastung));
  const best = zahl.length ? zahl.reduce((a, b) => (b.auslastung! > a.auslastung! ? b : a)) : undefined;
  const textFehler = k.find((x) => x.auslastung === undefined && !x.ok);
  return textFehler && (!best || best.ok) ? textFehler : best;
}

/** Nachweiskriterien eines RWDR: Umfangsgeschwindigkeit als Zahlenvergleich, die übrigen Prüfungen als Text */
export function rwdrKriterien(e: RwdrErgebnis): Kriterium[] {
  return e.pruefungen.map((x) =>
    x.name === 'Umfangsgeschwindigkeit' && e.v > 0
      ? hoechstens('Umfangsgeschwindigkeit v', e.v, e.vmax, { einheit: 'm/s', digits: 2, quelle: 'DIN 3760, Bild 3' })
      : pruefung(x.name, x.ok, x.text, x.vorbehalt),
  );
}
