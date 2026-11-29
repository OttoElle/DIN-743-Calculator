import { describe, expect, it } from 'vitest';
import {
  K1,
  K2,
  K3,
  betaKeilwelle,
  betaPassfeder,
  betaPressverband,
  betaSpitzkerbe,
  ertragbareAmplitude,
  formzahlGl9,
  formzahlQuerbohrung,
  gammaF,
  stuetzzahl,
  vergleichsmittelspannung,
} from './index';

const close = (a: number, b: number, digits = 2) => expect(a).toBeCloseTo(b, digits);

describe('K1(deff), DIN 743-2 Gl. (10) bis (14)', () => {
  it('Grenzen und Endwerte', () => {
    expect(K1(16, 'verguetungsstahl', 'B')).toBe(1);
    expect(K1(400, 'verguetungsstahl', 'B')).toBe(0.67);
    expect(K1(400, 'verguetungsstahl', 'S')).toBe(0.57);
    expect(K1(100, 'baustahl', 'B')).toBe(1);
    expect(K1(32, 'baustahl', 'S')).toBe(1);
    expect(K1(200, 'einsatzstahl', 'B')).toBe(0.6);
    expect(K1(400, 'nitrierstahl', 'S')).toBe(0.89);
  });
  it('stetig an den Übergängen (Abweichung < 1 %)', () => {
    close(K1(299.999, 'verguetungsstahl', 'B'), 0.67, 1);
    close(K1(299.999, 'verguetungsstahl', 'S'), 0.57, 1);
    close(K1(149.999, 'einsatzstahl', 'B'), 0.6, 1);
  });
});

describe('K2, K3', () => {
  it('K2 für Zug/Druck immer 1, sonst 0,8 ab 150 mm', () => {
    expect(K2(100, 'zd')).toBe(1);
    expect(K2(200, 'b')).toBe(0.8);
    close(K2(149.999, 't'), 0.8, 4);
  });
  it('K3 = 1 bei α = 1', () => {
    expect(K3(80, 1)).toBe(1);
  });
});

describe('Formzahlen', () => {
  it('Absatz unter Biegung (Beiblatt 5.2)', () => close(formzahlGl9('absatz', 'b', 42, 50, 5), 1.557, 3));
  it('Querbohrung: Grenzwerte für dL → 0', () => {
    close(formzahlQuerbohrung('zd', 40, 0), 3);
    close(formzahlQuerbohrung('b', 40, 0), 3);
    close(formzahlQuerbohrung('t', 40, 0), 2.023);
  });
  it('Querbohrung bei 2r/d = 0,3 (Diagramm Bild 12)', () => {
    close(formzahlQuerbohrung('zd', 40, 12), 2.7);
    close(formzahlQuerbohrung('b', 40, 12), 1.89);
    close(formzahlQuerbohrung('t', 40, 12), 1.407);
  });
  it('Stützzahl wird auf α begrenzt', () => {
    expect(stuetzzahl(100, 300, false, 1.1)).toBe(1.1);
  });
});

describe('experimentelle Kerbwirkungszahlen', () => {
  it('Passfeder: Tabellenwerte bei 800 N/mm² und Faktor 1,15 bei zwei Federn', () => {
    close(betaPassfeder(800, 1).b, 2.75, 1);
    close(betaPassfeder(800, 2).b, 1.15 * betaPassfeder(800, 1).b, 6);
  });
  it('Pressverband: Tabellenwerte bei 1000 N/mm²', () => {
    close(betaPressverband(1000).b, 2.7);
    close(betaPressverband(1000).t, 1.755);
  });
  it('Keilwelle bei 1000 N/mm²', () => {
    const k = betaKeilwelle(1000, 'keilwelle');
    close(k.t, Math.exp(0.42), 6);
    close(k.b, 1 + 0.45 * (Math.exp(0.42) - 1), 6);
  });
  it('Spitzkerbe bei 1200 N/mm² (Bild 2)', () => {
    close(betaSpitzkerbe(1200).zd, 2.38);
    close(betaSpitzkerbe(1200).b, 2.09);
  });
});

describe('γF nach Tabelle 2', () => {
  it('Stufen', () => {
    expect(gammaF('b', 1.5, true, false)).toBe(1);
    expect(gammaF('b', 1.51, true, false)).toBe(1.05);
    expect(gammaF('b', 2.5, true, false)).toBe(1.1);
    expect(gammaF('b', 3.5, true, false)).toBe(1.15);
    expect(gammaF('t', 3.5, true, false)).toBe(1);
    expect(gammaF('b', 3.5, false, false)).toBe(1);
    expect(gammaF('b', 3.5, true, true)).toBe(1);
  });
});

describe('Mittelspannungseinfluss', () => {
  it('Druckmittelspannung mit Hilfsgröße H', () => {
    const r = vergleichsmittelspannung(-100, 0, 0);
    close(r.sigmaMv, -100);
    expect(r.tauMv).toBe(0);
  });
  it('Fall 1: Fließbegrenzung bei großer Mittelspannung, Gl. (13)', () => {
    const r = ertragbareAmplitude({ loadCase: 1, load: 'b', WK: 200, FK: 500, psi: 0.1, mv: 450, a: 10, sigmaDFK: 400, sigmaBd: 800 });
    expect(r.gleichung).toBe('(13)');
    close(r.ADK, 50);
  });
  it('Fall 1: Druckbereich nach Tabelle A.1', () => {
    const r = ertragbareAmplitude({ loadCase: 1, load: 'b', WK: 200, FK: 500, psi: 0.1, mv: -390, a: 10, sigmaDFK: 400, sigmaBd: 800 });
    expect(r.gleichung).toBe('Tabelle A.1, Fall 1');
    close(r.ADK, 10);
  });
  it('Fall 2: Fließbegrenzung, Gl. (18)', () => {
    const r = ertragbareAmplitude({ loadCase: 2, load: 'b', WK: 200, FK: 400, psi: 0.15, mv: 300, a: 30, sigmaDFK: 400, sigmaBd: 800 });
    expect(r.gleichung).toBe('(18)');
    close(r.ADK, 400 / 11);
  });
});
