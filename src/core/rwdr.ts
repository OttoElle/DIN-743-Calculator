/**
 * Radial-Wellendichtringe (RWDR) nach DIN 3760:1996-09: Auswahl nach Wellendurchmesser, Einsatzgrenzen
 * (Umfangsgeschwindigkeit, Druck, Temperatur) und Anforderungen an die Welle an der Lauffläche.
 *
 * Längen in mm, Drehzahl in 1/min, Geschwindigkeit in m/s, Druck in bar, Temperatur in °C.
 */

export type RwdrWerkstoff = 'NBR' | 'FKM';
export type RwdrForm = 'A' | 'AS';

/** Nennmaße eines RWDR (DIN 3760, Tabelle 1) */
export interface RwdrGroesse {
  d1: number;
  d2: number;
  b: number;
  /** nicht für Neukonstruktionen (keine Abmessung nach ISO 6194) */
  alt?: boolean;
}

// [d1, b, d2 …]; ein negatives b kennzeichnet Breiten, die nicht für Neukonstruktionen gelten
const T1: [number, number, number[]][] = [
  [6, 7, [16, 22]],
  [7, 7, [22]],
  [8, 7, [22, 24]],
  [9, 7, [22]],
  [10, 7, [22, 25, 26]],
  [12, 7, [22, 25, 30]],
  [14, 7, [24, 30]],
  [15, 7, [26, 30, 35]],
  [16, 7, [30, 35]],
  [18, 7, [30, 35]],
  [20, 7, [30, 35, 40]],
  [22, 7, [35, 40, 47]],
  [25, 7, [35, 40, 47, 52]],
  [28, 7, [40, 47, 52]],
  [30, 7, [40, 42, 47, 52]],
  [32, -7, [45, 47, 52]],
  [32, 8, [45, 47, 52]],
  [35, -7, [47, 50, 52, 55]],
  [35, 8, [47, 50, 52, 55]],
  [38, -7, [55, 62]],
  [38, 8, [55, 62]],
  [40, -7, [52, 55, 62]],
  [40, 8, [52, 55, 62]],
  [42, 8, [55, 62]],
  [45, 8, [60, 62, 65]],
  [48, 8, [62]],
  [50, 8, [65, 68, 72]],
  [55, 8, [70, 72, 80]],
  [60, 8, [75, 80, 85]],
  [65, 10, [85, 90]],
  [70, 10, [90, 95]],
  [75, 10, [95, 100]],
  [80, 10, [100, 110]],
  [85, 12, [110, 120]],
  [90, 12, [110, 120]],
  [95, 12, [120, 125]],
  // im Normdruck steht als drittes Maß „26“; richtig ist 130 (Berichtigung zur Norm)
  [100, 12, [120, 125, 130]],
  [105, 12, [130]],
  [110, 12, [130, 140]],
  [115, 12, [140]],
  [120, 12, [150]],
  [125, 12, [150]],
  [130, 12, [160]],
  [135, 12, [170]],
  [140, 15, [170]],
  [145, 15, [175]],
  [150, 15, [180]],
  [160, 15, [190]],
  [170, 15, [200]],
  [180, 15, [210]],
  [190, 15, [220]],
  [200, 15, [230]],
  [210, 15, [240]],
  [220, 15, [250]],
  [230, 15, [260]],
  [240, 15, [270]],
  [250, 15, [280]],
  [260, 20, [300]],
  [280, 20, [320]],
  [300, 20, [340]],
  [320, 20, [360]],
  [340, 20, [380]],
  [360, 20, [400]],
  [380, 20, [420]],
  [400, 20, [440]],
  [420, 20, [460]],
  [440, 20, [480]],
  [460, 20, [500]],
  [480, 20, [520]],
  [500, 20, [540]],
];

export const DIN3760: RwdrGroesse[] = T1.flatMap(([d1, b, d2s]) => d2s.map((d2) => ({ d1, d2, b: Math.abs(b), ...(b < 0 ? { alt: true } : {}) })));

/** genormte Wellendurchmesser d1 */
export const rwdrDurchmesser = (): number[] => [...new Set(DIN3760.map((g) => g.d1))];

