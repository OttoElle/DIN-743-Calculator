import { describe, expect, it } from 'vitest';
import { beispielWelle } from './beispiel';
import { pruefstellen } from './pruefstellen';
import { drehzahlKriterien, neueZusatzmasse, verformungKriterien, verformungsDaten } from './verformungModel';

describe('Modul Verformung', () => {
  it('rechnet die Beispielwelle aus Entwurf und Gestaltung', () => {
    const p = beispielWelle();
    expect(p.verformung?.neigungA).toBe(10);
    expect(p.verformung?.neigungB).toBe(4);
    const d = verformungsDaten(p);
    expect(d.fehler).toBeUndefined();
    expect(d.lagerQuelle).toBe('entwurf');
    expect(d.mitLasten).toBe(true);
    expect(d.ergebnis!.fMax).toBeGreaterThan(0);
    expect(d.ergebnis!.nKrit).toBeGreaterThan(p.drehzahl!);
    const k = verformungKriterien(p, d).map((x) => x.name);
    expect(k).toContain('Durchbiegung f_max');
    expect(k).not.toContain('Verdrehwinkel φ′');
    const mitPhi = { ...p, verformung: { ...p.verformung!, phiPruefen: true } };
    expect(verformungKriterien(mitPhi, verformungsDaten(mitPhi)).map((x) => x.name)).toContain('Verdrehwinkel φ′');
    expect(drehzahlKriterien(p, d)).toHaveLength(1);
    const f = pruefstellen(p).filter((x) => x.modul === 'verformung');
    expect(f.map((x) => x.kennung)).toEqual(['F1', 'F2']);
    expect(f.every((x) => x.status !== 'unvollstaendig')).toBe(true);
  });

  it('Zusatzmassen senken die kritische Drehzahl', () => {
    const p = beispielWelle();
    const n0 = verformungsDaten(p).ergebnis!.nKrit;
    const q = { ...p, verformung: { ...p.verformung!, zusatzmassen: [neueZusatzmasse('Rad', 160, 10)] } };
    expect(verformungsDaten(q).ergebnis!.nKrit).toBeLessThan(n0);
  });

  it('nimmt ohne Entwurf die Mitte der Lagersitze und rechnet nur die Drehzahl', () => {
    const p = { ...beispielWelle(), entwurf: undefined };
    const d = verformungsDaten(p);
    expect(d.lagerQuelle).toBe('gestaltung');
    expect(d.mitLasten).toBe(false);
    expect(verformungKriterien(p, d)).toEqual([]);
    const f = pruefstellen(p).filter((x) => x.modul === 'verformung');
    expect(f[0].status).toBe('unvollstaendig');
    expect(f[1].status).not.toBe('unvollstaendig');
  });

  it('meldet eine fehlende Gestaltung', () => {
    const p = { ...beispielWelle(), gestaltung: undefined };
    expect(verformungsDaten(p).fehler).toMatch(/Gestaltung/);
  });
});
