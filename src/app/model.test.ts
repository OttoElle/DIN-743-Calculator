import { describe, expect, it } from 'vitest';
import { entwurfsLasten, importiere, lastFehler, migriereProjekt, wirksam } from './model';

/** Projekt, wie es Version 1 gespeichert bzw. exportiert hat */
const v1Projekt = {
  id: 'alt',
  name: 'Zwischenwelle',
  art: 'welle',
  werkstoffName: 'C45',
  eigenerWerkstoff: { name: 'eigener Werkstoff', group: 'verguetungsstahl', sigmaB: 700, sigmaS: 500 },
  deff: 60,
  di: 0,
  KV: 1,
  hardLayer: false,
  Smin: 1.2,
  querschnitte: [
    {
      id: 'q1',
      name: 'Lagersitz',
      position: 42.5,
      d: 45,
      notch: { kind: 'absatz', D: 55, r: 2 },
      oberflaeche: { Rz: 6.3 },
      lasten: {
        F: { verlauf: 'keine', wert: 0, mittel: 0, amplitude: 0 },
        Mb: { verlauf: 'umlaufend', wert: 250, mittel: 0, amplitude: 0 },
        Mt: { verlauf: 'statisch', wert: 400, mittel: 0, amplitude: 0 },
      },
      stossfaktor: 1.5,
      lastfall: 2,
      bestaetigt: true,
    },
    { id: 'q2', name: 'Nut', d: 40, notch: { kind: 'passfeder', anzahl: 1 } },
  ],
  geaendert: '2026-11-29T10:00:00.000Z',
};

describe('Migration auf Datenmodell v2', () => {
  it('übernimmt alle v1-Werte und macht aus position die Koordinate x', () => {
    const p = migriereProjekt(v1Projekt);
    expect(p.name).toBe('Zwischenwelle');
    expect(p.werkstoffName).toBe('C45');
    const [q1, q2] = p.querschnitte;
    expect(q1.x).toBe(42.5);
    expect('position' in q1).toBe(false);
    expect(q1.d).toBe(45);
    expect(q1.lasten.Mt.wert).toBe(400);
    expect(q1.stossfaktor).toBe(1.5);
    expect(q1.bestaetigt).toBe(true);
    expect(q1.lastQuelle).toBe('eigen');
    expect(q1.geoQuelle).toBe('eigen');
    expect(q2.x).toBeUndefined();
    expect(q2.notch).toEqual({ kind: 'passfeder', anzahl: 1 });
    // fehlende Felder bekommen Standardwerte
    expect(q2.oberflaeche.Rz).toBeGreaterThan(0);
    expect(q2.lasten.Mb.verlauf).toBe('umlaufend');
  });

  it('lässt v2-Projekte unverändert', () => {
    const p = migriereProjekt(v1Projekt);
    expect(migriereProjekt(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('importiert Exportdateien der Version 1', () => {
    const p = importiere(JSON.stringify({ format: 'din743-rechner', version: 1, projekt: v1Projekt }));
    expect(p.id).not.toBe('alt');
    expect(p.querschnitte[0].x).toBe(42.5);
  });

  it('lehnt fremde Dateien ab', () => {
    expect(() => importiere('{"foo":1}')).toThrow();
  });
});

describe('Lasten aus dem Entwurf', () => {
  const p = {
    ...migriereProjekt(v1Projekt),
    entwurf: {
      xA: 0,
      xB: 200,
      festlager: 'A' as const,
      KA: 1.5,
      stossfaktor: 2,
      mtVerlauf: 'schwellend' as const,
      SD: 4,
      lasten: [
        { id: 'k', art: 'moment' as const, name: 'Kupplung', x: -50, T: 100 },
        { id: 'f', art: 'kraft' as const, name: 'Kraft', x: 100, Fy: 1000, Fz: 0, Fa: 0, r: 0, phi: 0 },
        { id: 'm', art: 'moment' as const, name: 'Abtrieb', x: 100, T: -100 },
      ],
    },
  };

  it('liest Mb, Mt und F an der Stelle x ab und multipliziert mit KA', () => {
    const r = entwurfsLasten(p, 50);
    if ('fehler' in r) throw new Error(r.fehler);
    expect(r.lasten.Mb.verlauf).toBe('umlaufend');
    expect(r.lasten.Mb.wert).toBeCloseTo(1.5 * 25, 6);
    expect(r.lasten.Mt).toMatchObject({ verlauf: 'schwellend' });
    expect(r.lasten.Mt.wert).toBeCloseTo(150, 6);
    expect(r.lasten.F.verlauf).toBe('keine');
    expect(r.stossfaktor).toBe(2);
  });

  it('nutzt die Entwurfslasten nur bei gewählter Herkunft und meldet fehlendes x', () => {
    const q = { ...p.querschnitte[0], lastQuelle: 'entwurf' as const, x: 50 };
    expect(wirksam(p, q).lasten.Mb.wert).toBeCloseTo(37.5, 6);
    expect(wirksam(p, { ...q, lastQuelle: 'eigen' }).lasten.Mb.wert).toBe(250);
    expect(lastFehler(p, { ...q, x: undefined })).toMatch(/Lage x/);
    // ohne Entwurf gelten die eigenen Werte
    expect(wirksam({ ...p, entwurf: undefined }, q).lasten.Mb.wert).toBe(250);
    expect(lastFehler({ ...p, entwurf: undefined }, q)).toBeUndefined();
  });
});
