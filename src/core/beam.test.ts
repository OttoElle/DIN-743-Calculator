import { describe, expect, it } from 'vitest';
import { balken, mindestdurchmesser, vergleichsmoment, verlaufsPunkte, zahnkraefte, type Einzellast } from './index';

const close = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);
const last = (x: number, p: Partial<Einzellast>): Einzellast => ({ x, Fy: 0, Fz: 0, Fa: 0, r: 0, phi: 0, T: 0, ...p });

describe('Balken auf zwei Lagern', () => {
  it('Einzellast in Feldmitte: Lagerkräfte F/2, Mmax = F·l/4', () => {
    const e = balken({ xA: 0, xB: 200, festlager: 'A' }, [last(100, { Fy: 1000 })]);
    close(e.lager.A.y, -500);
    close(e.lager.B.y, -500);
    close(e.amStelle(100).Mb, 50); // 1000 N · 200 mm / 4 = 50 Nm
    close(e.amStelle(50).Mb, 25);
    close(e.rechts(200).Mb, 0);
    close(e.links(100).Qy, -500);
    close(e.rechts(100).Qy, 500);
  });

  it('fliegende Last: größtes Moment im Lager B', () => {
    const e = balken({ xA: 0, xB: 100, festlager: 'A' }, [last(150, { Fz: 1000 })]);
    close(e.lager.A.z, 500);
    close(e.lager.B.z, -1500);
    close(e.amStelle(100).Mb, 50);
    close(e.amStelle(50).Mb, 25);
    close(e.amStelle(150).Mb, 0);
  });

  it('Lasten in zwei Ebenen werden geometrisch addiert', () => {
    const e = balken({ xA: 0, xB: 200, festlager: 'B' }, [last(100, { Fy: 1000, Fz: 1000 })]);
    close(e.amStelle(100).Mb, 50 * Math.SQRT2);
    close(e.lager.A.radial, 500 * Math.SQRT2);
  });

  it('Lagerreihenfolge spielt keine Rolle', () => {
    const a = balken({ xA: 0, xB: 200, festlager: 'A' }, [last(60, { Fy: 800 })]);
    const b = balken({ xA: 200, xB: 0, festlager: 'B' }, [last(60, { Fy: 800 })]);
    close(a.lager.A.y, b.lager.B.y);
    close(a.amStelle(60).Mb, b.amStelle(60).Mb);
  });

  it('Axialkraft: nur das Festlager trägt, Längskraft zwischen Last und Festlager', () => {
    const e = balken({ xA: 0, xB: 200, festlager: 'A' }, [last(100, { Fa: 500 })]);
    close(e.lager.A.axial, -500);
    close(e.lager.B.axial, 0);
    close(e.amStelle(50).N, 500); // Zug
    close(e.amStelle(150).N, 0);
    const f = balken({ xA: 0, xB: 200, festlager: 'B' }, [last(100, { Fa: 500 })]);
    close(f.amStelle(50).N, 0);
    close(f.amStelle(150).N, -500); // Druck
  });

  it('Axialkraft mit Hebel erzeugt einen Momentensprung Fa·r', () => {
    // Fa = 1000 N im Abstand 50 mm in +y: Sprung 50 Nm in Ebene y, Lager nehmen ±250 N auf
    const e = balken({ xA: 0, xB: 200, festlager: 'A' }, [last(100, { Fa: 1000, r: 50, phi: 0 })]);
    close(e.lager.A.y, -250);
    close(e.lager.B.y, 250);
    close(e.links(100).Mby, -25);
    close(e.rechts(100).Mby, 25);
    close(e.rechts(200).Mb, 0);
  });

  it('Torsionsmoment zwischen Antrieb und Abtrieb, Rest wird gemeldet', () => {
    const e = balken({ xA: 50, xB: 250, festlager: 'A' }, [last(0, { T: 300 }), last(150, { T: -300 })]);
    close(e.amStelle(100).T, -300);
    close(Math.abs(e.amStelle(100).T), 300);
    close(e.amStelle(200).T, 0);
    expect(e.hinweise).toHaveLength(0);
    const g = balken({ xA: 50, xB: 250, festlager: 'A' }, [last(0, { T: 300 })]);
    expect(g.hinweise.length).toBe(1);
  });

  it('Verlaufspunkte enthalten beide Seiten jeder Sprungstelle', () => {
    const e = balken({ xA: 0, xB: 200, festlager: 'A' }, [last(100, { Fy: 1000 })]);
    const pts = verlaufsPunkte(e, 0, 200, 10);
    const bei100 = pts.filter((p) => p.x === 100);
    expect(bei100).toHaveLength(2);
    close(bei100[0].s.Qy, -500);
    close(bei100[1].s.Qy, 500);
  });
});

describe('Zahnkräfte', () => {
  const rad = { x: 100, d: 200, beta: 0, alphaN: 20, flanke: 'rechts' as const, phi: 0, T: 500 };

  it('Geradverzahnung: Ft = 2T/d, Fr = Ft·tan αn, kein Fa', () => {
    const z = zahnkraefte(rad);
    close(z.Ft, 5000);
    close(z.Fr, 5000 * Math.tan((20 * Math.PI) / 180));
    close(z.Fa, 0);
    // Eingriff bei +y: Umfangskraft in +z, Radialkraft zur Radmitte (−y)
    close(z.last.Fz, 5000);
    close(z.last.Fy, -z.Fr);
  });

  it('Schrägverzahnung: Fr = Ft·tan αn / cos β, Fa = Ft·tan β, Flankenrichtung kehrt Fa um', () => {
    const z = zahnkraefte({ ...rad, beta: 15 });
    const b = (15 * Math.PI) / 180;
    close(z.Fr, (5000 * Math.tan((20 * Math.PI) / 180)) / Math.cos(b));
    close(z.Fa, 5000 * Math.tan(b));
    const l = zahnkraefte({ ...rad, beta: 15, flanke: 'links' });
    close(l.last.Fa, -z.last.Fa);
    // Drehmomentrichtung kehrt Fa ebenfalls um
    close(zahnkraefte({ ...rad, beta: 15, T: -500 }).last.Fa, -z.last.Fa);
  });

  it('leitet genau das Moment T in die Welle ein, bei jeder Eingriffslage', () => {
    for (const phi of [0, 37, 90, 180, 270]) {
      const z = zahnkraefte({ ...rad, beta: 12, phi });
      const e = balken({ xA: 0, xB: 300, festlager: 'A' }, [z.last, last(250, { T: -500 })]);
      close(e.restmoment, 0);
      close(e.amStelle(200).T, -500);
      // Gleichgewicht: kein Moment und keine Querkraft rechts vom letzten Lager
      close(e.rechts(300).Mb, 0);
    }
  });
});

describe('Mindestdurchmesser (Richtwert)', () => {
  it('Vergleichsmoment nach GEH', () => {
    close(vergleichsmoment(100, 0, 0.7), 100);
    close(vergleichsmoment(0, 100, 1), Math.sqrt(0.75) * 100);
    close(vergleichsmoment(300, 400, 0.7), Math.sqrt(300 ** 2 + 0.75 * 280 ** 2));
  });
  it("d' = ∛(32·Mv / (π·σzul)) und Hohlwelle", () => {
    close(mindestdurchmesser(100, 50), Math.cbrt((32 * 1e5) / (Math.PI * 50)), 6);
    close(mindestdurchmesser(100, 50), 27.31, 2);
    expect(mindestdurchmesser(100, 50, 0.5)).toBeGreaterThan(mindestdurchmesser(100, 50));
    expect(mindestdurchmesser(100, 0)).toBeNaN();
  });
});
