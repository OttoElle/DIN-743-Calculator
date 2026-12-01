import { describe, expect, it } from 'vitest';
import { beispielProjekt, loeseEntwurf, migriereProjekt, type Projekt } from './model';
import { lagerErgebnis, lagerInGestaltung, lagersitz, lagerungAnlegen, lagerVorauswahl } from './lagerModel';

const mitLager = (p: Projekt): Projekt => {
  const q = { ...p, ...lagerungAnlegen(p), drehzahl: 1000 };
  const l = q.lagerung!;
  const daten = { D: 80, B: 18, C: 32500, C0: 19000, Cu: 800, f0: 14 };
  return { ...q, lagerung: { ...l, A: { ...l.A, ...daten }, B: { ...l.B, ...daten } } };
};

describe('Modul Lager', () => {
  it('übernimmt Bohrungen aus den Lagersitzen und Radialkräfte aus dem Entwurf', () => {
    const p = mitLager(beispielProjekt());
    const l = p.lagerung!;
    const sitzA = lagersitz(p, 'A');
    if (sitzA) expect(l.A.d).toBe(sitzA.d);
    const r = lagerErgebnis(p)!;
    expect(r.fehler).toBeUndefined();
    const e = loeseEntwurf(p.entwurf!).ergebnis!;
    const FrMax = Math.max(e.spitze.lager.A.radial, e.minus.lager.A.radial) * p.entwurf!.KA;
    expect(r.A.Fr).toBeLessThanOrEqual(FrMax + 1e-6);
    expect(r.A.Fr).toBeGreaterThan(0);
    expect(r.A.leben!.L10h).toBeGreaterThan(0);
    expect(r.A.statisch.S0).toBeGreaterThan(0);
  });

  it('ohne Drehzahl gibt es eine Fehlermeldung', () => {
    const p = { ...mitLager(beispielProjekt()), drehzahl: undefined };
    expect(lagerErgebnis(p)!.fehler).toMatch(/Drehzahl/);
  });

  it('bleibt beim Speichern und Laden erhalten', () => {
    const p = mitLager(beispielProjekt());
    const q = migriereProjekt(JSON.parse(JSON.stringify(p)));
    expect(q.lagerung).toEqual(p.lagerung);
    expect(q.drehzahl).toBe(1000);
  });

  it('Vorauswahl: ein Lager mit C = Cerf erreicht am Loslager genau die geforderte Lebensdauer', () => {
    const p0 = mitLager(beispielProjekt());
    const v = lagerVorauswahl(p0)!;
    const los = p0.entwurf!.festlager === 'A' ? 'B' : 'A';
    expect(v[los].FaMax).toBe(0);
    const l = p0.lagerung!;
    const p = { ...p0, lagerung: { ...l, [los]: { ...l[los], C: v[los].Cerf, C0: v[los].C0erf, Cu: 0 } } };
    const r = lagerErgebnis(p)!;
    expect(r[los].leben!.L10h).toBeCloseTo(l.Lh, 6);
    expect(r[los].statisch.S0).toBeCloseTo(r[los].statisch.S0min, 9);
  });

  it('übernimmt Bohrung und Breite in die Lagersitze', () => {
    const p0 = mitLager(beispielProjekt());
    const l = p0.lagerung!;
    const sitz = lagersitz(p0, 'A')!;
    const p = { ...p0, lagerung: { ...l, A: { ...l.A, d: sitz.d + 5, B: sitz.l + 4 } } };
    const { patch, geaendert } = lagerInGestaltung(p);
    expect(geaendert).toHaveLength(1);
    const q = { ...p, ...patch };
    expect(lagersitz(q, 'A')?.d).toBe(sitz.d + 5);
    expect(lagersitz(q, 'A')?.l).toBe(sitz.l + 4);
    expect(lagerInGestaltung(q).patch).toBeUndefined();
  });
});
