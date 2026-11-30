/**
 * Datenmodell der App: Ein Projekt ist eine Welle oder Achse mit Werkstoff und beliebig vielen Querschnitten.
 */
import {
  berechneQuerschnitt,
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

export function rechenEingabe(p: Projekt, q: Querschnitt): CrossSectionInput {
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
  const f = pruefeEingaben(p, q);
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
  return { ...basis, ...raw, querschnitte };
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
