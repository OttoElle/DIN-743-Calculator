/**
 * Passfederverbindungen nach DIN 6892:2025-10, Methode B (vereinfachte Berechnung) und Methode C (überschlägig),
 * Passfedermaße nach DIN 6885-1:2021-11 (hohe Form).
 *
 * Kräfte in N, Momente in Nm, Längen in mm, Spannungen in N/mm².
 */

/** Maße einer Passfeder und ihrer Nuten nach DIN 6885-1, Tabellen 1 und 2 */
export interface PassfederMasse {
  /** Wellendurchmesser über … bis */
  dVon: number;
  dBis: number;
  b: number;
  h: number;
  /** Wellennuttiefe */
  t1: number;
  /** Nabennuttiefe bei Rückenspiel */
  t2: number;
  /** Schrägung oder Rundung r1 der Passfeder, min. und max. */
  r1: [number, number];
}

const R1 = (b: number): [number, number] =>
  b <= 4 ? [0.16, 0.25] : b <= 8 ? [0.25, 0.4] : b <= 18 ? [0.4, 0.6] : b <= 36 ? [0.6, 0.8] : b <= 50 ? [1, 1.2] : b <= 80 ? [1.6, 2] : [2.5, 3];

// [über, bis, b, h, t1, t2]
const ROH: [number, number, number, number, number, number][] = [
  [6, 8, 2, 2, 1.2, 1],
  [8, 10, 3, 3, 1.8, 1.4],
  [10, 12, 4, 4, 2.5, 1.8],
  [12, 17, 5, 5, 3, 2.3],
  [17, 22, 6, 6, 3.5, 2.8],
  [22, 30, 8, 7, 4, 3.3],
  [30, 38, 10, 8, 5, 3.3],
  [38, 44, 12, 8, 5, 3.3],
  [44, 50, 14, 9, 5.5, 3.8],
  [50, 58, 16, 10, 6, 4.3],
  [58, 65, 18, 11, 7, 4.4],
  [65, 75, 20, 12, 7.5, 4.9],
  [75, 85, 22, 14, 9, 5.4],
  [85, 95, 25, 14, 9, 5.4],
  [95, 110, 28, 16, 10, 6.4],
  [110, 130, 32, 18, 11, 7.4],
  [130, 150, 36, 20, 12, 8.4],
  [150, 170, 40, 22, 13, 9.4],
  [170, 200, 45, 25, 15, 10.4],
  [200, 230, 50, 28, 17, 11.4],
  [230, 260, 56, 32, 20, 12.4],
  [260, 290, 63, 32, 20, 12.4],
  [290, 330, 70, 36, 22, 14.4],
  [330, 380, 80, 40, 25, 15.4],
  [380, 440, 90, 45, 28, 17.4],
  [440, 500, 100, 50, 31, 19.5],
];

export const DIN6885: PassfederMasse[] = ROH.map(([dVon, dBis, b, h, t1, t2]) => ({ dVon, dBis, b, h, t1, t2, r1: R1(b) }));

/** Passfeder für den Wellendurchmesser d (über dVon bis dBis) */
export function passfederFuer(d: number): PassfederMasse | undefined {
  return DIN6885.find((m) => d > m.dVon && d <= m.dBis);
}

/** Vorzugslängen nach DIN 6885-1 */
export const PASSFEDER_LAENGEN = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40, 45, 50, 56, 63, 70, 80, 90, 100, 110, 125, 140, 160, 180, 200, 220, 250, 280, 320, 360, 400];

/** Passfederform: rundstirnig (A, E, C), geradstirnig (B, D, F, G, H, J), kombiniert (AB) */
export type PassfederForm = 'A' | 'B' | 'AB';

/** tragende Passfederlänge nach DIN 6892, Gl. (6) bis (8) */
export function tragendeLaenge(l: number, b: number, form: PassfederForm): number {
  return form === 'A' ? l - b : form === 'AB' ? l - b / 2 : l;
}

/**
 * Lastverteilungsfaktor K_λe. Näherungswerte, aus den Diagrammen DIN 6892, Bilder 4 bis 6, abgelesen
 * (a0/ltr = 0, 0,5 und 1), je Kurve ltr/d über QA = d/D. Zwischenwerte werden linear interpoliert.
 */
