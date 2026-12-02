/**
 * Modul Verbindungen: Welle-Nabe-Verbindungen (Passfeder nach DIN 6892, Pressverband nach DIN 7190-1, Profilwelle).
 * Eine Verbindung sitzt an einer Last des Entwurfs oder ist mit einem Element der Gestaltung verknüpft; die Drehmomente
 * kommen aus dem Entwurf oder werden selbst eingegeben.
 */
import {
  bohrungH,
  keilwelleFuer,
  kontur,
  passung,
  pressverband,
  profilwelle,
  PV_WERKSTOFFE,
  wellenfeld,
  feldZerlegen,
  zahnwelle,
  type Element,
  type Fuegeart,
  type PressverbandEingabe,
  type PressverbandErgebnis,
  type ProfilArt,
  type ProfilEingabe,
  type ProfilErgebnis,
  PASSFEDER_LAENGEN,
  passfeder,
  passfederFuer,
  stuetzfaktoren,
  type PassfederEingabe,
  type PassfederErgebnis,
  type PassfederForm,
  type PassfederWerkstoffGruppe,
} from '../core';
import { dStrichFunktion, loeseEntwurf, uid, werkstoff, type EntwurfLast, type Gestaltung, type Projekt } from './model';
import { eintraege, type Standardwerte } from './standard';

export interface PfWerkstoffEingabe {
  gruppe: PassfederWerkstoffGruppe;
  name: string;
  /** Re bzw. Rp0,2 (duktil) oder Rm (Gusseisen mit Lamellengraphit) in N/mm² */
  R: number;
  fS: number;
}

export type VerbindungsArt = 'passfeder' | 'pressverband' | 'profil';
export const ART_NAME: Record<VerbindungsArt, string> = { passfeder: 'Passfeder', pressverband: 'Pressverband', profil: 'Profilwelle' };
/** Element der Gestaltung je Verbindungsart */
const ART_KIND: Record<VerbindungsArt, 'passfeder' | 'pressverband' | 'keilwelle'> = { passfeder: 'passfeder', pressverband: 'pressverband', profil: 'keilwelle' };

/** Eingaben eines Pressverbands (Geometrie d, l, D der Verbindung) */
export interface PvDaten {
  /** Passung nach ISO 286 (Einheitsbohrung) oder eigene Übermaße */
  passung: 'iso' | 'eigen';
  bohrungGrad: number;
  wellenfeld: string;
  /** eigene Übermaße in µm */
  Ug: number;
  Uk: number;
  RzA: number;
  RzI: number;
  /** Bohrung der Welle (0 = Vollwelle) */
  DiI: number;
  /** Nabenwerkstoff: Art nach DIN 7190-1, Tabelle 7, Name und ReL bzw. Rp0,2 (spröde: Rm) */
  nabeArt: string;
  nabeName: string;
  nabeRe: number;
  SPA: number;
  SPI: number;
  plastisch: boolean;
  nu: number;
  Sr: number;
  /** zusätzliche Axialkraft in N */
  Fax: number;
  fuegeart: Fuegeart;
  tI: number;
  tAzul: number;
  nuLoes: number;
}

/** Eingaben einer Profilwelle; die Nabe nutzt den Nabenwerkstoff der Verbindung */
export interface PwDaten {
  profil: ProfilArt;
  reihe: 'leicht' | 'mittel';
  m: number;
  /** Zähnezahl; 0 = nach DIN 5480 aus dB und m */
  z: number;
  /** Sicherheit für die zulässige Pressung pzul = R/S */
  S: number;
}

/** gespeicherte Eingaben einer Welle-Nabe-Verbindung */
export interface PassfederVerbindung {
  id: string;
  name: string;
  art: VerbindungsArt;
  /** Last des Entwurfs, an der die Nabe sitzt (Lage und Drehmoment) */
  lastId?: string;
  /** verknüpftes Passfeder-Element der Gestaltung (Abschnitt:passfeder:Index); dann gelten dessen Maße */
  elementId?: string;
  /** Maße der Verbindung; bei Verknüpfung mit der Gestaltung deren letzter Stand */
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
  pv: PvDaten;
  pw: PwDaten;
}
export type Verbindung = PassfederVerbindung;

