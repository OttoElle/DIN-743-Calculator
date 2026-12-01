import { describe, expect, it } from 'vitest';
import { beispielProjekt, berechne, ermuedung, neuerBetrieb, kerbstellenStatus, querschnittListe, rauheitFuer, entwurfsLasten, gestaltungKerbstellen, importiere, lastFehler, loeseEntwurf, migriereProjekt, neueGestaltung, neuerEntwurf, neuesProjekt, wirksam } from './model';
import { kerbstellen, type Abschnitt } from '../core';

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
      umlaufend: true,
      SD: 4,
      lasten: [
        { id: 'k', art: 'moment' as const, name: 'Kupplung', x: -50, T: 100, zeit: 'schwellend' as const },
        { id: 'f', art: 'kraft' as const, name: 'Kraft', x: 100, Fy: 1000, Fz: 0, Fa: 0, r: 0, phi: 0 },
        { id: 'm', art: 'moment' as const, name: 'Abtrieb', x: 100, T: -100, zeit: 'schwellend' as const },
      ],
    },
  };

  it('liest Mb, Mt und F an der Stelle x ab und multipliziert mit KA', () => {
    const r = entwurfsLasten(p, 50);
    if ('fehler' in r) throw new Error(r.fehler);
    expect(r.lasten.Mb.verlauf).toBe('umlaufend');
    expect(r.lasten.Mb.wert).toBeCloseTo(1.5 * 25, 6);
    expect(r.lasten.Mt).toMatchObject({ verlauf: 'schwellend' });
    expect(r.lasten.Mt.wert).toBeCloseTo(150, 6); // schwellend: Höchstwert 1,5 · 100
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

describe('Zeitverlauf der Entwurfslasten', () => {
  const basis = migriereProjekt(v1Projekt);
  const projekt = (zeitKurbel: 'statisch' | 'wechselnd', umlaufend = true) => ({
    ...basis,
    entwurf: {
      xA: 0,
      xB: 200,
      festlager: 'A' as const,
      KA: 1,
      stossfaktor: 1,
      umlaufend,
      SD: 4,
      lasten: [
        // Kurbel: konstante senkrechte Kraft, wechselndes Drehmoment
        { id: 'f', art: 'kraft' as const, name: 'Kurbelkraft', x: 100, Fy: 2000, Fz: 0, Fa: 0, r: 0, phi: 0 },
        { id: 't', art: 'moment' as const, name: 'Kurbelmoment', x: 100, T: 300, zeit: zeitKurbel },
        { id: 'a', art: 'moment' as const, name: 'Abtrieb', x: 250, T: -300, zeit: zeitKurbel },
      ],
    },
  });

  it('Kurbel: Umlaufbiegung aus konstanter Kraft, rein wechselndes Drehmoment', () => {
    const r = entwurfsLasten(projekt('wechselnd'), 150);
    if ('fehler' in r) throw new Error(r.fehler);
    expect(r.lasten.Mb.verlauf).toBe('umlaufend');
    expect(r.lasten.Mb.wert).toBeCloseTo(50, 6); // 1000 N Lagerkraft · 50 mm
    expect(r.lasten.Mt.verlauf).toBe('wechselnd');
    expect(r.lasten.Mt.wert).toBeCloseTo(300, 6);
  });

  it('statische Lasten bleiben statisch, stillstehende Achse ohne Umlaufbiegung', () => {
    const r = entwurfsLasten(projekt('statisch', false), 150);
    if ('fehler' in r) throw new Error(r.fehler);
    expect(r.lasten.Mb.verlauf).toBe('statisch');
    expect(r.lasten.Mb.wert).toBeCloseTo(50, 6);
    expect(r.lasten.Mt).toMatchObject({ verlauf: 'statisch' });
  });

  it('übernimmt den früheren Torsionsverlauf beim Laden', () => {
    const alt = { ...v1Projekt, entwurf: { xA: 0, xB: 100, festlager: 'A', KA: 1, stossfaktor: 1, mtVerlauf: 'wechselnd', SD: 4, lasten: [{ id: 'k', art: 'moment', name: 'K', x: 0, T: 10 }] } };
    const p = migriereProjekt(alt);
    expect(p.entwurf?.umlaufend).toBe(true);
    expect(p.entwurf?.lasten[0].zeit).toBe('wechselnd');
    expect('mtVerlauf' in (p.entwurf ?? {})).toBe(false);
  });
});

describe('Zahnrad mit wechselndem Drehmoment', () => {
  it('Radialkraft zeigt in beiden Extremzuständen zur Radmitte', async () => {
    const { einzellasten } = await import('./model');
    const e = {
      xA: 0, xB: 200, festlager: 'A' as const, KA: 1, stossfaktor: 1, umlaufend: true, SD: 4,
      lasten: [{ id: 'z', art: 'zahnrad' as const, name: 'Z', x: 100, d: 100, beta: 0, alphaN: 20, flanke: 'rechts' as const, phi: 0, T: 100, zeit: 'wechselnd' as const }],
    };
    const [plus] = einzellasten(e, '+');
    const [minus] = einzellasten(e, '-');
    expect(plus.Fy).toBeLessThan(0);
    expect(minus.Fy).toBeCloseTo(plus.Fy, 9); // radial unverändert
    expect(minus.Fz).toBeCloseTo(-plus.Fz, 9); // Umfangskraft kehrt um
  });
});

describe('Geometrie aus der Gestaltung', () => {
  const basis = migriereProjekt(v1Projekt);
  const entwurf = {
    xA: 20, xB: 220, festlager: 'A' as const, KA: 1, stossfaktor: 1, umlaufend: true, SD: 4,
    lasten: [
      { id: 'f', art: 'kraft' as const, name: 'Rad', x: 120, Fy: 2000, Fz: 0, Fa: 0, r: 0, phi: 0 },
      { id: 'm1', art: 'moment' as const, name: 'An', x: 0, T: 200 },
      { id: 'm2', art: 'moment' as const, name: 'Ab', x: 120, T: -200 },
    ],
  };

  it('Startvorschlag deckt den Entwurf ab und ist nirgends dünner als nötig', async () => {
    const { neueGestaltung, loeseEntwurf, richtdurchmesser, alpha0An } = await import('./model');
    const p = { ...basis, entwurf };
    const g = neueGestaltung(p);
    const l = loeseEntwurf(entwurf).ergebnis!;
    let x = 0;
    for (const a of g.abschnitte) {
      for (let i = 0; i <= 10; i++) {
        const xi = x + (a.l * i) / 10;
        const ds = richtdurchmesser(p, entwurf, l.spitze.amStelle(xi), alpha0An(entwurf, l, xi));
        expect(a.d).toBeGreaterThanOrEqual(ds - 1e-6);
      }
      x += a.l;
    }
    expect(x).toBeGreaterThanOrEqual(220);
    // von innen nach außen abgestuft: bis zum dicksten Abschnitt steigend, danach fallend
    const ds = g.abschnitte.map((a) => a.d);
    const iMax = ds.indexOf(Math.max(...ds));
    ds.forEach((d, i) => {
      if (i > 0 && i <= iMax) expect(d).toBeGreaterThan(ds[i - 1]);
      if (i > iMax) expect(d).toBeLessThan(ds[i - 1]);
    });
    expect(g.abschnitte.some((a) => a.name === 'Nabensitz Rad' && a.elemente.some((e) => e.kind === 'passfeder'))).toBe(true);
  });

  it('verknüpfter Querschnitt übernimmt d, Kerbe und x und die Lasten an dieser Stelle', async () => {
    const { neueGestaltung, gestaltungKerbstellen } = await import('./model');
    const p0 = { ...basis, entwurf };
    const p = { ...p0, gestaltung: neueGestaltung(p0) };
    const k = gestaltungKerbstellen(p).find((kk) => kk.notch.kind === 'passfeder')!;
    const q = { ...basis.querschnitte[0], geoQuelle: 'gestaltung' as const, kerbstelle: k.id, lastQuelle: 'entwurf' as const, d: 1, x: 0 };
    const w = wirksam(p, q);
    expect(w.d).toBe(k.d);
    expect(w.notch).toEqual(k.notch);
    expect(w.x).toBe(k.x);
    const l = entwurfsLasten(p, k.x);
    if ('fehler' in l) throw new Error(l.fehler);
    expect(w.lasten.Mb.wert).toBeCloseTo(l.lasten.Mb.wert, 9);
  });

  it('meldet eine verlorene Kerbstelle und ignoriert die Verknüpfung ohne Gestaltung', async () => {
    const { neueGestaltung, geoFehler } = await import('./model');
    const p = { ...basis, gestaltung: neueGestaltung(basis) };
    const q = { ...basis.querschnitte[0], geoQuelle: 'gestaltung' as const, kerbstelle: 'gibt-es-nicht' };
    expect(geoFehler(p, q)).toMatch(/nicht mehr/);
    expect(geoFehler(basis, q)).toBeUndefined();
    expect(wirksam(basis, q).d).toBe(q.d);
  });
});

describe('Gewinde im Nachweis', () => {
  it('verknüpfter Querschnitt am Gewindegrund lässt sich berechnen', async () => {
    const { berechne } = await import('./model');
    const basis = migriereProjekt(v1Projekt);
    const p = {
      ...basis,
      gestaltung: {
        abschnitte: [
          { id: 'g', art: 'gewinde' as const, name: 'Gewinde', d: 30, l: 20, elemente: [], uebergang: { kind: 'absatz' as const, r: 1 }, gewinde: { P: 1.5, laengsnut: false } },
          { id: 'l', art: 'lagersitz' as const, name: 'Lager', d: 35, l: 20, elemente: [], uebergang: { kind: 'absatz' as const, r: 1 } },
        ],
      },
    };
    const q = { ...basis.querschnitte[0], geoQuelle: 'gestaltung' as const, kerbstelle: 'g:gewinde' };
    const r = berechne(p, q);
    expect(r.result?.SD).toBeGreaterThan(0);
  });
});

describe('Referenz: Abtriebswelle mit Kurbeln (Konstruktionsübung)', () => {
  // Kurbelkräfte konstant und senkrecht, Rad mit wechselndem Drehmoment (T ~ cos φ), Eingriff waagerecht.
  // x ab Kurbel 1: Kurbel 1 bei 0, Lager A bei 120, Rad bei 276, Lager B bei 350, Kurbel 2 bei 470.
  const entwurf = (T: number) => ({
    xA: 120, xB: 350, festlager: 'B' as const, KA: 1, stossfaktor: 1, umlaufend: true, SD: 4,
    lasten: [
      { id: 'k1', art: 'kraft' as const, name: 'Kurbel 1', x: 0, Fy: -52630, Fz: 0, Fa: 0, r: 0, phi: 0 },
      { id: 'k2', art: 'kraft' as const, name: 'Kurbel 2', x: 470, Fy: -52630, Fz: 0, Fa: 0, r: 0, phi: 0 },
      { id: 'rad', art: 'zahnrad' as const, name: 'Rad', x: 276, d: 761, beta: 0, alphaN: 20, flanke: 'rechts' as const, phi: 90, T, zeit: 'wechselnd' as const },
      { id: 't1', art: 'moment' as const, name: 'Kurbel 1', x: 0, T: -T / 2, zeit: 'wechselnd' as const },
      { id: 't2', art: 'moment' as const, name: 'Kurbel 2', x: 470, T: -T / 2, zeit: 'wechselnd' as const },
    ],
  });
  const kN = (v: number) => v / 1000;

  it('Lagerkräfte und Biegemomente bei 0°, 90° und 180° wie in der Handrechnung', async () => {
    const { loeseEntwurf } = await import('./model');
    const l = loeseEntwurf(entwurf(75785)).ergebnis!;
    // welche Lage φ = 0° entspricht, hängt vom Vorzeichen ab: 0° ist die Lage, in der Ft nach unten zeigt (A_y groß)
    const [l0, l180] = l.spitze.lager.A.radial > l.minus.lager.A.radial ? [l.spitze, l.minus] : [l.minus, l.spitze];
    expect(kN(l0.lager.A.radial)).toBeCloseTo(119.02, 1);
    expect(kN(l0.lager.B.radial)).toBeCloseTo(194.05, 1);
    expect(kN(l180.lager.A.radial)).toBeCloseTo(25.98, 1);
    expect(kN(l180.lager.B.radial)).toBeCloseTo(96.01, 1);
    expect(l0.amStelle(276).Mb / 1).toBeCloseTo(5176, -1);
    expect(l180.amStelle(276).Mb).toBeCloseTo(16713, -1);
    expect(l0.amStelle(120).Mb).toBeCloseTo(6315, -1);
    expect(l180.amStelle(350).Mb).toBeCloseTo(6315, -1);
    expect(Math.abs(l0.amStelle(200).T)).toBeCloseTo(37892.5, 0);
    // 90°: Drehmoment und Zahnkräfte null, nur die Kurbelkräfte
    const l90 = loeseEntwurf(entwurf(0)).ergebnis!.spitze;
    expect(kN(l90.lager.A.radial)).toBeCloseTo(52.63, 2);
    expect(kN(l90.lager.B.radial)).toBeCloseTo(52.63, 2);
    expect(l90.amStelle(276).Mb).toBeCloseTo(6315, -1);
  });

  it('Eingabe in der 0°- oder der 180°-Lage liefert dieselben Nachweislasten und denselben Richtdurchmesser', async () => {
    const { entwurfsLasten, richtdurchmesser, alpha0An, loeseEntwurf } = await import('./model');
    const basis = migriereProjekt(v1Projekt);
    const ergebnisse = [75785, -75785].map((T) => {
      const e = entwurf(T);
      const p = { ...basis, entwurf: e };
      const r = entwurfsLasten(p, 276);
      if ('fehler' in r) throw new Error(r.fehler);
      const l = loeseEntwurf(e).ergebnis!;
      const a0 = alpha0An(e, l, 276);
      const d = Math.max(richtdurchmesser(p, e, l.spitze.amStelle(276), a0), richtdurchmesser(p, e, l.minus.amStelle(276), a0));
      return { Mb: r.lasten.Mb.wert, Mt: r.lasten.Mt, d };
    });
    expect(ergebnisse[0].Mb).toBeCloseTo(16713, -1);
    expect(ergebnisse[1].Mb).toBeCloseTo(ergebnisse[0].Mb, 6);
    expect(ergebnisse[1].d).toBeCloseTo(ergebnisse[0].d, 6);
    expect(Math.abs(ergebnisse[1].Mt.wert)).toBeCloseTo(Math.abs(ergebnisse[0].Mt.wert), 6);
  });
});

describe('Zwischenspeicher', () => {
  it('gleicher Entwurf liefert dasselbe Ergebnis, geänderter Entwurf wird neu gelöst', () => {
    const e = beispielProjekt().entwurf!;
    expect(loeseEntwurf(e)).toBe(loeseEntwurf(e));
    const e2 = { ...e, xB: e.xB + 10 };
    expect(loeseEntwurf(e2)).not.toBe(loeseEntwurf(e));
    expect(loeseEntwurf(e2).ergebnis!.spitze.lager.B.radial).not.toBeCloseTo(loeseEntwurf(e).ergebnis!.spitze.lager.B.radial, 6);
  });
  it('Kerbstellen folgen Änderungen an Gestaltung und Entwurf', () => {
    const p0 = { ...neuesProjekt(), entwurf: beispielProjekt().entwurf! };
    const p = { ...p0, gestaltung: neueGestaltung(p0) };
    const ks = gestaltungKerbstellen(p);
    expect(gestaltungKerbstellen({ ...p })).toBe(ks);
    expect(gestaltungKerbstellen({ ...p, entwurf: { ...p.entwurf!, xA: p.entwurf!.xA + 5 } })).not.toBe(ks);
    expect(gestaltungKerbstellen({ ...p, gestaltung: { ...p.gestaltung, abschnitte: p.gestaltung.abschnitte.slice(1) } })).not.toBe(ks);
  });
});

describe('Neue Projekte und Beispiel', () => {
  it('ein neuer Entwurf hat keine Lasten', () => {
    expect(neuerEntwurf().lasten).toHaveLength(0);
  });
  it('das Beispielprojekt hat Entwurf, Gestaltung und einen verknüpften Querschnitt, der rechnet', () => {
    const p = beispielProjekt();
    expect(p.entwurf!.lasten.length).toBeGreaterThan(0);
    expect(p.gestaltung!.abschnitte.length).toBeGreaterThan(0);
    expect(p.querschnitte).toHaveLength(1);
    const w = wirksam(p, p.querschnitte[0]);
    expect(w.d).toBeGreaterThan(0);
  });
  it('Übergänge am Lagersitz bekommen kleine Radien', () => {
    const p = beispielProjekt();
    const ab = p.gestaltung!.abschnitte;
    ab.forEach((a, i) => {
      const n = ab[i + 1];
      if (n && (a.art === 'lagersitz' || n.art === 'lagersitz')) expect(a.uebergang.r).toBeLessThanOrEqual(2);
    });
  });
});

describe('Umstellung Pressverband und Profilwelle', () => {
  it('alter Pressverband wird Element über den ganzen Abschnitt, Verknüpfungen folgen', () => {
    const alt = {
      ...neuesProjekt(),
      gestaltung: {
        abschnitte: [
          { id: 'n', art: 'nabensitz', name: 'Nabe', d: 50, l: 60, uebergang: { kind: 'absatz', r: 1 }, elemente: [{ kind: 'pressverband' }, { kind: 'sicherungsring', xRel: 55, m: 2, t: 1, r: 0.2 }, { kind: 'keilwelle', profil: 'zahnwelle' }] },
        ],
      },
      querschnitte: [
        { id: 'q1', name: 'a', geoQuelle: 'gestaltung', kerbstelle: 'n:pressverband:0', x: 60 },
        { id: 'q2', name: 'b', geoQuelle: 'gestaltung', kerbstelle: 'n:sicherungsring:1' },
      ],
    };
    const p = migriereProjekt(JSON.parse(JSON.stringify(alt)));
    const a = p.gestaltung!.abschnitte[0];
    expect(a.elemente.map((e) => e.kind)).toEqual(['pressverband', 'sicherungsring', 'keilwelle']);
    expect(a.elemente[0]).toMatchObject({ xRel: 0, laenge: 60 });
    expect(a.elemente[2]).toMatchObject({ xRel: 0, laenge: 60, df: 50, auslauf: 0 });
    expect(p.querschnitte.map((q) => q.kerbstelle)).toEqual(['n:pressverband:0:rechts', 'n:sicherungsring:1']);
    const ks = gestaltungKerbstellen(p).map((k) => k.id);
    expect(ks).toEqual(expect.arrayContaining(['n:pressverband:0:links', 'n:pressverband:0:rechts', 'n:sicherungsring:1', 'n:keilwelle:2']));
  });
  it('Pressverband als Eigenschaft (Zwischenstand) wird ebenfalls Element', () => {
    const alt = {
      ...neuesProjekt(),
      gestaltung: { abschnitte: [{ id: 'm', art: 'zylinder', name: 'M', d: 40, l: 30, uebergang: { kind: 'absatz', r: 1 }, elemente: [] }, { id: 'n', art: 'nabensitz', name: 'Nabe', d: 50, l: 60, uebergang: { kind: 'absatz', r: 1 }, elemente: [{ kind: 'passfeder', anzahl: 1, xRel: 5, laenge: 50 }], pressverband: true }] },
      querschnitte: [{ id: 'q1', name: 'a', geoQuelle: 'gestaltung', kerbstelle: 'n:pressverband', x: 30 }],
    };
    const p = migriereProjekt(JSON.parse(JSON.stringify(alt)));
    expect(p.gestaltung!.abschnitte[1].elemente.map((e) => e.kind)).toEqual(['passfeder', 'pressverband']);
    expect(p.querschnitte[0].kerbstelle).toBe('n:pressverband:1:links');
    expect('pressverband' in p.gestaltung!.abschnitte[1]).toBe(false);
  });
});

describe('Rauheit nach Art', () => {
  it('Übergang nimmt den kleineren Abschnitt, Elemente ihren eigenen', () => {
    const mk = (id: string, art: Abschnitt['art'], d: number): Abschnitt => ({ id, art, name: id, d, l: 20, elemente: [], uebergang: { kind: 'absatz', r: 1 } });
    const ab = [mk('a', 'lagersitz', 40), mk('b', 'zylinder', 50), mk('c', 'dichtung', 45)];
    const ks = kerbstellen(ab);
    expect(rauheitFuer(ab, ks.find((k) => k.id === 'a:uebergang')!)).toBe(3.2);
    expect(rauheitFuer(ab, ks.find((k) => k.id === 'b:uebergang')!)).toBe(3.2);
    expect(rauheitFuer([mk('a', 'zylinder', 40), mk('b', 'zylinder', 50)], kerbstellen([mk('a', 'zylinder', 40), mk('b', 'zylinder', 50)])[0])).toBe(16);
  });
});

describe('Querschnittsliste und Kerbstellen-Status', () => {
  it('verknüpfte Querschnitte tragen die K-Nummer, freie Q; Sortierung nach x; Name folgt der Kerbstelle', () => {
    const p0 = beispielProjekt();
    const ks = gestaltungKerbstellen(p0);
    const frei = { ...neuesProjekt().querschnitte[0], ...p0.querschnitte[0], id: 'frei', geoQuelle: 'eigen' as const, kerbstelle: undefined, x: 1 };
    const p = { ...p0, querschnitte: [...p0.querschnitte, frei] };
    const liste = querschnittListe(p);
    expect(liste[0].kennung).toBe('Q1');
    const k = liste[1];
    expect(k.kennung).toBe(`K${ks.findIndex((x) => x.id === p0.querschnitte[0].kerbstelle) + 1}`);
    expect(k.w.name).toBe(ks.find((x) => x.id === p0.querschnitte[0].kerbstelle)!.name);
    const eigen = { ...p, querschnitte: [{ ...p0.querschnitte[0], name: 'Mein Name', eigenerName: true }] };
    expect(querschnittListe(eigen)[0].w.name).toBe('Mein Name');
  });
  it('Status: angelegt, sonst vorläufige Sicherheit', () => {
    const p = beispielProjekt();
    const st = kerbstellenStatus(p);
    expect(st.filter((s) => s.status === 'angelegt')).toHaveLength(1);
    expect(st.filter((s) => s.status !== 'angelegt').every((s) => s.s === undefined || s.s > 0)).toBe(true);
    const streng = { ...p, Smin: 50 };
    expect(kerbstellenStatus(streng).some((s) => s.status === 'kritisch')).toBe(true);
  });
});

describe('Betrieb nach DIN 743-4', () => {
  it('Migration ergänzt Parameter und verwirft ungültige Art', () => {
    const p = migriereProjekt({ ...neuesProjekt(), betrieb: { art: 'xyz', stufen: [{ faktor: 1, n: 1e4 }], parameter: { DM: 0.5 } } });
    expect(p.betrieb!.art).toBe('dauer');
    expect(p.betrieb!.parameter).toEqual({ qSigma: 5, qTau: 8, ND: 1e6, NS: 1e3, DM: 0.5 });
    expect(migriereProjekt(neuesProjekt()).betrieb).toBeUndefined();
  });
  it('Kollektiv mindert die Sicherheit nicht unter Teil 1 bei Σn ≥ ND, Zeitfestigkeit erhöht sie', () => {
    const p0 = beispielProjekt();
    const q = p0.querschnitte[0];
    const teil1 = berechne(p0, q).result!;
    const koll = berechne({ ...p0, betrieb: { ...neuerBetrieb(), art: 'kollektiv', stufen: [{ faktor: 1, n: 1e4 }, { faktor: 0.5, n: 1e8 }] } }, q).result!;
    expect(koll.teil4!.S).toBeGreaterThan(teil1.SD);
    expect(ermuedung(koll).S).toBe(koll.teil4!.S);
    const zeit = berechne({ ...p0, betrieb: { ...neuerBetrieb(), art: 'zeit', NL: 1e5 } }, q).result!;
    expect(zeit.teil4!.S).toBeGreaterThan(teil1.SD);
    expect(ermuedung(zeit).ref).toBe('DIN 743-4, Gl. (15)');
  });
  it('leeres Kollektiv ist ein Eingabefehler', () => {
    const p0 = beispielProjekt();
    const r = berechne({ ...p0, betrieb: { ...neuerBetrieb(), art: 'kollektiv', stufen: [] } }, p0.querschnitte[0]);
    expect(r.fehler).toMatch(/Lastkollektiv/);
  });
});
