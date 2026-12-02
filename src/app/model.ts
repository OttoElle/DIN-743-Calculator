/**
 * Datenmodell der App: Ein Projekt ist eine Welle oder Achse mit Werkstoff und beliebig vielen Querschnitten.
 */
import {
  balken,
  berechneQuerschnitt,
  K1,
  mindestdurchmesser,
  vergleichsmoment,
  wechselfestigkeiten,
  zahnkraefte,
  type Balkenergebnis,
  type Element,
  type Bohrungen,
  type Einzellast,
  type Schnittgroessen,
  type Abschnitt,
  type Kerbstelle,
  kerbstellen,
  groessterDurchmesser,
  findMaterial,
  WOEHLER_STANDARD,
  type Betrieb,
  type CrossSectionInput,
  type CrossSectionResult,
  type LoadCase,
  type Material,
  type Notch,
} from '../core';
import { standardKerbe } from './labels';
import { migriereLagerung, type Lagerauslegung } from './lagerModel';
import { migriereVerbindungen, type PassfederVerbindung } from './passfederModel';
import { bereinigeStandard, eintraege, ohne, type Standardwerte } from './standard';

export type BauteilArt = 'welle' | 'achse';

/** Art des zeitlichen Lastverlaufs; legt Mittelwert und Amplitude fest */
export type Verlauf = 'keine' | 'statisch' | 'wechselnd' | 'schwellend' | 'umlaufend' | 'allgemein';

export interface LastEingabe {
  verlauf: Verlauf;
  /** Nennwert (statisch, wechselnd, schwellend: Maximalwert; umlaufend: Betrag des Moments) */
  wert: number;
  /** nur für "allgemein" */
  mittel: number;
  amplitude: number;
}

export interface Oberflaeche {
  Rz: number;
}

export interface Querschnitt {
  id: string;
  name: string;
  /** Lage x entlang der Welle in mm, gemessen vom linken Wellenende */
  x?: number;
  /** Herkunft der Lasten: aus dem Entwurf der Welle oder eigene Eingabe */
  lastQuelle: 'entwurf' | 'eigen';
  /** Herkunft von Durchmesser und Kerbe: aus der Gestaltung der Welle oder eigene Eingabe */
  geoQuelle: 'gestaltung' | 'eigen';
  /** verknüpfte Kerbstelle der Gestaltung (bei geoQuelle 'gestaltung') */
  kerbstelle?: string;
  /** true, wenn der Name selbst vergeben wurde; sonst folgt ein verknüpfter Querschnitt dem Namen der Kerbstelle */
  eigenerName?: boolean;
  /** Innendurchmesser aus der Gestaltung (nur im wirksamen Querschnitt gesetzt, sonst gilt der der Welle) */
  di?: number;
  d: number;
  notch: Notch;
  oberflaeche: Oberflaeche;
  lasten: { F: LastEingabe; Mb: LastEingabe; Mt: LastEingabe };
  /** Faktor für Maximalbelastung (Anfahr-/Stoßfaktor), Maximalwert = Faktor · (|Mittelwert| + Amplitude) */
  stossfaktor: number;
  lastfall: LoadCase;
  /** vom Nutzer als fertig bestätigt */
  bestaetigt?: boolean;
  /** Index des höchsten Schritts, über den der Nutzer bereits hinausgegangen ist (−1: keiner) */
  fortschritt?: number;
  /** noch nicht geänderte Standardwerte (Pfad → vorbelegter Wert), siehe standard.ts */
  standard?: Standardwerte;
}

// ---------- Entwurf ----------

/** Zeitlicher Verlauf einer Last; der eingegebene Wert ist immer der Höchstwert */
export type Zeitverlauf = 'statisch' | 'schwellend' | 'wechselnd';

/** Anteile von Mittelwert und Amplitude am Höchstwert */
export const ZEITANTEILE: Record<Zeitverlauf, { m: number; a: number }> = {
  statisch: { m: 1, a: 0 },
  schwellend: { m: 0.5, a: 0.5 },
  wechselnd: { m: 0, a: 1 },
};

/** Last im Entwurf; Positionen in mm ab linkem Wellenende */
export type EntwurfLast = (
  | {
      id: string;
      art: 'zahnrad';
      name: string;
      x: number;
      /** Teilkreisdurchmesser in mm */
      d: number;
      beta: number;
      alphaN: number;
      flanke: 'rechts' | 'links';
      /** Lage des Eingriffspunkts in Grad (0° = +y, 90° = +z) */
      phi: number;
      /** eingeleitetes Drehmoment in Nm (abgegeben: negativ) */
      T: number;
    }
  | {
      id: string;
      art: 'kraft';
      name: string;
      x: number;
      Fy: number;
      Fz: number;
      Fa: number;
      /** Hebelarm der Axialkraft in mm und seine Lage in Grad */
      r: number;
      phi: number;
    }
  | { id: string; art: 'moment'; name: string; x: number; T: number }
) & {
  /** zeitlicher Verlauf (Standard: statisch) */
  zeit?: Zeitverlauf;
};

export interface Entwurf {
  xA: number;
  xB: number;
  festlager: 'A' | 'B';
  lasten: EntwurfLast[];
  /** Anwendungsfaktor KA; Lasten im Nachweis = KA · Nennlast */
  KA: number;
  /** Faktor für die Maximalbelastung im statischen Nachweis */
  stossfaktor: number;
  /** Welle dreht sich unter raumfesten Querkräften: Biegung ist Umlaufbiegung */
  umlaufend: boolean;
  /** Mindestsicherheit für den Richtdurchmesser (Roloff/Matek: 4) */
  SD: number;
}

export function neuerEntwurf(): Entwurf {
  return {
    xA: 60,
    xB: 260,
    festlager: 'A',
    lasten: [],
    KA: 1,
    stossfaktor: 1,
    umlaufend: true,
    SD: 4,
  };
}

/**
 * Einzellasten des Balkenmodells aus den Entwurfslasten. Ohne `zustand` gilt der eingegebene Höchstwert.
 * Zustand '+' bzw. '−' ist der Augenblick, in dem jede Last bei Mittelwert + bzw. − Amplitude steht
 * (alle Lasten phasengleich). Bei Zahnrädern folgen Umfangs- und Axialkraft dem Drehmoment, die Radialkraft
 * zeigt unabhängig von der Drehmomentrichtung immer zur Radmitte.
 */
export function einzellasten(e: Entwurf, zustand?: '+' | '-'): Einzellast[] {
  return e.lasten.map((l) => {
    const { m, a } = ZEITANTEILE[l.zeit ?? 'statisch'];
    const f = zustand === '-' ? m - a : m + a;
    if (l.art === 'zahnrad') return zahnkraefte({ ...l, T: f * l.T }).last;
    if (l.art === 'kraft') return { x: l.x, Fy: f * l.Fy, Fz: f * l.Fz, Fa: f * l.Fa, r: l.r, phi: l.phi, T: 0 };
    return { x: l.x, Fy: 0, Fz: 0, Fa: 0, r: 0, phi: 0, T: f * l.T };
  });
}

/** Schnittgrößen an einer Stelle (für Mittelwert- und Amplitudenanteil) */
export type Stellenwerte = Pick<Balkenergebnis, 'links' | 'rechts' | 'amStelle'>;

const FELDER = ['Qy', 'Qz', 'Mby', 'Mbz', 'Mb', 'T', 'N'] as const;