/** Element einer Welle-Nabe-Verbindung in der Gestaltung (Passfeder, Pressverband, Profilwelle) mit Lage */
export interface PassfederElement {
  id: string;
  kind: 'passfeder' | 'pressverband' | 'keilwelle';
  profil?: 'keilwelle' | 'kerbzahnwelle' | 'zahnwelle';
  name: string;
  d: number;
  l: number;
  anzahl: 1 | 2;
  x0: number;
  x1: number;
  /** Länge des Abschnitts (Vorschlag für die Nabenlänge) */
  abschnittL: number;
}

const KIND_NAME = { passfeder: 'Passfeder', pressverband: 'Pressverband', keilwelle: 'Profilwelle' };

/** Elemente der Gestaltung, die eine Welle-Nabe-Verbindung bilden */
export function wnvElemente(p: Projekt): PassfederElement[] {
  const g = p.gestaltung;
  if (!g) return [];
  const out: PassfederElement[] = [];
  for (const s of kontur(g.abschnitte)) {
    const a = s.abschnitt;
    a.elemente.forEach((e, j) => {
      if (e.kind !== 'passfeder' && e.kind !== 'pressverband' && e.kind !== 'keilwelle') return;
      out.push({
        id: `${a.id}:${e.kind}:${j}`,
        kind: e.kind,
        profil: e.kind === 'keilwelle' ? e.profil : undefined,
        name: `${a.name}: ${KIND_NAME[e.kind]}`,
        d: a.d,
        l: e.laenge,
        anzahl: e.kind === 'passfeder' ? e.anzahl : 1,
        x0: s.x0 + e.xRel,
        x1: s.x0 + e.xRel + e.laenge,
        abschnittL: a.l,
      });
    });
  }
  return out;
}
export const passfederElemente = wnvElemente;

const artVonElement = (el: PassfederElement): VerbindungsArt => (el.kind === 'passfeder' ? 'passfeder' : el.kind === 'pressverband' ? 'pressverband' : 'profil');

export function neueVerbindung(p: Projekt, el?: PassfederElement, last?: EntwurfLast, art?: VerbindungsArt): PassfederVerbindung {
  const x = last?.x ?? (el ? (el.x0 + el.x1) / 2 : undefined);
  const sitz = x !== undefined && !el ? abschnittBei(p.gestaltung, x) : undefined;
  const ds = x !== undefined && !el && !sitz ? dStrichFunktion(p) : undefined;
  const d = el?.d ?? sitz?.d ?? (ds ? Math.max(10, Math.ceil(ds(x!) / 5) * 5) : 40);
  return {
    id: uid(),
    name: last ? `Nabe ${last.name}` : (el?.name ?? 'Verbindung'),
    art: el ? artVonElement(el) : (art ?? 'passfeder'),
    lastId: last?.id ?? (el ? lastImBereich(p, el)?.id : undefined),
    elementId: el?.id,
    d,
    l: el?.l ?? 50,
    anzahl: el?.anzahl ?? 1,
    form: 'A',
    s1: 0,
    s2: 0,
    nabenlaenge: el ? el.abschnittL : 0,
    D: Math.round(d * 1.8),
    a0Rel: 0.5,
    lastQuelle: p.entwurf && (last || el) ? 'entwurf' : 'eigen',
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
    pv: {
      passung: 'iso',
      bohrungGrad: 7,
      wellenfeld: 's6',
      Ug: 0,
      Uk: 0,
      RzA: 6.3,
      RzI: 4,
      DiI: 0,
      nabeArt: 'stahl',
      nabeName: 'C45',
      nabeRe: 430,
      SPA: 1.1,
      SPI: 1.1,
      plastisch: false,
      nu: 0.14,
      Sr: 1.5,
      Fax: 0,
      fuegeart: 'quer',
      tI: 20,
      tAzul: 300,
      nuLoes: 0.14,
    },
    pw: { profil: el?.profil === 'keilwelle' ? 'keilwelle' : 'zahnwelle', reihe: 'mittel', m: 2, z: 0, S: 1.3 },
  };
}

