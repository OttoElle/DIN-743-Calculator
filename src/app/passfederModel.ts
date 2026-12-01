/**
 * Modul Verbindungen: Passfederverbindungen nach DIN 6892. Die Passfedern kommen aus der Gestaltung (Element „Passfeder“)
 * oder werden selbst angelegt; die Drehmomente kommen aus dem Entwurf oder werden selbst eingegeben.
 */
import {
  kontur,
  passfeder,
  passfederFuer,
  stuetzfaktoren,
  type PassfederEingabe,
  type PassfederErgebnis,
  type PassfederForm,
  type PassfederWerkstoffGruppe,
} from '../core';
import { loeseEntwurf, uid, werkstoff, type Projekt } from './model';

export interface PfWerkstoffEingabe {
  gruppe: PassfederWerkstoffGruppe;
  name: string;
  /** Re bzw. Rp0,2 (duktil) oder Rm (Gusseisen mit Lamellengraphit) in N/mm² */
  R: number;
  fS: number;
}

/** gespeicherte Eingaben einer Passfederverbindung */
export interface PassfederVerbindung {
  /** Kennung des Gestaltungselements (Abschnitt:passfeder:Index) oder eigene Kennung */
  id: string;
  quelle: 'gestaltung' | 'eigen';
  name: string;
  /** nur bei eigener Verbindung: Durchmesser, Federlänge, Anzahl */
  d: number;
  l: number;
  anzahl: 1 | 2;
  form: PassfederForm;
  /** Fasen an Wellen- und Nabennut */
  s1: number;
  s2: number;
  /** Nabe: Länge (0 = so lang wie die Passfeder), Außen- bzw. Ersatzdurchmesser, Lage der Lastein-/ableitung */
  nabenlaenge: number;
  D: number;
  a0Rel: number;
  /** Drehmoment aus dem Entwurf oder eigene Eingabe */
  lastQuelle: 'entwurf' | 'eigen';
  Mtnenn: number;
  KA: number;
  /** Faktor Spitzenmoment / (KA · Nennmoment) bei eigener Eingabe */
  stossfaktor: number;
  wechselnd: boolean;
  /** minimales Reibschlussmoment einer Übermaßpassung in Nm */
  MtRmin: number;
  NW: number;
  NL: number;
  /** Wellenwerkstoff aus den Wellendaten; nur fS wird hier gewählt */
  fSWelle: number;
  nabe: PfWerkstoffEingabe;
  feder: PfWerkstoffEingabe;
}

/** Passfeder-Element der Gestaltung mit Lage */
export interface PassfederElement {
  id: string;
  name: string;
  d: number;
  l: number;
  anzahl: 1 | 2;
  x0: number;
  x1: number;
  /** Länge des Abschnitts (Vorschlag für die Nabenlänge) */
  abschnittL: number;
}

export function passfederElemente(p: Projekt): PassfederElement[] {
  const g = p.gestaltung;
  if (!g) return [];
  const out: PassfederElement[] = [];
  for (const s of kontur(g.abschnitte)) {
    const a = s.abschnitt;
    a.elemente.forEach((e, j) => {
      if (e.kind !== 'passfeder') return;
      out.push({ id: `${a.id}:passfeder:${j}`, name: `${a.name}: Passfeder`, d: a.d, l: e.laenge, anzahl: e.anzahl, x0: s.x0 + e.xRel, x1: s.x0 + e.xRel + e.laenge, abschnittL: a.l });
    });
  }
  return out;
}

export function neueVerbindung(p: Projekt, el?: PassfederElement): PassfederVerbindung {
  const d = el?.d ?? 40;
  return {
    id: el?.id ?? uid(),
    quelle: el ? 'gestaltung' : 'eigen',
    name: el?.name ?? 'Passfeder',
    d,
    l: el?.l ?? 50,
    anzahl: el?.anzahl ?? 1,
    form: 'A',
    s1: 0,
    s2: 0,
    nabenlaenge: el ? el.abschnittL : 0,
    D: Math.round(d * 1.8),
    a0Rel: 0.5,
    lastQuelle: p.entwurf && el ? 'entwurf' : 'eigen',
    Mtnenn: 0,
    KA: 1,
    stossfaktor: 1,
    wechselnd: false,
    MtRmin: 0,
    NW: 1e7,
    NL: 1e8,
    fSWelle: 1.3,
    nabe: { gruppe: 'verguetungsstahl', name: 'C45', R: 430, fS: 1.5 },
    feder: { gruppe: 'blankstahl', name: 'C45+C', R: 430, fS: 1.1 },
  };
}

/** alle Verbindungen: Passfedern der Gestaltung (gespeichert oder mit Vorgaben) und eigene */
export function verbindungen(p: Projekt): { v: PassfederVerbindung; el?: PassfederElement; gespeichert: boolean }[] {
  const gespeichert = p.verbindungen ?? [];
  const els = passfederElemente(p);
  const ausGestaltung = els.map((el) => {
    const v = gespeichert.find((x) => x.id === el.id);
    return { v: v ?? neueVerbindung(p, el), el, gespeichert: !!v };
  });
  const eigene = gespeichert.filter((v) => v.quelle === 'eigen').map((v) => ({ v, el: undefined, gespeichert: true }));
  return [...ausGestaltung, ...eigene];
}

