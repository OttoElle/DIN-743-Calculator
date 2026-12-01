/**
 * Wälzlager: äquivalente Belastung, nominelle und erweiterte Lebensdauer nach DIN ISO 281,
 * statische Tragsicherheit nach DIN ISO 76 und Axialkräfte angestellter Lagerungen.
 *
 * Kräfte in N, Längen in mm, Drehzahlen in 1/min, Viskositäten in mm²/s.
 */

export type LagerBauart = 'rillenkugel' | 'schraegkugel' | 'pendelkugel' | 'zylinderrollen' | 'kegelrollen' | 'pendelrollen';

export const BAUARTEN: LagerBauart[] = ['rillenkugel', 'schraegkugel', 'pendelkugel', 'zylinderrollen', 'kegelrollen', 'pendelrollen'];

export const BAUART_NAME: Record<LagerBauart, string> = {
  rillenkugel: 'Rillenkugellager',
  schraegkugel: 'Schrägkugellager, einreihig',
  pendelkugel: 'Pendelkugellager',
  zylinderrollen: 'Zylinderrollenlager',
  kegelrollen: 'Kegelrollenlager',
  pendelrollen: 'Pendelrollenlager',
};

export const istRollenlager = (b: LagerBauart) => b === 'zylinderrollen' || b === 'kegelrollen' || b === 'pendelrollen';

/** Lebensdauerexponent p */
export const lebensdauerExponent = (b: LagerBauart) => (istRollenlager(b) ? 10 / 3 : 3);

/** Lagerbauarten mit Druckwinkel, die eine innere Axialkraft erzeugen und paarweise angestellt werden */
export const istAnstellbar = (b: LagerBauart) => b === 'schraegkugel' || b === 'kegelrollen';

/** Welche Kennwerte die Bauart aus dem Katalog braucht */
export const KATALOGWERTE: Record<LagerBauart, ('f0' | 'alpha' | 'e' | 'Y' | 'Y1' | 'Y2' | 'Y0')[]> = {
  rillenkugel: ['f0'],
  schraegkugel: ['alpha'],
  pendelkugel: ['e', 'Y1', 'Y2', 'Y0'],
  zylinderrollen: [],
  kegelrollen: ['e', 'Y', 'Y0'],
  pendelrollen: ['e', 'Y1', 'Y2', 'Y0'],
};

export interface LagerDaten {
  bauart: LagerBauart;
  /** Kurzzeichen, z. B. 6208 */
  bezeichnung: string;
  /** Bohrung, Außendurchmesser, Breite in mm */
  d: number;
  D: number;
  B: number;
  /** dynamische und statische Tragzahl, Ermüdungsgrenzbelastung in N (Cu = 0: unbekannt) */
  C: number;
  C0: number;
  Cu: number;
  /** Rillenkugellager: Beiwert f0 aus dem Katalog */
  f0?: number;
  /** Schrägkugellager: Druckwinkel α in Grad */
  alpha?: number;
  /** Kegelrollen-, Pendelkugel- und Pendelrollenlager: Grenzwert e und Axialfaktoren aus dem Katalog */
  e?: number;
  /** Kegelrollenlager: Y für Fa/Fr > e */
  Y?: number;
  /** zweireihige Pendellager: Y1 für Fa/Fr ≤ e, Y2 für Fa/Fr > e */
  Y1?: number;
  Y2?: number;
  /** statischer Axialfaktor */
  Y0?: number;
}

const rad = (g: number) => (g * Math.PI) / 180;

/** lineare Interpolation in einer aufsteigend sortierten Stützstellentabelle, außerhalb wird der Randwert genommen */
function interpoliere(tab: readonly (readonly number[])[], x: number, spalte: number): number {
  if (x <= tab[0][0]) return tab[0][spalte];
  for (let i = 1; i < tab.length; i++) {
    if (x <= tab[i][0]) {
      const [x0, x1] = [tab[i - 1][0], tab[i][0]];
      const t = (x - x0) / (x1 - x0);
      return tab[i - 1][spalte] + t * (tab[i][spalte] - tab[i - 1][spalte]);
    }
  }
  return tab[tab.length - 1][spalte];
}

