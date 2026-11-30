import { describe, expect, it } from 'vitest';
import { importiere, migriereProjekt } from './model';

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
