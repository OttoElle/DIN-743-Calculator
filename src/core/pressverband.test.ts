import { describe, expect, it } from 'vitest';
import { bohrungH, passung, wellenfeld } from './iso286';
import { hilfsgroesseK, plastizitaetsdurchmesser, pressverband, PV_WERKSTOFFE, type PressverbandEingabe } from './pressverband';
import { profilwelle, zahnwelle } from './profilwelle';

const stahl = (Re: number, E = 215000) => ({ ...PV_WERKSTOFFE.stahl, name: 'Stahl', Re, E });
const basis = (U: number, extra: Partial<PressverbandEingabe> = {}): PressverbandEingabe => ({
  DF: 50,
  lF: 40,
  DaA: 100,
  DiI: 0,
  Ug: U,
  Uk: U,
  RzA: 6,
  RzI: 6,
  nabe: stahl(300),
  welle: stahl(200),
  SPA: 1.1,
  SPI: 1.1,
  nu: 0.14,
  Sr: 1.5,
  plastisch: false,
  Teq: 0,
  Tmax: 0,
  Fax: 0,
  fuegeart: 'quer',
  tR: 20,
  tI: 20,
  tAzul: 300,
  nuLoes: 0.14,
  n: 0,
  ...extra,
});

describe('ISO 286', () => {
  it('liefert bekannte Toleranzfelder', () => {
    expect(wellenfeld('s', 6, 50)).toEqual({ oben: 59, unten: 43 });
    expect(wellenfeld('u', 6, 40)).toEqual({ oben: 76, unten: 60 });
    expect(wellenfeld('r', 6, 100)).toEqual({ oben: 73, unten: 51 });
    expect(wellenfeld('k', 6, 30)).toEqual({ oben: 15, unten: 2 });
    expect(wellenfeld('f', 7, 25)).toEqual({ oben: -20, unten: -41 });
    expect(wellenfeld('js', 6, 40)).toEqual({ oben: 8, unten: -8 });
    expect(wellenfeld('t', 6, 20)).toBeUndefined();
    expect(bohrungH(7, 50)).toEqual({ oben: 25, unten: 0 });
    expect(passung(bohrungH(7, 50)!, wellenfeld('s', 6, 50)!)).toEqual({ Ug: 59, Uk: 18 });
  });
});