/** Drehmoment, das die Nabe über die Passfeder einleitet, aus dem Entwurf (Nennwert in Nm) */
export function entwurfsMoment(p: Projekt, el: PassfederElement): { T: number; wechselnd: boolean; KA: number; stossfaktor: number; quelle: string } | undefined {
  const e = p.entwurf;
  if (!e) return undefined;
  const tol = 1e-6;
  const lasten = e.lasten.filter((l) => (l.art === 'zahnrad' || l.art === 'moment') && l.x >= el.x0 - tol && l.x <= el.x1 + tol);
  if (lasten.length) {
    return {
      T: lasten.reduce((s, l) => s + Math.abs((l as { T: number }).T), 0),
      wechselnd: lasten.some((l) => l.zeit === 'wechselnd'),
      KA: e.KA,
      stossfaktor: e.stossfaktor,
      quelle: lasten.map((l) => l.name).join(', '),
    };
  }
  // ohne Last im Passfederbereich: größtes Torsionsmoment der Welle im Bereich
  const { ergebnis } = loeseEntwurf(e);
  if (!ergebnis) return undefined;
  const T = Math.max(...[el.x0, (el.x0 + el.x1) / 2, el.x1].map((x) => Math.max(Math.abs(ergebnis.spitze.amStelle(x).T), Math.abs(ergebnis.minus.amStelle(x).T))));
  const wechselnd = Math.sign(ergebnis.spitze.amStelle((el.x0 + el.x1) / 2).T) * Math.sign(ergebnis.minus.amStelle((el.x0 + el.x1) / 2).T) < 0;
  return { T, wechselnd, KA: e.KA, stossfaktor: e.stossfaktor, quelle: 'Torsionsmoment der Welle im Passfederbereich' };
}

const GRUPPE_WELLE: Record<string, PassfederWerkstoffGruppe> = {
  baustahl: 'baustahl',
  verguetungsstahl: 'verguetungsstahl',
  einsatzstahl: 'einsatzstahl',
  'einsatzstahl-crnimo': 'einsatzstahl',
  nitrierstahl: 'verguetungsstahl',
};

export interface VerbindungsErgebnis {
  eingabe?: PassfederEingabe;
  r?: PassfederErgebnis;
  fehler?: string;
  /** Herkunft des Moments */
  momentQuelle?: string;
}

/** Rechnet eine Verbindung */
export function rechneVerbindung(p: Projekt, v: PassfederVerbindung, el?: PassfederElement): VerbindungsErgebnis {
  const d = el?.d ?? v.d;
  const l = el?.l ?? v.l;
  const anzahl = el?.anzahl ?? v.anzahl;
  const m = passfederFuer(d);
  if (!m) return { fehler: `Für d = ${d} mm gibt es keine Passfeder nach DIN 6885-1 (6 bis 500 mm).` };
  let Mtnenn = v.Mtnenn;
  let KA = v.KA;
  let stoss = v.stossfaktor;
  let wechselnd = v.wechselnd;
  let momentQuelle: string | undefined;
  if (v.lastQuelle === 'entwurf' && el) {
    const em = entwurfsMoment(p, el);
    if (!em) return { fehler: 'Der Entwurf ist unvollständig.' };
    ({ T: Mtnenn, KA, stossfaktor: stoss, wechselnd } = em);
    momentQuelle = em.quelle;
  }
  if (!(Mtnenn > 0)) return { fehler: 'Das Drehmoment fehlt.', momentQuelle };
  if (!(l > m.b)) return { fehler: 'Die Passfeder ist kürzer als ihre Breite.' };
  const w = werkstoff(p);
  const gW = GRUPPE_WELLE[w.group] ?? 'verguetungsstahl';
  const fHW = stuetzfaktoren('welle', gW)?.fH ?? 1;
  const pf = (x: PfWerkstoffEingabe, teil: 'nabe' | 'feder') => ({
    name: x.name,
    R: x.R,
    sproede: x.gruppe === 'gjl',
    fS: x.fS,
    fH: stuetzfaktoren(teil, x.gruppe)?.fH ?? 1,
  });
  const Mtmax = stoss * KA * Mtnenn;
  const eingabe: PassfederEingabe = {
    d,
    b: m.b,
    h: m.h,
    t1: m.t1,
    r: (m.r1[0] + m.r1[1]) / 2,
    s1: v.s1,
    s2: v.s2,
    l,
    form: v.form,
    anzahl,
    nabenlaenge: v.nabenlaenge,
    D: v.D,
    a0Rel: v.a0Rel,
    Mtnenn,
    KA,
    Mtmax,
    MtmaxRueck: wechselnd ? Mtmax : 0,
    MtRmin: v.MtRmin,
    NW: v.NW,
    NL: v.NL,
    welle: { name: w.name, R: w.sigmaS, sproede: false, fS: v.fSWelle, fH: fHW },
    nabe: pf(v.nabe, 'nabe'),
    feder: pf(v.feder, 'feder'),
  };
  if (!(v.D > d)) return { fehler: 'Der Nabenaußendurchmesser muss größer als d sein.', momentQuelle };
  return { eingabe, r: passfeder(eingabe), momentQuelle };
}

export function verbindungenAnlegen(): Partial<Projekt> {
  return { verbindungen: [] };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migriereVerbindungen(raw: any, p: Projekt): PassfederVerbindung[] {
  if (!Array.isArray(raw)) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return raw.map((v: any) => {
    const b = neueVerbindung(p);
    return { ...b, ...v, nabe: { ...b.nabe, ...v?.nabe }, feder: { ...b.feder, ...v?.feder } };
  });
}

/** Übersicht aller Verbindungen für die Modulkarte */
export function verbindungenStatus(p: Projekt): { n: number; offen: number; ok: boolean; Smin: number } {
  const liste = verbindungen(p);
  let offen = 0;
  let ok = true;
  let Smin = Infinity;
  for (const { v, el } of liste) {
    const { r } = rechneVerbindung(p, v, el);
    if (!r) {
      offen++;
      continue;
    }
    ok &&= r.ok;
    for (const t of [r.welle, r.nabe, r.feder]) Smin = Math.min(Smin, t.SFeq, t.SFmax);
  }
  return { n: liste.length, offen, ok, Smin };
}