/** Rillenkugellager, einreihig: f0·Fa/C0 → Y (für Fa/Fr > e, X = 0,56) und e (DIN ISO 281, Tabelle 3) */
const RILLENKUGEL: readonly (readonly [number, number, number])[] = [
  [0.172, 2.3, 0.19],
  [0.345, 1.99, 0.22],
  [0.689, 1.71, 0.26],
  [1.03, 1.55, 0.28],
  [1.38, 1.45, 0.3],
  [2.07, 1.31, 0.34],
  [3.45, 1.15, 0.38],
  [5.17, 1.04, 0.42],
  [6.89, 1, 0.44],
];

/** Schrägkugellager, einreihig: α → X, Y (für Fa/Fr > e), e, Y0 (DIN ISO 281, Tabelle 3; DIN ISO 76, Tabelle 2) */
const SCHRAEGKUGEL: readonly (readonly [number, number, number, number, number])[] = [
  [20, 0.43, 1, 0.57, 0.42],
  [25, 0.41, 0.87, 0.68, 0.38],
  [30, 0.39, 0.76, 0.8, 0.33],
  [35, 0.37, 0.66, 0.95, 0.29],
  [40, 0.35, 0.57, 1.14, 0.26],
  [45, 0.33, 0.5, 1.34, 0.22],
];

/** Kennwerte aus dem Druckwinkel nach DIN ISO 281 und DIN ISO 76, falls der Katalog sie nicht angibt */
export function kennwerteAusDruckwinkel(bauart: 'kegelrollen' | 'pendelkugel' | 'pendelrollen', alpha: number) {
  const t = Math.tan(rad(alpha));
  const c = 1 / t;
  if (bauart === 'kegelrollen') return { e: 1.5 * t, Y: 0.4 * c, Y0: 0.22 * c };
  if (bauart === 'pendelkugel') return { e: 1.5 * t, Y1: 0.42 * c, Y2: 0.65 * c, Y0: 0.44 * c };
  return { e: 1.5 * t, Y1: 0.45 * c, Y2: 0.67 * c, Y0: 0.44 * c };
}

/** Prüft die Lagerdaten; liefert Fehlermeldungen */
export function pruefeLager(l: LagerDaten): string[] {
  const f: string[] = [];
  if (!(l.C > 0)) f.push('Die dynamische Tragzahl C muss größer als 0 sein.');
  if (!(l.C0 > 0)) f.push('Die statische Tragzahl C0 muss größer als 0 sein.');
  if (!(l.Cu >= 0)) f.push('Die Ermüdungsgrenzbelastung Cu darf nicht negativ sein.');
  if (!(l.d > 0 && l.D > l.d)) f.push('Der Außendurchmesser D muss größer als die Bohrung d sein.');
  for (const k of KATALOGWERTE[l.bauart]) {
    const v = l[k];
    if (k === 'alpha') {
      if (!(v !== undefined && v >= 20 && v <= 45)) f.push('Der Druckwinkel α muss zwischen 20° und 45° liegen.');
    } else if (!(v !== undefined && v > 0)) f.push(`Der Katalogwert ${k} fehlt.`);
  }
  return f;
}

export interface Aequivalent {
  X: number;
  Y: number;
  e: number;
  /** dynamisch äquivalente Belastung in N */
  P: number;
  /** f0·Fa/C0 (nur Rillenkugellager) */
  relativ?: number;
}

