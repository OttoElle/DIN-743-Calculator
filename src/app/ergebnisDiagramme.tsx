/**
 * Diagramme zu den Ergebnissen der Module: wie das Ergebnis von der wichtigsten Stellgröße abhängt
 * (WNV: Länge, Pressverband: Übermaß, Lagerung: Drehzahl). Alle nutzen dasselbe LineChart.
 */
import { PASSFEDER_LAENGEN, passfederFuer, hilfsgroesseK, uebermassFenster, type PressverbandEingabe } from '../core';
import { FARBEN, LineChart, type Series } from './Chart';
import { fmt } from './format';
import { lagerErgebnis } from './lagerModel';
import type { Projekt } from './model';
import { rechneVerbindung, type PassfederElement, type PassfederVerbindung } from './passfederModel';

/** Auslastung einer Welle-Nabe-Verbindung (100 % = gerade erfüllt) über der tragenden Länge */
export function LaengenDiagramm({ p, v, el }: { p: Projekt; v: PassfederVerbindung; el?: PassfederElement }) {
  const d = el?.d ?? v.d;
  const l = el?.l ?? v.l;
  if (!(d > 0)) return null;
  const m = passfederFuer(d);
  const laengen = v.art === 'passfeder' ? PASSFEDER_LAENGEN.filter((x) => m && x > m.b && x <= 2 * d + m.b) : Array.from({ length: 40 }, (_, i) => ((i + 1) * 2 * d) / 40);
  const pts: [number, number][] = [];
  for (const x of laengen) {
    const nabe = v.nabenlaenge > 0 ? Math.max(v.nabenlaenge, x) : 0;
    const e = rechneVerbindung(p, { ...v, d, l: x, nabenlaenge: nabe, elementId: undefined, anzahl: el?.anzahl ?? v.anzahl }, undefined);
    if (e.auslastung !== undefined && Number.isFinite(e.auslastung)) pts.push([x, 100 * e.auslastung]);
  }
  if (pts.length < 2) return null;
  const jetzt = rechneVerbindung(p, v, el).auslastung;
  const yMax = Math.min(400, Math.max(150, ...pts.map(([, y]) => y).filter((y) => y < 400)));
  return (
    <LineChart
      title="Auslastung über der Länge"
      series={[
        { label: 'Auslastung', color: FARBEN.b, points: pts },
        { label: 'Grenze 100 %', color: FARBEN.t, dashed: true, points: [[pts[0][0], 100], [pts[pts.length - 1][0], 100]] },
      ]}
      markers={jetzt !== undefined && Number.isFinite(jetzt) ? [{ x: l, y: 100 * jetzt, label: `l = ${fmt(l)} mm: ${fmt(100 * jetzt, 0)} %`, color: jetzt <= 1 ? '#17703f' : '#b42318' }] : []}
      x={[0, pts[pts.length - 1][0]]}
      y={[0, yMax]}
      xLabel="Länge l in mm"
      yLabel="Auslastung in %"
    />
  );
}

