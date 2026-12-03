import { describe, expect, it } from 'vitest';
import { beispielBasis, entwurfAnlegen, lastStandard, normiere, neuerQuerschnitt, neueWelle, pflegeStandard, querschnittAusKerbstelle, gestaltungKerbstellen, type Welle } from './model';
import { bereinigeStandard, geaenderteStandardKeys, istStandard, lies, markierer, offeneStandardKeys, schreibe, zuruecksetzen } from './standard';

describe('Standardwerte', () => {
  it('liest Pfade mit Listenkennung', () => {
    const o = { a: { liste: [{ id: 'x', v: 1 }, { id: 'y', v: 2 }] } };
    expect(lies(o, 'a.liste#y.v')).toBe(2);
    expect(lies(o, 'a.liste#z.v')).toBeUndefined();
  });

  it('neue Welle: vorbelegte Werte sind Standardwerte', () => {
    const p = neueWelle();
    expect(istStandard(p.nachweis.standard, 'Smin', 1.2)).toBe(true);
    expect(istStandard(p.standard, 'werkstoffName', '42CrMo4')).toBe(true);
    expect(istStandard(p.standard, 'Lh', 10000)).toBe(true);
    expect(istStandard(p.nachweis.standard, 'parameter.qSigma', 5)).toBe(true);
    expect(istStandard(p.nachweis.standard, 'Smin', 1.5)).toBe(false);
  });

  it('eine Änderung entfernt die Markierung, auch wenn der alte Wert wieder eingegeben wird', () => {
    const p = neueWelle();
    const p1 = pflegeStandard(p, { ...p, KV: 1.5 });
    expect(p1.standard && 'KV' in p1.standard).toBe(false);
    const p2 = pflegeStandard(p1, { ...p1, KV: 1 });
    expect(istStandard(p2.standard, 'KV', 1)).toBe(false);
    expect(istStandard(p2.standard, 'di', 0)).toBe(true);
  });

  it('Entwurf und Lasten tragen ihre Standardwerte selbst; Änderungen löschen sie', () => {
    const p0 = neueWelle();
    const p = { ...p0, ...entwurfAnlegen() } as Welle;
    expect(istStandard(p.entwurf!.standard, 'KA', 1)).toBe(true);
    const last = { id: 'l1', art: 'zahnrad' as const, name: 'Z', x: 160, d: 100, beta: 0, alphaN: 20, flanke: 'rechts' as const, phi: 0, T: 0 };
    const pl = { ...p, entwurf: { ...p.entwurf!, lasten: [last], standard: { ...p.entwurf!.standard, ...lastStandard(last) } } };
    expect(istStandard(pl.entwurf.standard, 'lasten#l1.alphaN', 20)).toBe(true);
    expect(istStandard(pl.entwurf.standard, 'lasten#l1.zeit', 'statisch')).toBe(true);
    const pT = pflegeStandard(pl, { ...pl, entwurf: { ...pl.entwurf, lasten: [{ ...last, T: 300 }] } });
    expect(pT.entwurf!.standard && 'lasten#l1.T' in pT.entwurf!.standard).toBe(false);
    expect(istStandard(pT.entwurf!.standard, 'lasten#l1.x', 160)).toBe(true);
    // die Welle selbst bleibt unberührt
    expect(pT.standard).toBe(pl.standard);
  });

  it('Querschnitt: Werte aus Gestaltung und Entwurf sind keine Standardwerte', () => {
    const p = beispielBasis();
    const q = p.querschnitte[0];
    expect(Object.keys(q.standard ?? {})).toEqual(['lastfall']);
    const k = gestaltungKerbstellen(p)[0];
    const q2 = querschnittAusKerbstelle({ ...p, entwurf: undefined }, k, 2);
    expect(Object.keys(q2.standard ?? {}).sort()).toEqual(expect.arrayContaining(['lastfall', 'stossfaktor', 'lasten.Mb.verlauf']));
    expect(q2.standard && 'oberflaeche.Rz' in q2.standard).toBe(false);
    expect(q2.standard && 'd' in q2.standard).toBe(false);
  });

  it('Querschnitt: d ändern lässt D markiert', () => {
    const q = neuerQuerschnitt(1);
    const p = { ...neueWelle(), querschnitte: [q] };
    const p1 = pflegeStandard(p, { ...p, querschnitte: [{ ...q, d: 30 }] });
    const q1 = p1.querschnitte[0];
    expect(istStandard(q1.standard, 'd', 30)).toBe(false);
    expect(istStandard(q1.standard, 'notch.D', 48)).toBe(true);
  });

  it('gespeicherte Standardwerte bleiben beim Laden erhalten', () => {
    const p = pflegeStandard(neueWelle(), { ...neueWelle(), KV: 2 });
    const q = normiere(JSON.parse(JSON.stringify(p)));
    expect(q.standard).toEqual(p.standard);
  });

  it('neu eingetragener Standardwert bleibt trotz geänderten Werts erhalten', () => {
    const alt = { n: { r: 2 } };
    const neu = { n: { r: 0.2 } };
    expect(bereinigeStandard({ 'n.r': 2 }, { 'n.r': 0.2 }, alt, neu)).toEqual({ 'n.r': 0.2 });
    expect(bereinigeStandard({ 'n.r': 2 }, { 'n.r': 2 }, alt, neu)).toEqual({ '~n.r': 2 });
  });
});

describe('offeneStandardKeys', () => {
  it('liefert nur Standardwerte, die noch gleich dem vorbelegten Wert sind und zum Filter passen', () => {
    const obj = { a: 1, b: { c: 2 }, l: [{ id: 'x', w: 3 }] };
    const std = { a: 1, 'b.c': 5, 'l#x.w': 3 };
    expect(offeneStandardKeys(std, obj)).toEqual(['a', 'l#x.w']);
    expect(offeneStandardKeys(std, obj, (k) => k.startsWith('l#'))).toEqual(['l#x.w']);
  });

  it('geänderter Wert lässt sich auf den Standardwert zurücksetzen', () => {
    const alt = { liste: [{ id: 'a', r: 2 }], k: 1 };
    const neu = schreibe(alt, 'liste#a.r', 3);
    expect(neu.liste[0].r).toBe(3);
    expect(alt.liste[0].r).toBe(2);
    const std = bereinigeStandard({ 'liste#a.r': 2, k: 1 }, { 'liste#a.r': 2, k: 1 }, alt, neu)!;
    expect(offeneStandardKeys(std, neu)).toEqual(['k']);
    expect(geaenderteStandardKeys(std, neu)).toEqual(['liste#a.r']);
    expect(markierer(neu, std, () => {})('liste#a.r', 3).zurueck?.text).toBe('2');
    const patch = zuruecksetzen(neu, std, ['liste#a.r']);
    expect((patch.liste as { r: number }[])[0].r).toBe(2);
    expect(istStandard(patch.standard as Record<string, unknown>, 'liste#a.r', 2)).toBe(true);
  });
});
