/**
 * DIN 743-4: Zeitfestigkeit und Lastkollektive (schädigungsäquivalente Amplitude, Methode „Miner – erweitert“).
 * Reine Rechenfunktionen ohne Bezug zur App.
 */
import type { LoadType } from './types';

/** Art des Ermüdungsnachweises */
export type Nachweisart = 'dauer' | 'zeit' | 'kollektiv';

/** Kollektivstufe: Lastfaktor relativ zur eingegebenen Last und Lastspielzahl */
export interface Kollektivstufe {
  faktor: number;
  n: number;
}

/** Kenngrößen der idealisierten Wöhlerlinie und Minersumme */
export interface Woehlerparameter {
  /** Wöhlerlinienexponent für Zug/Druck und Biegung (Standard 5) */
  qSigma: number;
  /** Wöhlerlinienexponent für Torsion (Standard 8) */
  qTau: number;
  /** Knickpunkt zur Dauerfestigkeit (Standard 10⁶) */
  ND: number;
  /** Knickpunkt zur quasistatischen Festigkeit (Standard 10³) */
  NS: number;
  /** Minersumme (Standard 0,3; zulässig 0,3 … 1) */
  DM: number;
}

export const WOEHLER_STANDARD: Woehlerparameter = { qSigma: 5, qTau: 8, ND: 1e6, NS: 1e3, DM: 0.3 };

/** Angaben zum Betrieb für den Nachweis nach DIN 743-4 */
export interface Betrieb {
  art: Nachweisart;
  /** geforderte Lastspielzahl (nur Zeitfestigkeit bei konstanter Amplitude) */
  NL: number;
  /** Lastkollektiv (nur art = 'kollektiv') */
  stufen: Kollektivstufe[];
  parameter: Woehlerparameter;
}

export const qFuer = (p: Woehlerparameter, l: LoadType) => (l === 't' ? p.qTau : p.qSigma);

/** Zeitfestigkeitswert nach DIN 743-4, Gl. (2), (3); für NL ≥ ND gilt der Dauerfestigkeitswert */
export function zeitfestigkeit(ADK: number, NL: number, q: number, ND: number, NS: number): number {
  const N = Math.min(Math.max(NL, NS), ND);
  return ADK * (ND / N) ** (1 / q);
}

/** eine Stufe nach dem Abschneiden bei ND */
export interface WirksameStufe {
  /** Lastfaktor relativ zur größten Stufe */
  relativ: number;
  /** berücksichtigte Lastspielzahl (bei der letzten Stufe ggf. ne) */
  n: number;
  /** Lastspielzahl laut Eingabe */
  nGesamt: number;
  faktor: number;
}

export interface KollektivAuswertung {
  /** Stufen absteigend nach Lastfaktor, bei ND abgeschnitten */
  stufen: WirksameStufe[];
  /** Gesamtzahl der Stufen j und berücksichtigte Stufenzahl k */
  j: number;
  k: number;
  /** korrigierte Lastspielzahl der letzten Stufe */
  ne: number;
  /** Summe aller Lastspielzahlen */
  summeN: number;
  /** Bezugslastwechselzahl N* nach Gl. (13), (14) */
  Nstern: number;
  /** true: Σni ≥ ND (Dauerfestigkeitsbereich), sonst Zeitfestigkeitsbereich */
  dauerbereich: boolean;
  /** größter Lastfaktor (Bezugsstufe 1) */
  faktorMax: number;
}

/** Sortiert und schneidet das Kollektiv bei ND ab (DIN 743-4, Gl. (11) bis (14)) */
export function werteKollektivAus(stufen: Kollektivstufe[], ND: number): KollektivAuswertung {
  const gueltig = stufen.filter((s) => s.faktor > 0 && s.n > 0).sort((a, b) => b.faktor - a.faktor);
  const summeN = gueltig.reduce((s, x) => s + x.n, 0);
  const faktorMax = gueltig.length ? gueltig[0].faktor : 0;
  const dauerbereich = summeN >= ND;
  const out: WirksameStufe[] = [];
  let summe = 0;
  for (const s of gueltig) {
    const rest = ND - summe;
    const n = dauerbereich ? Math.min(s.n, rest) : s.n;
    out.push({ relativ: s.faktor / faktorMax, n, nGesamt: s.n, faktor: s.faktor });
    summe += s.n;
    if (dauerbereich && summe >= ND) break;
  }
  return {
    stufen: out,
    j: gueltig.length,
    k: out.length,
    ne: out.length ? out[out.length - 1].n : 0,
    summeN,
    Nstern: dauerbereich ? ND : summeN,
    dauerbereich,
    faktorMax,
  };
}