/** Dynamisch äquivalente Belastung P = X·Fr + Y·Fa (DIN ISO 281, Gl. (3), (14), (15)) */
export function aequivalenteBelastung(l: LagerDaten, Fr: number, Fa: number): Aequivalent {
  Fr = Math.abs(Fr);
  Fa = Math.abs(Fa);
  const gross = (e: number) => Fr > 0 ? Fa / Fr > e + 1e-12 : Fa > 0;
  switch (l.bauart) {
    case 'zylinderrollen':
      return { X: 1, Y: 0, e: Infinity, P: Fr };
    case 'rillenkugel': {
      const relativ = ((l.f0 ?? 0) * Fa) / l.C0;
      const e = interpoliere(RILLENKUGEL, relativ, 2);
      if (!gross(e)) return { X: 1, Y: 0, e, P: Fr, relativ };
      const Y = interpoliere(RILLENKUGEL, relativ, 1);
      return { X: 0.56, Y, e, P: 0.56 * Fr + Y * Fa, relativ };
    }
    case 'schraegkugel': {
      const a = l.alpha ?? 40;
      const e = interpoliere(SCHRAEGKUGEL, a, 3);
      if (!gross(e)) return { X: 1, Y: 0, e, P: Fr };
      const X = interpoliere(SCHRAEGKUGEL, a, 1);
      const Y = interpoliere(SCHRAEGKUGEL, a, 2);
      return { X, Y, e, P: X * Fr + Y * Fa };
    }
    case 'kegelrollen': {
      const e = l.e ?? 0;
      if (!gross(e)) return { X: 1, Y: 0, e, P: Fr };
      const Y = l.Y ?? 0;
      return { X: 0.4, Y, e, P: 0.4 * Fr + Y * Fa };
    }
    case 'pendelkugel':
    case 'pendelrollen': {
      const e = l.e ?? 0;
      if (!gross(e)) {
        const Y = l.Y1 ?? 0;
        return { X: 1, Y, e, P: Fr + Y * Fa };
      }
      const X = l.bauart === 'pendelkugel' ? 0.65 : 0.67;
      const Y = l.Y2 ?? 0;
      return { X, Y, e, P: X * Fr + Y * Fa };
    }
  }
}

export interface StatischAequivalent {
  X0: number;
  Y0: number;
  P0: number;
}

/** Statisch äquivalente Belastung P0 = max(X0·Fr + Y0·Fa, Fr) (DIN ISO 76, Gl. (5), (6), (13)–(15)) */
export function statischeBelastung(l: LagerDaten, Fr: number, Fa: number): StatischAequivalent {
  Fr = Math.abs(Fr);
  Fa = Math.abs(Fa);
  let X0 = 1;
  let Y0 = 0;
  if (l.bauart === 'rillenkugel') [X0, Y0] = [0.6, 0.5];
  else if (l.bauart === 'schraegkugel') [X0, Y0] = [0.5, interpoliere(SCHRAEGKUGEL, l.alpha ?? 40, 4)];
  else if (l.bauart === 'kegelrollen') [X0, Y0] = [0.5, l.Y0 ?? 0];
  else if (l.bauart === 'pendelkugel' || l.bauart === 'pendelrollen') [X0, Y0] = [1, l.Y0 ?? 0];
  return { X0, Y0, P0: Math.max(X0 * Fr + Y0 * Fa, Fr) };
}

/** Richtwerte der statischen Tragsicherheit S0 nach DIN ISO 76, Tabellen 4 und 5 */
export type S0Betrieb = 'normal' | 'leise' | 'stoss';
export const S0_BETRIEB_NAME: Record<S0Betrieb, string> = {
  leise: 'geräuscharmer Lauf, hohe Drehgenauigkeit',
  normal: 'normaler Lauf',
  stoss: 'ausgeprägte Stoßbelastungen',
};
export function s0Richtwert(b: LagerBauart, betrieb: S0Betrieb): number {
  const rolle = istRollenlager(b);
  if (betrieb === 'leise') return rolle ? 3 : 2;
  if (betrieb === 'stoss') return rolle ? 3 : 1.5;
  return rolle ? 1.5 : 1;
}

/**
 * Anordnung der beiden Lager: Fest-/Loslagerung oder angestellt in O- bzw. X-Anordnung.
 * Bei der Stützlagerung („schwimmend“) nimmt je nach Richtung das eine oder andere Lager die Axialkraft auf;
 * sie wird hier wie eine Fest-/Loslagerung mit dem jeweils tragenden Lager als Festlager behandelt.
 */
export type Anordnung = 'festlos' | 'O' | 'X';

export const ANORDNUNG_NAME: Record<Anordnung, string> = {
  festlos: 'Fest-/Loslagerung',
  O: 'angestellt in O-Anordnung',
  X: 'angestellt in X-Anordnung',
};

/**
 * Innere Axialkraft eines Lagers mit Druckwinkel unter der Radialkraft Fr.
 * Kegelrollenlager: 0,5·Fr/Y (Roloff/Matek, Bild 14.36; Herstellerkataloge).
 * Schrägkugellager: e·Fr, für α = 40° also 1,14·Fr (Herstellerkataloge).
 */
export function innereAxialkraft(l: LagerDaten, Fr: number): number {
  Fr = Math.abs(Fr);
  if (l.bauart === 'kegelrollen') return l.Y && l.Y > 0 ? (0.5 * Fr) / l.Y : 0;
  if (l.bauart === 'schraegkugel') return interpoliere(SCHRAEGKUGEL, l.alpha ?? 40, 3) * Fr;
  return 0;
}

