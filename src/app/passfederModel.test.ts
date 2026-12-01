import { describe, expect, it } from 'vitest';
import { beispielProjekt, migriereProjekt } from './model';
import { entwurfsMoment, neueVerbindung, passfederElemente, rechneVerbindung, verbindungen, verbindungenAnlegen } from './passfederModel';

describe('Modul Verbindungen', () => {
  it('übernimmt Passfedern aus der Gestaltung und Momente aus dem Entwurf', () => {
    const p = { ...beispielProjekt(), ...verbindungenAnlegen() };
    const els = passfederElemente(p);
    expect(els.length).toBeGreaterThan(0);
    const liste = verbindungen(p);
    expect(liste.length).toBe(els.length);
    for (const { v, el } of liste) {
      expect(v.lastQuelle).toBe('entwurf');
      const m = entwurfsMoment(p, el!);
      expect(m!.T).toBeGreaterThan(0);
      const e = rechneVerbindung(p, v, el);
      expect(e.fehler).toBeUndefined();
      expect(e.eingabe!.Mtnenn).toBeCloseTo(m!.T, 6);
      expect(e.r!.welle.pzul).toBeGreaterThan(0);
    }
  });

  it('eigene Verbindung mit eigener Last; Fehler ohne Moment', () => {
    const p = { ...beispielProjekt(), verbindungen: [] };
    const v = neueVerbindung(p);
    expect(rechneVerbindung(p, v).fehler).toMatch(/Drehmoment/);
    const e = rechneVerbindung(p, { ...v, Mtnenn: 200, KA: 1.25, stossfaktor: 2 });
    expect(e.eingabe!.Mtmax).toBeCloseTo(500, 9);
    expect(e.eingabe!.MtmaxRueck).toBe(0);
    const w = rechneVerbindung(p, { ...v, Mtnenn: 200, wechselnd: true });
    expect(w.eingabe!.MtmaxRueck).toBeCloseTo(200, 9);
    expect(w.r!.methodeC.zulaessig).toBe(false);
  });

  it('übersteht Speichern und Laden', () => {
    const p = { ...beispielProjekt(), verbindungen: [{ ...neueVerbindung(beispielProjekt()), Mtnenn: 100 }] };
    const q = migriereProjekt(JSON.parse(JSON.stringify(p)));
    expect(q.verbindungen).toEqual(p.verbindungen);
    expect(migriereProjekt(JSON.parse(JSON.stringify({ ...p, verbindungen: undefined }))).verbindungen).toBeUndefined();
  });
});
