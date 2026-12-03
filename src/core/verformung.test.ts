import { describe, expect, it } from 'vitest';
import { verformung, type VerformungEingabe } from './verformung';

// Einfeldträger l = 400 mm, d = 40 mm, Einzelkraft F = 5000 N in der Mitte (Ebene x-y)
const l = 400;
const d = 40;
const F = 5000;
const E = 210000;
const I = (Math.PI / 64) * d ** 4;
const basis: VerformungEingabe = {
  xA: 0,
  xB: l,
  von: 0,
  bis: l,
  d: () => d,
  di: () => 0,
  E,
  G: 81000,
  zustaende: [{ Mby: (x) => ((F / 2) * Math.min(x, l - x)) / 1000, Mbz: () => 0, T: () => 200 }],
  rho: 7.85,
  zusatzmassen: [],
};

describe('Verformung', () => {
  it('Durchbiegung und Lagerneigung des Einfeldträgers mit Mittenlast', () => {
    const r = verformung(basis);
    expect(r.fMax).toBeCloseTo((F * l ** 3) / (48 * E * I), 4);
    expect(r.xFmax).toBeCloseTo(l / 2, 0);
    expect(r.neigungA).toBeCloseTo((F * l ** 2) / (16 * E * I), 5);
    expect(r.neigungB).toBeCloseTo(r.neigungA, 6);
  });

  it('Verdrehwinkel φ = T·l/(G·Ip)', () => {
    const r = verformung(basis);
    expect(r.phi).toBeCloseTo((200e3 * l) / (81000 * ((Math.PI / 32) * d ** 4)), 6);
    expect(r.lT).toBeCloseTo(l, 6);
  });

  it('biegekritische Drehzahl der glatten Welle (Rayleigh) nahe der exakten Lösung', () => {
    const r = verformung(basis);
    // exakt: ω = π²·√(E·I/(μ·l⁴)), μ Masse je Länge; in SI
    const mu = 7850 * (Math.PI / 4) * (d / 1000) ** 2;
    const omega = Math.PI ** 2 * Math.sqrt((E * 1e6 * I * 1e-12) / (mu * (l / 1000) ** 4));
    const n = (omega * 60) / (2 * Math.PI);
    expect(Math.abs(r.nKrit / n - 1)).toBeLessThan(0.01);
    // eine Zusatzmasse in der Mitte senkt die kritische Drehzahl
    expect(verformung({ ...basis, zusatzmassen: [{ x: l / 2, m: 10 }] }).nKrit).toBeLessThan(r.nKrit);
  });

  it('Kragarm: Durchbiegung am freien Ende einer überstehenden Last', () => {
    // Stützen bei 0 und 300, Kraft F am Ende bei 400: f = F·a²·(l + a)/(3·E·I)
    const a = 100;
    const lb = 300;
    const RA = (-F * a) / lb;
    const M = (x: number) => (x <= lb ? (RA * x) / 1000 : (-F * (lb + a - x)) / 1000);
    const r = verformung({ ...basis, xB: lb, zustaende: [{ Mby: M, Mbz: () => 0, T: () => 0 }] });
    expect(r.fMax).toBeCloseTo((F * a ** 2 * (lb + a)) / (3 * E * I), 3);
    expect(r.xFmax).toBeCloseTo(l, 0);
  });
});