export interface Axialverteilung {
  /** Axialkraft auf Lager A bzw. B (Betrag) in N */
  A: number;
  B: number;
  /** Lager, das die äußere Axialkraft aufnimmt („Lager I“), bei Ka = 0 das mit der größeren inneren Axialkraft */
  I: 'A' | 'B';
  /** innere Axialkräfte */
  innenA: number;
  innenB: number;
  /** Fall: 1 = Lager I trägt Ka + innere Kraft von II; 2 = Lager II wird durch die innere Kraft von I belastet */
  fall: 1 | 2;
}

/**
 * Axialkräfte der Lager. Ka ist die äußere Axialkraft auf die Welle in +x-Richtung (von A nach B), Lager A liegt links.
 * O-Anordnung: Lager A stützt die Welle gegen +x, Lager B gegen −x. X-Anordnung umgekehrt.
 * Fest-/Loslagerung: das Festlager nimmt die ganze Axialkraft auf.
 */
export function axialkraefte(anordnung: Anordnung, festlager: 'A' | 'B', A: LagerDaten, B: LagerDaten, FrA: number, FrB: number, Ka: number): Axialverteilung {
  if (anordnung === 'festlos') {
    const K = Math.abs(Ka);
    return { A: festlager === 'A' ? K : 0, B: festlager === 'B' ? K : 0, I: festlager, innenA: 0, innenB: 0, fall: 1 };
  }
  const innenA = innereAxialkraft(A, FrA);
  const innenB = innereAxialkraft(B, FrB);
  // Lager, das eine Kraft in +x-Richtung aufnimmt
  const plus: 'A' | 'B' = anordnung === 'O' ? 'A' : 'B';
  const minus: 'A' | 'B' = plus === 'A' ? 'B' : 'A';
  const innen = { A: innenA, B: innenB };
  let I: 'A' | 'B';
  if (Math.abs(Ka) > 1e-9) I = Ka > 0 ? plus : minus;
  else I = innenA >= innenB ? 'B' : 'A';
  const II: 'A' | 'B' = I === 'A' ? 'B' : 'A';
  const K = Math.abs(Ka);
  const r = { A: 0, B: 0 };
  let fall: 1 | 2;
  if (innen[II] + K >= innen[I]) {
    r[I] = K + innen[II];
    r[II] = innen[II];
    fall = 1;
  } else {
    r[II] = innen[I] - K;
    r[I] = innen[I];
    fall = 2;
  }
  return { A: r.A, B: r.B, I, innenA, innenB, fall };
}

/** Lebensdauerbeiwert a1 für die Zuverlässigkeit (DIN ISO 281, Tabelle 12) */
const A1: readonly (readonly [number, number])[] = [
  [90, 1],
  [95, 0.64],
  [96, 0.55],
  [97, 0.47],
  [98, 0.37],
  [99, 0.25],
  [99.2, 0.22],
  [99.4, 0.19],
  [99.6, 0.16],
  [99.8, 0.12],
  [99.9, 0.093],
  [99.92, 0.087],
  [99.94, 0.08],
  [99.95, 0.077],
];
export const ZUVERLAESSIGKEITEN = A1.map(([z]) => z);
export const a1Beiwert = (zuverlaessigkeit: number) => interpoliere(A1, zuverlaessigkeit, 1);

/** kinematische Bezugsviskosität ν1 in mm²/s (DIN ISO 281, Gl. (28), (29)); dm = (d + D)/2 */
export function bezugsviskositaet(n: number, dm: number): number {
  return n < 1000 ? 45000 * n ** -0.83 * dm ** -0.5 : 4500 * n ** -0.5 * dm ** -0.5;
}

/** Lebensdauerbeiwert aISO (DIN ISO 281, Gl. (31)–(36)); x = eC·Cu/P */
export function aISOBeiwert(rolle: boolean, x: number, kappa: number): number {
  const k = Math.min(kappa, 4);
  const c1 = k < 0.4 ? 0.054381 : k < 1 ? 0.19087 : 0.071739;
  const c2 = k < 0.4 ? (rolle ? 1.3993 : 2.2649) : rolle ? 1.2348 : 1.9987;
  let klammer: number;
  if (rolle) klammer = 1 - (1.5859 - c2 / k ** c1) * Math.max(x, 0) ** 0.4;
  else klammer = 1 - Math.max(2.5671 - c2 / k ** c1, 0) ** 0.83 * Math.max(x, 0) ** (1 / 3);
  if (!(klammer > 0)) return 50;
  return Math.min(0.1 * klammer ** (rolle ? -9.185 : -9.3), 50);
}

