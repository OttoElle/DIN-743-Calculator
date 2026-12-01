/**
 * Profilwellenverbindungen: Keilwellen nach DIN ISO 14 (leichte und mittlere Reihe) und Zahnwellen nach DIN 5480.
 * Nachweis der mittleren Flankenpressung nach Roloff/Matek Gl. 12.3 (75 % der Mitnehmer tragen; genauere Rechnung
 * nach DIN 5466). Einheiten: mm, N/mm², Nm.
 */

export interface KeilwellenMasse {
  reihe: 'leicht' | 'mittel';
  n: number;
  d: number;
  D: number;
  B: number;
}

/** DIN ISO 14, Tabelle 1: [d, leicht: N, D, B | mittel: N, D, B] */
const ISO14: [number, number, number, number, number, number, number][] = [
  [11, 0, 0, 0, 6, 14, 3],
  [13, 0, 0, 0, 6, 16, 3.5],
  [16, 0, 0, 0, 6, 20, 4],
  [18, 0, 0, 0, 6, 22, 5],
  [21, 0, 0, 0, 6, 25, 5],
  [23, 6, 26, 6, 6, 28, 6],
  [26, 6, 30, 6, 6, 32, 6],
  [28, 6, 32, 7, 6, 34, 7],
  [32, 8, 36, 6, 8, 38, 6],
  [36, 8, 40, 7, 8, 42, 7],
  [42, 8, 46, 8, 8, 48, 8],
  [46, 8, 50, 9, 8, 54, 9],
  [52, 8, 58, 10, 8, 60, 10],
  [56, 8, 62, 10, 8, 65, 10],
  [62, 8, 68, 12, 8, 72, 12],
  [72, 10, 78, 12, 10, 82, 12],
  [82, 10, 88, 12, 10, 92, 12],
  [92, 10, 98, 14, 10, 102, 14],
  [102, 10, 108, 16, 10, 112, 16],
  [112, 10, 120, 18, 10, 125, 18],
];

export const KEILWELLEN: KeilwellenMasse[] = ISO14.flatMap(([d, nl, Dl, Bl, nm, Dm, Bm]) => [
  ...(nl ? [{ reihe: 'leicht' as const, n: nl, d, D: Dl, B: Bl }] : []),
  { reihe: 'mittel' as const, n: nm, d, D: Dm, B: Bm },
]);

/** Keilwelle mit Innendurchmesser d (genau) oder dem nächstkleineren Außendurchmesser ≤ D */
export function keilwelleFuer(reihe: 'leicht' | 'mittel', D: number): KeilwellenMasse | undefined {
  const liste = KEILWELLEN.filter((k) => k.reihe === reihe && k.D <= D + 1e-9);
  return liste[liste.length - 1];
}

/** Moduln für Zahnwellen nach DIN 5480 */
export const DIN5480_MODULN = [0.5, 0.6, 0.75, 0.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8, 10];

/**
 * Zahnwelle DIN 5480 aus Bezugsdurchmesser, Modul und Zähnezahl. Ohne Zähnezahl wird die größte gewählt, bei der die
 * Profilverschiebung x·m nicht negativ wird. Durchmesser nach DIN 5480-1 (Welle: da1 = dB − 0,2·m, df1 ≈ dB − 2,2·m;
 * Nabe: da2 = dB − 2·m).
 */
export function zahnwelle(dB: number, m: number, z?: number) {
  const zz = z ?? Math.floor((dB - 1.1 * m) / m);
  const d = m * zz;
  const xm = (dB - d - 1.1 * m) / 2;
  return { dB, m, z: zz, d, xm, da1: dB - 0.2 * m, df1: dB - 2.2 * m, da2: dB - 2 * m };
}

export type ProfilArt = 'keilwelle' | 'zahnwelle';

export interface ProfilEingabe {
  art: ProfilArt;
  /** Keilwelle: n, d, D; Zahnwelle: z, m, dB */
  n: number;
  d: number;
  D: number;
  m: number;
  dB: number;
  /** tragende Länge (Nabenlänge) */
  L: number;
  Teq: number;
  Tmax: number;
  /** zulässige Pressung des schwächeren Werkstoffs */
  pzul: number;
}

export interface ProfilErgebnis {
  dm: number;
  htr: number;
  /** angesetzte Länge (höchstens 1,3·d) */
  Lr: number;
  i: number;
  pEq: number;
  pMax: number;
  SEq: number;
  SMax: number;
  ok: boolean;
  hinweise: string[];
}

export function profilwelle(e: ProfilEingabe): ProfilErgebnis {
  const hinweise: string[] = [];
  let dm: number;
  let htr: number;
  let i: number;
  let dRef: number;
  if (e.art === 'keilwelle') {
    dm = (e.D + e.d) / 2;
    htr = 0.4 * (e.D - e.d);
    i = e.n;
    dRef = e.d;
  } else {
    const zw = zahnwelle(e.dB, e.m, e.n || undefined);
    dm = zw.d;
    htr = 0.5 * (zw.da1 - (zw.da2 + 0.16 * e.m));
    i = zw.z;
    dRef = zw.d;
    if (zw.z < 13) hinweise.push('Weniger als 13 Zähne sollten vermieden werden.');
    if (e.L < 0.6 * e.dB) hinweise.push('Gemeinsame Zahnbreite unter 0,6·dB: Die Flankenpressung steigt stark an (Roloff/Matek).');
  }
  const Lr = Math.min(e.L, 1.3 * dRef);
  if (e.L > 1.3 * dRef) hinweise.push(`Tragende Länge auf 1,3·d = ${(1.3 * dRef).toFixed(1)} mm begrenzt (ungleichmäßiges Tragen).`);
  const p = (T: number) => (2000 * T) / (dm * Lr * htr * 0.75 * i);
  const pEq = p(e.Teq);
  const pMax = p(e.Tmax);
  const SEq = pEq > 0 ? e.pzul / pEq : Infinity;
  const SMax = pMax > 0 ? e.pzul / pMax : Infinity;
  return { dm, htr, Lr, i, pEq, pMax, SEq, SMax, ok: SEq >= 1 && SMax >= 1, hinweise };
}
