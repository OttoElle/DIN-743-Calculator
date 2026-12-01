import { describe, expect, it } from 'vitest';
import {
  aequivalenteBelastung,
  aISOBeiwert,
  axialkraefte,
  bezugsviskositaet,
  kennwerteAusDruckwinkel,
  lebensdauer,
  oelViskositaet,
  statischeBelastung,
  type LagerDaten,
} from './lager';

const nah = (ist: number, soll: number, rel = 0.02) => expect(Math.abs(ist - soll) / Math.abs(soll)).toBeLessThan(rel);

const lager = (x: Partial<LagerDaten> & Pick<LagerDaten, 'bauart'>): LagerDaten => ({ bezeichnung: '', d: 40, D: 80, B: 18, C: 1, C0: 1, Cu: 0, ...x });

describe('äquivalente Belastung (DIN ISO 281)', () => {
  it('Rillenkugellager 6209 nach Roloff/Matek Beispiel 14.1', () => {
    // C = 31 kN, C0 = 20,4 kN, f0 ≈ 14; Fr = 5 kN, Fa = 2 kN, n = 250 1/min
    const l = lager({ bauart: 'rillenkugel', d: 45, D: 85, C: 31000, C0: 20400, f0: 14 });
    const a = aequivalenteBelastung(l, 5000, 2000);
    expect(a.X).toBe(0.56);
    expect(a.e).toBeCloseTo(0.3, 2);
    nah(a.P, 5800, 0.03);
    const L = lebensdauer(l, [{ P: a.P, q: 1 }], 250, 90);
    // Roloff/Matek: ≈ 10 200 h mit P = 5,8 kN (aus Tabelle abgelesen); hier etwas genauer
    nah(L.L10h, 10200, 0.08);
  });

  it('rein radial und kleine Axialkraft: P = Fr', () => {
    const l = lager({ bauart: 'rillenkugel', C0: 20000, f0: 14 });
    expect(aequivalenteBelastung(l, 4000, 0).P).toBe(4000);
    expect(aequivalenteBelastung(l, 4000, 500).P).toBe(4000);
  });

  it('Schrägkugellager 40°: X = 0,35, Y = 0,57, e = 1,14', () => {
    const l = lager({ bauart: 'schraegkugel', alpha: 40 });
    const a = aequivalenteBelastung(l, 1000, 2000);
    expect([a.X, a.Y, a.e]).toEqual([0.35, 0.57, 1.14]);
    nah(a.P, 0.35 * 1000 + 0.57 * 2000);
  });

  it('Kennwerte aus dem Druckwinkel', () => {
    const k = kennwerteAusDruckwinkel('kegelrollen', 15);
    nah(k.e, 1.5 * Math.tan((15 * Math.PI) / 180));
    nah(k.Y!, 0.4 / Math.tan((15 * Math.PI) / 180));
  });

  it('Pendelrollenlager: Y1 unterhalb, X = 0,67 und Y2 oberhalb von e', () => {
    const l = lager({ bauart: 'pendelrollen', e: 0.24, Y1: 2.8, Y2: 4.2, Y0: 2.8 });
    nah(aequivalenteBelastung(l, 10000, 1000).P, 10000 + 2.8 * 1000);
    nah(aequivalenteBelastung(l, 10000, 3000).P, 0.67 * 10000 + 4.2 * 3000);
  });
});

describe('angestellte Lagerung', () => {
  const I = lager({ bauart: 'kegelrollen', C: 79000, e: 0.42, Y: 1.43 }); // 30210 A
  const II = lager({ bauart: 'kegelrollen', C: 53000, e: 0.37, Y: 1.6 }); // 30207 A

  it('Roloff/Matek Beispiel 14.2: O-Anordnung mit Fa = 1,6 kN', () => {
    // Lager I = A nimmt in O-Anordnung eine Kraft in +x auf
    const v = axialkraefte('O', 'A', I, II, 6800, 5200, 1600);
    expect(v.I).toBe('A');
    nah(v.A, 3225, 0.01);
    const PI = aequivalenteBelastung(I, 6800, v.A);
    nah(PI.P, 7340, 0.01);
    nah(lebensdauer(I, [{ P: PI.P, q: 1 }], 750, 90).L10h, 61000, 0.02);
    const PII = aequivalenteBelastung(II, 5200, v.B);
    expect(PII.P).toBe(5200);
    nah(lebensdauer(II, [{ P: PII.P, q: 1 }], 750, 90).L10h, 51000, 0.02);
  });

  it('Roloff/Matek Beispiel 14.2, Annahme: nur Radialkräfte', () => {
    const v = axialkraefte('O', 'A', I, II, 6800, 1500, 0);
    nah(v.B, 2378, 0.01);
    expect(aequivalenteBelastung(I, 6800, v.A).P).toBe(6800);
    const PII = aequivalenteBelastung(II, 1500, v.B);
    nah(PII.P, 4410, 0.01);
    nah(lebensdauer(II, [{ P: PII.P, q: 1 }], 750, 90).L10h, 88000, 0.02);
  });

  it('X-Anordnung: Lager B stützt gegen +x', () => {
    const v = axialkraefte('X', 'A', II, I, 5200, 6800, 1600);
    expect(v.I).toBe('B');
    nah(v.B, 3225, 0.01);
  });

  it('Roloff/Matek Beispiel 14.3: zwei 30306 A in O-Anordnung', () => {
    const l = lager({ bauart: 'kegelrollen', C: 60000, e: 0.31, Y: 1.9 });
    const v = axialkraefte('O', 'A', l, l, 6100, 1900, 1600);
    nah(v.A, 2100, 0.01);
    const P = aequivalenteBelastung(l, 6100, v.A);
    nah(P.P, 6430, 0.01);
    nah(lebensdauer(l, [{ P: P.P, q: 1 }], 270, 90).L10h, 105000, 0.02);
  });

  it('Fest-/Loslagerung: Festlager trägt alles', () => {
    const l = lager({ bauart: 'rillenkugel', C0: 20000, f0: 14 });
    expect(axialkraefte('festlos', 'B', l, l, 1000, 1000, -700)).toMatchObject({ A: 0, B: 700 });
  });
});

