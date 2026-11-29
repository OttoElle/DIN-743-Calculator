/**
 * Nachrechnung der Anwendungsbeispiele aus DIN 743 Beiblatt 1:2024-07.
 * Das Beiblatt rechnet mit gerundeten Zwischenwerten; daher werden relative Toleranzen verwendet.
 */
import { describe, expect, it } from 'vitest';
import { berechneQuerschnitt, findMaterial, sectionProperties, type CrossSectionInput } from './index';

/** prüft |ist − soll| ≤ tol·|soll| */
function near(actual: number, expected: number, tol = 0.005) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(Math.abs(expected) * tol);
}

const zero = { m: 0, a: 0, max: 0 };

describe('Beiblatt 1, 5.2: abgesetzte Welle, Biegung und Torsion, Fall 1', () => {
  const d = 42;
  const sec = sectionProperties(d, 0, { kind: 'none' });
  // Spannungen sind gegeben; Momente daraus zurückrechnen (Nm)
  const Mb = (s: number) => (s * sec.Wb) / 1000;
  const Mt = (s: number) => (s * sec.Wt) / 1000;
  const input: CrossSectionInput = {
    d,
    di: 0,
    deff: 50,
    notch: { kind: 'absatz', D: 50, r: 5 },
    material: findMaterial('34CrMo4')!,
    surface: { Rz: 5, KV: 1, hardLayer: false },
    loads: {
      F: zero,
      Mb: { m: Mb(500), a: Mb(50), max: Mb(550) },
      Mt: { m: Mt(100), a: Mt(30), max: Mt(130) },
    },
    loadCase: 1,
  };
  const r = berechneQuerschnitt(input);
  const b = r.components.b;
  const t = r.components.t;

  it('Größeneinflussfaktoren', () => {
    near(r.K1B, 0.871, 0.001);
    near(r.K1S, 0.832, 0.001);
    near(r.sigmaSd, 665.6, 0.002);
    near(b.K2, 0.885, 0.001);
  });
  it('Biegung: α, G\', n, β, KF, Kσ', () => {
    near(b.notch.alpha!, 1.557, 0.001);
    near(b.notch.G!, 0.542, 0.002);
    near(b.notch.n!, 1.04, 0.002);
    near(b.notch.beta, 1.497, 0.002);
    near(b.notch.KF, 0.902, 0.002);
    near(b.K, 1.8, 0.002);
  });
  it('Torsion: α, G\', n, β, KF, Kτ', () => {
    near(t.notch.alpha!, 1.283, 0.001);
    near(t.notch.G!, 0.23, 0.002);
    near(t.notch.n!, 1.026, 0.002);
    near(t.notch.beta, 1.25, 0.002);
    near(t.notch.KF, 0.944, 0.002);
    near(t.K, 1.472, 0.002);
  });
  it('Dauerfestigkeit', () => {
    near(r.sigmaMv, 529.1, 0.001);
    near(r.tauMv, 305.5, 0.001);
    near(b.WK, 241.9, 0.002);
    near(t.WK, 177.5, 0.002);
    near(b.psi, 0.1613, 0.003);
    near(t.psi, 0.1135, 0.003);
    near(b.adk!.ADK, 156.6, 0.003);
    near(t.adk!.ADK, 142.8, 0.003);
    expect(b.adk!.gleichung).toBe('(11)');
    near(r.SD, 2.62, 0.004);
  });
  it('bleibende Verformung', () => {
    expect(b.gammaF).toBe(1.05);
    expect(t.gammaF).toBe(1);
    near(b.FK, 838.7, 0.002);
    near(t.FK, 461.1, 0.002);
    near(r.SF, 1.4, 0.004);
  });
});

