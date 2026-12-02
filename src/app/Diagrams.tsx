/**
 * Diagramme zu den Normgleichungen. Alle Kurven werden aus den Formeln des Rechenkerns erzeugt.
 */
import {
  K1,
  K2,
  KFsigma,
  betaKeilwelle,
  betaPassfeder,
  betaPressverband,
  betaRechtecknut,
  betaSpitzkerbe,
  formzahlGl9,
  formzahlQuerbohrung,
  type CrossSectionResult,
  type LoadType,
  type MaterialGroup,
  type Notch,
} from '../core';
import { FARBEN, LineChart, sample, type Marker, type Series } from './Chart';
import { fmt } from './format';
import { BEANSPRUCHUNG } from './labels';

const LOADS: LoadType[] = ['b', 't', 'zd'];

/** Formzahl bzw. Kerbwirkungszahl abhängig vom wichtigsten Geometrie- oder Werkstoffparameter */
export function KerbDiagramm({ notch, d, sigmaBd, sigmaSd }: { notch: Notch; d: number; sigmaBd: number; sigmaSd: number }) {
  switch (notch.kind) {
    case 'absatz':
    case 'freistich':
    case 'rundnut': {
      const form = notch.kind === 'rundnut' ? 'rundnut' : 'absatz';
      const t = (notch.D - d) / 2;
      if (!(t > 0 && notch.r > 0)) return null;
      const rt = notch.r / t;
      const xMax = Math.max(2, rt * 1.5);
      // Kurven für festes d/D: r variiert, t bleibt
      const series: Series[] = LOADS.map((l) => ({
        label: BEANSPRUCHUNG[l],
        color: FARBEN[l],
        points: sample((x) => formzahlGl9(form, l, d, notch.D, x * t), 0.03, xMax),
      }));
      const markers: Marker[] = LOADS.map((l) => ({ x: rt, y: formzahlGl9(form, l, d, notch.D, notch.r), color: FARBEN[l] }));
      markers[0].label = `r/t = ${fmt(rt, 2)}`;
      return (
        <LineChart
          title={`Formzahl α bei d/D = ${fmt(d / notch.D, 3)} (DIN 743-2, Gl. (9))`}
          series={series}
          markers={markers}
          x={[0, xMax]}
          xLabel="Radienverhältnis r/t"
          yLabel="Formzahl α"
        />
      );
    }
    case 'querbohrung': {
      const x0 = notch.dL / d;
      return (
        <LineChart
          title="Formzahl α der Querbohrung (DIN 743-2, Bild 12)"
          series={LOADS.map((l) => ({ label: BEANSPRUCHUNG[l], color: FARBEN[l], points: sample((x) => formzahlQuerbohrung(l, 1, x), 0, 0.3) }))}
          markers={LOADS.map((l, i) => ({ x: x0, y: formzahlQuerbohrung(l, d, notch.dL), color: FARBEN[l], label: i === 0 ? `dL/d = ${fmt(x0, 2)}` : undefined }))}
          x={[0, 0.3]}
          xLabel="Bohrungsverhältnis dL/d"
          yLabel="Formzahl α"
        />
      );
    }
    case 'passfeder':
    case 'pressverband':
    case 'keilwelle':
    case 'spitzkerbe': {
      const f = (s: number) =>
        notch.kind === 'passfeder'
          ? betaPassfeder(s, notch.anzahl)
          : notch.kind === 'pressverband'
            ? betaPressverband(s)
            : notch.kind === 'keilwelle'
              ? betaKeilwelle(s, notch.profil)
              : betaSpitzkerbe(s);
      const loads: LoadType[] = ['b', 't'];
      return (
        <LineChart
          title="Kerbwirkungszahl β(dBK) des Normversuchs"
          series={loads.map((l) => ({ label: BEANSPRUCHUNG[l], color: FARBEN[l], points: sample((s) => f(s)[l], 400, 1200) }))}
          markers={loads.map((l, i) => ({ x: sigmaBd, y: f(sigmaBd)[l], color: FARBEN[l], label: i === 0 ? `σB(d) = ${fmt(sigmaBd, 0)}` : undefined }))}
          x={[400, 1200]}
          xLabel="Zugfestigkeit σB(d) in N/mm²"
          yLabel="β(dBK)"
        />
      );
    }
    case 'rechtecknut': {
      if (!(notch.D > d && notch.m > 0)) return null;
      const rMax = Math.max(1, notch.r * 2);
      const loads: LoadType[] = ['b', 't'];
      const f = (r: number, l: LoadType) => Math.min(betaRechtecknut(d, notch.D, r, notch.m, sigmaSd).beta[l], l === 't' ? 2.5 : 4);
      return (
        <LineChart
          title="Kerbwirkungszahl β(dBK) der Rechtecknut (DIN 743-2, 4.2.4)"
          series={loads.map((l) => ({ label: BEANSPRUCHUNG[l], color: FARBEN[l], points: sample((r) => f(r, l), 0.02, rMax) }))}
          markers={loads.map((l, i) => ({ x: notch.r, y: f(notch.r, l), color: FARBEN[l], label: i === 0 ? `r = ${fmt(notch.r, 2)} mm` : undefined }))}
          x={[0, rMax]}
          xLabel="Radius im Nutgrund r in mm"
          yLabel="β(dBK)"
        />
      );
    }
    default:
      return null;
  }
}