/** fa·A + fb·B feldweise; Mb wird aus den Ebenen neu gebildet */
function kombiniere(A: Balkenergebnis, B: Balkenergebnis, fa: number, fb: number): Stellenwerte {
  const komb = (u: Schnittgroessen, v: Schnittgroessen): Schnittgroessen => {
    const r = {} as Schnittgroessen;
    for (const k of FELDER) r[k] = fa * u[k] + fb * v[k];
    r.Mb = Math.hypot(r.Mby, r.Mbz);
    return r;
  };
  const links = (x: number) => komb(A.links(x), B.links(x));
  const rechts = (x: number) => komb(A.rechts(x), B.rechts(x));
  const amStelle = (x: number) => {
    const l = links(x);
    const r = rechts(x);
    const out = {} as Schnittgroessen;
    for (const k of FELDER) out[k] = Math.abs(l[k]) >= Math.abs(r[k]) ? l[k] : r[k];
    return out;
  };
  return { links, rechts, amStelle };
}

/** Lösung des Entwurfs: Höchstwerte (alle Lasten gleichzeitig maximal) sowie Mittelwert- und Amplitudenanteil */
export interface EntwurfLoesung {
  /** Zustand +: alle Lasten auf Mittelwert + Amplitude (= eingegebener Höchstwert) */
  spitze: Balkenergebnis;
  /** Zustand −: alle Lasten auf Mittelwert − Amplitude */
  minus: Balkenergebnis;
  mittel: Stellenwerte;
  ampl: Stellenwerte;
  hinweise: string[];
}

/**
 * Zwischenspeicher je Objekt: Projekte werden in der App nie verändert, sondern bei jeder Eingabe neu angelegt.
 * Ein unverändertes Entwurfs- bzw. Gestaltungsobjekt liefert deshalb immer dasselbe Ergebnis.
 */
const entwurfCache = new WeakMap<Entwurf, { ergebnis?: EntwurfLoesung; fehler?: string }>();
const kerbstellenCache = new WeakMap<Gestaltung, { entwurf?: Entwurf; kerbstellen: Kerbstelle[] }>();

/** Löst den Entwurf; liefert bei ungültigen Eingaben eine Fehlermeldung */
export function loeseEntwurf(e: Entwurf): { ergebnis?: EntwurfLoesung; fehler?: string } {
  let r = entwurfCache.get(e);
  if (!r) {
    r = loeseEntwurfNeu(e);
    entwurfCache.set(e, r);
  }
  return r;
}

function loeseEntwurfNeu(e: Entwurf): { ergebnis?: EntwurfLoesung; fehler?: string } {
  if (e.xA === e.xB) return { fehler: 'Die beiden Lager müssen an verschiedenen Stellen liegen.' };
  for (const l of e.lasten) {
    if (l.art === 'zahnrad' && !(l.d > 0)) return { fehler: `${l.name}: Der Teilkreisdurchmesser muss größer als 0 sein.` };
  }
  try {
    const lagerung = { xA: e.xA, xB: e.xB, festlager: e.festlager };
    const spitze = balken(lagerung, einzellasten(e, '+'));
    const minus = balken(lagerung, einzellasten(e, '-'));
    const hinweise = [...spitze.hinweise];
    if (!spitze.hinweise.length && minus.hinweise.length) {
      hinweise.push(
        'Die Drehmomente heben sich nur bei den Höchstwerten auf, nicht über die ganze Periode. ' +
          'Lasten, die sich das Gleichgewicht halten, sollten denselben zeitlichen Verlauf haben.',
      );
    }
    return {
      ergebnis: { spitze, minus, mittel: kombiniere(spitze, minus, 0.5, 0.5), ampl: kombiniere(spitze, minus, 0.5, -0.5), hinweise },
    };
  } catch (err) {
    return { fehler: err instanceof Error ? err.message : String(err) };
  }
}

/** Bereich der Welle für Darstellungen: alle Lager und Lasten mit etwas Rand */
export function entwurfBereich(e: Entwurf): [number, number] {
  const xs = [e.xA, e.xB, ...e.lasten.map((l) => l.x)];
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const rand = Math.max(10, (hi - lo) * 0.05);
  return [lo - rand, hi + rand];
}

/**
 * Anstrengungsverhältnis α0 nach Roloff/Matek zu Gl. 11.7 an der Stelle x: 1,0 wenn Torsion und Biegung im
 * gleichen Belastungsfall auftreten (beide wechselnd), sonst 0,7 (Torsion ruhend oder schwellend, Biegung wechselnd).
 */
export function alpha0An(e: Entwurf, l: EntwurfLoesung, x: number): number {
  const Tm = Math.abs(l.mittel.amStelle(x).T);
  const Ta = Math.abs(l.ampl.amStelle(x).T);
  const biegungWechselnd = e.umlaufend;
  const torsionWechselnd = Ta > 1e-9 && Ta > Tm + 1e-9;
  return biegungWechselnd === torsionWechselnd ? 1 : 0.7;
}

/** zulässige Biegespannung für den Richtdurchmesser: σbW(deff) / SD */
export function sigmaZulEntwurf(p: Projekt, e: Entwurf): { sigmaBW: number; sigmaZul: number } {
  const w = werkstoff(p);
  const sigmaBW = wechselfestigkeiten(w).b * K1(p.deff, w.group, 'B');
  return { sigmaBW, sigmaZul: sigmaBW / e.SD };
}

/** Richtdurchmesser d' in mm aus den Schnittgrößen einer Stelle (mit KA-fachen Momenten) */
export function richtdurchmesser(p: Projekt, e: Entwurf, s: Schnittgroessen, a0: number): number {
  const T = p.art === 'achse' ? 0 : s.T;
  const Mv = vergleichsmoment(e.KA * s.Mb, e.KA * T, a0);
  const { sigmaZul } = sigmaZulEntwurf(p, e);
  let da = mindestdurchmesser(Mv, sigmaZul);
  // Hohlwelle: k = di/da hängt von da ab, daher kurz iterieren
  for (let i = 0; i < 30 && p.di > 0 && da > p.di; i++) da = mindestdurchmesser(Mv, sigmaZul, p.di / da) || da;
  return da;
}

// ---------- Gestaltung ----------

export interface Gestaltung {
  abschnitte: Abschnitt[];
  /** Bohrungen von den Wellenenden aus (Hohlwelle) */
  bohrungen?: Bohrungen;
}

/** Übergangsradius am Lagersitz: kleiner als die übliche Kantenabrundung r_s,min von Wälzlagern dieser Bohrung */
export const lagerRadius = (d: number) => (d <= 40 ? 1 : d <= 100 ? 1.5 : 2);

/** Grundname eines Abschnitts nach seiner Art */
export const ART_NAME: Record<Abschnitt['art'], string> = {
  zylinder: 'Bund',
  lagersitz: 'Lagersitz',
  nabensitz: 'Nabensitz',
  dichtung: 'Dichtfläche',
  wellenende: 'Wellenende',
  gewinde: 'Gewinde',
  kegel: 'Kegel',
};

/** nächster freier Name „<Art> A“, „<Art> B“ … */
export function abschnittName(art: Abschnitt['art'], abschnitte: Abschnitt[], ohneId?: string): string {
  const belegt = new Set(abschnitte.filter((a) => a.id !== ohneId).map((a) => a.name));
  for (let i = 0; i < 26; i++) {
    const n = `${ART_NAME[art]} ${String.fromCharCode(65 + i)}`;
    if (!belegt.has(n)) return n;
  }
  return ART_NAME[art];
}

