/**
 * Verformung abgesetzter Wellen: Biegelinie in zwei Ebenen durch doppelte numerische Integration der Krümmung
 * M/(E·I) mit veränderlichem Flächenmoment, Neigung in den Lagern, Verdrehwinkel und biegekritische Drehzahl
 * nach Rayleigh aus der Durchbiegung unter Eigengewicht und Zusatzmassen.
 *
 * Einheiten: Längen in mm, Momente in Nm, E und G in N/mm², Massen in kg.
 */

export interface VerformungEingabe {
  /** Lagerstellen (Stützen) */
  xA: number;
  xB: number;
  /** Bereich der Welle */
  von: number;
  bis: number;
  /** Außen- und Innendurchmesser an der Stelle x */
  d: (x: number) => number;
  di: (x: number) => number;
  E: number;
  G: number;
  /** Biegemomente je Ebene und Torsionsmoment an der Stelle x in Nm; mehrere Lastzustände möglich */
  zustaende: { Mby: (x: number) => number; Mbz: (x: number) => number; T: (x: number) => number }[];
  /** Dichte in kg/dm³ (Stahl 7,85) */
  rho: number;
  zusatzmassen: { x: number; m: number }[];
}

export interface Biegelinie {
  x: number[];
  /** Durchbiegung resultierend in mm */
  w: number[];
  /** größte Durchbiegung und ihre Lage */
  fMax: number;
  xFmax: number;
  /** Neigung in den Lagern in rad (resultierend) */
  neigungA: number;
  neigungB: number;
}

export interface VerformungErgebnis extends Biegelinie {
  /** Verdrehwinkel über die Welle in rad und die Länge, auf der Torsion wirkt, in mm */
  phi: number;
  lT: number;
  /** Durchbiegung unter Eigengewicht und Zusatzmassen (für die kritische Drehzahl) */
  wEigen: number[];
  /** biegekritische Drehzahl in 1/min */
  nKrit: number;
  masse: number;
}

const flaechenmoment = (d: number, di: number) => (Math.PI / 64) * (d ** 4 - Math.max(0, di) ** 4);
const polar = (d: number, di: number) => (Math.PI / 32) * (d ** 4 - Math.max(0, di) ** 4);

/** Stützstellen: gleichmäßig, dazu die Lagerstellen */
function raster(e: VerformungEingabe, n: number): number[] {
  const xs: number[] = [];
  for (let i = 0; i <= n; i++) xs.push(e.von + ((e.bis - e.von) * i) / n);
  for (const x of [e.xA, e.xB]) if (x > e.von && x < e.bis && !xs.some((y) => Math.abs(y - x) < 1e-9)) xs.push(x);
  return xs.sort((a, b) => a - b);
}

/** Wert einer Funktion an der Stelle x durch lineare Interpolation in einer Tabelle */
function interpoliere(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1);
      return ys[i - 1] + t * (ys[i] - ys[i - 1]);
    }
  }
  return ys[ys.length - 1];
}

/**
 * Biegelinie einer Ebene: Krümmung κ = M/(E·I) zweimal integriert (Trapezregel), die Integrationskonstanten so,
 * dass die Durchbiegung in beiden Lagern null ist. M in Nmm, Ergebnis w in mm und Neigung in rad.
 */
export function biegelinieEbene(xs: number[], M: number[], EI: number[], xA: number, xB: number): { w: number[]; neigung: number[] } {
  const k = M.map((m, i) => m / EI[i]);
  const th = [0];
  const w = [0];
  for (let i = 1; i < xs.length; i++) {
    const dx = xs[i] - xs[i - 1];
    th.push(th[i - 1] + ((k[i - 1] + k[i]) / 2) * dx);
    w.push(w[i - 1] + ((th[i - 1] + th[i]) / 2) * dx);
  }
  const wA = interpoliere(xs, w, xA);
  const wB = interpoliere(xs, w, xB);
  const c1 = -(wB - wA) / (xB - xA);
  const c0 = -wA - c1 * xA;
  return { w: w.map((v, i) => v + c1 * xs[i] + c0), neigung: th.map((t) => t + c1) };
}

