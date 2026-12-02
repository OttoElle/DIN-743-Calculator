/**
 * Zylindrische Pressverbände nach DIN 7190-1:2017-02: rein elastische (4.2) und elastisch-plastische (4.3) Auslegung
 * für vorgegebenes Übermaß (Rechengang 2), übertragbares Moment, Fügen und Fliehkraft.
 * Einheiten: mm, N/mm², Nm (Momente), N (Kräfte), µm (Übermaße und Rautiefen).
 */

export interface PvWerkstoff {
  name: string;
  E: number;
  mu: number;
  /** untere Streckgrenze ReL bzw. Rp0,2; bei sprödem Werkstoff die Zugfestigkeit Rm */
  Re: number;
  sproede: boolean;
  /** Längenausdehnungskoeffizient beim Erwärmen und Unterkühlen in 1/K */
  alphaW: number;
  alphaK: number;
  /** Dichte in kg/dm³ */
  rho: number;
}

/** Richtwerte nach DIN 7190-1, Tabelle 7 (Mittelwerte der Bereiche) */
export const PV_WERKSTOFFE: Record<string, Omit<PvWerkstoff, 'name' | 'Re'>> = {
  stahl: { E: 210000, mu: 0.3, sproede: false, alphaW: 11e-6, alphaK: 8.5e-6, rho: 7.85 },
  gjl200: { E: 105000, mu: 0.25, sproede: true, alphaW: 10e-6, alphaK: 8e-6, rho: 7.2 },
  gjl250: { E: 130000, mu: 0.25, sproede: true, alphaW: 10e-6, alphaK: 8e-6, rho: 7.2 },
  gjs: { E: 170000, mu: 0.28, sproede: false, alphaW: 10e-6, alphaK: 8e-6, rho: 7.1 },
  aluminium: { E: 70000, mu: 0.34, sproede: false, alphaW: 23e-6, alphaK: 18e-6, rho: 2.7 },
};
export const PV_WERKSTOFF_NAME: Record<string, string> = {
  stahl: 'Stahl',
  gjl200: 'Gusseisen EN-GJL-200',
  gjl250: 'Gusseisen EN-GJL-250',
  gjs: 'Gusseisen mit Kugelgraphit',
  aluminium: 'Aluminiumlegierung',
};

/** Haftbeiwerte für Rutschen, DIN 7190-1, Tabelle 4 (Querpressverbände) und Tabelle 3 (Längspressverbände, νrl) */
export const HAFTBEIWERTE: { gruppe: string; text: string; nu: number }[] = [
  { gruppe: 'Querpressverband', text: 'Stahl/Stahl, Schrumpfverband normal (Erwärmen bis 300 °C)', nu: 0.14 },
  { gruppe: 'Querpressverband', text: 'Stahl/Stahl, Schrumpfverband mit entfetteten Pressflächen', nu: 0.2 },
  { gruppe: 'Querpressverband', text: 'Stahl/Stahl, Druckölverband mit Mineralöl', nu: 0.12 },
  { gruppe: 'Querpressverband', text: 'Stahl/Stahl, Druckölverband, entfettet, mit Glyzerin', nu: 0.18 },
  { gruppe: 'Querpressverband', text: 'Stahl/Gusseisen, Druckölverband mit Mineralöl', nu: 0.1 },
  { gruppe: 'Querpressverband', text: 'Stahl/Gusseisen, Druckölverband, entfettet', nu: 0.16 },
  { gruppe: 'Längspressverband', text: 'Nabe E335, trocken / geschmiert', nu: 0.08 },
  { gruppe: 'Längspressverband', text: 'Nabe S235, trocken', nu: 0.09 },
  { gruppe: 'Längspressverband', text: 'Nabe S235, geschmiert', nu: 0.06 },
  { gruppe: 'Längspressverband', text: 'Nabe EN-GJL-250, trocken', nu: 0.11 },
  { gruppe: 'Längspressverband', text: 'Nabe EN-GJL-250, geschmiert', nu: 0.05 },
  { gruppe: 'Längspressverband', text: 'Nabe EN-GJS-600, trocken', nu: 0.09 },
  { gruppe: 'Längspressverband', text: 'Nabe EN-GJS-600, geschmiert', nu: 0.05 },
];

/** größte Fügetemperatur des Außenteils, DIN 7190-1, Tabelle 8 */
export const FUEGETEMPERATUREN: { text: string; t: number }[] = [
  { text: 'Baustahl niedriger Festigkeit, Stahlguss, Gusseisen mit Kugelgraphit', t: 350 },
  { text: 'Stahl oder Stahlguss vergütet', t: 300 },
  { text: 'Stahl randschichtgehärtet', t: 250 },
  { text: 'Stahl einsatzgehärtet oder hochvergüteter Baustahl', t: 200 },
];