/** Völligkeit ν nach DIN 743-4, Gl. (9), (10) */
export function voelligkeit(a: KollektivAuswertung, q: number): number {
  const s = a.stufen.reduce((sum, x) => sum + (x.n / a.Nstern) * x.relativ ** q, 0);
  return s ** (1 / q);
}

/** Kollektivfaktor KK nach DIN 743-4, Gl. (7) */
export function kollektivfaktor(nu: number, q: number, DM: number): number {
  return ((1 / nu ** q - 1) * DM + 1) ** (1 / q);
}

/** Ergebnis des Nachweises nach DIN 743-4 für eine Beanspruchungsart */
export interface Teil4Komponente {
  q: number;
  /** Amplitude der größten Stufe σa1 */
  a1: number;
  nu?: number;
  KK?: number;
  /** schädigungsäquivalente Amplitude (bei konstanter Amplitude = σa) */
  aEq: number;
  /** ertragbarer Wert: σADK oder σANK */
  festigkeit: number;
  /** true, wenn festigkeit = σANK (Zeitfestigkeit) */
  zeit: boolean;
}

export interface Teil4Ergebnis {
  art: Nachweisart;
  parameter: Woehlerparameter;
  /** maßgebende Lastspielzahl für σANK (NL bzw. N*) */
  NL: number;
  kollektiv?: KollektivAuswertung;
  komponenten: Partial<Record<LoadType, Teil4Komponente>>;
  /** Sicherheit nach DIN 743-4, Gl. (15) bzw. (16) */
  S: number;
}

/**
 * Nachweis nach DIN 743-4 aus den Werten von Teil 1.
 * @param werte je Beanspruchungsart die eingegebene Amplitude a und σADK (nur Arten mit a > 0)
 */
export function nachweisTeil4(
  betrieb: Betrieb,
  werte: Partial<Record<LoadType, { a: number; ADK: number }>>,
): Teil4Ergebnis {
  const p = betrieb.parameter;
  const kollektiv = betrieb.art === 'kollektiv' ? werteKollektivAus(betrieb.stufen, p.ND) : undefined;
  const NL = betrieb.art === 'zeit' ? betrieb.NL : kollektiv ? kollektiv.Nstern : p.ND;
  const zeit = betrieb.art === 'zeit' ? NL < p.ND : kollektiv ? !kollektiv.dauerbereich : false;
  const komponenten: Partial<Record<LoadType, Teil4Komponente>> = {};
  const anteil = { zd: 0, b: 0, t: 0 } as Record<LoadType, number>;
  for (const l of ['zd', 'b', 't'] as LoadType[]) {
    const w = werte[l];
    if (!w || w.a <= 0) continue;
    const q = qFuer(p, l);
    const festigkeit = zeit ? zeitfestigkeit(w.ADK, NL, q, p.ND, p.NS) : w.ADK;
    let c: Teil4Komponente;
    if (kollektiv) {
      const a1 = w.a * kollektiv.faktorMax;
      const nu = voelligkeit(kollektiv, q);
      const KK = kollektivfaktor(nu, q, p.DM);
      c = { q, a1, nu, KK, aEq: a1 / KK, festigkeit, zeit };
    } else {
      c = { q, a1: w.a, aEq: w.a, festigkeit, zeit };
    }
    komponenten[l] = c;
    anteil[l] = c.aEq / c.festigkeit;
  }
  const sum = (anteil.zd + anteil.b) ** 2 + anteil.t ** 2;
  return { art: betrieb.art, parameter: p, NL, kollektiv, komponenten, S: sum === 0 ? Infinity : 1 / Math.sqrt(sum) };
}