/** Verunreinigungsbeiwert eC: Anhaltswerte nach DIN ISO 281, Tabelle 13 (Bereichsmitte), je nach dm < 100 mm bzw. ≥ 100 mm */
export type Sauberkeit = 'extrem' | 'hoch' | 'normal' | 'leicht' | 'maessig' | 'stark';
export const SAUBERKEIT: Record<Sauberkeit, { name: string; info: string; klein: [number, number]; gross: [number, number] }> = {
  extrem: { name: 'extreme Sauberkeit', info: 'Laborbedingungen', klein: [1, 1], gross: [1, 1] },
  hoch: { name: 'hohe Sauberkeit', info: 'Feinstfilterung; gefettet mit Dichtscheiben', klein: [0.6, 0.8], gross: [0.8, 0.9] },
  normal: { name: 'normale Sauberkeit', info: 'Feinfilter; gefettet mit Deckscheiben', klein: [0.5, 0.6], gross: [0.6, 0.8] },
  leicht: { name: 'leichte Verunreinigung', info: 'leicht verunreinigter Schmierstoff', klein: [0.3, 0.5], gross: [0.4, 0.6] },
  maessig: { name: 'mäßige Verunreinigung', info: 'ohne Dichtung, grobe Filterung', klein: [0.1, 0.3], gross: [0.2, 0.4] },
  stark: { name: 'starke Verunreinigung', info: 'unzureichend abgedichtet', klein: [0, 0.1], gross: [0, 0.1] },
};
export function eCAnhaltswert(s: Sauberkeit, dm: number): [number, number] {
  return dm < 100 ? SAUBERKEIT[s].klein : SAUBERKEIT[s].gross;
}

/**
 * Näherungswerte der kinematischen Viskosität von Mineralölen (Viskositätsindex etwa 95 bis 100) bei 100 °C
 * zu den ISO-Viskositätsklassen (Viskosität bei 40 °C = VG). Eigene Näherung aus typischen Öldatenblättern.
 */
export const ISO_VG: readonly (readonly [number, number])[] = [
  [10, 2.6],
  [15, 3.3],
  [22, 4.2],
  [32, 5.4],
  [46, 6.8],
  [68, 8.7],
  [100, 11.1],
  [150, 14.7],
  [220, 19],
  [320, 24],
  [460, 30],
  [680, 38],
];

/** kinematische Viskosität eines Mineralöls bei der Temperatur t in °C nach Ubbelohde-Walther aus ν40 und ν100 */
export function oelViskositaet(vg: number, t: number): number {
  const nu100 = interpoliere(ISO_VG, vg, 1);
  const W = (nu: number) => Math.log10(Math.log10(nu + 0.7));
  const T1 = Math.log10(313.15);
  const T2 = Math.log10(373.15);
  const b = (W(vg) - W(nu100)) / (T2 - T1);
  const w = W(vg) - b * (Math.log10(t + 273.15) - T1);
  return 10 ** (10 ** w) - 0.7;
}

export interface Schmierung {
  /** Betriebsviskosität ν in mm²/s */
  nu: number;
  /** Verunreinigungsbeiwert eC */
  eC: number;
  /** Schmierstoff mit wirksamen EP-Zusätzen (DIN ISO 281, 9.3.3.3.4) */
  ep?: boolean;
}

/** eine Laststufe: äquivalente Belastung und Zeitanteil */
export interface Laststufe {
  P: number;
  /** Zeitanteil (Summe aller Stufen = 1) */
  q: number;
}