describe('statische Tragsicherheit (DIN ISO 76)', () => {
  it('Rillenkugellager: P0 = max(0,6·Fr + 0,5·Fa, Fr)', () => {
    const l = lager({ bauart: 'rillenkugel' });
    expect(statischeBelastung(l, 1000, 0).P0).toBe(1000);
    expect(statischeBelastung(l, 1000, 1000).P0).toBe(1100);
  });
  it('Zylinderrollenlager: P0 = Fr', () => {
    expect(statischeBelastung(lager({ bauart: 'zylinderrollen' }), 71700, 0).P0).toBe(71700);
  });
});

describe('erweiterte Lebensdauer', () => {
  it('Bezugsviskosität nach Gl. (28) und (29)', () => {
    nah(bezugsviskositaet(500, 140), 21.9, 0.01);
    nah(bezugsviskositaet(3000, 50), 4500 / Math.sqrt(3000) / Math.sqrt(50), 1e-9);
  });

  it('Roloff/Matek Beispiel 14.6: NU318, 98 % Zuverlässigkeit', () => {
    const l = lager({ bauart: 'zylinderrollen', d: 90, D: 190, B: 43, C: 370000, C0: 350000, Cu: 44000 });
    const L = lebensdauer(l, [{ P: 50000, q: 1 }], 500, 98, { nu: 38, eC: 0.7 });
    expect(L.a1).toBe(0.37);
    nah(L.kappa, 1.74, 0.02);
    // Roloff/Matek liest κ ≈ 1,8 und aISO ≈ 4 ab und erhält ≈ 39 000 h
    nah(L.aISO, 3.9, 0.04);
    nah(L.Lnmh!, 39000, 0.05);
  });

  it('aISO ist auf 50 begrenzt und steigt mit κ', () => {
    expect(aISOBeiwert(false, 10, 4)).toBe(50);
    expect(aISOBeiwert(false, 0.5, 2)).toBeGreaterThan(aISOBeiwert(false, 0.5, 0.5));
    expect(aISOBeiwert(true, 0.5, 2)).toBeGreaterThan(aISOBeiwert(true, 0.5, 0.5));
  });

  it('Kugellager: aISO = 0,1 bei x = 0 und κ = 4 ist größer als 1 bei gutem Schmierzustand', () => {
    expect(aISOBeiwert(false, 0, 1)).toBeCloseTo(0.1, 6);
    expect(aISOBeiwert(false, 1, 1)).toBeGreaterThan(1);
  });

  it('Laststufen: Peq nach Gl. 14.9 und Lnm nach Gl. 14.12', () => {
    const l = lager({ bauart: 'rillenkugel', C: 30000, C0: 20000, Cu: 900, f0: 14 });
    const L = lebensdauer(l, [{ P: 3000, q: 0.5 }, { P: 1500, q: 0.5 }], 1000, 90, { nu: 30, eC: 0.5 });
    nah(L.Peq, (0.5 * 3000 ** 3 + 0.5 * 1500 ** 3) ** (1 / 3), 1e-9);
    const einzeln = (P: number) => lebensdauer(l, [{ P, q: 1 }], 1000, 90, { nu: 30, eC: 0.5 }).Lnm!;
    nah(L.Lnm!, 1 / (0.5 / einzeln(3000) + 0.5 / einzeln(1500)), 1e-9);
  });

  it('Ölviskosität: VG trifft 40 °C, und das Öl wird mit steigender Temperatur dünner', () => {
    nah(oelViskositaet(220, 40), 220, 1e-6);
    nah(oelViskositaet(220, 100), 19, 1e-6);
    expect(oelViskositaet(220, 70)).toBeLessThan(220);
    expect(oelViskositaet(220, 70)).toBeGreaterThan(19);
  });
});
