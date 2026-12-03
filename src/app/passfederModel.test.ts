import { describe, expect, it } from 'vitest';
import { beispielProjekt, normiere, type Projekt } from './model';
import {
  entwurfsMoment,
  erforderlicheLaenge,
  freieLasten,
  freiePassfedern,
  inGestaltung,
  momentLasten,
  neueVerbindung,
  wnvElemente,
  rechneVerbindung,
  verbindungAnLast,
  verbindungAusElement,
  verbindungen,
  verbindungenAnlegen,
} from './passfederModel';

const ohneGestaltung = (): Projekt => ({ ...beispielProjekt(), gestaltung: undefined, ...verbindungenAnlegen() });
/** Kontur des Beispiels ohne Welle-Nabe-Verbindungen; die erste Verbindung wird übertragen */
const uebertragen = (p: Projekt): Projekt => {
  const g = { ...p, gestaltung: { abschnitte: beispielProjekt().gestaltung!.abschnitte.map((a) => ({ ...a, elemente: [] })) } };
  const r = inGestaltung(g, g.verbindungen![0]);
  if (!r.patch) throw new Error(r.fehler);
  return { ...g, ...r.patch };
};

describe('Modul Verbindungen', () => {
  it('legt eine Verbindung an einer Last an: Moment aus dem Entwurf, kleinste ausreichende Normlänge', () => {
    const p0 = ohneGestaltung();
    const last = momentLasten(p0)[0];
    const v = verbindungAnLast(p0, last);
    const p = { ...p0, verbindungen: [v] };
    expect(freieLasten(p).some((x) => x.id === last.id)).toBe(false);
    const e = rechneVerbindung(p, v);
    expect(e.fehler).toBeUndefined();
    expect(e.eingabe!.Mtnenn).toBeCloseTo(Math.abs((last as { T: number }).T), 9);
    expect(e.r!.ok).toBe(true);
    expect(erforderlicheLaenge(p, v)).toBe(v.l);
    // mit 1,5-fachem Moment wird die Passfeder länger
    const p3 = { ...p, entwurf: { ...p.entwurf!, KA: 1.5 * p.entwurf!.KA } };
    expect(erforderlicheLaenge(p3, v)!).toBeGreaterThan(v.l);
  });

  it('überträgt die Passfeder in den Nabensitz und verknüpft sie mit ihrer Länge', () => {
    const p0 = ohneGestaltung();
    const last = momentLasten(p0)[0];
    const v = { ...verbindungAnLast(p0, last), l: 36 };
    const p = uebertragen({ ...p0, verbindungen: [v] });
    const [{ v: w, el }] = verbindungen(p);
    expect(el).toBeDefined();
    expect(el!.l).toBe(36);
    expect(w.d).toBe(el!.d);
    // Länge ändern über die Verknüpfung
    const r = inGestaltung(p, { ...w, l: 28 });
    const q = { ...p, ...r.patch };
    expect(verbindungen(q)[0].el!.l).toBe(28);
    expect(wnvElemente(q).length).toBe(wnvElemente(p).length);
  });

  it('übernimmt freie Passfedern der Gestaltung', () => {
    const p0 = { ...beispielProjekt(), ...verbindungenAnlegen() };
    const frei = freiePassfedern(p0);
    expect(frei.length).toBeGreaterThan(0);
    const v = verbindungAusElement(p0, frei[0]);
    const p = { ...p0, verbindungen: [v] };
    expect(freiePassfedern(p).length).toBe(frei.length - 1);
    const { el } = verbindungen(p)[0];
    expect(entwurfsMoment(p, el, v.lastId)!.T).toBeGreaterThan(0);
    expect(rechneVerbindung(p, v, el).fehler).toBeUndefined();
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
    const b = beispielProjekt();
    const p = { ...b, verbindungen: [{ ...neueVerbindung(b), Mtnenn: 100 }] };
    const q = normiere(JSON.parse(JSON.stringify(p)));
    expect(q.verbindungen).toEqual(p.verbindungen);
    expect(normiere(JSON.parse(JSON.stringify({ ...p, verbindungen: undefined }))).verbindungen).toBeUndefined();
  });

  it('die Verknüpfung hängt an der Kennung des Elements, nicht an seiner Stelle in der Liste', () => {
    const b = beispielProjekt();
    const el = wnvElemente(b)[0];
    const p = { ...b, verbindungen: [verbindungAusElement(b, el)] };
    const g = p.gestaltung!;
    const vorn = { ...g, abschnitte: g.abschnitte.map((a) => (a.elemente.some((e) => e.id === el.id) ? { ...a, elemente: [{ id: 'neu', kind: 'querbohrung' as const, xRel: 1, dL: 2 }, ...a.elemente] } : a)) };
    expect(verbindungen({ ...p, gestaltung: vorn })[0].el?.id).toBe(el.id);
  });
});

describe('Verbindung an einer Last mit vorhandener Passfeder', () => {
  it('verknüpft die Passfeder der Gestaltung an dieser Last', () => {
    const p = { ...beispielProjekt(), ...verbindungenAnlegen() };
    const last = momentLasten(p).find((x) => wnvElemente(p).some((e) => x.x >= e.x0 && x.x <= e.x1))!;
    const v = verbindungAnLast(p, last);
    expect(v.elementId).toBeDefined();
    expect(v.lastId).toBe(last.id);
  });
});

describe('Pressverband und Profilwelle im Modul', () => {
  const mit = (art: 'pressverband' | 'profil') => {
    const p0 = ohneGestaltung();
    const last = momentLasten(p0)[0];
    const v = verbindungAnLast(p0, last, art);
    return { p: { ...p0, verbindungen: [v] }, v, last };
  };

  it('Pressverband: Passung H7/s6 nach ISO 286, Länge wird vorgeschlagen, Übernahme als Element „Pressverband“', () => {
    const { p, v } = mit('pressverband');
    expect(v.art).toBe('pressverband');
    const e = rechneVerbindung(p, v);
    expect(e.fehler).toBeUndefined();
    expect(e.pv!.passung).toBe('H7/s6');
    // d = 25 mm reicht für das Moment mit H7/s6 nicht; mit d = 40 mm findet sich eine Länge
    expect(e.ok).toBe(false);
    const v2 = { ...v, d: 40, D: 80 };
    const l = erforderlicheLaenge(p, v2)!;
    expect(l).toBeGreaterThan(0);
    expect(rechneVerbindung(p, { ...v2, l }).ok).toBe(true);
    expect(rechneVerbindung(p, { ...v2, l: l - 5 }).ok).toBe(false);
    const q = uebertragen(p);
    const [{ el }] = verbindungen(q);
    expect(el?.kind).toBe('pressverband');
  });

  it('Profilwelle: Zahnwelle DIN 5480 mit Flankenpressung; Gestaltung erhält ein Profilwellen-Element', () => {
    const { p, v } = mit('profil');
    const e = rechneVerbindung(p, v);
    expect(e.fehler).toBeUndefined();
    expect(e.pw!.bezeichnung).toMatch(/DIN 5480/);
    expect(e.pw!.r.pEq).toBeGreaterThan(0);
    const q = uebertragen(p);
    const [{ el }] = verbindungen(q);
    expect(el?.kind).toBe('keilwelle');
    expect(el?.profil).toBe('zahnwelle');
  });
});