const QA = [0.35, 0.5, 0.6, 0.7, 0.8, 0.885];
const LTR_D = [0.5, 0.6, 0.8, 1, 1.5, 2];
const KLE: Record<'0' | '0.5' | '1', number[][]> = {
  // „Vorn“ (Bild 4)
  '0': [
    [1.04, 1.04, 1.045, 1.05, 1.07, 1.1],
    [1.05, 1.055, 1.06, 1.07, 1.095, 1.145],
    [1.1, 1.105, 1.115, 1.13, 1.165, 1.25],
    [1.15, 1.16, 1.175, 1.2, 1.25, 1.375],
    [1.32, 1.345, 1.37, 1.415, 1.53, 1.78],
    [1.55, 1.575, 1.615, 1.7, 1.88, 2.2],
  ],
  // „Mitte“ (Bild 5)
  '0.5': [
    [1.047, 1.047, 1.046, 1.045, 1.044, 1.036],
    [1.062, 1.061, 1.06, 1.059, 1.057, 1.049],
    [1.1, 1.1, 1.099, 1.097, 1.092, 1.08],
    [1.153, 1.153, 1.151, 1.147, 1.139, 1.118],
    [1.323, 1.322, 1.317, 1.307, 1.283, 1.232],
    [1.548, 1.542, 1.53, 1.51, 1.465, 1.367],
  ],
  // „Hinten“ (Bild 6)
  '1': [
    [1.04, 1.039, 1.037, 1.035, 1.028, 1.008],
    [1.055, 1.053, 1.051, 1.047, 1.038, 1.012],
    [1.095, 1.092, 1.088, 1.082, 1.068, 1.02],
    [1.148, 1.145, 1.138, 1.128, 1.1, 1.035],
    [1.316, 1.305, 1.293, 1.268, 1.215, 1.08],
    [1.535, 1.52, 1.5, 1.455, 1.36, 1.16],
  ],
};

function lin(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) return ys[i - 1] + ((x - xs[i - 1]) / (xs[i] - xs[i - 1])) * (ys[i] - ys[i - 1]);
  }
  return ys[ys.length - 1];
}

function kleBild(tab: number[][], qa: number, ltrD: number): number {
  const proKurve = tab.map((zeile) => lin(QA, zeile, qa));
  return lin(LTR_D, proKurve, ltrD);
}

/** K_λe für a0/ltr (0 … 1), QA = d/D und ltr/d */
export function lastverteilungEinzel(a0Rel: number, qa: number, ltrD: number): number {
  const a = Math.min(Math.max(a0Rel, 0), 1);
  const k0 = kleBild(KLE['0'], qa, ltrD);
  const k5 = kleBild(KLE['0.5'], qa, ltrD);
  const k1 = kleBild(KLE['1'], qa, ltrD);
  return a <= 0.5 ? k0 + (a / 0.5) * (k5 - k0) : k5 + ((a - 0.5) / 0.5) * (k1 - k5);
}

/** Ersatzdurchmesser einer abgesetzten Nabe nach DIN 6892, Gl. (16) */
export function ersatzdurchmesser(D1: number, D2: number, c: number, ltr: number): number {
  const v = Math.min(Math.max(c / ltr, 0), 1);
  return D2 / ((D2 / D1) ** 4 * (1 - v) + v) ** 0.25;
}

/** Lastspitzenhäufigkeitsfaktor f_L nach DIN 6892, Gl. (26) bis (31) */
export function fL(NL: number, sproede: boolean): number {
  if (sproede) return NL <= 1e3 ? 1.3 : NL <= 1e6 ? 1.6 - 0.1 * Math.log10(NL) : 1;
  return NL <= 1e3 ? 1.5 : NL <= 1e8 ? 1.8 - 0.1 * Math.log10(NL) : 1;
}

/** Lastrichtungswechselfaktor f_W nach DIN 6892, Gl. (25), höchstens 1 */
export const fW = (NW: number) => (NW > 0 ? Math.min(1, 2 * NW ** -0.1) : 1);

export interface PassfederWerkstoff {
  name: string;
  /** Streck- bzw. Dehngrenze (duktil) oder Zugfestigkeit (spröde) in N/mm² */
  R: number;
  sproede: boolean;
  /** Stützfaktor und Härteeinflussfaktor nach DIN 6892, Tabelle B.1 */
  fS: number;
  fH: number;
}

export interface PassfederEingabe {
  d: number;
  b: number;
  h: number;
  t1: number;
  /** Schrägung der Passfeder r, Fasen an Wellen- und Nabennut s1, s2 */
  r: number;
  s1: number;
  s2: number;
  /** Passfederlänge und Form */
  l: number;
  form: PassfederForm;
  anzahl: 1 | 2;
  /** Länge der Nabe (tragende Nabennutlänge); 0 = Passfeder liegt ganz in der Nabe */
  nabenlaenge: number;
  /** Nabenaußendurchmesser bzw. Ersatzdurchmesser */
  D: number;
  /** Lage der nabenseitigen Lastein- bzw. -ableitung a0/ltr (0 „vorn“, 0,5 „Mitte“, 1 „hinten“) */
  a0Rel: number;
  /** eigener Lastverteilungsfaktor K_λ (statt der Diagrammwerte) */
  Klambda?: number;
  /** Nenntorsionsmoment, Anwendungsfaktor, Spitzentorsionsmoment, Rückwärts-Spitzenmoment in Nm */
  Mtnenn: number;
  KA: number;
  Mtmax: number;
  MtmaxRueck: number;
  /** minimales Reibschlussmoment einer Übermaßpassung (0 = Spiel- oder Übergangspassung) */
  MtRmin: number;
  /** Häufigkeit der Lastrichtungswechsel und der Lastspitzen */
  NW: number;
  NL: number;
  welle: PassfederWerkstoff;
  nabe: PassfederWerkstoff;
  feder: PassfederWerkstoff;
}

