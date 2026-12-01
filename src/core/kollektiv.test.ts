/**
 * Nachrechnung der Anwendungsbeispiele aus DIN 743 Beiblatt 2:2012-12 (Teil 4).
 * Das Beiblatt rechnet mit gerundeten Zwischenwerten; daher werden relative Toleranzen verwendet.
 */
import { describe, expect, it } from 'vitest';
import {
  berechneQuerschnitt,
  findMaterial,
  kollektivfaktor,
  nachweisTeil4,
  sectionProperties,
  voelligkeit,
  werteKollektivAus,
  WOEHLER_STANDARD,
  zeitfestigkeit,
  type Betrieb,
  type CrossSectionInput,
} from './index';

function near(actual: number, expected: number, tol = 0.005) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(Math.abs(expected) * tol);
}

const P = WOEHLER_STANDARD;
const kollektiv = (stufen: [number, number][]): Betrieb => ({
  art: 'kollektiv',
  NL: 0,
  stufen: stufen.map(([faktor, n]) => ({ faktor, n })),
  parameter: P,
});

describe('Beiblatt 2, 3.1: abgesetzte Welle, Biegung, Dauerfestigkeitsbereich', () => {
  const k = werteKollektivAus([{ faktor: 187, n: 1e4 }, { faktor: 50, n: 1e8 }], P.ND);
  it('k, ne, N*', () => {
    expect(k.dauerbereich).toBe(true);
    expect(k.k).toBe(2);
    near(k.ne, 9.9e5, 1e-9);
    expect(k.Nstern).toBe(1e6);
  });
  it('ν, KK, σba, S', () => {
    const nu = voelligkeit(k, 5);
    near(nu, 0.408, 0.002);
    const KK = kollektivfaktor(nu, 5, 0.3);
    near(KK, 1.936, 0.002);
    const r = nachweisTeil4(kollektiv([[1, 1e4], [50 / 187, 1e8]]), { b: { a: 187, ADK: 155.8 } });
    near(r.komponenten.b!.aEq, 96.6, 0.003);
    near(r.S, 1.61, 0.004);
    expect(r.komponenten.b!.zeit).toBe(false);
  });
  it('vollständig mit dem Querschnitt aus Beiblatt 1, 5.2 (σbADK nach Beiblatt 1:2024)', () => {
    const d = 42;
    const sec = sectionProperties(d, 0, { kind: 'none' });
    const Mb = (s: number) => (s * sec.Wb) / 1000;
    const Mt = (s: number) => (s * sec.Wt) / 1000;
    const input: CrossSectionInput = {
      d,
      di: 0,
      deff: 50,
      notch: { kind: 'absatz', D: 50, r: 5 },
      material: findMaterial('34CrMo4')!,
      surface: { Rz: 5, KV: 1, hardLayer: false },
      loads: { F: { m: 0, a: 0, max: 0 }, Mb: { m: Mb(500), a: Mb(187), max: Mb(687) }, Mt: { m: Mt(100), a: 0, max: Mt(100) } },
      loadCase: 1,
      betrieb: kollektiv([[1, 1e4], [50 / 187, 1e8]]),
    };
    const r = berechneQuerschnitt(input);
    // Beiblatt 2 nutzt σbADK = 155,8 (ältere Ausgabe von Beiblatt 1), Beiblatt 1:2024 ergibt 156,6
    near(r.components.b.adk!.ADK, 156.6, 0.003);
    near(r.teil4!.S, (156.6 / 187) * 1.936, 0.004);
    near(r.teil4!.S, 1.61, 0.01);
  });
});

