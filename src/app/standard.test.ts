import { describe, expect, it } from 'vitest';
import { beispielProjekt, entwurfAnlegen, lastStandard, migriereProjekt, neuerQuerschnitt, neuesProjekt, pflegeStandard, querschnittAusKerbstelle, gestaltungKerbstellen, type Projekt } from './model';
import { bereinigeStandard, geaenderteStandardKeys, istStandard, lies, markierer, offeneStandardKeys, schreibe, zuruecksetzen } from './standard';

describe('Standardwerte', () => {
  it('liest Pfade mit Listenkennung', () => {
    const o = { a: { liste: [{ id: 'x', v: 1 }, { id: 'y', v: 2 }] } };
    expect(lies(o, 'a.liste#y.v')).toBe(2);
    expect(lies(o, 'a.liste#z.v')).toBeUndefined();
  });

  it('neues Projekt: vorbelegte Werte sind Standardwerte', () => {
    const p = neuesProjekt();
    expect(istStandard(p.standard, 'Smin', 1.2)).toBe(true);
    expect(istStandard(p.standard, 'werkstoffName', '42CrMo4')).toBe(true);
    expect(istStandard(p.standard, 'betrieb.parameter.qSigma', 5)).toBe(true);
    expect(istStandard(p.standard, 'Smin', 1.5)).toBe(false);
  });

  it('eine Änderung entfernt die Markierung, auch wenn der alte Wert wieder eingegeben wird', () => {
    const p = neuesProjekt();
    const p1 = pflegeStandard(p, { ...p, Smin: 1.5 });
    expect(p1.standard && 'Smin' in p1.standard).toBe(false);
    const p2 = pflegeStandard(p1, { ...p1, Smin: 1.2 });
    expect(istStandard(p2.standard, 'Smin', 1.2)).toBe(false);
    expect(istStandard(p2.standard, 'KV', 1)).toBe(true);
  });

  it('Entwurf und Lasten werden beim Anlegen eingetragen und bei Änderung gelöscht', () => {
    const p0 = neuesProjekt();
    const p = { ...p0, ...entwurfAnlegen(p0) } as Projekt;
    expect(istStandard(p.standard, 'entwurf.KA', 1)).toBe(true);
    const last = { id: 'l1', art: 'zahnrad' as const, name: 'Z', x: 160, d: 100, beta: 0, alphaN: 20, flanke: 'rechts' as const, phi: 0, T: 0 };
    const pl = { ...p, entwurf: { ...p.entwurf!, lasten: [last] }, standard: { ...p.standard, ...lastStandard(last) } };
    expect(istStandard(pl.standard, 'entwurf.lasten#l1.alphaN', 20)).toBe(true);
    expect(istStandard(pl.standard, 'entwurf.lasten#l1.zeit', 'statisch')).toBe(true);
    const pT = pflegeStandard(pl, { ...pl, entwurf: { ...pl.entwurf!, lasten: [{ ...last, T: 300 }] } });
    expect(pT.standard && 'entwurf.lasten#l1.T' in pT.standard).toBe(false);
    expect(istStandard(pT.standard, 'entwurf.lasten#l1.x', 160)).toBe(true);
  });

  it('Querschnitt: Werte aus Gestaltung und Entwurf sind keine Standardwerte', () => {
    const p = beispielProjekt();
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
    const p = { ...neuesProjekt(), querschnitte: [q] };
    const p1 = pflegeStandard(p, { ...p, querschnitte: [{ ...q, d: 30 }] });
    const q1 = p1.querschnitte[0];
    expect(istStandard(q1.standard, 'd', 30)).toBe(false);
    expect(istStandard(q1.standard, 'notch.D', 48)).toBe(true);
  });

  it('ältere Projekte: Standardwerte aus dem Vergleich mit den Vorgaben', () => {
    const alt = { ...neuesProjekt(), Smin: 1.5, querschnitte: [{ ...neuerQuerschnitt(1), d: 30, notch: { kind: 'absatz', D: 48, r: 3 }, standard: undefined }] };
    delete (alt as Partial<Projekt>).standard;
    const p = migriereProjekt(JSON.parse(JSON.stringify(alt)));
    expect(p.standard && 'Smin' in p.standard).toBe(false);
    expect(istStandard(p.standard, 'KV', 1)).toBe(true);
    const q = p.querschnitte[0];
    expect(Object.keys(q.standard ?? {})).toEqual(expect.arrayContaining(['notch.D', 'notch.kind', 'oberflaeche.Rz', 'lastfall']));
    expect(q.standard && ('d' in q.standard || 'notch.r' in q.standard)).toBe(false);
  });

  it('gespeicherte Standardwerte bleiben beim Laden erhalten', () => {
    const p = pflegeStandard(neuesProjekt(), { ...neuesProjekt(), Smin: 2 });
    const q = migriereProjekt(JSON.parse(JSON.stringify(p)));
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
