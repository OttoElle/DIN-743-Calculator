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
  type Einzellast,
  type Schnittgroessen,
  findMaterial,
  type CrossSectionInput,
  type CrossSectionResult,
  type LoadCase,
  type Material,
  type Notch,
} from '../core';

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
    lasten: [
      { id: uid(), art: 'moment', name: 'Kupplung', x: 20, T: 200 },
      { id: uid(), art: 'zahnrad', name: 'Ritzel', x: 200, d: 60, beta: 0, alphaN: 20, flanke: 'rechts', phi: 0, T: -200 },
    ],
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

/** Löst den Entwurf; liefert bei ungültigen Eingaben eine Fehlermeldung */
export function loeseEntwurf(e: Entwurf): { ergebnis?: EntwurfLoesung; fehler?: string } {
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
  bemerkung?: string;
  /** optionaler Entwurf (Lager, Lasten, Schnittgrößen) */
  entwurf?: Entwurf;
  querschnitte: Querschnitt[];
  geaendert: string;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

const keineLast = (): LastEingabe => ({ verlauf: 'keine', wert: 0, mittel: 0, amplitude: 0 });

export function neuerQuerschnitt(nr: number, d = 40): Querschnitt {
  return {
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
}

export function neuesProjekt(name = 'Neue Welle'): Projekt {
  return {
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

/** Querschnitt mit den tatsächlich wirksamen Lasten (aus dem Entwurf, falls so gewählt und möglich) */
export function wirksam(p: Projekt, q: Querschnitt): Querschnitt {
  if (q.lastQuelle !== 'entwurf') return q;
  const r = entwurfsLasten(p, q.x);
  if ('fehler' in r) return q;
  return { ...q, lasten: r.lasten, stossfaktor: r.stossfaktor };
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
    di: p.di,
    deff: p.deff,
    notch: q.notch,
    material: werkstoff(p),
    surface: { Rz: q.oberflaeche.Rz, KV: p.KV, hardLayer: p.hardLayer, sigmaBRand: p.sigmaBRand },
    loads: { F: comp(q.lasten.F), Mb: comp(q.lasten.Mb), Mt },
    loadCase: q.lastfall,
    Smin: p.Smin,
  };
}

/** Berechnet einen Querschnitt; liefert bei ungültigen Eingaben eine Fehlermeldung */
export function berechne(p: Projekt, q: Querschnitt): { result?: CrossSectionResult; fehler?: string } {
  const f = pruefeEingaben(p, q) ?? lastFehler(p, q);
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
  if (p.di >= q.d) return 'Der Innendurchmesser muss kleiner als d sein.';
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
  const r = entwurfsLasten(p, q.x);
  return 'fehler' in r ? r.fehler : undefined;
}

// ---------- Speicherung ----------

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
        return neu;
      })
    : [];
  const entwurf = raw?.entwurf ? migriereEntwurf(raw.entwurf) : undefined;
  return { ...basis, ...raw, entwurf, querschnitte };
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
  a.download = `${p.name.replace(/[^\wäöüÄÖÜß-]+/g, '_') || 'welle'}.din743.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importiere(text: string): Projekt {
  const data = JSON.parse(text) as ExportDatei;
  if (data?.format !== 'din743-rechner' || !data.projekt) throw new Error('Keine gültige Projektdatei.');
  return { ...migriereProjekt(data.projekt), id: uid(), geaendert: new Date().toISOString() };
}