/** Vorbelegte Werte einer neuen Verbindung, die als Standardwerte gekennzeichnet werden */
const V_STANDARD_PFADE = ['D', 'a0Rel', 'NL', 'fSWelle', 'nabe.R', 'nabe.fS', 'feder.R', 'feder.fS', 'pv.RzA', 'pv.RzI', 'pv.SPA', 'pv.SPI', 'pv.nu', 'pv.Sr', 'pv.tAzul', 'pv.nabeRe', 'pw.S'];

export function verbindungStandard(v: PassfederVerbindung): Standardwerte {
  return eintraege(v, V_STANDARD_PFADE, undefined, `verbindungen#${v.id}.`);
}

/** Neue Verbindung an einer Last des Entwurfs, mit der kleinsten ausreichenden Normlänge */
export function verbindungAnLast(p: Projekt, last: EntwurfLast, art: VerbindungsArt = 'passfeder'): PassfederVerbindung {
  // steht an der Last schon ein passendes Element in der Gestaltung, wird es verknüpft
  const el = passfederAnLast(p, last);
  if (el) return neueVerbindung(p, el, last);
  const v = neueVerbindung(p, undefined, last, art);
  const l = erforderlicheLaenge(p, v);
  return l ? { ...v, l } : { ...v, l: Math.round(v.d * 1.2) };
}

/** Verbindung zu einer Passfeder der Gestaltung */
export function verbindungAusElement(p: Projekt, el: PassfederElement): PassfederVerbindung {
  return neueVerbindung(p, el);
}

/** Lasten des Entwurfs, die ein Drehmoment über eine Nabe einleiten */
export function momentLasten(p: Projekt): EntwurfLast[] {
  return (p.entwurf?.lasten ?? []).filter((l) => (l.art === 'zahnrad' || l.art === 'moment') && l.T !== 0);
}

function lastImBereich(p: Projekt, el: PassfederElement): EntwurfLast | undefined {
  return momentLasten(p).find((l) => l.x >= el.x0 - 1e-6 && l.x <= el.x1 + 1e-6);
}

function abschnittBei(g: Gestaltung | undefined, x: number) {
  if (!g) return undefined;
  const stuecke = kontur(g.abschnitte).filter((s) => x >= s.x0 - 1e-6 && x <= s.x1 + 1e-6);
  const s = stuecke.find((s) => s.abschnitt.art === 'nabensitz') ?? stuecke[0];
  return s ? { ...s.abschnitt, x0: s.x0, x1: s.x1 } : undefined;
}

/** gespeicherte Verbindungen mit dem verknüpften Gestaltungselement (falls vorhanden) */
export function verbindungen(p: Projekt): { v: PassfederVerbindung; el?: PassfederElement }[] {
  const els = wnvElemente(p);
  return (p.verbindungen ?? []).map((v) => ({ v, el: v.elementId ? els.find((e) => e.id === v.elementId && artVonElement(e) === v.art) : undefined }));
}

/** Passfedern der Gestaltung, die noch zu keiner Verbindung gehören */
export function freiePassfedern(p: Projekt): PassfederElement[] {
  const belegt = new Set((p.verbindungen ?? []).map((v) => v.elementId));
  return wnvElemente(p).filter((e) => !belegt.has(e.id));
}

