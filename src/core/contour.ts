/**
 * Gestaltung einer Welle: Abschnitte von links nach rechts, daraus Kontur und Kerbstellen.
 *
 * Längen in mm, x vom linken Wellenende. Die Kerbstellen werden in die Kerbformen des Rechenkerns übersetzt
 * (DIN 743-2), damit ein Querschnitt sie direkt nachweisen kann.
 */
import type { Notch } from './types';

export type AbschnittArt = 'zylinder' | 'lagersitz' | 'nabensitz' | 'dichtung' | 'wellenende' | 'gewinde';

/** Metrisches ISO-Außengewinde (DIN 13): Nenndurchmesser = Abschnittsdurchmesser */
export interface Gewinde {
  /** Steigung P in mm */
  P: number;
  /** Längsnut für ein Sicherungsblech (Wellenmutter mit Sicherungsblech, DIN 70952) */
  laengsnut: boolean;
}

/** Kerndurchmesser d3 = d − 1,22687·P (DIN 13) */
export const kerndurchmesser = (d: number, P: number) => d - 1.22687 * P;
/** Radius im Gewindegrund R = 0,14434·P (DIN 13) */
export const gewindegrundRadius = (P: number) => 0.14434 * P;
/** übliche Steigung der Wellenmuttern (Feingewinde) */
export const wellenmutterSteigung = (d: number) => (d < 25 ? 1 : d < 60 ? 1.5 : 2);

/** Element innerhalb eines Abschnitts; xRel ist der Abstand vom linken Abschnittsrand */
export type Element =
  | { kind: 'passfeder'; anzahl: 1 | 2; xRel: number; laenge: number }
  | { kind: 'pressverband' }
  | { kind: 'sicherungsring'; xRel: number; m: number; t: number; r: number }
  | { kind: 'querbohrung'; xRel: number; dL: number }
  | { kind: 'keilwelle'; profil: 'keilwelle' | 'kerbzahnwelle' | 'zahnwelle' };

/** Übergang zum rechten Nachbarabschnitt */
export type Uebergang =
  | { kind: 'absatz'; r: number }
  /** Freistich (DIN 509) im kleineren der beiden Durchmesser: Radius r, Tiefe t */
  | { kind: 'freistich'; r: number; t: number };

export interface Abschnitt {
  id: string;
  art: AbschnittArt;
  name: string;
  d: number;
  l: number;
  elemente: Element[];
  uebergang: Uebergang;
  /** Rautiefe in µm (optional, sonst Vorgabe des Querschnitts) */
  Rz?: number;
  /** nur bei art 'gewinde' */
  gewinde?: Gewinde;
}

/** Bohrungsstufe von einem Wellenende aus: Innendurchmesser di über die Tiefe (gemessen vom Ende) */
export interface Bohrungsstufe {
  di: number;
  tiefe: number;
}

/**
 * Bohrung von einem Wellenende aus. Die Stufen folgen von außen nach innen aufeinander; der Grund ist eben
 * oder hat die Bohrerspitze mit 118°. Hohle Abschnitte entstehen so nur von den Enden her.
 */
export interface Bohrung {
  stufen: Bohrungsstufe[];
  grund: 'flach' | 'spitze118';
}

export interface Bohrungen {
  links?: Bohrung;
  rechts?: Bohrung;
}

/** Innendurchmesser an der Stelle x (größter wirksamer Wert, an Stufen der größere) */
export function innendurchmesserBei(bohrungen: Bohrungen | undefined, laenge: number, x: number): number {
  let di = 0;
  const pruefe = (b: Bohrung | undefined, abstand: number) => {
    if (!b) return;
    let t = 0;
    for (const st of b.stufen) {
      if (abstand >= t - 1e-9 && abstand <= t + st.tiefe + 1e-9) di = Math.max(di, st.di);
      t += st.tiefe;
    }
  };
  pruefe(bohrungen?.links, x);
  pruefe(bohrungen?.rechts, laenge - x);
  return di;
}

