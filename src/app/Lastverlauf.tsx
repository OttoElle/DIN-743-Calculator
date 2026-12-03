/**
 * Zeitlicher Verlauf der Schnittgrößen eines Querschnitts über eine Periode (eine Umdrehung bzw. ein Lastzyklus).
 */
import { FARBEN, LineChart, sample, type Marker } from './Chart';
import { fmt } from './format';
import { VERLAEUFE } from './labels';
import { mittelAmplitude, wirksam, type Welle, type Querschnitt } from './model';

export function LastverlaufDiagramme({ p, q }: { p: Welle; q: Querschnitt }) {
  const w = wirksam(p, q);
  const arten = (['Mb', 'Mt', 'F'] as const).filter((k) => (k !== 'Mt' || p.art === 'welle') && w.lasten[k].verlauf !== 'keine');
  if (arten.length === 0) return <p className="hint">Noch keine Lasten eingegeben.</p>;
  return (
    <div className="chart-grid">
      {arten.map((k) => {
        const l = w.lasten[k];
        const n = mittelAmplitude(l);
        const m = w.KA * n.m;
        const a = w.KA * n.a;
        const einheit = k === 'F' ? 'N' : 'Nm';
        const name = k === 'Mb' ? 'Biegemoment Mb' : k === 'Mt' ? 'Torsionsmoment Mt' : 'Längskraft F';
        const verlauf = VERLAEUFE.find((v) => v.v === l.verlauf)?.label ?? l.verlauf;
        const farbe = k === 'Mb' ? FARBEN.b : k === 'Mt' ? FARBEN.t : FARBEN.zd;
        const f = (phi: number) => m + a * Math.sin((phi * Math.PI) / 180);
        const ymax = Math.max(Math.abs(m) + a, 1e-9);
        const markers: Marker[] = [];
        if (a > 0) {
          markers.push({ x: 90, y: m + a, label: `${fmt(m + a, 1)} ${einheit}`, color: farbe });
          markers.push({ x: 270, y: m - a, label: `${fmt(m - a, 1)} ${einheit}`, color: farbe });
        } else {
          markers.push({ x: 180, y: m, label: `${fmt(m, 1)} ${einheit}`, color: farbe });
        }
        return (
          <LineChart
            key={k}
            title={`${name}: ${verlauf}${w.KA !== 1 ? `, mit KA = ${fmt(w.KA)}` : ''}${l.verlauf === 'umlaufend' ? ' (an einem Punkt der Oberfläche)' : ''}`}
            xLabel={l.verlauf === 'umlaufend' ? 'Drehwinkel in °' : 'Zeit, eine Periode in °'}
            yLabel={`${k} in ${einheit}`}
            x={[0, 360]}
            y={[Math.min(0, m - a) - ymax * 0.25, Math.max(0, m + a) + ymax * 0.35]}
            series={[
              { label: 'Verlauf', color: farbe, points: sample(f, 0, 360, 90) },
              { label: `Mittelwert ${fmt(m, 1)} ${einheit}`, color: FARBEN.grau, dashed: true, points: [[0, m], [360, m]] },
            ]}
            markers={markers}
          />
        );
      })}
    </div>
  );
}