/** freie Passfeder der Gestaltung an der Lage einer Last */
export function passfederAnLast(p: Projekt, last: EntwurfLast): PassfederElement | undefined {
  return freiePassfedern(p).find((e) => last.x >= e.x0 - 1e-6 && last.x <= e.x1 + 1e-6);
}

/** Lasten mit Drehmoment, an denen noch keine Verbindung sitzt */
export function freieLasten(p: Projekt): EntwurfLast[] {
  const belegt = new Set((p.verbindungen ?? []).map((v) => v.lastId));
  return momentLasten(p).filter((l) => !belegt.has(l.id));
}

/** Drehmoment, das die Nabe über die Passfeder einleitet, aus dem Entwurf (Nennwert in Nm) */
export function entwurfsMoment(p: Projekt, el: PassfederElement | undefined, lastId?: string): { T: number; wechselnd: boolean; KA: number; stossfaktor: number; quelle: string } | undefined {
  const e = p.entwurf;
  if (!e) return undefined;
  const tol = 1e-6;
  const lasten = lastId
    ? e.lasten.filter((l) => l.id === lastId && (l.art === 'zahnrad' || l.art === 'moment'))
    : el
      ? e.lasten.filter((l) => (l.art === 'zahnrad' || l.art === 'moment') && l.x >= el.x0 - tol && l.x <= el.x1 + tol)
      : [];
  if (!lasten.length && !el) return undefined;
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
  if (!ergebnis || !el) return undefined;
  const T = Math.max(...[el.x0, (el.x0 + el.x1) / 2, el.x1].map((x) => Math.max(Math.abs(ergebnis.spitze.amStelle(x).T), Math.abs(ergebnis.minus.amStelle(x).T))));
  const wechselnd = Math.sign(ergebnis.spitze.amStelle((el.x0 + el.x1) / 2).T) * Math.sign(ergebnis.minus.amStelle((el.x0 + el.x1) / 2).T) < 0;
  return { T, wechselnd, KA: e.KA, stossfaktor: e.stossfaktor, quelle: 'Torsionsmoment der Welle im Bereich der Verbindung' };
}

const GRUPPE_WELLE: Record<string, PassfederWerkstoffGruppe> = {
  baustahl: 'baustahl',
  verguetungsstahl: 'verguetungsstahl',
  einsatzstahl: 'einsatzstahl',
  'einsatzstahl-crnimo': 'einsatzstahl',
  nitrierstahl: 'verguetungsstahl',
};

export interface VerbindungsErgebnis {
  /** Passfeder */
  eingabe?: PassfederEingabe;
  r?: PassfederErgebnis;
  /** Pressverband */
  pv?: { eingabe: PressverbandEingabe; r: PressverbandErgebnis; passung?: string };
  /** Profilwelle */
  pw?: { eingabe: ProfilEingabe; r: ProfilErgebnis; bezeichnung: string };
  fehler?: string;
  /** Herkunft des Moments */
  momentQuelle?: string;
  /** Nachweis erfüllt; kleinste Sicherheit bezogen auf ihren Sollwert (≥ 1 erfüllt) */
  ok?: boolean;
  auslastung?: number;
}

interface Moment {
  Mtnenn: number;
  KA: number;
  stoss: number;
  wechselnd: boolean;
  momentQuelle?: string;
}

function momentVon(p: Projekt, v: PassfederVerbindung, el?: PassfederElement): Moment | { fehler: string; momentQuelle?: string } {
  let m: Moment = { Mtnenn: v.Mtnenn, KA: v.KA, stoss: v.stossfaktor, wechselnd: v.wechselnd };
  if (v.lastQuelle === 'entwurf' && (el || v.lastId)) {
    const em = entwurfsMoment(p, el, v.lastId);
    if (!em) return { fehler: v.lastId && !momentLasten(p).some((l) => l.id === v.lastId) ? 'Die Last im Entwurf gibt es nicht mehr.' : 'Der Entwurf ist unvollständig.' };
    m = { Mtnenn: em.T, KA: em.KA, stoss: em.stossfaktor, wechselnd: em.wechselnd, momentQuelle: em.quelle };
  }
  if (!(m.Mtnenn > 0)) return { fehler: 'Das Drehmoment fehlt.', momentQuelle: m.momentQuelle };
  return m;
}