/** Konturpunkte der Bohrung als Liste [x, ri] (Polylinie im oberen Halbschnitt), von außen nach innen */
export function bohrungsKontur(b: Bohrung, laenge: number, seite: 'links' | 'rechts'): [number, number][] {
  const pts: [number, number][] = [];
  const X = (t: number) => (seite === 'links' ? t : laenge - t);
  let t = 0;
  for (const st of b.stufen) {
    pts.push([X(t), st.di / 2], [X(t + st.tiefe), st.di / 2]);
    t += st.tiefe;
  }
  const letzte = b.stufen[b.stufen.length - 1];
  if (letzte && b.grund === 'spitze118') pts.push([X(t + (letzte.di / 2) / Math.tan((59 * Math.PI) / 180)), 0]);
  else pts.push([X(t), 0]);
  return pts;
}

export interface Konturstueck {
  abschnitt: Abschnitt;
  x0: number;
  x1: number;
}

export interface Kerbstelle {
  /** stabile Kennung: Abschnitts-id plus Art */
  id: string;
  name: string;
  abschnittId: string;
  x: number;
  /** Bereich, über den sich die Kerbe erstreckt (Passfedernut, Nabensitz) */
  bereich?: [number, number];
  /** Nachweisdurchmesser */
  d: number;
  /** Innendurchmesser an der Kerbstelle (Hohlwelle), 0 bei Vollwelle */
  di: number;
  notch: Notch;
  Rz?: number;
}

export interface Gestaltungshinweis {
  abschnittId: string;
  text: string;
}

/** Lage der Abschnitte entlang der Welle */
export function kontur(abschnitte: Abschnitt[]): Konturstueck[] {
  let x = 0;
  return abschnitte.map((a) => {
    const s = { abschnitt: a, x0: x, x1: x + a.l };
    x += a.l;
    return s;
  });
}

/** Außendurchmesser an der Stelle x (an Grenzen der kleinere der beiden) */
export function durchmesserBei(abschnitte: Abschnitt[], x: number): number | undefined {
  const k = kontur(abschnitte);
  let d: number | undefined;
  for (const s of k) if (x >= s.x0 && x <= s.x1) d = d === undefined ? s.abschnitt.d : Math.min(d, s.abschnitt.d);
  return d;
}

/** größter Durchmesser, Vorschlag für deff */
export function groessterDurchmesser(abschnitte: Abschnitt[]): number {
  return Math.max(0, ...abschnitte.map((a) => a.d));
}

/**
 * Kerbstellen der Gestaltung. `mb` liefert das Biegemoment an der Stelle x und dient nur dazu, bei ausgedehnten
 * Kerben (Passfedernut, Nabensitz) die ungünstigste Stelle zu wählen; ohne `mb` wird das rechte Ende genommen.
 */
const fmtZ = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });

export function kerbstellen(abschnitte: Abschnitt[], mb?: (x: number) => number, bohrungen?: Bohrungen): Kerbstelle[] {
  const k = kontur(abschnitte);
  const laenge = k.length ? k[k.length - 1].x1 : 0;
  const out: Omit<Kerbstelle, 'di'>[] = [];
  const ungunst = (x0: number, x1: number) => {
    if (!mb) return x1;
    let best = x1;
    let bv = -Infinity;
    for (let i = 0; i <= 40; i++) {
      const x = x0 + ((x1 - x0) * i) / 40;
      const v = Math.abs(mb(x));
      if (v > bv + 1e-9) {
        bv = v;
        best = x;
      }
    }
    return best;
  };

  k.forEach((s, i) => {
    const a = s.abschnitt;
    for (const [j, e] of a.elemente.entries()) {
      const id = `${a.id}:${e.kind}:${j}`;
      if (e.kind === 'passfeder') {
        const b0 = s.x0 + Math.max(0, e.xRel);
        const b1 = Math.min(s.x1, b0 + e.laenge);
        out.push({ id, name: `${a.name}: Passfedernut`, abschnittId: a.id, x: ungunst(b0, b1), bereich: [b0, b1], d: a.d, notch: { kind: 'passfeder', anzahl: e.anzahl }, Rz: a.Rz });
      } else if (e.kind === 'pressverband') {
        // Nachweis an der Nabenkante mit dem größeren Moment
        const x = mb ? (Math.abs(mb(s.x0)) >= Math.abs(mb(s.x1)) ? s.x0 : s.x1) : s.x1;
        out.push({ id, name: `${a.name}: Pressverband`, abschnittId: a.id, x, bereich: [s.x0, s.x1], d: a.d, notch: { kind: 'pressverband' }, Rz: a.Rz });
      } else if (e.kind === 'sicherungsring') {
        out.push({
          id,
          name: `${a.name}: Sicherungsringnut`,
          abschnittId: a.id,
          x: s.x0 + e.xRel,
          d: a.d - 2 * e.t,
          notch: { kind: 'rechtecknut', D: a.d, r: e.r, m: e.m },
          Rz: a.Rz,
        });
      } else if (e.kind === 'querbohrung') {
        out.push({ id, name: `${a.name}: Querbohrung`, abschnittId: a.id, x: s.x0 + e.xRel, d: a.d, notch: { kind: 'querbohrung', dL: e.dL }, Rz: a.Rz });
      } else if (e.kind === 'keilwelle') {
        out.push({ id, name: `${a.name}: Profilwelle`, abschnittId: a.id, x: ungunst(s.x0, s.x1), bereich: [s.x0, s.x1], d: a.d, notch: { kind: 'keilwelle', profil: e.profil }, Rz: a.Rz });
      }
    }
    if (a.art === 'gewinde') {
      // DIN 743 enthält keine Kerbzahlen für Gewinde. Ersatzweise Umdrehungskerbe (Rundnut) mit d = Kerndurchmesser,
      // D = Nenndurchmesser und r = Radius im Gewindegrund; die Längsnut für das Sicherungsblech als Nut im Kerndurchmesser.
      const P = a.gewinde?.P ?? wellenmutterSteigung(a.d);
      const d3 = kerndurchmesser(a.d, P);
      out.push({ id: `${a.id}:gewinde`, name: `${a.name}: Gewindegrund M${fmtZ(a.d)}×${fmtZ(P)}`, abschnittId: a.id, x: ungunst(s.x0, s.x1), bereich: [s.x0, s.x1], d: d3, notch: { kind: 'rundnut', D: a.d, r: gewindegrundRadius(P) }, Rz: a.Rz });
      if (a.gewinde?.laengsnut) {
        out.push({ id: `${a.id}:sicherungsnut`, name: `${a.name}: Längsnut Sicherungsblech`, abschnittId: a.id, x: ungunst(s.x0, s.x1), bereich: [s.x0, s.x1], d: d3, notch: { kind: 'passfeder', anzahl: 1 }, Rz: a.Rz });
      }
    }
    const n = k[i + 1];
    if (!n) return;
    const b = n.abschnitt;
    if (a.d === b.d) return;
    const d = Math.min(a.d, b.d);
    const D = Math.max(a.d, b.d);
    const klein = a.d < b.d ? a : b;
    const name = `Übergang ${a.name} / ${b.name}`;
    const u = a.uebergang;
    if (u.kind === 'freistich') {
      out.push({ id: `${a.id}:uebergang`, name: `${name} (Freistich)`, abschnittId: a.id, x: s.x1, d: d - 2 * u.t, notch: { kind: 'freistich', D, r: u.r }, Rz: klein.Rz });
    } else {
      out.push({ id: `${a.id}:uebergang`, name: `${name} (Absatz)`, abschnittId: a.id, x: s.x1, d, notch: { kind: 'absatz', D, r: u.r }, Rz: klein.Rz });
    }
  });
  return out.map((ks) => ({ ...ks, di: innendurchmesserBei(bohrungen, laenge, ks.x) })).sort((u, v) => u.x - v.x);
}