export interface Bauteilnachweis {
  p_eq: number;
  p_max: number;
  pzul: number;
  fW: number;
  fL: number;
  SFeq: number;
  SFmax: number;
}

export interface PassfederErgebnis {
  Mteq: number;
  Mtmax: number;
  Feq: number;
  Fmax: number;
  t1tr: number;
  t2tr: number;
  ltr: number;
  l1tr: number;
  l2tr: number;
  QA: number;
  KlambdaE: number;
  Klambda: number;
  KnuEq: number;
  KnuMax: number;
  KReq: number;
  KRmax: number;
  /** wechselseitige Passfederbelastung nach Gl. (24) */
  wechselseitig: boolean;
  /** Prüfung der äquivalenten bzw. maximalen Pressung kann wegen Reibschluss entfallen */
  ohneEq: boolean;
  ohneMax: boolean;
  welle: Bauteilnachweis;
  nabe: Bauteilnachweis;
  feder: Bauteilnachweis;
  /** Methode C: mittlere Pressung, zulässige Pressung und zulässiges Moment */
  methodeC: { zulaessig: boolean; ltr: number; pm: number; pzul: number; Mtzul: number; ok: boolean };
  hinweise: string[];
  ok: boolean;
}

export const pzulWerkstoff = (w: PassfederWerkstoff) => (w.sproede ? w.fS * w.R : w.fS * w.fH * w.R);