export interface Lebensdauer {
  p: number;
  /** dynamisch äquivalente Belastung über alle Stufen (Roloff/Matek Gl. 14.9) */
  Peq: number;
  /** nominelle Lebensdauer in 10⁶ Umdrehungen und Stunden */
  L10: number;
  L10h: number;
  a1: number;
  dm: number;
  nu1: number;
  kappa: number;
  /** κ, mit dem aISO berechnet wurde (EP-Zusätze, Begrenzung auf 4) */
  kappaRechnung: number;
  /** eC·Cu/Peq und aISO bei Peq (zur Anzeige) */
  x: number;
  aISO: number;
  /** erweiterte Lebensdauer (Stufen nach Roloff/Matek Gl. 14.12 zusammengefasst) */
  Lnm?: number;
  Lnmh?: number;
  hinweise: string[];
}

/**
 * Nominelle und erweiterte Lebensdauer für eine oder mehrere Laststufen bei konstanter Drehzahl n.
 * Ohne Cu oder Schmierung wird nur L10 berechnet.
 */
export function lebensdauer(l: LagerDaten, stufen: Laststufe[], n: number, zuverlaessigkeit: number, schmierung?: Schmierung): Lebensdauer {
  const p = lebensdauerExponent(l.bauart);
  const rolle = istRollenlager(l.bauart);
  const hinweise: string[] = [];
  const summeQ = stufen.reduce((s, st) => s + st.q, 0) || 1;
  const st = stufen.map((s) => ({ P: s.P, q: s.q / summeQ }));
  const Peq = st.reduce((s, x) => s + x.q * x.P ** p, 0) ** (1 / p);
  const L10 = Peq > 0 ? (l.C / Peq) ** p : Infinity;
  const L10h = (L10 * 1e6) / (60 * n);
  const a1 = a1Beiwert(zuverlaessigkeit);
  const dm = (l.d + l.D) / 2;
  const nu1 = bezugsviskositaet(n, dm);
  const kappa = schmierung ? schmierung.nu / nu1 : NaN;
  let kappaRechnung = Math.min(kappa, 4);
  const Pmax = Math.max(...st.map((s) => s.P));
  if (Pmax > (rolle ? 0.5 * l.C : Math.min(l.C0, 0.5 * l.C))) {
    hinweise.push(`Die äquivalente Belastung ist größer als ${rolle ? '0,5·C' : 'C0 bzw. 0,5·C'}: Die Anwendbarkeit der Lebensdauergleichung sollte der Hersteller bestätigen (DIN ISO 281, ${rolle ? '7.3.2' : '5.3.2'}).`);
  }
  const r: Lebensdauer = { p, Peq, L10, L10h, a1, dm, nu1, kappa, kappaRechnung, x: NaN, aISO: NaN, hinweise };
  if (!schmierung || !(l.Cu > 0)) return r;
  const ep = !!schmierung.ep && kappa < 1 && schmierung.eC >= 0.2;
  if (ep) {
    // κ = 1 einsetzen, aISO aber auf 3 begrenzen bzw. auf den Wert für das tatsächliche κ, falls dieser größer ist
    kappaRechnung = 1;
    hinweise.push('EP-Zusätze: Mit κ = 1 gerechnet, aISO auf höchstens 3 begrenzt (DIN ISO 281, 9.3.3.3.4).');
  }
  if (kappaRechnung < 0.1) {
    hinweise.push('κ < 0,1: aISO ist außerhalb des Gültigkeitsbereichs nicht bestimmbar (DIN ISO 281, 9.3.3.4).');
    return { ...r, kappaRechnung };
  }
  const aISO = (P: number) => {
    const a = aISOBeiwert(rolle, (schmierung.eC * l.Cu) / P, kappaRechnung);
    if (ep) {
      const echt = kappa >= 0.1 ? aISOBeiwert(rolle, (schmierung.eC * l.Cu) / P, kappa) : 0;
      return Math.min(a, Math.max(3, echt));
    }
    return a;
  };
  // Gl. 14.12: 1/Lnm = Σ q_i / Lnm_i
  let kehr = 0;
  for (const s of st) {
    if (!(s.P > 0) || !(s.q > 0)) continue;
    kehr += s.q / (a1 * aISO(s.P) * (l.C / s.P) ** p);
  }
  const Lnm = kehr > 0 ? 1 / kehr : Infinity;
  return {
    ...r,
    kappaRechnung,
    x: Peq > 0 ? (schmierung.eC * l.Cu) / Peq : Infinity,
    aISO: Peq > 0 ? aISO(Peq) : 50,
    Lnm,
    Lnmh: (Lnm * 1e6) / (60 * n),
  };
}