/** Gestaltungsregeln (Roloff/Matek 11.2.1) und Plausibilitätsprüfungen als Hinweise */
export function gestaltungshinweise(abschnitte: Abschnitt[], bohrungen?: Bohrungen): Gestaltungshinweis[] {
  const k = kontur(abschnitte);
  const laenge = k.length ? k[k.length - 1].x1 : 0;
  const out: Gestaltungshinweis[] = [];
  const fmt = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  k.forEach((s, i) => {
    const a = s.abschnitt;
    if (!(a.d > 0) || !(a.l > 0)) out.push({ abschnittId: a.id, text: `${a.name}: Durchmesser und Länge müssen größer als 0 sein.` });
    for (const e of a.elemente) {
      if (e.kind === 'passfeder' && (e.xRel < 0 || e.xRel + e.laenge > a.l + 1e-9)) {
        out.push({ abschnittId: a.id, text: `${a.name}: Die Passfedernut ragt über den Abschnitt hinaus.` });
      }
      if ((e.kind === 'sicherungsring' || e.kind === 'querbohrung') && (e.xRel < 0 || e.xRel > a.l)) {
        out.push({ abschnittId: a.id, text: `${a.name}: Die Lage des Elements liegt außerhalb des Abschnitts.` });
      }
      if (e.kind === 'passfeder') {
        // Nut läuft bis an einen Absatz heran: Kerben fallen in eine Ebene (Gestaltungsregel 3)
        const linksAbsatz = i > 0 && k[i - 1].abschnitt.d !== a.d && e.xRel < 1e-9;
        const rechtsAbsatz = i < k.length - 1 && k[i + 1].abschnitt.d !== a.d && e.xRel + e.laenge > a.l - 1e-9;
        if (linksAbsatz || rechtsAbsatz) {
          out.push({
            abschnittId: a.id,
            text: `${a.name}: Die Passfedernut reicht bis an den Absatz. Kerbwirkungen von Nut und Absatz überlagern sich; DIN 743 deckt das nicht ab. Nut etwas vom Absatz abrücken.`,
          });
        }
      }
    }
    const n = k[i + 1];
    if (n && n.abschnitt.d !== a.d) {
      const d = Math.min(a.d, n.abschnitt.d);
      const D = Math.max(a.d, n.abschnitt.d);
      if (D / d > 1.4) out.push({ abschnittId: a.id, text: `Übergang ${a.name} / ${n.abschnitt.name}: D/d = ${fmt(D / d)} ist größer als 1,4 (Gestaltungsregel).` });
      const r = a.uebergang.r;
      if (r < d / 20 - 1e-9) out.push({ abschnittId: a.id, text: `Übergang ${a.name} / ${n.abschnitt.name}: r = ${fmt(r)} mm ist kleiner als d/20 = ${fmt(d / 20)} mm. Größere Radien senken die Kerbwirkung.` });
      if (a.uebergang.kind === 'freistich' && !(a.uebergang.t > 0)) out.push({ abschnittId: a.id, text: `${a.name}: Die Freistichtiefe muss größer als 0 sein.` });
      // Der Radius muss in die Absatzhöhe passen: t = (D − d)/2 ≥ r
      const h = (D - d) / 2;
      if (r > h + 1e-9) {
        out.push({
          abschnittId: a.id,
          text: `Übergang ${a.name} / ${n.abschnitt.name}: Der Radius r = ${fmt(r)} mm passt nicht in die Absatzhöhe (D − d)/2 = ${fmt(h)} mm. Der größere Durchmesser muss mindestens d + 2r = ${fmt(d + 2 * r)} mm sein.`,
        });
      }
      // Kerbe durch Bohrung beeinflusst? DIN 743-2: (D − di)/(2t) ≥ 3 als Orientierung
      const di = innendurchmesserBei(bohrungen, laenge, s.x1);
      if (di > 0 && h > 0 && (D - di) / (2 * h) < 3) {
        out.push({ abschnittId: a.id, text: `Übergang ${a.name} / ${n.abschnitt.name}: Die Wand ist dünn, (D − di)/(2t) = ${fmt((D - di) / (2 * h))} < 3. Die Kerbformzahlen der DIN 743-2 gelten dann nicht mehr sicher.` });
      }
      if (di >= d) out.push({ abschnittId: a.id, text: `Übergang ${a.name} / ${n.abschnitt.name}: Die Bohrung ist größer als der Außendurchmesser.` });
    }
  });
  // Lager und Naben müssen sich von den Enden her montieren lassen: außerhalb des äußersten Lagersitzes keine größeren Durchmesser
  const lager = k.map((s, i) => ({ s, i })).filter(({ s }) => s.abschnitt.art === 'lagersitz');
  if (lager.length) {
    const erstes = lager[0];
    const letztes = lager[lager.length - 1];
    for (let i = 0; i < erstes.i; i++) {
      const a = k[i].abschnitt;
      if (a.d > erstes.s.abschnitt.d) out.push({ abschnittId: a.id, text: `${a.name}: Ø${fmt(a.d)} ist größer als der Lagersitz ${erstes.s.abschnitt.name} (Ø${fmt(erstes.s.abschnitt.d)}). Das Lager lässt sich vom Wellenende her nicht aufschieben.` });
    }
    for (let i = letztes.i + 1; i < k.length; i++) {
      const a = k[i].abschnitt;
      if (a.d > letztes.s.abschnitt.d) out.push({ abschnittId: a.id, text: `${a.name}: Ø${fmt(a.d)} ist größer als der Lagersitz ${letztes.s.abschnitt.name} (Ø${fmt(letztes.s.abschnitt.d)}). Das Lager lässt sich vom Wellenende her nicht aufschieben.` });
    }
  }
  // Bohrungen
  let tiefeL = 0;
  let tiefeR = 0;
  for (const [seite, b] of [['links', bohrungen?.links], ['rechts', bohrungen?.rechts]] as const) {
    if (!b) continue;
    let t = 0;
    for (const st of b.stufen) {
      if (!(st.di > 0) || !(st.tiefe > 0)) out.push({ abschnittId: '', text: `Bohrung ${seite}: Durchmesser und Tiefe jeder Stufe müssen größer als 0 sein.` });
      t += st.tiefe;
    }
    if (seite === 'links') tiefeL = t;
    else tiefeR = t;
    // Bohrung darf nicht durch die Wand laufen
    for (const s of k) {
      const di = innendurchmesserBei({ [seite]: b }, laenge, (s.x0 + s.x1) / 2);
      if (di >= s.abschnitt.d) out.push({ abschnittId: s.abschnitt.id, text: `${s.abschnitt.name}: Die Bohrung ${seite} ist größer als der Außendurchmesser.` });
    }
    if (b.stufen.length > 1) out.push({ abschnittId: '', text: `Bohrung ${seite}: Absätze in der Bohrung sind innere Kerben, die DIN 743 nicht abdeckt. Liegen sie in einem hoch belasteten Bereich, gesondert prüfen.` });
  }
  if (bohrungen?.links && bohrungen?.rechts && tiefeL + tiefeR > laenge + 1e-9) out.push({ abschnittId: '', text: 'Die Bohrungen von links und rechts überschneiden sich. Für eine Durchgangsbohrung nur eine Seite mit der ganzen Länge anlegen.' });
  if (tiefeL > laenge + 1e-9 || tiefeR > laenge + 1e-9) out.push({ abschnittId: '', text: 'Eine Bohrung ist tiefer als die Welle lang ist.' });
  return out;
}