/** genormte Größen für den Wellendurchmesser d1 (nur bei exakt genormtem Durchmesser) */
export const rwdrGroessen = (d1: number): RwdrGroesse[] => DIN3760.filter((g) => Math.abs(g.d1 - d1) < 1e-9);

/** Bezeichnung, z. B. „RWDR DIN 3760 – A25×40×7 – NBR“ */
export const rwdrBezeichnung = (form: RwdrForm, g: { d1: number; d2: number; b: number }, w: RwdrWerkstoff) =>
  `RWDR DIN 3760 – ${form}${g.d1}×${g.d2}×${g.b} – ${w}`;

/**
 * Höchstzulässige Umfangsgeschwindigkeit bei drucklosem Betrieb (DIN 3760, Bild 3), aus dem Diagramm digitalisiert
 * (Näherung, etwa ±0,3 m/s). Über d1 = 200 mm gilt der Wert bei 200 mm.
 */
const BILD3: Record<RwdrWerkstoff, [number, number][]> = {
  NBR: [
    [0, 0], [20, 3.1], [28, 4.3], [33, 4.8], [38, 5.55], [43, 6.25], [48, 6.85], [53, 7.45], [60, 8.1], [70, 9.1], [75, 9.4], [80, 9.75],
    [90, 10.25], [100, 10.7], [110, 11.25], [120, 11.55], [130, 11.7], [140, 11.85], [160, 11.9], [200, 11.9],
  ],
  FKM: [
    [0, 0], [10, 7.8], [15, 10.4], [20, 13.6], [25, 16.2], [30, 18.4], [35, 20.5], [40, 22], [50, 24.8], [60, 27.4], [70, 29.3], [80, 30.5],
    [90, 31.75], [100, 32.8], [110, 33.8], [120, 34.7], [130, 35.3], [140, 35.9], [160, 36.8], [180, 37.55], [200, 38],
  ],
};

