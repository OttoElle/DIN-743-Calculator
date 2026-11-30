/**
 * Kontrollwerte für die Kerbformen, die die Beiblatt-Beispiele nicht abdecken.
 *
 * Die Sollwerte wurden unabhängig vom Rechenkern direkt aus den Formeln der Norm nachgerechnet
 * (DIN 743-1 Gl. 2, 10–19, 25, Tabelle A.1; DIN 743-2 Gl. 4–6, 9, 15–19, Tabellen 1–3, Bilder 1, 2, 12).
 * Werkstoff: Vergütungsstahl σB = 1000 N/mm², σS = 800 N/mm², deff = 16 mm (K1 = 1);
 * d = 30 mm, Rz = 6,3 µm, KV = 1, Fall 1, Fzd,a = 20 kN, Mb,a = 250 Nm, Mt,m = 300 Nm.
 */
import { describe, expect, it } from 'vitest';
import { berechneQuerschnitt, sectionProperties, type CrossSectionInput, type LoadType, type Notch } from './index';

const near = (ist: number, soll: number, tol = 1e-3) => expect(Math.abs(ist - soll)).toBeLessThanOrEqual(Math.abs(soll) * tol);

const werkstoff = { name: 'Vergütungsstahl', group: 'verguetungsstahl' as const, sigmaB: 1000, sigmaS: 800 };

function rechne(notch: Notch, over: Partial<CrossSectionInput> = {}) {
  return berechneQuerschnitt({
    d: 30,
    di: 0,
    deff: 16,
    notch,
    material: werkstoff,
    surface: { Rz: 6.3, KV: 1, hardLayer: false },
    loads: {
      F: { m: 0, a: 20000, max: 20000 },
      Mb: { m: 0, a: 250, max: 250 },
      Mt: { m: 300, a: 0, max: 300 },
    },
    loadCase: 1,
    ...over,
  });
}

type Soll = { alpha?: Record<LoadType, number>; beta: Record<LoadType, number>; SD: number; SF: number };

const FAELLE: [string, Notch, Soll][] = [
  ['Rundnut D = 36, r = 1,5', { kind: 'rundnut', D: 36, r: 1.5 }, { alpha: { zd: 2.9043, b: 2.5201, t: 1.7915 }, beta: { zd: 2.784, b: 2.4158, t: 1.7415 }, SD: 1.287, SF: 6.3022 }],
  ['Freistich D = 40, r = 1 (d im Freistichgrund)', { kind: 'freistich', D: 40, r: 1 }, { alpha: { zd: 2.6023, b: 2.3302, t: 1.6818 }, beta: { zd: 2.4649, b: 2.2072, t: 1.6206 }, SD: 1.4131, SF: 6.3022 }],
  ['Querbohrung dL = 6', { kind: 'querbohrung', dL: 6 }, { alpha: { zd: 2.8, b: 2.0278, t: 1.5199 }, beta: { zd: 2.7163, b: 1.9647, t: 1.4848 }, SD: 1.0055, SF: 4.3187 }],
  ['Pressverband', { kind: 'pressverband' }, { beta: { zd: 2.6767, b: 2.6767, t: 1.7466 }, SD: 1.2694, SF: 5.9469 }],
  ['Keilwelle', { kind: 'keilwelle', profil: 'keilwelle' }, { beta: { zd: 1.2351, b: 1.2351, t: 1.5226 }, SD: 2.7327, SF: 5.9469 }],
  ['Kerbzahnwelle', { kind: 'keilwelle', profil: 'kerbzahnwelle' }, { beta: { zd: 1.3397, b: 1.3397, t: 1.5226 }, SD: 2.5222, SF: 5.9469 }],
  ['Zahnwelle (Evolvente)', { kind: 'keilwelle', profil: 'zahnwelle' }, { beta: { zd: 1.256, b: 1.256, t: 1.3919 }, SD: 2.6878, SF: 5.9469 }],
  ['Spitzkerbe', { kind: 'spitzkerbe' }, { beta: { zd: 2.1986, b: 1.9334, t: 1.5396 }, SD: 1.767, SF: 6.1746 }],
];

describe.each(FAELLE)('%s', (_name, notch, soll) => {
  const r = rechne(notch);
  it('Formzahlen und Kerbwirkungszahlen', () => {
    for (const l of ['zd', 'b', 't'] as LoadType[]) {
      if (soll.alpha) near(r.components[l].notch.alpha!, soll.alpha[l]);
      near(r.components[l].notch.beta, soll.beta[l]);
    }
  });
  it('Sicherheiten', () => {
    near(r.SD, soll.SD);
    near(r.SF, soll.SF);
  });
});

describe('Richtwerte aus DIN 743-2, Tabelle 1 (dBK = 40 mm)', () => {
  const beta = (notch: Notch, sigmaB: number) =>
    rechne(notch, { d: 40, material: { ...werkstoff, sigmaB } }).components;
  it('Passfeder: βσ 2,1 bei 400 N/mm², 3,0 bei 1000 N/mm²; βτ 1,3 bzw. 1,8', () => {
    expect(beta({ kind: 'passfeder', anzahl: 1 }, 400).b.notch.beta).toBeCloseTo(2.1, 1);
    expect(beta({ kind: 'passfeder', anzahl: 1 }, 1000).b.notch.beta).toBeCloseTo(3.0, 1);
    expect(beta({ kind: 'passfeder', anzahl: 1 }, 400).t.notch.beta).toBeCloseTo(1.3, 1);
    expect(beta({ kind: 'passfeder', anzahl: 1 }, 1000).t.notch.beta).toBeCloseTo(1.8, 1);
  });
  it('zwei Passfedern: Faktor 1,15', () => {
    near(beta({ kind: 'passfeder', anzahl: 2 }, 800).b.notch.beta, 1.15 * beta({ kind: 'passfeder', anzahl: 1 }, 800).b.notch.beta, 1e-9);
  });
  it('Pressverband: βσ 2,2 und βτ 1,4 bei 600 N/mm²', () => {
    expect(beta({ kind: 'pressverband' }, 600).b.notch.beta).toBeCloseTo(2.2, 1);
    expect(beta({ kind: 'pressverband' }, 600).t.notch.beta).toBeCloseTo(1.4, 1);
  });
});

describe('Druckbereich nach DIN 743-1, Tabelle A.1 (ungekerbt, Biegung mit Längsdruck)', () => {
  const A = sectionProperties(30, 0, { kind: 'none' }).A;
  const druck = (F: number, fall: 1 | 2) =>
    rechne({ kind: 'none' }, {
      loads: { F: { m: F, a: 0, max: F }, Mb: { m: 0, a: 150, max: 150 }, Mt: { m: 0, a: 0, max: 0 } },
      loadCase: fall,
    });
  it('Fall 1, σmv < σmv grenz F1: σADK = σmv + σdFK', () => {
    const r = druck(-250000, 1);
    expect(r.components.b.adk!.gleichung).toBe('Tabelle A.1, Fall 1');
    near(r.components.b.adk!.ADK, 446.3223);
    near(r.sigmaMv, -250000 / A);
    near(r.SD, 7.8872);
  });
  it('Fall 2, σmv/σa < Grenzwert: σADK = σdFK·σa / (σa − σmv)', () => {
    const r = druck(-200000, 2);
    expect(r.components.b.adk!.gleichung).toBe('Tabelle A.1, Fall 2');
    near(r.components.b.adk!.ADK, 133.3333);
    near(r.SD, 2.3562);
  });
});