describe('Beiblatt 2, 3.2: Passfedernut, Biegung, Zeitfestigkeitsbereich', () => {
  const stufen: [number, number][] = [[147, 1e3], [118, 1e4], [108, 2e4], [29, 6e5]];
  const k = werteKollektivAus(stufen.map(([faktor, n]) => ({ faktor, n })), P.ND);
  it('N*, k = j', () => {
    expect(k.dauerbereich).toBe(false);
    expect(k.k).toBe(4);
    near(k.Nstern, 6.31e5, 1e-9);
  });
  it('ν, KK, σba, σbANK, S', () => {
    const nu = voelligkeit(k, 5);
    near(nu, 0.425, 0.002);
    near(kollektivfaktor(nu, 5, 0.3), 1.86, 0.003);
    near(zeitfestigkeit(123.9, 6.31e5, 5, 1e6, 1e3), 135.9, 0.001);
    const r = nachweisTeil4(kollektiv(stufen.map(([f, n]) => [f / 147, n])), { b: { a: 147, ADK: 123.9 } });
    near(r.komponenten.b!.aEq, 79, 0.004);
    near(r.komponenten.b!.festigkeit, 135.9, 0.001);
    near(r.S, 1.72, 0.004);
  });
});

describe('Beiblatt 2, 3.3: Zweistufenkollektiv, Biegung und Torsion', () => {
  const r = nachweisTeil4(kollektiv([[1, 1e4], [0.3, 1e8]]), { b: { a: 1, ADK: 1 }, t: { a: 1, ADK: 1 } });
  it('ν und KK getrennt für σ und τ', () => {
    near(r.komponenten.b!.nu!, 0.416, 0.003);
    near(r.komponenten.t!.nu!, 0.563, 0.002);
    near(r.komponenten.b!.KK!, 1.9, 0.004);
    near(r.komponenten.t!.KK!, 1.53, 0.004);
  });
  it('σba/σbADK, τta/τtADK, S', () => {
    near(r.komponenten.b!.aEq, 0.526, 0.004);
    near(r.komponenten.t!.aEq, 0.654, 0.004);
    near(r.S, 1.2, 0.01);
  });
});

describe('Grenzfälle', () => {
  it('Zeitfestigkeit: NL = ND ergibt σADK, NL = NS das 10^(3/q)-fache', () => {
    near(zeitfestigkeit(100, 1e6, 5, 1e6, 1e3), 100, 1e-12);
    near(zeitfestigkeit(100, 1e3, 5, 1e6, 1e3), 100 * 10 ** 0.6, 1e-12);
    near(zeitfestigkeit(100, 1e2, 5, 1e6, 1e3), 100 * 10 ** 0.6, 1e-12);
    near(zeitfestigkeit(100, 1e9, 5, 1e6, 1e3), 100, 1e-12);
  });
  it('eine Stufe mit n = ND: ν = 1, KK = 1', () => {
    const k = werteKollektivAus([{ faktor: 1, n: 1e6 }], 1e6);
    expect(voelligkeit(k, 5)).toBeCloseTo(1, 12);
    expect(kollektivfaktor(1, 5, 0.3)).toBeCloseTo(1, 12);
  });
  it('DM = 1: KK = 1/ν', () => {
    near(kollektivfaktor(0.5, 5, 1), 2, 1e-12);
  });
  it('Zeitfestigkeit bei konstanter Amplitude über den Querschnitt', () => {
    const r = nachweisTeil4({ art: 'zeit', NL: 1e5, stufen: [], parameter: P }, { b: { a: 100, ADK: 150 }, t: { a: 50, ADK: 100 } });
    const sb = 100 / (150 * 10 ** (1 / 5));
    const st = 50 / (100 * 10 ** (1 / 8));
    near(r.S, 1 / Math.sqrt(sb ** 2 + st ** 2), 1e-12);
  });
  it('ohne betrieb unverändert, Nachweisart dauer ohne teil4', () => {
    const input: CrossSectionInput = {
      d: 40, di: 0, deff: 40, notch: { kind: 'none' }, material: findMaterial('42CrMo4')!,
      surface: { Rz: 5, KV: 1, hardLayer: false },
      loads: { F: { m: 0, a: 0, max: 0 }, Mb: { m: 0, a: 500, max: 500 }, Mt: { m: 0, a: 0, max: 0 } },
      loadCase: 2,
    };
    const a = berechneQuerschnitt(input);
    const b = berechneQuerschnitt({ ...input, betrieb: { art: 'dauer', NL: 0, stufen: [], parameter: P } });
    expect(b.SD).toBe(a.SD);
    expect(b.teil4).toBeUndefined();
  });
});
