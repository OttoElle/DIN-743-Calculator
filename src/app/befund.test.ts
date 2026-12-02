import { describe, expect, it } from 'vitest';
import { beispielWelle } from './beispiel';
import { lagerBefunde } from './lagerBefund';
import { lagerErgebnis } from './lagerModel';

describe('Befunde Lager', () => {
  it('Beispiel erfüllt: keine Befunde', () => {
    const p = beispielWelle();
    const r = lagerErgebnis(p)!;
    expect(r.ok).toBe(true);
    expect(lagerBefunde(p.lagerung!, r)).toEqual([]);
  });
  it('kleine Drehzahl: dünner Schmierfilm wird als Ursache genannt', () => {
    const p = { ...beispielWelle(), drehzahl: 25, lagerung: { ...beispielWelle().lagerung!, Lh: 100000 } };
    const r = lagerErgebnis(p)!;
    expect(r.B.okLeben).toBe(false);
    const b = lagerBefunde(p.lagerung, r);
    expect(b).toHaveLength(1);
    expect(b[0].ursachen.length).toBeGreaterThanOrEqual(2);
    expect(b[0].hilfen.length).toBeGreaterThanOrEqual(3);
  });
  it('κ < 0,1: Lebensdauer gilt nicht als nachgewiesen', () => {
    const p = { ...beispielWelle(), drehzahl: 10 };
    const r = lagerErgebnis(p)!;
    expect(r.B.leben!.kappaRechnung).toBeLessThan(0.1);
    expect(r.B.okLeben).toBe(false);
    expect(lagerBefunde(p.lagerung!, r).length).toBeGreaterThanOrEqual(1);
  });
});