/** Rechnet eine Verbindung */
export function rechneVerbindung(p: Projekt, v: PassfederVerbindung, el?: PassfederElement): VerbindungsErgebnis {
  const mo = momentVon(p, v, el);
  if ('fehler' in mo) return mo;
  if (v.art === 'pressverband') return rechnePressverband(p, v, el, mo);
  if (v.art === 'profil') return rechneProfil(p, v, el, mo);
  return rechnePassfeder(p, v, el, mo);
}

function rechnePassfeder(p: Projekt, v: PassfederVerbindung, el: PassfederElement | undefined, mo: Moment): VerbindungsErgebnis {
  const d = el?.d ?? v.d;
  const l = el?.l ?? v.l;
  const anzahl = el?.anzahl ?? v.anzahl;
  const m = passfederFuer(d);
  const { momentQuelle, Mtnenn, KA } = mo;
  if (!m) return { fehler: `Für d = ${d} mm gibt es keine Passfeder nach DIN 6885-1 (6 bis 500 mm).`, momentQuelle };
  if (!(l > m.b)) return { fehler: 'Die Passfeder ist kürzer als ihre Breite.', momentQuelle };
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
  const Mtmax = mo.stoss * KA * Mtnenn;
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
    MtmaxRueck: mo.wechselnd ? Mtmax : 0,
    MtRmin: v.MtRmin,
    NW: v.NW,
    NL: v.NL,
    welle: { name: w.name, R: w.sigmaS, sproede: false, fS: v.fSWelle, fH: fHW },
    nabe: pf(v.nabe, 'nabe'),
    feder: pf(v.feder, 'feder'),
  };
  if (!(v.D > d)) return { fehler: 'Der Nabenaußendurchmesser muss größer als d sein.', momentQuelle };
  const r = passfeder(eingabe);
  const S = Math.min(...[r.welle, r.nabe, r.feder].flatMap((t) => [t.SFeq, t.SFmax]));
  return { eingabe, r, momentQuelle, ok: r.ok, auslastung: 1 / S };
}

/** Übermaße der Passung in µm */
export function pvUebermass(pv: PvDaten, d: number): { Ug: number; Uk: number; text?: string } | undefined {
  if (pv.passung === 'eigen') return { Ug: pv.Ug, Uk: pv.Uk };
  const f = feldZerlegen(pv.wellenfeld);
  const b = bohrungH(pv.bohrungGrad, d);
  const w = f ? wellenfeld(f.abmass, f.grad, d) : undefined;
  if (!b || !w) return undefined;
  return { ...passung(b, w), text: `H${pv.bohrungGrad}/${pv.wellenfeld}` };
}