export type Fuegeart = 'quer' | 'laengs';

export interface PressverbandEingabe {
  /** Fugendurchmesser, Fugenlänge, Außendurchmesser der Nabe, Bohrung der Welle (0 = voll) */
  DF: number;
  lF: number;
  DaA: number;
  DiI: number;
  /** Höchst- und Mindestübermaß in µm */
  Ug: number;
  Uk: number;
  RzA: number;
  RzI: number;
  nabe: PvWerkstoff;
  welle: PvWerkstoff;
  /** Soll-Sicherheiten gegen plastische Dehnung (bei sprödem Werkstoff gegen Bruch) */
  SPA: number;
  SPI: number;
  /** Haftbeiwert für Rutschen und Soll-Rutschsicherheit */
  nu: number;
  Sr: number;
  /** elastisch-plastische Auslegung zulassen (nur volles Innenteil, gleiche Elastizitätskonstanten, duktile Werkstoffe) */
  plastisch: boolean;
  /** Belastung: Moment KA·Tnenn und Spitzenmoment in Nm, Axialkraft in N */
  Teq: number;
  Tmax: number;
  Fax: number;
  fuegeart: Fuegeart;
  /** Fügen: Raumtemperatur, Temperatur des Innenteils, zulässige Temperatur des Außenteils in °C; Haftbeiwert beim Lösen (Längspressverband) */
  tR: number;
  tI: number;
  tAzul: number;
  nuLoes: number;
  /** Drehzahl in 1/min für die Fliehkraft (0 = ohne) */
  n: number;
}

export interface Fugenzustand {
  /** wirksames Übermaß in µm, bezogenes wirksames Übermaß, Fugendruck */
  Uw: number;
  xi: number;
  p: number;
  /** Beanspruchungsart des Außenteils */
  zustand: 'elastisch' | 'elastisch-plastisch' | 'vollplastisch' | 'spiel';
  /** bezogener Plastizitätsdurchmesser und plastischer Flächenanteil (nur elastisch-plastisch) */
  zeta?: number;
  qPA?: number;
}

export interface PressverbandErgebnis {
  QA: number;
  QI: number;
  K: number;
  glaettung: number;
  /** Fugenzustand beim Mindest- und beim Höchstübermaß */
  min: Fugenzustand;
  max: Fugenzustand;
  /** Grenzen für die Fugenpressung (rein elastisch) und Sicherheiten beim Höchstübermaß */
  pzulA: number;
  pzulI: number;
  SPAist: number;
  SPIist: number;
  /** vollplastische Grenzfugendrücke (elastisch-plastisch) */
  pPA: number;
  pPI: number;
  /** übertragbares Moment (Nm) und Axialkraft (N) mit dem Mindestübermaß, ohne Sicherheit; Rutschsicherheiten */
  Tr: number;
  Fr: number;
  SrEq: number;
  SrMax: number;
  /** Fügen */
  UF: number;
  tAerf: number;
  Umax: number;
  Fe: number;
  /** Fliehkraft: Umfangsgeschwindigkeit, Abhebegeschwindigkeit, Fugendruck bei n (Mindestübermaß) */
  u: number;
  uab: number;
  pn: number;
  okFestigkeit: boolean;
  okRutschen: boolean;
  okFuegen: boolean;
  ok: boolean;
  hinweise: string[];
}

const W3 = Math.sqrt(3);

