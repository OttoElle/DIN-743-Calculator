/**
 * Modul Verbindungen: Passfederverbindungen nach DIN 6892. Die Passfedern kommen aus der Gestaltung (Element „Passfeder“)
 * oder werden selbst angelegt; die Drehmomente kommen aus dem Entwurf oder werden selbst eingegeben.
 */
import {
  kontur,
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

export interface PfWerkstoffEingabe {
  gruppe: PassfederWerkstoffGruppe;
  name: string;
  /** Re bzw. Rp0,2 (duktil) oder Rm (Gusseisen mit Lamellengraphit) in N/mm² */
  R: number;
  fS: number;
}

/** gespeicherte Eingaben einer Passfederverbindung */
export interface PassfederVerbindung {
  id: string;
  name: string;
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

export function neueVerbindung(p: Projekt, el?: PassfederElement, last?: EntwurfLast): PassfederVerbindung {
  const x = last?.x ?? (el ? (el.x0 + el.x1) / 2 : undefined);
  const sitz = x !== undefined && !el ? abschnittBei(p.gestaltung, x) : undefined;
  const ds = x !== undefined && !el && !sitz ? dStrichFunktion(p) : undefined;
  const d = el?.d ?? sitz?.d ?? (ds ? Math.max(10, Math.ceil(ds(x!) / 5) * 5) : 40);
  return {
    id: uid(),
    name: last ? `Nabe ${last.name}` : (el?.name ?? 'Passfeder'),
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
  };
}

/** Neue Verbindung an einer Last des Entwurfs, mit der kleinsten ausreichenden Normlänge */
export function verbindungAnLast(p: Projekt, last: EntwurfLast): PassfederVerbindung {
  // steht an der Last schon eine Passfeder in der Gestaltung, wird sie verknüpft
  const el = passfederAnLast(p, last);
  if (el) return neueVerbindung(p, el, last);
  const v = neueVerbindung(p, undefined, last);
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
  const els = passfederElemente(p);
  return (p.verbindungen ?? []).map((v) => ({ v, el: v.elementId ? els.find((e) => e.id === v.elementId) : undefined }));
}

/** Passfedern der Gestaltung, die noch zu keiner Verbindung gehören */
export function freiePassfedern(p: Projekt): PassfederElement[] {
  const belegt = new Set((p.verbindungen ?? []).map((v) => v.elementId));
  return passfederElemente(p).filter((e) => !belegt.has(e.id));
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
  if (v.lastQuelle === 'entwurf' && (el || v.lastId)) {
    const em = entwurfsMoment(p, el, v.lastId);
    if (!em) return { fehler: v.lastId && !momentLasten(p).some((l) => l.id === v.lastId) ? 'Die Last im Entwurf gibt es nicht mehr.' : 'Der Entwurf ist unvollständig.' };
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
    // Stand vom 2026-12-01: Kennung = Element der Gestaltung
    const alt = v?.quelle === 'gestaltung' ? { id: uid(), elementId: v.id } : {};
    const { quelle: _q, ...rest } = v ?? {};
    void _q;
    return { ...b, lastQuelle: 'eigen', ...rest, ...alt, nabe: { ...b.nabe, ...v?.nabe }, feder: { ...b.feder, ...v?.feder } };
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

/** Kleinste Normlänge nach DIN 6885-1, mit der alle Nachweise erfüllt sind (Verbindung ohne Verknüpfung) */
export function erforderlicheLaenge(p: Projekt, v: PassfederVerbindung, el?: PassfederElement): number | undefined {
  const d = el?.d ?? v.d;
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

/**
 * Überträgt die Passfeder in den Nabensitz der Gestaltung an der Lage der Last (oder ändert das verknüpfte Element)
 * und verknüpft die Verbindung damit.
 */
export function inGestaltung(p: Projekt, v: PassfederVerbindung): { patch?: Partial<Projekt>; fehler?: string; text?: string } {
  const g = p.gestaltung;
  if (!g) return { fehler: 'Es gibt noch keine Gestaltung.' };
  const els = passfederElemente(p);
  const el = v.elementId ? els.find((e) => e.id === v.elementId) : undefined;
  let abschnittId: string;
  let j: number;
  if (el) {
    [abschnittId] = el.id.split(':passfeder:');
    j = Number(el.id.split(':passfeder:')[1]);
  } else {
    const last = momentLasten(p).find((l) => l.id === v.lastId);
    if (!last) return { fehler: 'Die Verbindung hat keine Lage. Sie wird an einer Last des Entwurfs angelegt.' };
    const a = abschnittBei(g, last.x);
    if (!a) return { fehler: `An der Stelle x = ${last.x} mm hat die Gestaltung keinen Abschnitt.` };
    abschnittId = a.id;
    j = a.elemente.findIndex((e) => e.kind === 'passfeder');
    if (j >= 0 && els.find((e) => e.id === `${a.id}:passfeder:${j}`) && (p.verbindungen ?? []).some((x) => x.elementId === `${a.id}:passfeder:${j}` && x.id !== v.id))
      return { fehler: `Die Passfeder in „${a.name}“ gehört schon zu einer anderen Verbindung.` };
  }
  const a = g.abschnitte.find((x) => x.id === abschnittId)!;
  const laenge = Math.min(v.l, a.l);
  const elemente = [...a.elemente];
  if (j >= 0 && elemente[j]?.kind === 'passfeder') {
    const alt = elemente[j] as Extract<(typeof elemente)[number], { kind: 'passfeder' }>;
    elemente[j] = { ...alt, laenge, anzahl: v.anzahl, xRel: Math.max(0, Math.min(alt.xRel, a.l - laenge)) };
  } else {
    elemente.push({ kind: 'passfeder', anzahl: v.anzahl, xRel: Math.max(0, (a.l - laenge) / 2), laenge });
    j = elemente.length - 1;
  }
  const elementId = `${a.id}:passfeder:${j}`;
  const gestaltung = { ...g, abschnitte: g.abschnitte.map((x) => (x.id === a.id ? { ...x, elemente } : x)) };
  const neu: PassfederVerbindung = { ...v, elementId, d: a.d, l: laenge, nabenlaenge: v.nabenlaenge > 0 ? v.nabenlaenge : a.l };
  const verbindungen = (p.verbindungen ?? []).map((x) => (x.id === v.id ? neu : x));
  const text = `${a.name}: Passfeder ${laenge} mm${laenge < v.l ? ` (gekürzt auf die Abschnittslänge ${a.l} mm)` : ''}`;
  return { patch: { gestaltung, verbindungen }, text };
}

/** Verknüpft Verbindungen an Lasten mit den Passfedern einer neu vorgeschlagenen Gestaltung */
export function verknuepfeMitGestaltung(p: Projekt): PassfederVerbindung[] | undefined {
  if (!p.verbindungen || !p.gestaltung) return p.verbindungen;
  const els = passfederElemente(p);
  return p.verbindungen.map((v) => {
    const last = momentLasten(p).find((l) => l.id === v.lastId);
    if (!last) return { ...v, elementId: undefined };
    const el = els.find((e) => last.x >= e.x0 - 1e-6 && last.x <= e.x1 + 1e-6) ?? els.find((e) => {
      const a = abschnittBei(p.gestaltung, last.x);
      return a && e.id.startsWith(`${a.id}:`);
    });
    return el ? { ...v, elementId: el.id, d: el.d, l: el.l, anzahl: el.anzahl } : { ...v, elementId: undefined };
  });
}