/** true, wenn der Name noch der automatisch vergebene ist (dann darf er beim Wechsel der Art folgen) */
export function istAutoName(name: string): boolean {
  return /^Abschnitt \d+$/.test(name) || Object.values(ART_NAME).some((b) => name === b || new RegExp(`^${b} [A-Z]$`).test(name));
}

export function neueGestaltung(p: Projekt, leer = false): Gestaltung {
  const ab = (art: Abschnitt['art'], name: string, dd: number, l: number, extra: Partial<Abschnitt> = {}): Abschnitt => ({
    id: uid(),
    art,
    name,
    d: dd,
    l: Math.round(l * 10) / 10,
    elemente: [],
    uebergang: { kind: 'absatz', r: Math.max(0.5, Math.ceil(dd / 10) / 2) },
    ...extra,
  });
  const e = p.entwurf;
  const l = e ? loeseEntwurf(e).ergebnis : undefined;
  if (leer) {
    // Start: ein Wellenende links, so dick wie der größte Richtdurchmesser aus dem Entwurf (auf 5 mm gerundet)
    let dS = 0;
    if (e && l) {
      const [lo, hi] = entwurfBereich(e);
      for (let i = 0; i <= 100; i++) {
        const x = lo + ((hi - lo) * i) / 100;
        const a0 = alpha0An(e, l, x);
        dS = Math.max(dS, richtdurchmesser(p, e, l.spitze.amStelle(x), a0), richtdurchmesser(p, e, l.minus.amStelle(x), a0));
      }
    }
    const d0 = dS > 0 ? Math.max(5, Math.ceil(dS / 5 - 1e-9) * 5) : 30;
    return { abschnitte: [ab('wellenende', 'Wellenende links', d0, 50)] };
  }
  if (!e || !l) {
    const d = 40;
    return {
      abschnitte: [
        ab('wellenende', 'Wellenende', d - 5, 50, { elemente: [{ kind: 'passfeder', anzahl: 1, xRel: 5, laenge: 40 }] }),
        ab('lagersitz', 'Lagersitz A', d, 20),
        ab('zylinder', 'Bund', d + 10, 10),
        ab('nabensitz', 'Nabensitz A', d + 5, 60, { elemente: [{ kind: 'passfeder', anzahl: 1, xRel: 5, laenge: 50 }] }),
        ab('lagersitz', 'Lagersitz B', d, 20),
      ],
    };
  }
  // Startvorschlag aus dem Entwurf: Lagersitze an den Lagern, Nabensitze an den Lasten, Bunde dazwischen.
  // Jeder Abschnitt ist mindestens so dick wie der Richtdurchmesser in seinem Bereich (auf 5 mm gerundet).
  const dStrich = (x: number) => {
    const a0 = alpha0An(e, l, x);
    return Math.max(richtdurchmesser(p, e, l.spitze.amStelle(x), a0), richtdurchmesser(p, e, l.minus.amStelle(x), a0));
  };
  const rund = (v: number) => Math.max(5, Math.ceil(v / 5 - 1e-9) * 5);
  const [lo, hi] = entwurfBereich(e);
  // Untergrenze für alle Abschnitte: 70 % des größten Richtdurchmessers, damit lastfreie Enden nicht zu dünn werden
  let dsMax = 0;
  for (let i = 0; i <= 100; i++) dsMax = Math.max(dsMax, dStrich(lo + ((hi - lo) * i) / 100));
  const boden = rund(0.7 * dsMax);
  const dMin = (x0: number, x1: number) => {
    let m = 0;
    for (let i = 0; i <= 20; i++) m = Math.max(m, dStrich(x0 + ((x1 - x0) * i) / 20));
    return Math.max(boden, rund(m));
  };
  type Sitz = { x: number; w: number; art: Abschnitt['art']; name: string; nut: boolean; feder?: { l: number; element: (len: number, dd: number) => Element } };
  // Verbindungen, die im Modul Verbindungen schon an einer Last ausgelegt sind
  const feder = (id: string) => {
    const v = p.verbindungen?.find((x) => x.lastId === id);
    if (!v) return undefined;
    const element = (len: number, dd: number): Element => {
      const l = Math.min(v.l, len);
      const r = (x: number) => Math.round(x * 10) / 10;
      if (v.art === 'pressverband') return { kind: 'pressverband', xRel: 0, laenge: l };
      if (v.art === 'profil') return { kind: 'keilwelle', profil: v.pw.profil, xRel: 0, laenge: l, df: r(v.pw.profil === 'zahnwelle' ? dd - 2.2 * v.pw.m : dd * 0.88), auslauf: 0 };
      return { kind: 'passfeder', anzahl: v.anzahl, xRel: r((len - l) / 2), laenge: l };
    };
    return { l: v.l, element };
  };
  const sitze: Sitz[] = [
    { x: e.xA, w: 20, art: 'lagersitz' as const, name: 'Lagersitz A', nut: false },
    { x: e.xB, w: 20, art: 'lagersitz' as const, name: 'Lagersitz B', nut: false },
    ...e.lasten.map((q): Sitz => {
      const f = feder(q.id);
      return { x: q.x, w: f ? Math.max(40, f.l + 10) : 40, art: 'nabensitz', name: `Nabensitz ${q.name}`, nut: true, feder: f };
    }),
  ].sort((u, v) => u.x - v.x);
  // Bereiche ohne Überlappung
  const bereiche = sitze.map((s0, i) => {
    let x0 = s0.x - s0.w / 2;
    let x1 = s0.x + s0.w / 2;
    const vor = sitze[i - 1];
    const nach = sitze[i + 1];
    if (vor) x0 = Math.max(x0, (vor.x + s0.x) / 2);
    if (nach) x1 = Math.min(x1, (s0.x + nach.x) / 2);
    return { ...s0, x0: Math.max(0, x0), x1 };
  });
  // Abschnitte mit dem Richtdurchmesser als Untergrenze; Lücken zwischen den Sitzen werden Zwischenstücke
  const out: Abschnitt[] = [];
  const luecken: { i: number; xm: number }[] = [];
  let x = 0;
  bereiche.forEach((s0, i) => {
    if (s0.x0 - x > 1) {
      if (i > 0) luecken.push({ i: out.length, xm: (x + s0.x0) / 2 });
      out.push(ab(i === 0 ? 'wellenende' : 'zylinder', i === 0 ? 'Wellenende links' : 'Zwischenstück', dMin(x, s0.x0), s0.x0 - x));
    }
    const len = s0.x1 - Math.max(x, s0.x0);
    if (len > 0) {
      const dd = dMin(s0.x0, s0.x1);
      const elemente: Element[] = s0.feder
        ? [s0.feder.element(len, dd)]
        : s0.nut && len > 12
          ? [{ kind: 'passfeder', anzahl: 1, xRel: 5, laenge: Math.round(len - 10) }]
          : [];
      out.push(ab(s0.art, s0.name, dd, len, { elemente }));
    }
    x = s0.x1;
  });
  if (hi - x > 5) out.push(ab('wellenende', 'Wellenende rechts', dMin(x, hi), hi - x));
  else if (out.length && hi > x) out[out.length - 1].l = Math.round((out[out.length - 1].l + hi - x) * 10) / 10;
  if (out.length === 0) return { abschnitte: [] };
  // Der Bund ist das Zwischenstück zwischen den Lagern, das der Mitte am nächsten liegt. Von ihm aus wird zu beiden
  // Enden hin um 5 mm je Abschnitt abgestuft, damit sich Lager und Naben von den Enden her montieren lassen.
  // Die Stufung wird von außen nach innen aufgebaut, so dass kein Abschnitt dünner als d' wird.
  const mitte = (e.xA + e.xB) / 2;
  const innen = luecken.filter((l) => l.xm > Math.min(e.xA, e.xB) && l.xm < Math.max(e.xA, e.xB));
  let iMax: number;
  if (innen.length) {
    iMax = innen.reduce((m, l) => (Math.abs(l.xm - mitte) < Math.abs(m.xm - mitte) ? l : m)).i;
    out[iMax].name = 'Bund';
  } else {
    iMax = out.reduce((m, a, i) => (a.d > out[m].d ? i : m), 0);
  }
  for (let i = 1; i <= iMax; i++) out[i].d = Math.max(out[i].d, out[i - 1].d + 5);
  for (let i = out.length - 2; i >= iMax; i--) out[i].d = Math.max(out[i].d, out[i + 1].d + 5);
  if (iMax > 0) out[iMax].d = Math.max(out[iMax].d, out[iMax - 1].d + 5);
  // Übergangsradius etwa d/20 (auf 0,5 mm gerundet), höchstens die Absatzhöhe
  out.forEach((a, i) => {
    const n = out[i + 1];
    if (!n) return;
    const dk = Math.min(a.d, n.d);
    // Am Lagersitz muss der Radius kleiner als die Kantenabrundung des Lagers bleiben
    const lager = a.art === 'lagersitz' ? a : n.art === 'lagersitz' ? n : undefined;
    const rMax = lager ? lagerRadius(lager.d) : Math.ceil(dk / 10) / 2;
    a.uebergang = { kind: 'absatz', r: Math.max(0.5, Math.min(Math.abs(n.d - a.d) / 2, rMax)) };
  });
  return { abschnitte: out };
}

