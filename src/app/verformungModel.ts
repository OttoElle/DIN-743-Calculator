/**
 * Optionales Modul Verformung: Durchbiegung, Neigung in den Lagern, Verdrehwinkel und biegekritische Drehzahl.
 * Die Welle kommt aus der Gestaltung (Kontur, Bohrungen), die Lagerstellen und Lasten aus dem Entwurf
 * (Nennwerte ohne K_A). Ohne Entwurf liegen die Lager in der Mitte der Lagersitze; dann gibt es nur die kritische Drehzahl.
 */
import { kontur, verformung, type LagerBauart, type Konturstueck, type VerformungEingabe, type VerformungErgebnis } from '../core';
import { hoechstens, type Kriterium } from './kriterien';
import { lagersitz } from './lagerModel';
import { innendurchmesser, loeseEntwurf, uid, type Welle } from './model';
import { eintraege, type Standardwerte } from './standard';
import type { Wertetabelle } from './ui';

export interface Zusatzmasse {
  id: string;
  name: string;
  /** Lage ab dem linken Wellenende in mm */
  x: number;
  /** Masse in kg */
  m: number;
}

export interface VerformungEinstellungen {
  /** vorbelegte, noch nicht geprüfte Werte (Pfade relativ zu diesem Objekt) */
  standard?: Standardwerte;
  /** Elastizitäts- und Schubmodul in N/mm², Dichte in kg/dm³ */
  E: number;
  G: number;
  rho: number;
  /** zulässige Durchbiegung f_zul = l / fZulTeiler (l = Lagerabstand) */
  fZulTeiler: number;
  /** zulässige Neigung in den Lagern in Winkelminuten */
  neigungA: number;
  neigungB: number;
  /** Verdrehwinkel prüfen (Richtwert aus langen Wellen, bei kurzen Getriebewellen meist nicht maßgebend) */
  phiPruefen: boolean;
  /** zulässiger Verdrehwinkel in °/m */
  phiZul: number;
  /** Betriebsdrehzahl höchstens dieser Anteil der biegekritischen Drehzahl */
  nAbstand: number;
  /** Naben, Zahnräder, Kupplungen: Massen, die nicht zur Wellenkontur gehören */
  zusatzmassen: Zusatzmasse[];
}

/** Richtwerte der zulässigen Schiefstellung je Lagerbauart in Winkelminuten */
export const NEIGUNG_ZUL: Record<LagerBauart, number> = {
  rillenkugel: 10,
  schraegkugel: 2,
  kegelrollen: 2,
  zylinderrollen: 4,
  pendelkugel: 120,
  pendelrollen: 120,
};

export const NEIGUNG_TABELLE: Wertetabelle = {
  titel: 'Zulässige Schiefstellung von Wälzlagern (Richtwerte)',
  quelle: 'Richtwerte aus Herstellerkatalogen; maßgebend ist der Katalog des gewählten Lagers',
  ecke: 'Lagerbauart',
  spalten: [{ label: 'Neigung', sub: 'Winkelminuten' }],
  zeilen: [
    { label: 'Rillenkugellager', sub: 'je nach Lagerluft', werte: [[2, 10]] },
    { label: 'Schrägkugellager, Kegelrollenlager', werte: [[1, 2]] },
    { label: 'Zylinderrollenlager', werte: [[3, 4]] },
    { label: 'Pendelkugel-, Pendelrollenlager', sub: 'winkeleinstellbar', werte: [[60, 120]] },
    { label: 'Gleitlager', sub: 'ohne Einstellbarkeit', werte: [[0.5, 1]] },
  ],
  hinweis: 'Bei Bereichen wird der untere, sichere Wert übernommen.',
};

const STANDARD_PFADE = ['E', 'G', 'rho', 'fZulTeiler', 'neigungA', 'neigungB', 'phiZul', 'nAbstand'];
/** sichtbare Standardwerte: φ′zul nur, wenn der Verdrehwinkel geprüft wird */
export const verformungStandardPasst = (v: VerformungEinstellungen) => (k: string) => k !== 'phiZul' || v.phiPruefen;

export function neueVerformung(p: Welle): VerformungEinstellungen {
  const neigung = (k: 'A' | 'B') => (p.lagerung ? NEIGUNG_ZUL[p.lagerung[k].bauart] : 10);
  return { E: 210000, G: 81000, rho: 7.85, fZulTeiler: 3000, neigungA: neigung('A'), neigungB: neigung('B'), phiPruefen: false, phiZul: 0.25, nAbstand: 0.8, zusatzmassen: [] };
}

export function verformungAnlegen(p: Welle): Partial<Welle> {
  const v = neueVerformung(p);
  return { verformung: { ...v, standard: eintraege(v, STANDARD_PFADE) } };
}

/** grobe Masse eines Zahnrads als Vollscheibe mit Breite 0,25·d (nur als Vorschlag) */
export const zahnradMasse = (d: number, rho: number) => (rho * 1e-6 * Math.PI * d ** 2 * 0.25 * d) / 4;

/** Durchmesser der Kontur an der Stelle x (Kegel linear) */
function durchmesserBei(k: Konturstueck[], x: number): number {
  const s = k.find((s) => x >= s.x0 - 1e-9 && x <= s.x1 + 1e-9);
  if (!s) return 0;
  const t = s.x1 > s.x0 ? (x - s.x0) / (s.x1 - s.x0) : 0;
  return s.dl + t * (s.dr - s.dl);
}

export interface VerformungsDaten {
  eingabe?: VerformungEingabe;
  ergebnis?: VerformungErgebnis;
  /** woher die Lagerstellen kommen */
  lagerQuelle?: 'entwurf' | 'gestaltung';
  /** Lasten aus dem Entwurf vorhanden */
  mitLasten: boolean;
  laenge: number;
  fehler?: string;
  hinweise: string[];
}