/** Passfederverbindung nach DIN 6892, Methode B (mit Methode C zum Vergleich) */
export function passfeder(e: PassfederEingabe): PassfederErgebnis {
  const hinweise: string[] = [];
  const { d, b, h, t1, r, s1, s2 } = e;
  const Mteq = e.KA * e.Mtnenn;
  const Mtmax = Math.max(e.Mtmax, Mteq);
  const Feq = (2 * Mteq * 1000) / d;
  const Fmax = (2 * Mtmax * 1000) / d;
  // Gl. (4), (5)
  const t1tr = t1 - (r + s1) - 0.5 * (d - Math.sqrt(d * d - (b + 2 * s1) ** 2));
  const t2tr = h - t1 - (r + s2) + 0.5 * (d - Math.sqrt(d * d - (b + 2 * s2) ** 2));
  const ltr = tragendeLaenge(e.l, b, e.form);
  const l2tr = e.nabenlaenge > 0 ? Math.min(ltr, e.nabenlaenge) : ltr;
  // bei überstehender Passfeder trägt in der Welle höchstens 1·b über die Nabe hinaus mit
  const l1tr = l2tr < ltr ? Math.min(ltr, l2tr + b) : ltr;
  if (l2tr / d > 1.3) hinweise.push('ltr/d ist größer als 1,3; eine längere Passfeder trägt kaum mehr (DIN 6892, 7.2.3.2).');
  const QAw = e.D > 0 ? d / e.D : 0;
  if (QAw > 0.6) hinweise.push('QA = d/D > 0,6: dünnwandige Nabe, ihre Beanspruchung ist gesondert nachzuweisen (DIN 6892, 7.2.2).');
  const KlambdaE = lastverteilungEinzel(e.a0Rel, QAw, Math.min(ltr, l2tr) / d);
  const Klambda = e.Klambda ?? (e.anzahl === 2 ? 2 * KlambdaE - 1 : KlambdaE);
  const KnuEq = e.anzahl === 2 ? 1 / (2 * 0.75) : 1;
  const KnuMax = e.anzahl === 2 ? 1 / (2 * 0.9) : 1;
  // Reibschluss, Gl. (17), (18)
  const KReq = Mteq > 0.5 * e.MtRmin ? (Mteq - 0.5 * e.MtRmin) / Mteq : 0;
  const KRmax = Mtmax > 0.8 * e.MtRmin ? (Mtmax - 0.8 * e.MtRmin) / Mtmax : 0;
  const ohneEq = Mteq <= 0.5 * e.MtRmin;
  const ohneMax = Mtmax <= 0.8 * e.MtRmin;
  // Gl. (9) bis (12); Aushebeschräge (Form G, J, H) wird nicht betrachtet
  const p1eq = (KnuEq * Klambda * KReq * Feq) / (l1tr * t1tr);
  const p2eq = (KnuEq * Klambda * KReq * Feq) / (l2tr * t2tr);
  const p1max = Math.max((KnuMax * Klambda * KRmax * Fmax) / (l1tr * t1tr), p1eq);
  const p2max = Math.max((KnuMax * Klambda * KRmax * Fmax) / (l2tr * t2tr), p2eq);
  const wechselseitig = e.MtmaxRueck > 0.8 * e.MtRmin && Mtmax > 0.8 * e.MtRmin && e.MtmaxRueck > 0;
  if (e.MtmaxRueck > 0 && !wechselseitig) hinweise.push('Rückwärtsmomente werden durch Reibschluss übertragen: einseitige Passfederbelastung, fW = 1.');
  const nachweis = (w: PassfederWerkstoff, peq: number, pmax: number): Bauteilnachweis => {
    const pzul = pzulWerkstoff(w);
    const fw = wechselseitig ? fW(e.NW) : 1;
    const fl = fL(e.NL, w.sproede);
    return { p_eq: peq, p_max: pmax, pzul, fW: fw, fL: fl, SFeq: ohneEq ? Infinity : (fw * pzul) / peq, SFmax: ohneMax ? Infinity : (fl * pzul) / pmax };
  };
  const welle = nachweis(e.welle, p1eq, p1max);
  const nabe = nachweis(e.nabe, p2eq, p2max);
  const feder = nachweis(e.feder, Math.max(p1eq, p2eq), Math.max(p1max, p2max));
  if (e.anzahl === 2 && (e.nabe.sproede || e.welle.sproede)) hinweise.push('Für spröde Werkstoffe liegen keine gesicherten Erkenntnisse über zwei Passfedern vor (DIN 6892, 7.1.2.3).');

  // Methode C, Gl. (33) bis (35)
  const ltrC = Math.min(ltr, l2tr, 1.3 * d);
  const phi = e.anzahl === 2 ? 0.75 : 1;
  const pzulC = 0.9 * Math.min(e.welle.R, e.nabe.R, e.feder.R);
  const pm = (2 * Mteq * 1000) / (d * (h - t1) * ltrC * e.anzahl * phi);
  const MtzulC = (pzulC * (h - t1) * ltrC * (d / 2) * e.anzahl * phi) / 1000;
  const methodeC = { zulaessig: !(e.MtmaxRueck > 0), ltr: ltrC, pm, pzul: pzulC, Mtzul: MtzulC, ok: MtzulC >= Mteq };

  const teile = [welle, nabe, feder];
  const ok = teile.every((t) => t.SFeq >= 1 && t.SFmax >= 1);
  return {
    Mteq, Mtmax, Feq, Fmax, t1tr, t2tr, ltr, l1tr, l2tr, QA: QAw, KlambdaE, Klambda, KnuEq, KnuMax, KReq, KRmax,
    wechselseitig, ohneEq, ohneMax, welle, nabe, feder, methodeC, hinweise, ok,
  };
}

/** Stütz- und Härteeinflussfaktoren nach DIN 6892, Tabelle B.1 (fS: kleinerer Wert des Bereichs) */
export type PassfederBauteil = 'feder' | 'welle' | 'nabe';
export type PassfederWerkstoffGruppe = 'baustahl' | 'verguetungsstahl' | 'einsatzstahl' | 'blankstahl' | 'gjs' | 'stahlguss' | 'gjl';
export const PF_GRUPPE_NAME: Record<PassfederWerkstoffGruppe, string> = {
  baustahl: 'Baustahl',
  blankstahl: 'Blankstahl',
  verguetungsstahl: 'Vergütungsstahl',
  einsatzstahl: 'Einsatzstahl (gehärtet)',
  gjs: 'Gusseisen mit Kugelgraphit',
  stahlguss: 'Stahlguss',
  gjl: 'Gusseisen mit Lamellengraphit',
};
export function stuetzfaktoren(teil: PassfederBauteil, g: PassfederWerkstoffGruppe): { fS: [number, number]; fH: number } | undefined {
  const fH = g === 'einsatzstahl' ? 1.15 : 1;
  if (teil === 'feder') return ['baustahl', 'blankstahl', 'verguetungsstahl', 'einsatzstahl'].includes(g) ? { fS: [1.1, 1.4], fH } : undefined;
  if (teil === 'welle') {
    if (g === 'gjl') return { fS: [1.1, 1.4], fH: 1 };
    return g === 'blankstahl' ? { fS: [1.3, 1.7], fH: 1 } : { fS: [1.3, 1.7], fH };
  }
  if (g === 'gjl') return { fS: [2, 2], fH: 1 };
  return { fS: [1.5, 1.5], fH };
}