/** Biegemoment (größter Wert im Lastzyklus) aus dem Entwurf, falls vorhanden */
export function mbFunktion(p: Projekt): ((x: number) => number) | undefined {
  const l = p.entwurf ? loeseEntwurf(p.entwurf).ergebnis : undefined;
  if (!l) return undefined;
  return (x) => Math.max(l.spitze.amStelle(x).Mb, l.minus.amStelle(x).Mb);
}

/** Kerbstellen der Gestaltung, bei vorhandenem Entwurf an der ungünstigsten Stelle ausgedehnter Kerben */
export function gestaltungKerbstellen(p: Projekt): Kerbstelle[] {
  const g = p.gestaltung;
  if (!g) return [];
  const c = kerbstellenCache.get(g);
  if (c && c.entwurf === p.entwurf) return c.kerbstellen;
  const ks = kerbstellen(g.abschnitte, mbFunktion(p), g.bohrungen);
  kerbstellenCache.set(g, { entwurf: p.entwurf, kerbstellen: ks });
  return ks;
}

export function deffAusGestaltung(g: Gestaltung): number {
  return groessterDurchmesser(g.abschnitte);
}

export interface Projekt {
  id: string;
  name: string;
  art: BauteilArt;
  /** Werkstoffname aus der Liste oder "eigener" */
  werkstoffName: string;
  eigenerWerkstoff: Material;
  /** für die Wärmebehandlung maßgebender Durchmesser in mm (meist größter Wellendurchmesser) */
  deff: number;
  /** Innendurchmesser bei Hohlwelle (0 = Vollwelle) */
  di: number;
  /** Randschichtbehandlung */
  KV: number;
  hardLayer: boolean;
  sigmaBRand?: number;
  Smin: number;
  /** Angaben für den Bericht */
  bearbeiter?: string;
  /** Teile, die nicht in den Bericht sollen: Modulschlüssel oder `q:<id>` für Querschnitte */
  berichtAus?: string[];
  bemerkung?: string;
  /** optionaler Entwurf (Lager, Lasten, Schnittgrößen) */
  entwurf?: Entwurf;
  /** optionale Gestaltung (Wellenabschnitte) */
  gestaltung?: Gestaltung;
  /** optional: Zeitfestigkeit oder Lastkollektiv nach DIN 743-4 (fehlt = Dauerfestigkeit nach Teil 1) */
  betrieb?: Betrieb;
  /** optionale Wälzlagerauslegung (Lagerstellen A und B) */
  lagerung?: Lagerauslegung;
  /** optionales Modul Verbindungen: Eingaben der Passfederverbindungen (angelegt = vorhanden) */
  verbindungen?: PassfederVerbindung[];
  /** Betriebsdrehzahl der Welle in 1/min (für Lager und Lastspielzahlen) */
  drehzahl?: number;
  /** deff aus der Gestaltung (größter Durchmesser) oder eigene Eingabe */
  deffQuelle?: 'gestaltung' | 'eigen';
  querschnitte: Querschnitt[];
  geaendert: string;
  /** noch nicht geänderte Standardwerte der Welle, des Entwurfs und der Ermüdung (Pfad → vorbelegter Wert), siehe standard.ts */
  standard?: Standardwerte;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

const keineLast = (): LastEingabe => ({ verlauf: 'keine', wert: 0, mittel: 0, amplitude: 0 });

export function neuerQuerschnitt(nr: number, d = 40): Querschnitt {
  const q: Querschnitt = {
    id: uid(),
    name: `Querschnitt ${nr}`,
    d,
    notch: { kind: 'absatz', D: Math.round(d * 1.2), r: 2 },
    oberflaeche: { Rz: 6.3 },
    lasten: {
      F: keineLast(),
      Mb: { verlauf: 'umlaufend', wert: 0, mittel: 0, amplitude: 0 },
      Mt: { verlauf: 'statisch', wert: 0, mittel: 0, amplitude: 0 },
    },
    stossfaktor: 1,
    lastfall: 2,
    lastQuelle: 'eigen',
    geoQuelle: 'eigen',
  };
  return { ...q, standard: querschnittStandard(q) };
}

export function neuesProjekt(name = 'Neue Welle'): Projekt {
  const p: Projekt = {
    id: uid(),
    name,
    art: 'welle',
    werkstoffName: '42CrMo4',
    eigenerWerkstoff: { name: 'eigener Werkstoff', group: 'verguetungsstahl', sigmaB: 700, sigmaS: 500 },
    deff: 50,
    di: 0,
    KV: 1,
    hardLayer: false,
    Smin: 1.2,
    querschnitte: [],
    geaendert: new Date().toISOString(),
  };
  return { ...p, standard: { ...eintraege(p, PROJEKT_STD), ...eintraege(neuerBetrieb(), BETRIEB_STD, undefined, 'betrieb.') } };
}

/** übliche Rautiefe Rz in µm je Art des Abschnitts (Vorschlag für neue Querschnitte) */
export const RZ_ART: Record<Abschnitt['art'], number> = {
  lagersitz: 3.2,
  dichtung: 3.2,
  nabensitz: 6.3,
  wellenende: 6.3,
  gewinde: 16,
  zylinder: 16,
  kegel: 16,
};

/**
 * Vorgeschlagene Rautiefe für eine Kerbstelle: Art des Abschnitts; an einem Übergang zählt der Abschnitt mit dem kleineren
 * Durchmesser, denn dort liegt der Kerbgrund (Radius oder Freistich).
 */
export function rauheitFuer(abschnitte: Abschnitt[], k: Kerbstelle): number {
  const i = abschnitte.findIndex((a) => a.id === k.abschnittId);
  if (i < 0) return 6.3;
  const a = abschnitte[i];
  const n = abschnitte[i + 1];
  const massgebend = k.id === `${a.id}:uebergang` && n && n.d < a.d ? n : a;
  return RZ_ART[massgebend.art];
}

/** Beispielprojekt: Zwischenwelle mit Kupplungsmoment und Ritzel, Entwurf, Gestaltung und ein verknüpfter Querschnitt */
export function beispielProjekt(): Projekt {
  const p0: Projekt = {
    ...neuesProjekt('Beispiel: Ritzelwelle'),
    entwurf: {
      ...neuerEntwurf(),
      lasten: [
        { id: uid(), art: 'moment', name: 'Drehmoment 1', x: 20, T: 200 },
        { id: uid(), art: 'zahnrad', name: 'Ritzel', x: 200, d: 60, beta: 0, alphaN: 20, flanke: 'rechts', phi: 0, T: -200 },
      ],
    },
  };
  const p: Projekt = { ...p0, gestaltung: neueGestaltung(p0), standard: { ...p0.standard, ...entwurfStandard(p0.entwurf!) } };
  const mb = mbFunktion(p);
  const ks = kerbstellen(p.gestaltung!.abschnitte, mb, p.gestaltung!.bohrungen);
  // Querschnitt an der Kerbstelle mit dem größten Biegemoment
  const k = ks.reduce<(typeof ks)[number] | undefined>((m, x) => (!m || (mb ? mb(x.x) / x.d ** 3 > mb(m.x) / m.d ** 3 : false) ? x : m), undefined);
  if (!k) return p;
  const q: Querschnitt = { ...neuerQuerschnitt(1, k.d), name: k.name, x: k.x, geoQuelle: 'gestaltung', kerbstelle: k.id, lastQuelle: 'entwurf', oberflaeche: { Rz: rauheitFuer(p.gestaltung!.abschnitte, k) }, eigenerName: false };
  return { ...p, querschnitte: [{ ...q, standard: querschnittStandard(q) }] };
}

/** Mittelwert und Amplitude aus dem gewählten Lastverlauf */
export function mittelAmplitude(l: LastEingabe): { m: number; a: number } {
  switch (l.verlauf) {
    case 'keine':
      return { m: 0, a: 0 };
    case 'statisch':
      return { m: l.wert, a: 0 };
    case 'wechselnd':
    case 'umlaufend':
      return { m: 0, a: Math.abs(l.wert) };
    case 'schwellend':
      return { m: l.wert / 2, a: Math.abs(l.wert) / 2 };
    case 'allgemein':
      return { m: l.mittel, a: Math.abs(l.amplitude) };
  }
}

export function werkstoff(p: Projekt): Material {
  if (p.werkstoffName === 'eigener') return p.eigenerWerkstoff;
  return findMaterial(p.werkstoffName) ?? p.eigenerWerkstoff;
}

// ---------- Lasten aus dem Entwurf ----------

/** Lasten eines Querschnitts an der Stelle x aus dem Entwurf (KA-fach), sofern möglich */
export function entwurfsLasten(
  p: Projekt,
  x: number | undefined,
): { lasten: Querschnitt['lasten']; stossfaktor: number; schnitt: Schnittgroessen } | { fehler: string } {
  const e = p.entwurf;
  if (!e) return { fehler: 'Für diese Welle ist kein Entwurf angelegt.' };
  if (x === undefined || !Number.isFinite(x)) return { fehler: 'Für Lasten aus dem Entwurf fehlt die Lage x des Querschnitts (Schritt „Geometrie und Kerbe“).' };
  const { ergebnis, fehler } = loeseEntwurf(e);
  if (!ergebnis) return { fehler: `Der Entwurf ist nicht berechenbar: ${fehler}` };
  const s = ergebnis.spitze.amStelle(x);
  const m = ergebnis.mittel.amStelle(x);
  const a = ergebnis.ampl.amStelle(x);
  const KA = e.KA;
  // Mittelwert und Amplitude in eine Lasteingabe übersetzen (alle Anteile phasengleich)
  const last = (mittel: number, amplitude: number): LastEingabe => {
    const mw = KA * mittel;
    const am = KA * Math.abs(amplitude);
    const eps = 1e-9 * Math.max(1, Math.abs(mw), am);
    if (Math.abs(mw) < eps && am < eps) return { verlauf: 'keine', wert: 0, mittel: 0, amplitude: 0 };
    if (am < eps) return { verlauf: 'statisch', wert: mw, mittel: 0, amplitude: 0 };
    if (Math.abs(mw) < eps) return { verlauf: 'wechselnd', wert: am, mittel: 0, amplitude: 0 };
    if (Math.abs(Math.abs(mw) - am) < eps) return { verlauf: 'schwellend', wert: Math.sign(mw) * 2 * am, mittel: 0, amplitude: 0 };
    return { verlauf: 'allgemein', wert: 0, mittel: mw, amplitude: am };
  };
  // Biegung: bei drehender Welle Umlaufbiegung mit dem größten Moment im Lastzyklus
  const MbMax = Math.max(ergebnis.spitze.amStelle(x).Mb, ergebnis.minus.amStelle(x).Mb);
  const Mb: LastEingabe = e.umlaufend
    ? MbMax < 1e-9
      ? { verlauf: 'keine', wert: 0, mittel: 0, amplitude: 0 }
      : { verlauf: 'umlaufend', wert: KA * MbMax, mittel: 0, amplitude: 0 }
    : last(m.Mb, Math.hypot(a.Mby, a.Mbz));
  // Torsion: Vorzeichen so, dass der Mittelwert positiv ist
  const sT = Math.sign(m.T) || 1;
  return {
    lasten: { Mb, Mt: last(sT * m.T, a.T), F: last(m.N, a.N) },
    stossfaktor: e.stossfaktor,
    schnitt: s,
  };
}

/** verknüpfte Kerbstelle eines Querschnitts, falls Geometrie aus der Gestaltung gewählt ist */
export function verknuepfteKerbstelle(p: Projekt, q: Querschnitt): Kerbstelle | undefined {
  if (q.geoQuelle !== 'gestaltung' || !p.gestaltung || !q.kerbstelle) return undefined;
  return gestaltungKerbstellen(p).find((k) => k.id === q.kerbstelle);
}

/** Querschnitt mit der tatsächlich wirksamen Geometrie (Gestaltung) und den wirksamen Lasten (Entwurf) */
export function wirksam(p: Projekt, q: Querschnitt): Querschnitt {
  let r = q;
  const k = verknuepfteKerbstelle(p, q);
  if (k) r = { ...r, d: k.d, di: k.di, notch: k.notch, x: k.x, ...(q.eigenerName ? {} : { name: k.name }) };
  if (r.lastQuelle !== 'entwurf') return r;
  const l = entwurfsLasten(p, r.x);
  if ('fehler' in l) return r;
  return { ...r, lasten: l.lasten, stossfaktor: l.stossfaktor };
}

/**
 * Querschnitte in der Reihenfolge entlang der Welle mit Kennung: verknüpfte Querschnitte tragen die Nummer ihrer Kerbstelle
 * (K1, K2 … wie in der Gestaltung), freie Querschnitte Q1, Q2 …
 */
export function querschnittListe(p: Projekt): { q: Querschnitt; w: Querschnitt; kennung: string }[] {
  const ks = gestaltungKerbstellen(p);
  let frei = 0;
  const liste = p.querschnitte.map((q, i) => {
    const w = wirksam(p, q);
    const ki = verknuepfteKerbstelle(p, q) ? ks.findIndex((k) => k.id === q.kerbstelle) : -1;
    return { q, w, ki, i };
  });
  liste.sort((a, b) => (a.w.x ?? Infinity) - (b.w.x ?? Infinity) || a.i - b.i);
  return liste.map(({ q, w, ki }) => ({ q, w, kennung: ki >= 0 ? `K${ki + 1}` : `Q${++frei}` }));
}

/** Kennung (K… oder Q…) je Querschnitts-id */
export function querschnittKennungen(p: Projekt): Map<string, string> {
  return new Map(querschnittListe(p).map(({ q, kennung }) => [q.id, kennung]));
}

/** neuer Querschnitt, verknüpft mit einer Kerbstelle der Gestaltung */
export function querschnittAusKerbstelle(p: Projekt, k: Kerbstelle, nr: number): Querschnitt {
  const q: Querschnitt = {
    ...neuerQuerschnitt(nr, k.d),
    name: k.name,
    d: k.d,
    notch: k.notch,
    x: k.x,
    geoQuelle: 'gestaltung',
    kerbstelle: k.id,
    lastQuelle: p.entwurf ? 'entwurf' : 'eigen',
    oberflaeche: { Rz: rauheitFuer(p.gestaltung?.abschnitte ?? [], k) },
    eigenerName: false,
  };
  return { ...q, standard: querschnittStandard(q) };
}

export type KerbStatus = 'angelegt' | 'kritisch' | 'offen';

/**
 * Status der Kerbstellen für die Übersicht: angelegt (Querschnitt vorhanden), kritisch (noch kein Querschnitt, vorläufige
 * Sicherheit mit Entwurfslasten und Rauheit nach Art unter 2·S_min) oder offen. s ist die vorläufige Sicherheit min(S_D, S_F).
 */
export function kerbstellenStatus(p: Projekt): { k: Kerbstelle; nr: number; status: KerbStatus; s?: number; q?: Querschnitt }[] {
  const ks = gestaltungKerbstellen(p);
  return ks.map((k, i) => {
    const q = p.querschnitte.find((x) => x.geoQuelle === 'gestaltung' && x.kerbstelle === k.id);
    if (q) return { k, nr: i + 1, status: 'angelegt' as const, q };
    let s: number | undefined;
    if (p.entwurf) {
      const { result } = berechne(p, querschnittAusKerbstelle(p, k, 0));
      if (result) {
        const v = Math.min(ermuedung(result).S, result.SF);
        if (Number.isFinite(v)) s = v;
      }
    }
    return { k, nr: i + 1, status: s !== undefined && s < 2 * p.Smin ? ('kritisch' as const) : ('offen' as const), s };
  });
}

/** Fehler der Geometrieübernahme aus der Gestaltung */
export function geoFehler(p: Projekt, q: Querschnitt): string | undefined {
  if (q.geoQuelle !== 'gestaltung' || !p.gestaltung) return undefined;
  if (!q.kerbstelle) return 'Bitte eine Kerbstelle der Gestaltung auswählen.';
  if (!verknuepfteKerbstelle(p, q)) return 'Die verknüpfte Kerbstelle gibt es in der Gestaltung nicht mehr. Bitte neu auswählen.';
  return undefined;
}

export function rechenEingabe(p: Projekt, qEingabe: Querschnitt): CrossSectionInput {
  const q = wirksam(p, qEingabe);
  const comp = (l: LastEingabe) => {
    const { m, a } = mittelAmplitude(l);
    return { m, a, max: q.stossfaktor * (Math.abs(m) + a) * (m < 0 ? -1 : 1) };
  };
  const Mt = p.art === 'achse' ? { m: 0, a: 0, max: 0 } : comp(q.lasten.Mt);
  return {
    d: q.d,
    di: q.di ?? p.di,
    deff: p.deff,
    notch: q.notch,
    material: werkstoff(p),
    surface: { Rz: q.oberflaeche.Rz, KV: p.KV, hardLayer: p.hardLayer, sigmaBRand: p.sigmaBRand },
    loads: { F: comp(q.lasten.F), Mb: comp(q.lasten.Mb), Mt },
    loadCase: q.lastfall,
    Smin: p.Smin,
    betrieb: p.betrieb && p.betrieb.art !== 'dauer' ? p.betrieb : undefined,
  };
}

/** Standardangaben für den Nachweis nach DIN 743-4 */
export function neuerBetrieb(): Betrieb {
  return { art: 'dauer', NL: 1e5, stufen: [{ faktor: 1, n: 1e4 }, { faktor: 0.5, n: 1e6 }], parameter: { ...WOEHLER_STANDARD } };
}

/** maßgebende Sicherheit gegen Ermüdungsbruch: Teil 4, sofern gewählt, sonst S_D nach Teil 1 */
export function ermuedung(r: CrossSectionResult): { S: number; name: string; ref: string; teil4: boolean } {
  if (r.teil4) {
    const zeit = Object.values(r.teil4.komponenten).some((c) => c?.zeit);
    return { S: r.teil4.S, name: 'Ermüdungsbruch', ref: `DIN 743-4, Gl. (${zeit ? 15 : 16})`, teil4: true };
  }
  return { S: r.SD, name: 'Dauerbruch', ref: 'DIN 743-1, Gl. (2)', teil4: false };
}

/** Fehler in den Angaben nach DIN 743-4 */
export function betriebFehler(p: Projekt): string | undefined {
  const b = p.betrieb;
  if (!b || b.art === 'dauer') return undefined;
  const w = b.parameter;
  if (!(w.qSigma > 0 && w.qTau > 0)) return 'Die Wöhlerlinienexponenten müssen größer als 0 sein.';
  if (!(w.ND > w.NS && w.NS > 0)) return 'Es muss 0 < NS < ND gelten.';
  if (!(w.DM > 0)) return 'Die Minersumme DM muss größer als 0 sein.';
  if (b.art === 'zeit' && !(b.NL > 0)) return 'Die geforderte Lastspielzahl NL muss größer als 0 sein.';
  if (b.art === 'kollektiv') {
    if (b.stufen.some((s) => s.faktor < 0 || s.n < 0)) return 'Lastfaktoren und Lastspielzahlen dürfen nicht negativ sein.';
    if (!b.stufen.some((s) => s.faktor > 0 && s.n > 0)) return 'Das Lastkollektiv braucht mindestens eine Stufe mit Lastfaktor und Lastspielzahl größer als 0.';
  }
  return undefined;
}

/** Berechnet einen Querschnitt; liefert bei ungültigen Eingaben eine Fehlermeldung */
export function berechne(p: Projekt, q: Querschnitt): { result?: CrossSectionResult; fehler?: string } {
  const qw = wirksam(p, q);
  const f = geoFehler(p, q) ?? pruefeEingaben(p, qw) ?? lastFehler(p, qw) ?? betriebFehler(p);
  if (f) return { fehler: f };
  try {
    const result = berechneQuerschnitt(rechenEingabe(p, q));
    if (!Number.isFinite(result.SF) && !Number.isFinite(result.SD)) {
      return { result, fehler: 'Es sind noch keine Belastungen eingegeben.' };
    }
    return { result };
  } catch (e) {
    return { fehler: String(e) };
  }
}

export function pruefeEingaben(p: Projekt, q: Querschnitt): string | undefined {
  const w = werkstoff(p);
  if (!(w.sigmaB > 0 && w.sigmaS > 0)) return 'Werkstoffkennwerte fehlen.';
  if (!(q.d > 0)) return 'Der Durchmesser d muss größer als 0 sein.';
  if ((q.di ?? p.di) >= q.d) return 'Der Innendurchmesser muss kleiner als d sein.';
  if (!(p.deff > 0)) return 'deff muss größer als 0 sein.';
  const n = q.notch;
  if ('D' in n && !(n.D > q.d)) return 'Der große Durchmesser D muss größer als d sein.';
  if ('r' in n && !(n.r > 0)) return 'Der Radius r muss größer als 0 sein.';
  if (n.kind === 'rechtecknut' && !(n.m > 0)) return 'Die Nutbreite m muss größer als 0 sein.';
  if (n.kind === 'querbohrung' && !(n.dL > 0 && n.dL < q.d)) return 'Der Bohrungsdurchmesser muss zwischen 0 und d liegen.';
  return undefined;
}

/** Fehler der Lastübernahme aus dem Entwurf; nur wenn der Entwurf existiert (sonst gelten die eigenen Werte) */
export function lastFehler(p: Projekt, q: Querschnitt): string | undefined {
  if (q.lastQuelle !== 'entwurf' || !p.entwurf) return undefined;
  const r = entwurfsLasten(p, wirksam(p, q).x);
  return 'fehler' in r ? r.fehler : undefined;
}

// ---------- Speicherung ----------

/** Schlüssel und Exportkennung behalten den alten Namen, damit gespeicherte Projekte und Dateien gültig bleiben */
const KEY = 'din743-projekte-v2';
/** Schlüssel der Version 1; wird nur gelesen und nie überschrieben */
const KEY_V1 = 'din743-projekte-v1';

/**
 * Bringt ein gespeichertes oder importiertes Projekt beliebiger Version auf den aktuellen Stand.
 * Fehlende Felder werden mit Standardwerten ergänzt; v1-Feld `position` wird zu `x`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migriereProjekt(raw: any): Projekt {
  const basis = neuesProjekt();
  const querschnitte: Querschnitt[] = Array.isArray(raw?.querschnitte)
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      raw.querschnitte.map((q: any, i: number) => {
        const { position, ...rest } = q ?? {};
        const neu: Querschnitt = { ...neuerQuerschnitt(i + 1), ...rest };
        if (neu.x === undefined && typeof position === 'number') neu.x = position;
        if (neu.lastQuelle !== 'entwurf') neu.lastQuelle = 'eigen';
        if (neu.geoQuelle !== 'gestaltung') neu.geoQuelle = 'eigen';
        // ältere Stände: Standardwerte aus dem Vergleich mit den Vorgaben ermitteln
        if (!rest.standard) neu.standard = querschnittStandard(neu, true);
        return neu;
      })
    : [];
  const entwurf = raw?.entwurf ? migriereEntwurf(raw.entwurf) : undefined;
  const ids = new Map<string, IdZiel>();
  const gestaltung = raw?.gestaltung ? migriereGestaltung(raw.gestaltung, ids) : undefined;
  // verknüpfte Kerbstellen, deren Kennung sich durch die Umstellung geändert hat
  for (const q of querschnitte) {
    const z = q.kerbstelle ? ids.get(q.kerbstelle) : undefined;
    if (typeof z === 'string') q.kerbstelle = z;
    else if (z) q.kerbstelle = q.x !== undefined && Math.abs(q.x - z.xLinks) < 1e-6 ? z.links : z.rechts;
  }
  const betrieb = raw?.betrieb ? migriereBetrieb(raw.betrieb) : undefined;
  const p: Projekt = { ...basis, ...raw, entwurf, gestaltung, querschnitte, betrieb, lagerung: undefined };
  if (raw?.lagerung) p.lagerung = migriereLagerung(raw.lagerung, p);
  p.verbindungen = raw?.verbindungen ? migriereVerbindungen(raw.verbindungen, p) : undefined;
  if (!raw?.standard) p.standard = projektStandardAlt(p);
  // Namen verknüpfter Querschnitte: bisher fest übernommen; selbst geänderte Namen bleiben erhalten
  const ks = gestaltung ? kerbstellen(gestaltung.abschnitte, undefined, gestaltung.bohrungen) : [];
  for (const q of querschnitte) {
    if (q.eigenerName !== undefined || q.geoQuelle !== 'gestaltung') continue;
    const k = ks.find((x) => x.id === q.kerbstelle);
    q.eigenerName = k ? !k.name.startsWith(q.name) : true;
  }
  return p;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function migriereBetrieb(raw: any): Betrieb {
  const b = neuerBetrieb();
  const zahl = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    art: raw.art === 'zeit' || raw.art === 'kollektiv' ? raw.art : 'dauer',
    NL: zahl(raw.NL, b.NL),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    stufen: Array.isArray(raw.stufen) ? raw.stufen.map((s: any) => ({ faktor: zahl(s?.faktor, 0), n: zahl(s?.n, 0) })) : b.stufen,
    parameter: Object.fromEntries(
      Object.entries(WOEHLER_STANDARD).map(([k, v]) => [k, zahl(raw.parameter?.[k], v)]),
    ) as unknown as Betrieb['parameter'],
  };
}

/** neue Kennung einer Kerbstelle; bei einem Pressverband je nach Lage des Querschnitts die linke oder rechte Nabenkante */
type IdZiel = string | { links: string; rechts: string; xLinks: number };

/**
 * Ältere Gestaltungen: Der Pressverband war erst ein Element ohne Lage, dann eine Eigenschaft des Abschnitts; jetzt ist er
 * ein Element mit Nabenbereich (anfangs der ganze Abschnitt). Profilwellen ohne Lage galten über den ganzen Abschnitt mit d als Fußkreis.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function migriereGestaltung(raw: any, ids: Map<string, IdZiel>): Gestaltung {
  let x0 = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const abschnitte: Abschnitt[] = (Array.isArray(raw.abschnitte) ? raw.abschnitte : []).map((a: any) => {
    const start = x0;
    x0 += Number(a.l) || 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const alt: any[] = Array.isArray(a.elemente) ? a.elemente : [];
    const veraltet = a.pressverband !== undefined || alt.some((e) => (e.kind === 'pressverband' || e.kind === 'keilwelle') && e.xRel === undefined);
    if (!veraltet) return a;
    const { pressverband: pvAlt, ...rest } = a;
    const elemente: Element[] = [];
    const pv = (altId: string) => {
      const n = elemente.length;
      elemente.push({ kind: 'pressverband', xRel: 0, laenge: a.l });
      ids.set(altId, { links: `${a.id}:pressverband:${n}:links`, rechts: `${a.id}:pressverband:${n}:rechts`, xLinks: start });
    };
    alt.forEach((e, j) => {
      if (e.kind === 'pressverband' && e.xRel === undefined) return pv(`${a.id}:pressverband:${j}`);
      const neu = e.kind === 'keilwelle' && e.xRel === undefined ? { ...e, xRel: 0, laenge: a.l, df: a.d, auslauf: 0 } : e;
      ids.set(`${a.id}:${e.kind}:${j}`, `${a.id}:${e.kind}:${elemente.length}`);
      elemente.push(neu);
    });
    if (pvAlt) pv(`${a.id}:pressverband`);
    return { ...rest, elemente };
  });
  return { ...raw, abschnitte };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function migriereEntwurf(raw: any): Entwurf {
  const { mtVerlauf, ...rest } = raw;
  const e: Entwurf = { ...neuerEntwurf(), ...rest, lasten: Array.isArray(raw.lasten) ? raw.lasten : [] };
  if (typeof e.umlaufend !== 'boolean') e.umlaufend = true;
  // frühere Einstellung „Verlauf der Torsion“ auf die Drehmomentlasten übertragen
  if (mtVerlauf && mtVerlauf !== 'statisch') {
    e.lasten = e.lasten.map((l) => (l.zeit || l.art === 'kraft' ? l : { ...l, zeit: mtVerlauf }));
  }
  return e;
}

// ---------- Standardwerte ----------

/** Felder der Welle mit Vorgabewert */
const PROJEKT_STD = ['art', 'werkstoffName', 'deff', 'di', 'KV', 'hardLayer', 'Smin', 'eigenerWerkstoff.group', 'eigenerWerkstoff.sigmaB', 'eigenerWerkstoff.sigmaS'];
const BETRIEB_STD = ['NL', 'stufen', ...Object.keys(WOEHLER_STANDARD).map((k) => `parameter.${k}`)];
const ENTWURF_STD = ['xA', 'xB', 'festlager', 'KA', 'stossfaktor', 'umlaufend', 'SD'];

/** Felder einer Entwurfslast mit Vorgabewert; Kräfte einer Einzelkraft nicht, denn 0 ist dort eine übliche Eingabe */
const LAST_STD: Record<EntwurfLast['art'], string[]> = {
  zahnrad: ['x', 'd', 'T', 'beta', 'alphaN', 'flanke', 'phi', 'zeit'],
  kraft: ['x', 'zeit'],
  moment: ['x', 'T', 'zeit'],
};

/** Vorgabewerte einer neuen Entwurfslast (ohne Lage x) */
export const LAST_VORGABE = {
  zahnrad: { d: 100, beta: 0, alphaN: 20, flanke: 'rechts', phi: 0, T: 0, zeit: 'statisch' },
  kraft: { zeit: 'statisch' },
  moment: { T: 0, zeit: 'statisch' },
} as const;

export const Q_GEO_STD = ['d', 'notch.kind', 'notch.D', 'notch.r', 'notch.m', 'notch.dL', 'notch.anzahl', 'notch.profil', 'notch.umlaufend',
  ...['alpha', 'G', 'beta'].flatMap((g) => ['zd', 'b', 't'].map((l) => `notch.${g}.${l}`))];
export const Q_OFL_STD = ['oberflaeche.Rz'];
export const Q_LAST_STD = ['lasten.Mb.verlauf', 'lasten.Mb.wert', 'lasten.Mt.verlauf', 'lasten.Mt.wert', 'lasten.F.verlauf', 'lasten.F.wert', 'stossfaktor'];

/** Einträge für die Standardwerte des Entwurfs (ohne Lasten; die werden beim Hinzufügen eingetragen) */
export function entwurfStandard(e: Entwurf): Standardwerte {
  return eintraege(e, ENTWURF_STD, undefined, 'entwurf.');
}

/** Einträge für eine Entwurfslast; mit `vergleich` nur die Felder, die noch den Vorgabewert haben (ohne Lage x) */
export function lastStandard(l: EntwurfLast, vergleich = false): Standardwerte {
  const mitZeit = { ...l, zeit: l.zeit ?? 'statisch' };
  const pfade = LAST_STD[l.art].filter((k) => !vergleich || k !== 'x');
  return eintraege(mitZeit, pfade, vergleich ? LAST_VORGABE[l.art] : undefined, `entwurf.lasten#${l.id}.`);
}

/**
 * Standardwerte eines Querschnitts. Übernommene Werte zählen nicht: Geometrie aus der Gestaltung, Rauheit nach Art des
 * Abschnitts, Lasten aus dem Entwurf. Mit `vergleich` (ältere Stände) nur Felder, die noch den Vorgabewert haben.
 */
export function querschnittStandard(q: Querschnitt, vergleich = false): Standardwerte {
  const pfade = [
    ...(q.geoQuelle === 'eigen' ? Q_GEO_STD : []),
    ...(q.geoQuelle === 'eigen' && !q.kerbstelle ? Q_OFL_STD : []),
    ...(q.lastQuelle === 'eigen' ? Q_LAST_STD : []),
    'lastfall',
  ];
  if (!vergleich) return eintraege(q, pfade);
  const basis = { ...neuerQuerschnitt(1), standard: undefined };
  const vorgabe = { ...basis, notch: standardKerbe(q.notch.kind, basis.d, { kind: 'none' }) };
  return eintraege(q, pfade, vorgabe);
}

/** Standardwerte eines älteren Projekts durch Vergleich mit den Vorgabewerten */
function projektStandardAlt(p: Projekt): Standardwerte {
  const e = p.entwurf;
  return {
    ...eintraege(p, PROJEKT_STD.filter((k) => k !== 'deff' || p.deffQuelle !== 'gestaltung'), neuesProjekt()),
    ...eintraege(p.betrieb ?? neuerBetrieb(), BETRIEB_STD, neuerBetrieb(), 'betrieb.'),
    ...(e ? eintraege(e, ENTWURF_STD, neuerEntwurf(), 'entwurf.') : {}),
    ...(e ? e.lasten.reduce((s, l) => ({ ...s, ...lastStandard(l, true) }), {}) : {}),
  };
}

/** Patch zum Anlegen des Entwurfs */
export function entwurfAnlegen(p: Projekt): Partial<Projekt> {
  const entwurf = neuerEntwurf();
  return { entwurf, standard: { ...p.standard, ...entwurfStandard(entwurf) } };
}

/** Nach einer Änderung: Standardwerte entfernen, deren Wert sich geändert hat */
export function pflegeStandard(alt: Projekt, neu: Projekt): Projekt {
  const standard = bereinigeStandard(alt.standard, neu.standard, alt, neu);
  let qGeaendert = false;
  const querschnitte = neu.querschnitte.map((q) => {
    const a = alt.querschnitte.find((x) => x.id === q.id);
    const s = a ? bereinigeStandard(a.standard, q.standard, a, q) : q.standard;
    if (s === q.standard) return q;
    qGeaendert = true;
    return { ...q, standard: s };
  });
  if (standard === neu.standard && !qGeaendert) return neu;
  return { ...neu, standard, querschnitte };
}

/** Patch für den Querschnitt, wenn Werte aus einem anderen Schritt als eigene Werte übernommen werden */
export function ohneStandard(q: Querschnitt, pfade: string[]): Standardwerte {
  return ohne(q.standard, pfade);
}

export function laden(): Projekt[] {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(KEY_V1);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.map(migriereProjekt) : [];
  } catch {
    return [];
  }
}