function rechnePressverband(p: Projekt, v: PassfederVerbindung, el: PassfederElement | undefined, mo: Moment): VerbindungsErgebnis {
  const d = el?.d ?? v.d;
  const l = el?.l ?? v.l;
  const pv = v.pv;
  const { momentQuelle } = mo;
  const U = pvUebermass(pv, d);
  if (!U) return { fehler: `Die Passung H${pv.bohrungGrad}/${pv.wellenfeld} gibt es für d = ${d} mm nicht (ISO 286-1, bis 500 mm).`, momentQuelle };
  if (!(v.D > d)) return { fehler: 'Der Nabenaußendurchmesser muss größer als d sein.', momentQuelle };
  if (!(l > 0)) return { fehler: 'Die Fugenlänge fehlt.', momentQuelle };
  if (!(pv.DiI < d)) return { fehler: 'Die Wellenbohrung muss kleiner als d sein.', momentQuelle };
  const w = werkstoff(p);
  const nabeArt = PV_WERKSTOFFE[pv.nabeArt] ?? PV_WERKSTOFFE.stahl;
  const T = mo.KA * mo.Mtnenn;
  const eingabe: PressverbandEingabe = {
    DF: d,
    lF: l,
    DaA: v.D,
    DiI: pv.DiI,
    Ug: U.Ug,
    Uk: U.Uk,
    RzA: pv.RzA,
    RzI: pv.RzI,
    nabe: { ...nabeArt, name: pv.nabeName, Re: pv.nabeRe },
    welle: { ...PV_WERKSTOFFE.stahl, name: w.name, Re: w.sigmaS },
    SPA: pv.SPA,
    SPI: pv.SPI,
    plastisch: pv.plastisch,
    nu: pv.nu,
    Sr: pv.Sr,
    Teq: T,
    Tmax: mo.stoss * T,
    Fax: pv.Fax,
    fuegeart: pv.fuegeart,
    tR: 20,
    tI: pv.tI,
    tAzul: pv.tAzul,
    nuLoes: pv.nuLoes,
    n: p.drehzahl ?? 0,
  };
  const r = pressverband(eingabe);
  const ausl = Math.max(pv.Sr / r.SrEq, 1 / r.SrMax, r.max.zustand === 'elastisch' ? r.max.p / Math.min(r.pzulA, r.pzulI) : r.okFestigkeit ? 1 : 2);
  return { pv: { eingabe, r, passung: U.text }, momentQuelle, ok: r.ok, auslastung: ausl };
}

function rechneProfil(p: Projekt, v: PassfederVerbindung, el: PassfederElement | undefined, mo: Moment): VerbindungsErgebnis {
  const d = el?.d ?? v.d;
  const l = el?.l ?? v.l;
  const pw = v.pw;
  const { momentQuelle } = mo;
  const w = werkstoff(p);
  const R = Math.min(w.sigmaS, v.nabe.R);
  const pzul = R / pw.S;
  const T = mo.KA * mo.Mtnenn;
  let eingabe: ProfilEingabe;
  let bezeichnung: string;
  if (pw.profil === 'keilwelle') {
    const k = keilwelleFuer(pw.reihe, d);
    if (!k) return { fehler: `Für d = ${d} mm gibt es keine Keilwelle der ${pw.reihe === 'leicht' ? 'leichten' : 'mittleren'} Reihe (DIN ISO 14).`, momentQuelle };
    eingabe = { art: 'keilwelle', n: k.n, d: k.d, D: k.D, m: 0, dB: 0, L: l, Teq: T, Tmax: mo.stoss * T, pzul };
    bezeichnung = `Keilwelle ISO 14 – ${k.n} × ${k.d} × ${k.D}`;
  } else {
    const z = zahnwelle(d, pw.m, pw.z || undefined);
    if (!(z.z >= 6)) return { fehler: 'Der Modul ist für diesen Durchmesser zu groß.', momentQuelle };
    eingabe = { art: 'zahnwelle', n: z.z, d: 0, D: 0, m: pw.m, dB: d, L: l, Teq: T, Tmax: mo.stoss * T, pzul };
    bezeichnung = `Zahnwelle DIN 5480 – W ${d} × ${String(pw.m).replace('.', ',')} × ${z.z}`;
  }
  if (!(l > 0)) return { fehler: 'Die Länge fehlt.', momentQuelle };
  const r = profilwelle(eingabe);
  return { pw: { eingabe, r, bezeichnung }, momentQuelle, ok: r.ok, auslastung: Math.max(1 / r.SEq, 1 / r.SMax) };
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
    // Stand vom 2026-12-01: Kennung = Element der Gestaltung
    const alt = v?.quelle === 'gestaltung' ? { id: uid(), elementId: v.id } : {};
    const { quelle: _q, ...rest } = v ?? {};
    void _q;
    return { ...b, lastQuelle: 'eigen', art: 'passfeder', ...rest, ...alt, nabe: { ...b.nabe, ...v?.nabe }, feder: { ...b.feder, ...v?.feder }, pv: { ...b.pv, ...v?.pv }, pw: { ...b.pw, ...v?.pw } };
  });
}