/** Biegemoment in Nmm aus Einzelkräften (N, nach unten positiv) an einem Balken auf zwei Stützen */
function momentAusKraeften(xs: number[], kraefte: { x: number; F: number }[], xA: number, xB: number): number[] {
  const F = kraefte.reduce((s, k) => s + k.F, 0);
  const MA = kraefte.reduce((s, k) => s + k.F * (k.x - xA), 0);
  const RB = MA / (xB - xA);
  const RA = F - RB;
  const alle = [...kraefte.map((k) => ({ x: k.x, F: -k.F })), { x: xA, F: RA }, { x: xB, F: RB }];
  return xs.map((x) => alle.reduce((s, k) => (k.x < x ? s + k.F * (x - k.x) : s), 0));
}

export function verformung(e: VerformungEingabe, n = 600): VerformungErgebnis {
  const xs = raster(e, n);
  const EI = xs.map((x) => e.E * flaechenmoment(e.d(x), e.di(x)));
  // Biegelinie je Lastzustand; maßgebend sind die größte Durchbiegung und die größten Neigungen aller Zustände
  let best: Biegelinie = { x: xs, w: xs.map(() => 0), fMax: 0, xFmax: e.xA, neigungA: 0, neigungB: 0 };
  for (const z of e.zustaende) {
    const y = biegelinieEbene(xs, xs.map((x) => 1000 * z.Mby(x)), EI, e.xA, e.xB);
    const zz = biegelinieEbene(xs, xs.map((x) => 1000 * z.Mbz(x)), EI, e.xA, e.xB);
    const w = xs.map((_, i) => Math.hypot(y.w[i], zz.w[i]));
    const th = xs.map((_, i) => Math.hypot(y.neigung[i], zz.neigung[i]));
    let iMax = 0;
    w.forEach((v, i) => {
      if (v > w[iMax]) iMax = i;
    });
    const neigungA = Math.max(best.neigungA, interpoliere(xs, th, e.xA));
    const neigungB = Math.max(best.neigungB, interpoliere(xs, th, e.xB));
    best = w[iMax] > best.fMax ? { x: xs, w, fMax: w[iMax], xFmax: xs[iMax], neigungA, neigungB } : { ...best, neigungA, neigungB };
  }

  // Verdrehwinkel: φ = ∫ T/(G·Ip) dx über die Länge mit Torsion (größter Zustand)
  let phi = 0;
  let lT = 0;
  for (const z of e.zustaende) {
    let p = 0;
    let l = 0;
    for (let i = 1; i < xs.length; i++) {
      const xm = (xs[i - 1] + xs[i]) / 2;
      const T = Math.abs(z.T(xm)) * 1000;
      if (T < 1e-6) continue;
      const dx = xs[i] - xs[i - 1];
      p += (T / (e.G * polar(e.d(xm), e.di(xm)))) * dx;
      l += dx;
    }
    if (p > phi) {
      phi = p;
      lT = l;
    }
  }

  // Eigengewicht und Zusatzmassen als Einzelkräfte an den Stützstellen (g = 9,81 m/s²)
  const g = 9.81;
  const massen: { x: number; m: number }[] = [];
  for (let i = 1; i < xs.length; i++) {
    const xm = (xs[i - 1] + xs[i]) / 2;
    const A = (Math.PI / 4) * (e.d(xm) ** 2 - Math.max(0, e.di(xm)) ** 2);
    massen.push({ x: xm, m: (e.rho * 1e-6 * A * (xs[i] - xs[i - 1])) });
  }
  for (const z of e.zusatzmassen) if (z.m > 0) massen.push(z);
  const Mg = momentAusKraeften(xs, massen.map((m) => ({ x: m.x, F: m.m * g })), e.xA, e.xB);
  const wg = biegelinieEbene(xs, Mg, EI, e.xA, e.xB).w;
  // Rayleigh: ω² = g·Σ m·|y| / Σ m·y² (y in m)
  let z1 = 0;
  let z2 = 0;
  for (const m of massen) {
    const y = Math.abs(interpoliere(xs, wg, m.x)) / 1000;
    z1 += m.m * y;
    z2 += m.m * y * y;
  }
  const omega = z2 > 0 ? Math.sqrt((g * z1) / z2) : Infinity;
  return { ...best, phi, lT, wEigen: wg, nKrit: (omega * 60) / (2 * Math.PI), masse: massen.reduce((s, m) => s + m.m, 0) };
}