export function speichern(projekte: Projekt[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(projekte));
  } catch {
    /* Speicher nicht verfügbar */
  }
}

export interface ExportDatei {
  format: 'din743-rechner';
  version: 1 | 2;
  projekt: Projekt;
}

export function exportiere(p: Projekt) {
  const data: ExportDatei = { format: 'din743-rechner', version: 2, projekt: p };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${p.name.replace(/[^\wäöüÄÖÜß-]+/g, '_') || 'welle'}.shaftcheck.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importiere(text: string): Projekt {
  const data = JSON.parse(text) as ExportDatei;
  if (data?.format !== 'din743-rechner' || !data.projekt) throw new Error('Keine gültige ShaftCheck-Datei.');
  return { ...migriereProjekt(data.projekt), id: uid(), geaendert: new Date().toISOString() };
}

/** Richtdurchmesser d'(x) aus dem Entwurf (größter Wert im Lastzyklus) */
export function dStrichFunktion(p: Projekt): ((x: number) => number) | undefined {
  const e = p.entwurf;
  const l = e ? loeseEntwurf(e).ergebnis : undefined;
  if (!e || !l) return undefined;
  return (x) => {
    const a0 = alpha0An(e, l, x);
    return Math.max(richtdurchmesser(p, e, l.spitze.amStelle(x), a0), richtdurchmesser(p, e, l.minus.amStelle(x), a0));
  };
}