/** Fugendruck über dem Übermaß mit nötigem und zulässigem Druck; das Toleranzfeld der Passung als Punkte Uk und Ug */
export function UebermassDiagramm({ x }: { x: PressverbandEingabe }) {
  const f = uebermassFenster(x);
  const K = hilfsgroesseK(x.nabe, x.welle, x.DF / x.DaA, x.DiI / x.DF);
  const glaettung = 0.4 * (x.RzA + x.RzI);
  const p = (U: number) => Math.max(0, ((U - glaettung) / 1000 / x.DF) * (x.nabe.E / K));
  const uMax = Math.max(x.Ug, Number.isFinite(f.Ugzul) ? f.Ugzul : 0, f.Ukerf) * 1.3 + 5;
  const pTop = Math.max(f.pmax, f.pmin, p(x.Ug)) * 1.2;
  const series: Series[] = [
    { label: 'Fugendruck p (elastisch)', color: FARBEN.b, points: [[0, p(0)], [glaettung, 0], [uMax, p(uMax)]] },
    { label: `nötig p ≥ ${fmt(f.pmin, 0)} N/mm²`, color: FARBEN.zd, dashed: true, points: [[0, f.pmin], [uMax, f.pmin]] },
    { label: `zulässig p ≤ ${fmt(f.pmax, 0)} N/mm²`, color: FARBEN.t, dashed: true, points: [[0, f.pmax], [uMax, f.pmax]] },
  ];
  if (f.UgFuegen < f.UgFest) series.push({ label: `fügbar bis U = ${fmt(f.UgFuegen, 0)} µm`, color: FARBEN.grau, dashed: true, points: [[f.UgFuegen, 0], [f.UgFuegen, pTop]] });
  return (
    <LineChart
      title="Übermaßfenster"
      series={series}
      markers={[
        { x: x.Uk, y: p(x.Uk), label: `Uk = ${fmt(x.Uk, 0)} µm`, color: x.Uk >= f.Ukerf ? '#17703f' : '#b42318' },
        { x: x.Ug, y: p(x.Ug), label: `Ug = ${fmt(x.Ug, 0)} µm`, color: x.Ug <= f.Ugzul ? '#17703f' : '#b42318' },
      ]}
      x={[0, uMax]}
      y={[0, pTop]}
      xLabel="Übermaß U in µm"
      yLabel="p in N/mm²"
    />
  );
}

/** Lebensdauer beider Lager über der Drehzahl mit geforderter Lebensdauer */
export function LebensdauerDiagramm({ p }: { p: Projekt }) {
  const n0 = p.drehzahl ?? 0;
  const l = p.lagerung;
  if (!l || !(n0 > 0)) return null;
  const nMax = 3 * n0;
  const pts = { A: [] as [number, number][], B: [] as [number, number][] };
  for (let i = 1; i <= 40; i++) {
    const n = (nMax * i) / 40;
    const r = lagerErgebnis({ ...p, drehzahl: n });
    if (!r || r.fehler) return null;
    for (const k of ['A', 'B'] as const) if (Number.isFinite(r[k].Lh)) pts[k].push([n, r[k].Lh / 1000]);
  }
  const r0 = lagerErgebnis(p);
  if (!r0 || r0.fehler) return null;
  const name = l.rechnung === 'erweitert' ? 'Lnmh' : 'L10h';
  // Achse in 1000 h; reicht bis über beide Lager am Betriebspunkt, höchstens bis zum Zehnfachen der Forderung
  const yMax = Math.min(10 * l.Lh, Math.max(3 * l.Lh, 1.3 * Math.max(r0.A.Lh, r0.B.Lh))) / 1000;
  const sichtbar = (['A', 'B'] as const).filter((k) => r0[k].Lh / 1000 <= yMax);
  const drueber = (k: 'A' | 'B') => (pts[k].every(([, y]) => y > yMax) ? ` (überall über ${fmt(yMax * 1000, 0)} h)` : '');
  return (
    <LineChart
      title={`Lebensdauer ${name} über der Drehzahl`}
      series={[
        { label: `Lager A${drueber('A')}`, color: FARBEN.b, points: pts.A },
        { label: `Lager B${drueber('B')}`, color: FARBEN.zd, points: pts.B },
        { label: `gefordert ${fmt(l.Lh, 0)} h`, color: FARBEN.t, dashed: true, points: [[0, l.Lh / 1000], [nMax, l.Lh / 1000]] },
      ]}
      markers={sichtbar.map((k, i) => ({ x: n0, y: r0[k].Lh / 1000, label: i === 0 ? `n = ${fmt(n0)} 1/min` : undefined, color: r0[k].okLeben ? '#17703f' : '#b42318' }))}
      x={[0, nMax]}
      y={[0, yMax]}
      xLabel="Drehzahl n in 1/min"
      yLabel={`${name} in 1000 h`}
    />
  );
}
