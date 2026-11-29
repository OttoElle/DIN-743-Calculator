/**
 * Schlichte Liniendiagramme als SVG für Normkurven mit markiertem eigenem Wert.
 */
import { fmt } from './format';

export interface Series {
  label: string;
  color: string;
  points: [number, number][];
  dashed?: boolean;
}

export interface Marker {
  x: number;
  y: number;
  label?: string;
  color?: string;
}

const W = 340;
const H = 220;
const PAD = { l: 44, r: 12, t: 12, b: 36 };

function ticks(min: number, max: number, n = 5): number[] {
  const span = max - min;
  const raw = span / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

export function sample(f: (x: number) => number, x0: number, x1: number, n = 80): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = f(x);
    if (Number.isFinite(y)) pts.push([x, y]);
  }
  return pts;
}

export function LineChart(props: {
  series: Series[];
  markers?: Marker[];
  xLabel: string;
  yLabel: string;
  x: [number, number];
  y?: [number, number];
  logX?: boolean;
  title?: string;
}) {
  const allY = props.series.flatMap((s) => s.points.map((p) => p[1])).concat((props.markers ?? []).map((m) => m.y));
  let [y0, y1] = props.y ?? [Math.min(...allY), Math.max(...allY)];
  if (!props.y) {
    const padY = (y1 - y0) * 0.08 || 0.1;
    y0 -= padY;
    y1 += padY;
  }
  const [x0, x1] = props.x;
  const tx = (x: number) => (props.logX ? Math.log10(x) : x);
  const sx = (x: number) => PAD.l + ((tx(x) - tx(x0)) / (tx(x1) - tx(x0))) * (W - PAD.l - PAD.r);
  const sy = (y: number) => H - PAD.b - ((y - y0) / (y1 - y0)) * (H - PAD.t - PAD.b);
  const xt = props.logX ? [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter((v) => v >= x0 && v <= x1) : ticks(x0, x1);
  const yt = ticks(y0, y1);
  const clipId = `clip-${props.title?.replace(/\W/g, '') ?? 'c'}-${props.series.length}`;

  return (
    <figure style={{ margin: 0 }}>
      {props.title && <figcaption className="chart-title">{props.title}</figcaption>}
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={props.title ?? props.yLabel}>
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} />
          </clipPath>
        </defs>
        {yt.map((v) => (
          <g key={'y' + v}>
            <line className="grid-line" x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} />
            <text x={PAD.l - 5} y={sy(v) + 4} textAnchor="end">{fmt(v, 3)}</text>
          </g>
        ))}
        {xt.map((v) => (
          <g key={'x' + v}>
            <line className="grid-line" x1={sx(v)} x2={sx(v)} y1={PAD.t} y2={H - PAD.b} />
            <text x={sx(v)} y={H - PAD.b + 14} textAnchor="middle">{fmt(v, 3)}</text>
          </g>
        ))}
        <line className="axis-line" x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} />
        <line className="axis-line" x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} />
        <text x={(PAD.l + W - PAD.r) / 2} y={H - 4} textAnchor="middle">{props.xLabel}</text>
        <text x={11} y={(PAD.t + H - PAD.b) / 2} textAnchor="middle" transform={`rotate(-90 11 ${(PAD.t + H - PAD.b) / 2})`}>{props.yLabel}</text>
        <g clipPath={`url(#${clipId})`}>
          {props.series.map((s) => (
            <polyline
              key={s.label}
              className="series"
              stroke={s.color}
              strokeDasharray={s.dashed ? '5 4' : undefined}
              points={s.points.map(([x, y]) => `${sx(x)},${sy(y)}`).join(' ')}
            />
          ))}
        </g>
        {(props.markers ?? []).map((m, i) => {
          const cx = sx(m.x);
          const cy = sy(m.y);
          if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
          const right = cx < W - 110;
          return (
            <g key={i}>
              <line x1={cx} x2={cx} y1={cy} y2={H - PAD.b} stroke={m.color ?? '#b42318'} strokeDasharray="3 3" />
              <circle className="marker" cx={cx} cy={cy} r={5} fill={m.color ?? '#b42318'} />
              {m.label && (
                <text className="marker-label" x={cx + (right ? 8 : -8)} y={cy - 8} textAnchor={right ? 'start' : 'end'}>
                  {m.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {props.series.length > 1 && (
        <div className="legend">
          {props.series.map((s) => (
            <span key={s.label}>
              <i style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}

export const FARBEN = { b: '#1f5fbf', t: '#c2410c', zd: '#15803d', grau: '#8792a2' };