describe('Pressverband nach DIN 7190-1, Anhang A', () => {
  it('A.2: rein elastisch, U = 75 µm → p = 112,9 N/mm²', () => {
    const r = pressverband(basis(75));
    expect(r.max.Uw).toBeCloseTo(70.2, 6);
    expect(r.max.p).toBeCloseTo(113.2, 0); // Norm rundet Uw auf 70 µm: 112,9
    expect(r.max.zustand).toBe('elastisch');
    expect(r.okFestigkeit).toBe(true);
  });

  it('A.1 umgekehrt: U = 60,8 µm ergibt p = 90 N/mm²', () => {
    const r = pressverband(basis(60.8));
    expect(r.max.p).toBeCloseTo(90, 0);
    expect(r.pzulA).toBeCloseTo(118.1, 1);
    expect(r.pzulI).toBeCloseTo(210, 0);
  });

  it('A.3/A.4: hohle Welle, Aluminiumnabe; K = 1,936, p = 43,5 N/mm²', () => {
    const e = basis(65, { DaA: 125, DiI: 10, nabe: { ...stahl(150, 70000) }, welle: stahl(300), SPA: 1.2, SPI: 1.2 });
    expect(hilfsgroesseK(e.nabe, e.welle, 0.4, 0.2)).toBeCloseTo(1.936, 3);
    const r = pressverband(e);
    expect(r.max.p).toBeCloseTo(43.5, 1);
    expect(r.pzulA).toBeCloseTo(60.6, 1);
    expect(r.pzulI).toBeCloseTo(138.6, 1);
  });

  it('A.5/A.6: elastisch-plastisch, U = 190 µm → ζ ≈ 1,309, p ≈ 256 N/mm², qPA ≈ 0,237', () => {
    const r = pressverband(basis(190, { RzA: 8, RzI: 8, nabe: stahl(400), welle: stahl(400), SPA: 1.25, SPI: 1.1, plastisch: true }));
    expect(r.max.zustand).toBe('elastisch-plastisch');
    expect(r.max.zeta!).toBeCloseTo(1.308, 2);
    expect(r.max.p).toBeCloseTo(256.2, 0);
    expect(r.max.qPA!).toBeCloseTo(0.236, 2);
    expect(r.pPA).toBeCloseTo(320.2, 1);
    expect(r.pPI).toBeCloseTo(461.9, 0);
    expect(plastizitaetsdurchmesser(220, 400, 0.5)).toBeCloseTo(1.153, 3);
    expect(plastizitaetsdurchmesser(256.2, 400, 0.5)).toBeCloseTo(1.308, 3);
    expect(r.okFestigkeit).toBe(true);
  });

  it('A.7: Fliehkraft; uab = 192,5 m/s, bei 20 000 1/min p = 63,4 N/mm²', () => {
    const U = 55.8 + 4.8; // ξw = 1,116·10⁻³
    const r = pressverband(basis(U, { n: 20000, nabe: { ...stahl(300), rho: 7.85 }, welle: { ...stahl(200), rho: 7.85 } }));
    expect(r.uab).toBeCloseTo(192.5, 0);
    expect(r.u).toBeCloseTo(104.7, 1);
    expect(r.pn).toBeCloseTo(63.4, 0);
  });

  it('Rutschsicherheit, Fügetemperatur und Einpresskraft', () => {
    const r = pressverband(basis(75, { Teq: 1000, Tmax: 1500, tAzul: 300 }));
    // T = π/2·DF²·lF·ν·p
    expect(r.Tr).toBeCloseTo((Math.PI / 2) * 50 ** 2 * 40 * 0.14 * r.min.p / 1000, 6);
    expect(r.SrEq).toBeCloseTo(r.Tr / 1000, 6);
    expect(r.SrMax).toBeCloseTo(r.Tr / 1500, 6);
    // ϑA = ϑR + UF/(αA·DF), UF = Ug + 0,001·DF
    expect(r.tAerf).toBeCloseTo(20 + (0.075 + 0.05) / (11e-6 * 50), 6);
    expect(r.Fe).toBeCloseTo(Math.PI * 50 * 40 * 0.14 * r.max.p, 6);
  });
});

describe('Profilwellen', () => {
  it('Zahnwelle DIN 5480: Geometrie wie DIN 5480-2, Tabelle 17', () => {
    const z = zahnwelle(30, 2);
    expect(z.z).toBe(13);
    expect(z.xm).toBeCloseTo(0.9, 9);
    expect(z.df1).toBeCloseTo(25.6, 9);
    expect(zahnwelle(35, 2).xm).toBeCloseTo(0.4, 9);
  });

  it('Keilwelle: p = 2T/(dm·L·htr·0,75·n)', () => {
    const r = profilwelle({ art: 'keilwelle', n: 8, d: 32, D: 36, m: 0, dB: 0, L: 30, Teq: 200, Tmax: 300, pzul: 100 });
    expect(r.dm).toBe(34);
    expect(r.htr).toBeCloseTo(1.6, 9);
    expect(r.pEq).toBeCloseTo((2000 * 200) / (34 * 30 * 1.6 * 0.75 * 8), 9);
  });
});

describe('Übermaßfenster', () => {
  it('am nötigen Mindestübermaß ist die Rutschsicherheit genau erreicht, am zulässigen Höchstübermaß die Festigkeit', async () => {
    const { uebermassFenster } = await import('./pressverband');
    const x = basis(0, { Teq: 400, Tmax: 500 });
    const f = uebermassFenster(x);
    const rk = pressverband({ ...x, Uk: f.Ukerf, Ug: f.Ukerf });
    expect(Math.min(rk.SrEq / 1.5, rk.SrMax)).toBeCloseTo(1, 6);
    const rg = pressverband({ ...x, Uk: f.UgFest, Ug: f.UgFest });
    expect(rg.max.p).toBeCloseTo(Math.min(rg.pzulA, rg.pzulI), 6);
  });
  it('schlägt nur Passungen im Fenster vor, H7 zuerst', async () => {
    const { passungenImFenster } = await import('./iso286');
    const v = passungenImFenster(50, 30, 90);
    expect(v.length).toBeGreaterThan(0);
    expect(v.every((w) => w.Uk >= 30 && w.Ug <= 90)).toBe(true);
    expect(v[0].bohrungGrad).toBe(7);
    expect(v.map((w) => w.text)).toContain('H7/u6');
  });
});