/** Übersicht aller Verbindungen für die Modulkarte; Smin ist die kleinste Sicherheit bezogen auf ihren Sollwert */
export function verbindungenStatus(p: Projekt): { n: number; offen: number; ok: boolean; Smin: number } {
  const liste = verbindungen(p);
  let offen = 0;
  let ok = true;
  let Smin = Infinity;
  for (const { v, el } of liste) {
    const e = rechneVerbindung(p, v, el);
    if (e.ok === undefined) {
      offen++;
      continue;
    }
    ok &&= e.ok;
    Smin = Math.min(Smin, 1 / e.auslastung!);
  }
  return { n: liste.length, offen, ok, Smin };
}

/** Kleinste Normlänge nach DIN 6885-1, mit der alle Nachweise erfüllt sind (Verbindung ohne Verknüpfung) */
export function erforderlicheLaenge(p: Projekt, v: PassfederVerbindung, el?: PassfederElement): number | undefined {
  const d = el?.d ?? v.d;
  if (v.art !== 'passfeder') {
    // Pressverband und Profilwelle: kleinste Länge in 5-mm-Schritten bis 2·d
    // Zahnwellen: gemeinsame Breite mindestens 0,6·dB (Roloff/Matek), sonst steigt die Flankenpressung stark an
    const l0 = v.art === 'profil' ? Math.max(5, Math.ceil((0.6 * d) / 5) * 5) : 5;
    for (let l = l0; l <= 2 * d + 1e-9; l += 5) {
      const e = rechneVerbindung(p, { ...v, d, l, elementId: undefined }, undefined);
      if (e.ok === undefined) return undefined;
      if (e.ok) return l;
      // beim Pressverband hängen nur Rutschen und Fügen von der Länge ab
      if (e.pv && !e.pv.r.okFestigkeit) return undefined;
    }
    return undefined;
  }
  const m = passfederFuer(d);
  if (!m) return undefined;
  // Diagramme für Kλ reichen bis ltr/d = 2
  const lMax = 2 * d + m.b;
  for (const l of PASSFEDER_LAENGEN) {
    if (l <= m.b) continue;
    if (l > lMax) break;
    const nabe = v.nabenlaenge > 0 ? Math.max(v.nabenlaenge, l) : 0;
    const e = rechneVerbindung(p, { ...v, d, l, nabenlaenge: nabe, elementId: undefined, anzahl: el?.anzahl ?? v.anzahl }, undefined);
    if (!e.r) return undefined;
    if (e.r.ok) return l;
  }
  return undefined;
}

/** Element der Gestaltung zur Verbindung */
function elementFuer(v: PassfederVerbindung, laenge: number, xRel: number, alt?: Element): Element {
  if (v.art === 'passfeder') return { kind: 'passfeder', anzahl: v.anzahl, xRel, laenge };
  if (v.art === 'pressverband') return { kind: 'pressverband', xRel, laenge };
  const k = v.pw.profil === 'keilwelle' ? keilwelleFuer(v.pw.reihe, v.d) : undefined;
  const df = v.pw.profil === 'keilwelle' ? (k?.d ?? v.d * 0.88) : zahnwelle(v.d, v.pw.m, v.pw.z || undefined).df1;
  const auslauf = alt?.kind === 'keilwelle' ? alt.auslauf : 0;
  return { kind: 'keilwelle', profil: v.pw.profil, xRel, laenge, df: Math.round(df * 100) / 100, auslauf };
}

/**
 * Überträgt die Verbindung in den Nabensitz der Gestaltung an der Lage der Last (oder ändert das verknüpfte Element)
 * und verknüpft sie damit.
 */