/** bezogener Plastizitätsdurchmesser aus Gl. (32) (Bisektion; Anhang B gibt ein gleichwertiges Näherungsverfahren an) */
export function plastizitaetsdurchmesser(p: number, Re: number, QA: number): number {
  const f = (z: number) => 2 * Math.log(z) - (QA * z) ** 2 + 1 - (W3 * p) / Re;
  let a = 1;
  let b = 1 / QA;
  if (f(a) >= 0) return 1;
  if (f(b) < 0) return NaN;
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2;
    if (f(m) < 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** Hilfsgröße K, Gl. (13) */
export function hilfsgroesseK(nabe: Pick<PvWerkstoff, 'E' | 'mu'>, welle: Pick<PvWerkstoff, 'E' | 'mu'>, QA: number, QI: number): number {
  return (nabe.E / welle.E) * ((1 + QI ** 2) / (1 - QI ** 2) - welle.mu) + (1 + QA ** 2) / (1 - QA ** 2) + nabe.mu;
}

export function pressverband(e: PressverbandEingabe): PressverbandErgebnis {
  const hinweise: string[] = [];
  const QA = e.DF / e.DaA;
  const QI = e.DiI / e.DF;
  const K = hilfsgroesseK(e.nabe, e.welle, QA, QI);
  const glaettung = 0.4 * (e.RzA + e.RzI);
  const EA = e.nabe.E;
  // Grenzen rein elastisch, Gl. (15) bis (17)
  const pzulA = ((1 - QA ** 2) / (W3 * e.SPA)) * e.nabe.Re;
  const pzulI = QI > 0 ? ((1 - QI ** 2) / (W3 * e.SPI)) * e.welle.Re : (2 * e.welle.Re) / (W3 * e.SPI);
  // elastisch-plastisch: Voraussetzungen nach 4.3.1 und 4.1
  const gleich = QI === 0 && Math.abs(e.nabe.E - e.welle.E) < 1 && Math.abs(e.nabe.mu - e.welle.mu) < 1e-9;
  const epMoeglich = e.plastisch && gleich && !e.nabe.sproede && !e.welle.sproede;
  const pPA = QA < 1 / Math.E ? (2 * e.nabe.Re) / W3 : (-2 * e.nabe.Re * Math.log(QA)) / W3;
  const pPI = (2 * e.welle.Re) / W3;

  const zustand = (U: number): Fugenzustand => {
    const Uw = U - glaettung;
    const xi = Uw / 1000 / e.DF;
    if (!(Uw > 0)) return { Uw, xi, p: 0, zustand: 'spiel' };
    const pEl = (xi * EA) / K;
    if (!epMoeglich || xi <= (2 * e.nabe.Re) / (W3 * EA)) return { Uw, xi, p: pEl, zustand: 'elastisch' };
    // Rechengang 2 elastisch-plastisch, Gl. (42), (43), (35)
    const zeta = Math.sqrt((W3 * xi * EA) / (2 * e.nabe.Re));
    if (zeta >= 1 / QA) return { Uw, xi, p: pPA, zustand: 'vollplastisch', zeta };
    const p = (e.nabe.Re / W3) * (1 + 2 * Math.log(zeta) - (QA * zeta) ** 2);
    const qPA = ((zeta ** 2 - 1) * QA ** 2) / (1 - QA ** 2);
    return { Uw, xi, p, zustand: 'elastisch-plastisch', zeta, qPA };
  };
  const min = zustand(e.Uk);
  const max = zustand(e.Ug);

  // Festigkeit beim Höchstübermaß
  const SPAist = max.zustand === 'elastisch' ? (pzulA * e.SPA) / max.p : max.zustand === 'spiel' ? Infinity : pPA / max.p;
  const SPIist = max.p > 0 ? (QI > 0 ? (pzulI * e.SPI) / max.p : pPI / max.p) : Infinity;
  let okFestigkeit = true;
  if (max.zustand === 'elastisch') {
    okFestigkeit = max.p <= pzulA * (1 + 1e-9) && max.p <= pzulI * (1 + 1e-9);
    if (max.p > pzulA * (1 + 1e-9))
      hinweise.push(
        epMoeglich || !e.plastisch
          ? 'Die Nabe wird beim Höchstübermaß nicht mehr rein elastisch beansprucht.' + (e.plastisch ? '' : ' Eine elastisch-plastische Auslegung kann zugelassen werden (DIN 7190-1, 4.3).')
          : 'Die Nabe wird beim Höchstübermaß plastisch; die elastisch-plastische Rechnung nach DIN 7190-1, 4.3 setzt eine Vollwelle, gleiche Elastizitätskonstanten und duktile Werkstoffe voraus.',
      );
  } else if (max.zustand === 'elastisch-plastisch') {
    // Gl. (36) bis (41)
    const grenze = Math.min(pPI / e.SPI, pPA / e.SPA);
    const zetaZul = plastizitaetsdurchmesser(grenze, e.nabe.Re, QA);
    okFestigkeit = (e.nabe.Re / 2) * (1 - QA ** 2) < e.welle.Re && max.zeta! <= zetaZul * (1 + 1e-6) && max.qPA! <= 0.3;
    if ((e.nabe.Re / 2) * (1 - QA ** 2) >= e.welle.Re) hinweise.push('Elastisch-plastisch nicht möglich: Die Welle würde vollplastisch, solange die Nabe noch elastisch ist (Gl. (36)).');
    if (max.qPA! > 0.3) hinweise.push(`Der plastische Anteil der Nabe ist mit ${(max.qPA! * 100).toFixed(0)} % größer als der Erfahrungswert 30 % (Gl. (35)).`);
  } else if (max.zustand === 'vollplastisch') {
    okFestigkeit = false;
    hinweise.push('Die Nabe würde beim Höchstübermaß vollplastisch; das ist nicht zulässig.');
  }

  // übertragbare Belastung mit dem Mindestübermaß (Gl. (1), (2) ohne Sicherheit)
  const A = Math.PI * e.DF * e.lF;
  const Fr = A * e.nu * min.p;
  const Tr = (Fr * e.DF) / 2 / 1000;
  const last = (T: number) => Math.hypot((2000 * T) / e.DF, e.Fax);
  const SrEq = last(e.Teq) > 0 ? Fr / last(e.Teq) : Infinity;
  const SrMax = last(e.Tmax) > 0 ? Fr / last(e.Tmax) : Infinity;
  const okRutschen = SrEq >= e.Sr && SrMax >= 1;
  if (min.zustand === 'spiel') hinweise.push('Beim Mindestübermaß bleibt nach der Glättung kein wirksames Übermaß: Die Passung ist zu lose.');

  // Fügen
  const UF = e.Ug / 1000 + 0.001 * e.DF;
  const tAerf = e.tR + UF / (e.nabe.alphaW * e.DF) + (e.welle.alphaK / e.nabe.alphaW) * (e.tI - e.tR);
  const alphaI = e.tI < e.tR ? e.welle.alphaK : e.welle.alphaW;
  const Umax = (e.DF * (e.nabe.alphaW * (e.tAzul - e.tR) - alphaI * (e.tI - e.tR)) - 0.001 * e.DF) * 1000;
  const Fe = A * e.nuLoes * max.p;
  const okFuegen = e.fuegeart === 'laengs' || tAerf <= e.tAzul;
  if (e.fuegeart === 'quer' && !okFuegen) hinweise.push('Die erforderliche Fügetemperatur liegt über der zulässigen. Abhilfe: Welle unterkühlen oder kleineres Übermaß.');

  // Fliehkraft, 10.2 (nur Vollwelle mit gleichen Werkstoffen, elastisch)
  let u = 0;
  let uab = Infinity;
  let pn = min.p;
  if (e.n > 0) {
    u = (Math.PI * (e.n / 60) * e.DaA) / 1000;
    if (gleich && min.zustand === 'elastisch') {
      uab = 2 * Math.sqrt((EA * 1e6 * min.xi) / ((3 + e.nabe.mu) * e.nabe.rho * 1000));
      pn = (1 - (u / uab) ** 2) * min.p;
      if (u > 0.316 * uab) hinweise.push(`Durch die Fliehkraft sinkt der Fugendruck um mehr als 10 % (u = ${u.toFixed(1)} m/s > 0,316·uab).`);
    }
  }
  return {
    QA,
    QI,
    K,
    glaettung,
    min,
    max,
    pzulA,
    pzulI,
    SPAist,
    SPIist,
    pPA,
    pPI,
    Tr,
    Fr,
    SrEq,
    SrMax,
    UF: UF * 1000,
    tAerf,
    Umax,
    Fe,
    u,
    uab,
    pn,
    okFestigkeit,
    okRutschen,
    okFuegen,
    ok: okFestigkeit && okRutschen && okFuegen && min.zustand !== 'spiel',
    hinweise,
  };
}

/**
 * Übermaßfenster (rein elastisch): kleinstes Übermaß, mit dem das Moment sicher übertragen wird, und größtes, das
 * Nabe und Welle noch elastisch ertragen (und das sich bei Querpressverband mit tAzul fügen lässt). Werte in µm, mit
 * Glättung. Fliehkraft und elastisch-plastische Reserve bleiben unberücksichtigt.
 */
export function uebermassFenster(e: PressverbandEingabe): { Ukerf: number; Ugzul: number; UgFest: number; UgFuegen: number; pmin: number; pmax: number } {
  const QA = e.DF / e.DaA;
  const QI = e.DiI / e.DF;
  const K = hilfsgroesseK(e.nabe, e.welle, QA, QI);
  const glaettung = 0.4 * (e.RzA + e.RzI);
  const A = Math.PI * e.DF * e.lF;
  const last = (T: number) => Math.hypot((2000 * T) / e.DF, e.Fax);
  const pmin = Math.max(e.Sr * last(e.Teq), last(e.Tmax)) / (A * e.nu);
  const pzulA = ((1 - QA ** 2) / (W3 * e.SPA)) * e.nabe.Re;
  const pzulI = QI > 0 ? ((1 - QI ** 2) / (W3 * e.SPI)) * e.welle.Re : (2 * e.welle.Re) / (W3 * e.SPI);
  const pmax = Math.min(pzulA, pzulI);
  const U = (p: number) => ((p * K) / e.nabe.E) * e.DF * 1000 + glaettung;
  const UgFest = U(pmax);
  // Fügen durch Erwärmen der Nabe: größtes fügbares Übermaß, Gl. wie in pressverband()
  const alphaI = e.tI < e.tR ? e.welle.alphaK : e.welle.alphaW;
  const UgFuegen = e.fuegeart === 'quer' ? (e.DF * (e.nabe.alphaW * (e.tAzul - e.tR) - alphaI * (e.tI - e.tR)) - 0.001 * e.DF) * 1000 : Infinity;
  return { Ukerf: U(pmin), Ugzul: Math.min(UgFest, UgFuegen), UgFest, UgFuegen, pmin, pmax };
}