const cache = new WeakMap<Welle, VerformungsDaten>();

export function verformungsDaten(p: Welle): VerformungsDaten {
  let r = cache.get(p);
  if (!r) {
    r = rechne(p);
    cache.set(p, r);
  }
  return r;
}

function rechne(p: Welle): VerformungsDaten {
  const v = p.verformung;
  const hinweise: string[] = [];
  const g = p.gestaltung;
  const leer = { mitLasten: false, laenge: 0, hinweise };
  if (!v) return { ...leer, fehler: 'Modul nicht angelegt' };
  if (!g?.abschnitte.length) return { ...leer, fehler: 'Die Wellenkontur fehlt: Gestaltung anlegen und Abschnitte eintragen.' };
  const k = kontur(g.abschnitte);
  const laenge = k[k.length - 1].x1;
  let xA: number | undefined;
  let xB: number | undefined;
  let lagerQuelle: VerformungsDaten['lagerQuelle'];
  if (p.entwurf) {
    xA = p.entwurf.xA;
    xB = p.entwurf.xB;
    lagerQuelle = 'entwurf';
  } else {
    const a = lagersitz(p, 'A');
    const b = lagersitz(p, 'B');
    if (a && b) {
      xA = (a.x0 + a.x1) / 2;
      xB = (b.x0 + b.x1) / 2;
      lagerQuelle = 'gestaltung';
    }
  }
  if (xA === undefined || xB === undefined || Math.abs(xB - xA) < 1e-6)
    return { ...leer, laenge, fehler: 'Die Lagerstellen fehlen: Entwurf anlegen oder zwei Lagersitze in der Gestaltung vorsehen.' };
  for (const x of [xA, xB]) if (x < 0 || x > laenge) return { ...leer, laenge, lagerQuelle, fehler: `Ein Lager (x = ${x} mm) liegt außerhalb der Wellenkontur (0 bis ${laenge} mm).` };

  const zustaende: VerformungEingabe['zustaende'] = [];
  if (p.entwurf) {
    const l = loeseEntwurf(p.entwurf);
    if (l.ergebnis) {
      for (const b of [l.ergebnis.spitze, l.ergebnis.minus]) zustaende.push({ Mby: (x) => b.amStelle(x).Mby, Mbz: (x) => b.amStelle(x).Mbz, T: (x) => b.amStelle(x).T });
    } else hinweise.push(`Entwurf nicht lösbar (${l.fehler}); berechnet ist nur die kritische Drehzahl.`);
    for (const last of p.entwurf.lasten)
      if (last.x < 0 || last.x > laenge) hinweise.push(`${last.name} liegt außerhalb der Wellenkontur; Entwurf und Gestaltung passen nicht zusammen.`);
  } else hinweise.push('Ohne Entwurf gibt es keine Lasten: berechnet ist nur die biegekritische Drehzahl. Die Lager sitzen in der Mitte der Lagersitze.');

  const eingabe: VerformungEingabe = {
    xA,
    xB,
    von: 0,
    bis: laenge,
    d: (x) => durchmesserBei(k, x),
    di: (x) => innendurchmesser(p, x),
    E: v.E,
    G: v.G,
    rho: v.rho,
    zustaende,
    zusatzmassen: v.zusatzmassen.filter((z) => z.x >= 0 && z.x <= laenge),
  };
  return { eingabe, ergebnis: verformung(eingabe), lagerQuelle, mitLasten: zustaende.length > 0, laenge, hinweise };
}

const BOGENMINUTE = Math.PI / (180 * 60);

/** Verdrehwinkel je Meter in °/m */
export const verdrehungJeMeter = (r: VerformungErgebnis) => (r.lT > 0 ? ((r.phi * 180) / Math.PI / r.lT) * 1000 : 0);

/** Kriterien der Verformung (Prüfstelle F1): Durchbiegung, Neigungen, Verdrehung */
export function verformungKriterien(p: Welle, d: VerformungsDaten): Kriterium[] {
  const v = p.verformung!;
  const r = d.ergebnis;
  const e = d.eingabe;
  if (!r || !e || !d.mitLasten) return [];
  const l = Math.abs(e.xB - e.xA);
  const k = [
    hoechstens('Durchbiegung f_max', r.fMax, l / v.fZulTeiler, { einheit: 'mm', digits: 4, quelle: `f_zul = l/${v.fZulTeiler}, Richtwert` }),
    hoechstens('Neigung im Lager A β_A', r.neigungA / BOGENMINUTE, v.neigungA, { einheit: '′', digits: 2, quelle: 'Richtwert der Lagerbauart' }),
    hoechstens('Neigung im Lager B β_B', r.neigungB / BOGENMINUTE, v.neigungB, { einheit: '′', digits: 2, quelle: 'Richtwert der Lagerbauart' }),
  ];
  if (v.phiPruefen && r.lT > 0) k.push(hoechstens('Verdrehwinkel φ′', verdrehungJeMeter(r), v.phiZul, { einheit: '°/m', digits: 3, quelle: 'Richtwert für Getriebewellen' }));
  return k;
}

/** Kriterium der biegekritischen Drehzahl (Prüfstelle F2) */
export function drehzahlKriterien(p: Welle, d: VerformungsDaten): Kriterium[] {
  const r = d.ergebnis;
  if (!r || !p.drehzahl || !Number.isFinite(r.nKrit)) return [];
  return [hoechstens('Drehzahlverhältnis n/n_krit', p.drehzahl / r.nKrit, p.verformung!.nAbstand, { digits: 3, quelle: 'Abstand zur Resonanz' })];
}

export function neueZusatzmasse(name: string, x: number, m: number): Zusatzmasse {
  return { id: uid(), name, x, m };
}