export function inGestaltung(p: Projekt, v: PassfederVerbindung): { patch?: Partial<Projekt>; fehler?: string; text?: string } {
  const g = p.gestaltung;
  if (!g) return { fehler: 'Es gibt noch keine Gestaltung.' };
  const kind = ART_KIND[v.art];
  const els = wnvElemente(p);
  const el = v.elementId ? els.find((e) => e.id === v.elementId && e.kind === kind) : undefined;
  let abschnittId: string;
  let j: number;
  if (el) {
    [abschnittId] = el.id.split(`:${kind}:`);
    j = Number(el.id.split(`:${kind}:`)[1]);
  } else {
    const last = momentLasten(p).find((l) => l.id === v.lastId);
    if (!last) return { fehler: 'Die Verbindung hat keine Lage. Sie wird an einer Last des Entwurfs angelegt.' };
    const a = abschnittBei(g, last.x);
    if (!a) return { fehler: `An der Stelle x = ${last.x} mm hat die Gestaltung keinen Abschnitt.` };
    abschnittId = a.id;
    j = a.elemente.findIndex((e) => e.kind === kind);
    if (j >= 0 && (p.verbindungen ?? []).some((x) => x.elementId === `${a.id}:${kind}:${j}` && x.id !== v.id))
      return { fehler: `${KIND_NAME[kind]} in „${a.name}“ gehört schon zu einer anderen Verbindung.` };
  }
  const a = g.abschnitte.find((x) => x.id === abschnittId)!;
  const laenge = Math.min(v.l, a.l);
  const elemente = [...a.elemente];
  if (j >= 0 && elemente[j]?.kind === kind) {
    const alt = elemente[j];
    const xRel = Math.max(0, Math.min((alt as { xRel: number }).xRel, a.l - laenge));
    elemente[j] = elementFuer(v, laenge, xRel, alt);
  } else {
    // Pressverband und Profil beginnen am Abschnittsrand, die Passfeder sitzt mittig
    elemente.push(elementFuer(v, laenge, v.art === 'passfeder' ? Math.max(0, (a.l - laenge) / 2) : 0));
    j = elemente.length - 1;
  }
  const elementId = `${a.id}:${kind}:${j}`;
  const gestaltung = { ...g, abschnitte: g.abschnitte.map((x) => (x.id === a.id ? { ...x, elemente } : x)) };
  const neu: PassfederVerbindung = { ...v, elementId, d: a.d, l: laenge, nabenlaenge: v.nabenlaenge > 0 ? v.nabenlaenge : a.l };
  const verbindungen = (p.verbindungen ?? []).map((x) => (x.id === v.id ? neu : x));
  const text = `${a.name}: ${ART_NAME[v.art]} ${laenge} mm${laenge < v.l ? ` (gekürzt auf die Abschnittslänge ${a.l} mm)` : ''}`;
  return { patch: { gestaltung, verbindungen }, text };
}

/** Verknüpft Verbindungen an Lasten mit den Passfedern einer neu vorgeschlagenen Gestaltung */
export function verknuepfeMitGestaltung(p: Projekt): PassfederVerbindung[] | undefined {
  if (!p.verbindungen || !p.gestaltung) return p.verbindungen;
  const alle = wnvElemente(p);
  return p.verbindungen.map((v) => {
    const last = momentLasten(p).find((l) => l.id === v.lastId);
    if (!last) return { ...v, elementId: undefined };
    const els = alle.filter((e) => e.kind === ART_KIND[v.art]);
    const el = els.find((e) => last.x >= e.x0 - 1e-6 && last.x <= e.x1 + 1e-6) ?? els.find((e) => {
      const a = abschnittBei(p.gestaltung, last.x);
      return a && e.id.startsWith(`${a.id}:`);
    });
    return el ? { ...v, elementId: el.id, d: el.d, l: el.l, anzahl: el.anzahl } : { ...v, elementId: undefined };
  });
}
