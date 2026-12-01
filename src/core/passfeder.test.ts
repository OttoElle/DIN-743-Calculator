import { describe, expect, it } from 'vitest';
import { ersatzdurchmesser, fL, fW, lastverteilungEinzel, passfeder, passfederFuer, type PassfederEingabe } from './passfeder';

const nah = (ist: number, soll: number, rel = 0.02) => expect(Math.abs(ist - soll) / Math.abs(soll)).toBeLessThan(rel);

describe('DIN 6885-1', () => {
  it('Passfeder zum Wellendurchmesser', () => {
    expect(passfederFuer(120)).toMatchObject({ b: 32, h: 18, t1: 11, t2: 7.4 });
    expect(passfederFuer(40)).toMatchObject({ b: 12, h: 8, t1: 5, t2: 3.3 });
    expect(passfederFuer(30)).toMatchObject({ b: 8 });
    expect(passfederFuer(30.1)).toMatchObject({ b: 10 });
  });
});

describe('DIN 6892 Methode B', () => {
  // Anhang D.1: elastische Bolzenkupplung, Passfeder A32×18×125, Reversierbetrieb
  const e: PassfederEingabe = {
    d: 120, b: 32, h: 18, t1: 11, r: 0.7, s1: 0, s2: 0.8, l: 125, form: 'A', anzahl: 1, nabenlaenge: 0,
    D: 207, a0Rel: 1, Mtnenn: 4000, KA: 1.5, Mtmax: 15000, MtmaxRueck: 15000, MtRmin: 0, NW: 2.5e5, NL: 1e4,
    welle: { name: 'C60+N', R: 310, sproede: false, fS: 1.3, fH: 1 },
    nabe: { name: 'EN-GJL-250', R: 200, sproede: true, fS: 2, fH: 1 },
    feder: { name: 'C45+C', R: 430, sproede: false, fS: 1.1, fH: 1 },
  };

  it('Beispiel D.1: Nuttiefen, Länge, Kλ und Pressungen', () => {
    const r = passfeder(e);
    nah(r.t1tr, 8.13, 0.005);
    nah(r.t2tr, 7.9, 0.005);
    expect(r.ltr).toBe(93);
    // Norm liest Kλ = 1,07 aus Bild 6 ab
    nah(r.Klambda, 1.07, 0.015);
    nah(r.welle.p_eq, 141.5, 0.015);
    nah(r.nabe.p_eq, 145.6, 0.015);
    nah(r.welle.p_max, 353.8, 0.015);
    nah(r.nabe.p_max, 364.1, 0.015);
  });

  it('Beispiel D.1: zulässige Pressungen mit fW und fL', () => {
    const r = passfeder(e);
    expect(r.wechselseitig).toBe(true);
    nah(r.welle.fW * r.welle.pzul, 233.7, 0.01);
    nah(r.nabe.fW * r.nabe.pzul, 232, 0.01);
    nah(r.welle.fL * r.welle.pzul, 564.2, 0.001);
    nah(r.nabe.fL * r.nabe.pzul, 480, 0.001);
    expect(r.ok).toBe(true);
    expect(r.methodeC.zulaessig).toBe(false);
  });

  it('Faktoren fW, fL und Ersatzdurchmesser', () => {
    nah(fW(2.5e5), 0.576, 0.01);
    expect(fW(100)).toBe(1);
    expect(fL(1e4, false)).toBeCloseTo(1.4, 6);
    expect(fL(1e4, true)).toBeCloseTo(1.2, 6);
    expect(fL(1e9, false)).toBe(1);
    nah(ersatzdurchmesser(200, 270, 17, 93), 207, 0.01);
  });

  it('Kλe steigt mit ltr/d und ist „hinten“ am kleinsten', () => {
    expect(lastverteilungEinzel(0, 0.5, 1.5)).toBeGreaterThan(lastverteilungEinzel(0, 0.5, 1));
    expect(lastverteilungEinzel(1, 0.8, 1)).toBeLessThan(lastverteilungEinzel(0, 0.8, 1));
  });

  it('Übermaßpassung: Reibschluss mindert die Pressung', () => {
    const r = passfeder({ ...e, MtRmin: 4000 });
    nah(r.KReq, (6000 - 2000) / 6000, 1e-9);
    expect(r.welle.p_eq).toBeLessThan(passfeder(e).welle.p_eq);
  });
});