function interpoliere(pts: [number, number][], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    if (x <= x1) {
      const [x0, y0] = pts[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

/** Umfangsgeschwindigkeit v = π·d·n in m/s */
export const umfangsgeschwindigkeit = (d: number, n: number) => (Math.PI * d * n) / 60000;

/** höchstzulässige Umfangsgeschwindigkeit bei drucklosem Betrieb (Bild 3) */
export const rwdrVmax = (w: RwdrWerkstoff, d: number) => interpoliere(BILD3[w], d);

/** Grenzwerte bei Druckbeaufschlagung (DIN 3760, Tabelle 4): Druckunterschied, Drehzahl, Umfangsgeschwindigkeit */
export const RWDR_DRUCK: { p: number; n: number; v: number }[] = [
  { p: 0.5, n: 1000, v: 2.8 },
  { p: 0.35, n: 2000, v: 3.15 },
  { p: 0.2, n: 3000, v: 5.6 },
];

/** Medien (DIN 3760, Tabelle 5) mit höchstzulässiger Dauertemperatur; 'pruefen' = nicht gegen alle Medien der Gruppe beständig, 'nein' = ungeeignet */
export type Bestaendigkeit = number | 'pruefen' | 'nein';
export const RWDR_MEDIEN: { key: string; name: string; NBR: Bestaendigkeit; FKM: Bestaendigkeit }[] = [
  { key: 'motorenoel', name: 'Motorenöl', NBR: 100, FKM: 150 },
  { key: 'getriebeoel', name: 'Getriebeöl', NBR: 80, FKM: 150 },
  { key: 'hypoid', name: 'Hypoid-Getriebeöl', NBR: 80, FKM: 140 },
  { key: 'atf', name: 'ATF-Öl', NBR: 100, FKM: 150 },
  { key: 'hydraulik', name: 'Druckflüssigkeit (DIN 51524)', NBR: 90, FKM: 130 },
  { key: 'heizoel', name: 'Heizöl EL und L', NBR: 90, FKM: 'pruefen' },
  { key: 'fett', name: 'Fett', NBR: 90, FKM: 'pruefen' },
  { key: 'hfb', name: 'HFB (Wasser-Öl-Emulsion)', NBR: 70, FKM: 'pruefen' },
  { key: 'hfc', name: 'HFC (wässrige Polymer-Lösung)', NBR: 70, FKM: 'pruefen' },
  { key: 'hfd', name: 'HFD (wasserfrei, synthetisch)', NBR: 'nein', FKM: 150 },
  { key: 'wasser', name: 'Wasser', NBR: 90, FKM: 'pruefen' },
  { key: 'waschlauge', name: 'Waschlauge', NBR: 90, FKM: 'pruefen' },
  { key: 'bremsfl', name: 'Bremsflüssigkeit', NBR: 'nein', FKM: 'pruefen' },
];

/** Tieftemperatur, die im Regelfall zugelassen werden darf (Tabelle 5) */
export const RWDR_TIEF: Record<RwdrWerkstoff, number> = { NBR: -40, FKM: -30 };

/** Durchmesserdifferenz d1 − d3 der Einführschräge an der Welle (Tabelle 6); Fasenwinkel 15° bis 30° */
export function rwdrFase(d1: number): number {
  const t: [number, number][] = [[10, 1.5], [20, 2], [30, 2.5], [40, 3], [50, 3.5], [70, 4], [95, 4.5], [130, 5.5], [240, 7], [500, 11]];
  return (t.find(([bis]) => d1 <= bis) ?? t[t.length - 1])[1];
}

/** kleinster Rundungsradius r1 an der Welle, wenn der RWDR in Richtung z über die Kante geschoben wird (Bild 4) */
export const rwdrR1 = (form: RwdrForm) => (form === 'A' ? 0.6 : 1);

/** Laufflächenbereich (Tabelle 7): Lage der Dichtkante e1 bzw. e3 und Mindestbreite e2 bzw. e4 */
export function rwdrLaufflaeche(b: number, form: RwdrForm): { e: number; eMin: number } | undefined {
  const t: Record<number, [number, number, number, number]> = {
    7: [3.5, 6.1, 1.5, 7.6],
    8: [3.5, 6.8, 1.5, 8.3],
    10: [4.5, 8.5, 2, 10.5],
    12: [5, 10, 2, 12],
    15: [6, 12, 3, 15],
    20: [9, 16.5, 3, 19.5],
  };
  const z = t[b];
  if (!z) return undefined;
  return form === 'A' ? { e: z[0], eMin: z[1] } : { e: z[2], eMin: z[3] };
}

/** Rundlauftoleranz der Welle an der Lauffläche (Bild 8), digitalisiert */
export function rwdrRundlauf(n: number): number {
  return interpoliere([[0, 0.37], [1000, 0.285], [2000, 0.2], [3000, 0.155], [4000, 0.125], [5000, 0.105], [5500, 0.1], [7000, 0.1]], n);
}

export interface RwdrEingabe {
  form: RwdrForm;
  werkstoff: RwdrWerkstoff;
  /** Außendurchmesser und Breite der gewählten Größe */
  d2: number;
  b: number;
  medium: string;
  /** Dauertemperatur des Mediums */
  temperatur: number;
  /** Druckunterschied in bar (0 = drucklos) */
  druck: number;
  /** verschmutztes Medium oder Schmutz von außen */
  schmutz: boolean;
}

export const neueRwdrEingabe = (d1: number): RwdrEingabe => {
  const g = rwdrGroessen(d1).find((x) => !x.alt) ?? rwdrGroessen(d1)[0];
  return { form: 'A', werkstoff: 'NBR', d2: g?.d2 ?? 0, b: g?.b ?? 7, medium: 'getriebeoel', temperatur: 80, druck: 0, schmutz: false };
};

export interface RwdrPruefung {
  name: string;
  ok: boolean;
  /** erfüllt, aber mit Vorbehalt (Beständigkeit vorher prüfen) */
  vorbehalt?: boolean;
  /** Wert und Grenze als Text */
  text: string;
}

export interface RwdrErgebnis {
  v: number;
  vmax: number;
  /** höchstzulässige Drehzahl für diesen Durchmesser */
  nmax: number;
  pruefungen: RwdrPruefung[];
  /** Anforderungen an die Welle an der Lauffläche */
  welle: {
    toleranz: string;
    rauheit: string;
    haerte: number;
    fase: number;
    r1: number;
    lauf?: { e: number; eMin: number };
    rundlauf: number;
  };
  groesse?: RwdrGroesse;
}

const f = (x: number, d = 1) => x.toLocaleString('de-DE', { maximumFractionDigits: d });

/** Prüft einen RWDR an der Welle mit Durchmesser d1 bei der Drehzahl n (DIN 3760, Abschnitte 6 und 7) */
export function pruefeRwdr(e: RwdrEingabe, d1: number, n: number, laenge?: number): RwdrErgebnis {
  const v = umfangsgeschwindigkeit(d1, n);
  const vmax = rwdrVmax(e.werkstoff, d1);
  const nmax = d1 > 0 ? (vmax * 60000) / (Math.PI * d1) : 0;
  const pruefungen: RwdrPruefung[] = [];
  const groesse = rwdrGroessen(d1).find((g) => g.d2 === e.d2 && g.b === e.b);
  pruefungen.push({
    name: 'Größe',
    ok: !!groesse,
    text: groesse ? `${e.form}${f(d1)}×${f(e.d2)}×${f(e.b)}${groesse.alt ? ', nicht für Neukonstruktionen' : ''}` : `Ø${f(d1)} mm ohne genormte Größe ${f(e.d2)}×${f(e.b)}`,
  });
  if (!(n > 0)) {
    pruefungen.push({ name: 'Umfangsgeschwindigkeit', ok: false, text: `Drehzahl fehlt; zulässig drucklos v ≤ ${f(vmax)} m/s (${e.werkstoff})` });
  } else if (e.druck <= 0) {
    pruefungen.push({ name: 'Umfangsgeschwindigkeit', ok: v <= vmax, text: `v = ${f(v, 2)} m/s ≤ ${f(vmax)} m/s (drucklos, ${e.werkstoff})` });
  } else {
    const z = RWDR_DRUCK.find((r) => e.druck <= r.p + 1e-9 && n <= r.n && v <= r.v + 1e-9);
    pruefungen.push({
      name: 'Druck',
      ok: !!z && v <= vmax,
      text: z
        ? `Δp = ${f(e.druck, 2)} bar ≤ ${f(z.p, 2)} bar bei n ≤ ${z.n} 1/min und v = ${f(v, 2)} ≤ ${f(z.v, 2)} m/s`
        : `Δp = ${f(e.druck, 2)} bar bei n = ${f(n, 0)} 1/min und v = ${f(v, 2)} m/s außerhalb der Grenzen (max. 0,5 bar bis 1000 1/min); Druck-RWDR oder Hersteller fragen`,
    });
  }
  const m = RWDR_MEDIEN.find((x) => x.key === e.medium);
  const tz = m?.[e.werkstoff];
  if (m && tz !== undefined) {
    pruefungen.push({
      name: 'Temperatur',
      ok: tz === 'pruefen' || (typeof tz === 'number' && e.temperatur <= tz && e.temperatur >= RWDR_TIEF[e.werkstoff]),
      ...(tz === 'pruefen' ? { vorbehalt: true } : {}),
      text:
        tz === 'nein'
          ? `${e.werkstoff} ist gegen ${m.name} nicht beständig`
          : tz === 'pruefen'
            ? `${e.werkstoff} ist nicht gegen alle Medien der Gruppe ${m.name} beständig; vorher prüfen`
            : `${f(e.temperatur, 0)} °C ≤ ${tz} °C (${m.name}, ${e.werkstoff}), Tieftemperatur ${String(RWDR_TIEF[e.werkstoff]).replace("-", "−")} °C`,
    });
  }
  const lauf = rwdrLaufflaeche(e.b, e.form);
  if (lauf && laenge !== undefined)
    pruefungen.push({ name: 'Lauffläche', ok: laenge >= lauf.eMin - 1e-9, text: `l = ${f(laenge)} mm ≥ ${f(lauf.eMin)} mm (Laufflächenbereich, Tabelle 7)` });
  return {
    v,
    vmax,
    nmax,
    pruefungen,
    groesse,
    welle: {
      toleranz: 'h11',
      rauheit: 'Ra 0,2 … 0,8 µm oder Rz 1 … 5 µm, Rmax ≤ 6,3 µm, drallfrei (z. B. Einstechschleifen)',
      haerte: e.schmutz || v > 4 ? 55 : 45,
      fase: rwdrFase(d1),
      r1: rwdrR1(e.form),
      lauf,
      rundlauf: rwdrRundlauf(n),
    },
  };
}