describe('Beiblatt 1, 5.3: Passfederverbindung, Umlaufbiegung und statische Torsion, Fall 1', () => {
  const input: CrossSectionInput = {
    d: 50,
    di: 0,
    deff: 50,
    notch: { kind: 'passfeder', anzahl: 1 },
    material: findMaterial('42CrMo4')!,
    surface: { Rz: 12.5, KV: 1, hardLayer: false },
    loads: {
      F: zero,
      Mb: { m: 0, a: 1200, max: 1800 },
      Mt: { m: 3000, a: 0, max: 4500 },
    },
    loadCase: 1,
  };
  const r = berechneQuerschnitt(input);
  const b = r.components.b;
  const t = r.components.t;

  it('Kerbwirkungszahl und Gesamteinflussfaktor', () => {
    near(r.sigmaBd, 958.1, 0.001);
    near(b.notch.betaDBK!, 2.95, 0.002);
    near(b.notch.K3d!, 0.94, 0.002);
    near(b.notch.K3dBK!, 0.947, 0.002);
    near(b.notch.beta, 2.972, 0.002);
    near(b.K2, 0.873, 0.001);
    expect(b.notch.KF).toBe(1);
    near(b.K, 3.404, 0.002);
  });
  it('Spannungen', () => {
    near(b.a, 97.8, 0.001);
    near(t.m, 122.2, 0.001);
    near(r.sigmaMv, 211.7, 0.001);
  });
  it('Dauerfestigkeit', () => {
    near(b.WK, 140.7, 0.002);
    near(b.psi, 0.0792, 0.003);
    near(b.adk!.ADK, 123.9, 0.002);
    expect(t.adk).toBeNull();
    near(r.SD, 1.27, 0.004);
  });
  it('bleibende Verformung', () => {
    expect(b.gammaF).toBe(1);
    near(b.FK, 898.6, 0.002);
    near(t.FK, 518.8, 0.002);
    near(r.SF, 2.57, 0.004);
  });
});

describe('Beiblatt 1, 5.4: Achse mit Sicherungsringnut, Biegung, Fall 2', () => {
  const input: CrossSectionInput = {
    d: 76.5,
    di: 0,
    deff: 80,
    notch: { kind: 'rechtecknut', D: 80, r: 0.25, m: 2.65 },
    material: findMaterial('E335')!,
    surface: { Rz: 25, KV: 1, hardLayer: false },
    loads: {
      F: zero,
      Mb: { m: 8000, a: 2500, max: 10500 },
      Mt: zero,
    },
    loadCase: 2,
  };
  const r = berechneQuerschnitt(input);
  const b = r.components.b;

  it('Größeneinfluss und Strukturradius', () => {
    expect(r.K1B).toBe(1);
    near(r.K1S, 0.897, 0.001);
    near(r.sigmaSd, 300.5, 0.002);
    near(r.rho!, 0.107, 0.005);
    near(b.notch.betaDBK!, 2.744, 0.003);
  });
  it('Kerbwirkungszahl und Gesamteinflussfaktor', () => {
    near(b.notch.K3d!, 0.932, 0.002);
    near(b.notch.K3dBK!, 0.959, 0.002);
    near(b.notch.beta, 2.823, 0.003);
    near(b.K2, 0.845, 0.001);
    near(b.notch.KFRz!, 0.86, 0.005);
    near(b.notch.KFRzB!, 0.87, 0.005);
    near(b.notch.KF, 0.989, 0.002);
    near(b.K, 3.352, 0.003);
  });
  it('Dauerfestigkeit', () => {
    near(b.m, 182, 0.002);
    near(b.a, 56.9, 0.002);
    near(b.max, 238.9, 0.002);
    near(b.WK, 85, 0.003);
    near(b.psi, 0.0806, 0.005);
    near(b.adk!.ADK, 67.6, 0.004);
    expect(b.adk!.gleichung).toBe('(16)');
    near(r.SD, 1.19, 0.005);
  });
  it('bleibende Verformung', () => {
    expect(b.gammaF).toBe(1.1);
    near(b.FK, 396.7, 0.002);
    near(r.SF, 1.66, 0.004);
  });
});
