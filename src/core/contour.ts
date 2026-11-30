/**
 * Gestaltung einer Welle: Abschnitte von links nach rechts, daraus Kontur und Kerbstellen.
 *
 * Längen in mm, x vom linken Wellenende. Die Kerbstellen werden in die Kerbformen des Rechenkerns übersetzt
 * (DIN 743-2), damit ein Querschnitt sie direkt nachweisen kann.
 */
import type { Notch } from './types';

export type AbschnittArt = 'zylinder' | 'lagersitz' | 'nabensitz' | 'dichtung' | 'wellenende';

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
export function kerbstellen(abschnitte: Abschnitt[], mb?: (x: number) => number): Kerbstelle[] {
  const k = kontur(abschnitte);
  const out: Kerbstelle[] = [];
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
  return out.sort((u, v) => u.x - v.x);
}

/** Gestaltungsregeln (Roloff/Matek 11.2.1) und Plausibilitätsprüfungen als Hinweise */
export function gestaltungshinweise(abschnitte: Abschnitt[]): Gestaltungshinweis[] {
  const k = kontur(abschnitte);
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
    }
  });
  return out;
}