export function GroessenDiagramm({ d }: { d: number }) {
  return (
    <LineChart
      title="Geometrischer Größeneinfluss K2(d) (DIN 743-2, Gl. (16))"
      series={[
        { label: 'Biegung, Torsion', color: FARBEN.b, points: sample((x) => K2(x, 'b'), 7.5, 250, 120) },
        { label: 'Zug/Druck', color: FARBEN.zd, points: [[7.5, 1], [250, 1]] },
      ]}
      markers={[{ x: d, y: K2(d, 'b'), label: `d = ${fmt(d, 1)} mm` }]}
      x={[0, 250]}
      y={[0.75, 1.02]}
      xLabel="Durchmesser d in mm"
      yLabel="K2(d)"
    />
  );
}

export function RauheitDiagramm({ Rz, sigmaBd }: { Rz: number; sigmaBd: number }) {
  const levels = [400, 800, 1200].filter((s) => Math.abs(s - sigmaBd) > 60);
  const series: Series[] = [
    ...levels.map((s) => ({ label: `σB = ${s}`, color: FARBEN.grau, dashed: true, points: sample((x) => KFsigma(10 ** x, s), 0, Math.log10(250)).map(([x, y]) => [10 ** x, y] as [number, number]) })),
    { label: `σB(d) = ${fmt(sigmaBd, 0)} (Bauteil)`, color: FARBEN.b, points: sample((x) => KFsigma(10 ** x, sigmaBd), 0, Math.log10(250)).map(([x, y]) => [10 ** x, y] as [number, number]) },
  ];
  return (
    <LineChart
      title="Rauheitsfaktor KFσ (DIN 743-2, Gl. (18))"
      series={series}
      markers={Rz >= 1 ? [{ x: Rz, y: KFsigma(Rz, sigmaBd), label: `Rz = ${fmt(Rz, 1)} µm` }] : []}
      x={[1, 250]}
      logX
      xLabel="gemittelte Rautiefe Rz in µm"
      yLabel="KFσ"
    />
  );
}

export function K1Diagramm({ deff, group }: { deff: number; group: MaterialGroup }) {
  return (
    <LineChart
      title="Technologischer Größeneinfluss K1(deff) (DIN 743-2, Bild 13)"
      series={[
        { label: 'Zugfestigkeit σB', color: FARBEN.b, points: sample((x) => K1(x, group, 'B'), 5, 500, 200) },
        { label: 'Streckgrenze σS', color: FARBEN.t, points: sample((x) => K1(x, group, 'S'), 5, 500, 200) },
      ]}
      markers={[
        { x: deff, y: K1(deff, group, 'B'), color: FARBEN.b, label: `deff = ${fmt(deff, 0)} mm` },
        { x: deff, y: K1(deff, group, 'S'), color: FARBEN.t },
      ]}
      x={[0, 500]}
      y={[0.5, 1.02]}
      xLabel="deff in mm"
      yLabel="K1(deff)"
    />
  );
}

/**
 * Dauerfestigkeitsschaubild nach Haigh: ertragbare Amplitude über der Vergleichsmittelspannung
 * (Grenzlinie für Fall 1 mit Fließbegrenzung) mit Betriebspunkt.
 */
export function HaighDiagramm({ result, load }: { result: CrossSectionResult; load: LoadType }) {
  const c = result.components[load];
  if (!c.adk) return null;
  const mv = load === 't' ? result.tauMv : result.sigmaMv;
  const sym = load === 't' ? 'τ' : 'σ';
  const xMax = Math.max(c.FK, mv * 1.1);
  const xMin = Math.min(0, mv * 1.1);
  const grenz = (x: number) => Math.max(0, Math.min(c.WK - c.psi * x, c.FK - x));
  const fall2 = result.components[load].adk!.gleichung.match(/\((1[5-9])\)/) !== null;
  const series: Series[] = [
    { label: 'Bauteil-Dauerfestigkeit', color: FARBEN[load], points: sample(grenz, Math.max(xMin, 0), xMax, 120) },
  ];
  if (fall2 && mv > 0) series.push({ label: 'Lastlinie Fall 2', color: FARBEN.grau, dashed: true, points: [[0, 0], [xMax, (xMax * c.a) / mv]] });
  else series.push({ label: fall2 ? 'Lastlinie' : 'Lastlinie Fall 1', color: FARBEN.grau, dashed: true, points: [[mv, 0], [mv, c.WK * 1.1]] });
  const adkX = fall2 && mv > 0 ? (c.adk.ADK * mv) / c.a : mv;
  return (
    <LineChart
      title={`Dauerfestigkeitsschaubild ${BEANSPRUCHUNG[load]} (Haigh)`}
      series={series}
      markers={[
        { x: mv, y: c.a, label: `vorhanden ${sym}a = ${fmt(c.a, 1)}`, color: '#b42318' },
        { x: adkX, y: c.adk.ADK, label: `ertragbar ${fmt(c.adk.ADK, 1)}`, color: FARBEN[load] },
      ]}
      x={[xMin, xMax]}
      y={[0, c.WK * 1.15]}
      xLabel={`Vergleichsmittelspannung ${sym}mv in N/mm²`}
      yLabel={`Amplitude ${sym}a in N/mm²`}
    />
  );
}
