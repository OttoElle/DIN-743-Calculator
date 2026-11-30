/**
 * Schlichte Liniendiagramme als SVG für Normkurven mit markiertem eigenem Wert.
 */
import type { ReactNode } from 'react';
import { fmt } from './format';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const TAG_H = 18;

function inRect(r: Rect, x: number, y: number, m = 2) {
  return x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;
}

/** Wie stark überdeckt ein Rechteck die Kurven (abgetastete Linienpunkte) */
function kurvenTreffer(r: Rect, linien: [number, number][][]) {
  let n = 0;
  for (const l of linien)
    for (let i = 1; i < l.length; i++) {
      const [x0, y0] = l[i - 1];
      const [x1, y1] = l[i];
      const schritte = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (let k = 0; k <= schritte; k++) if (inRect(r, x0 + ((x1 - x0) * k) / schritte, y0 + ((y1 - y0) * k) / schritte, 3)) n++;
    }
  return n;
}

function ueberlappt(a: Rect, b: Rect) {
  return a.x < b.x + b.w + 2 && b.x < a.x + a.w + 2 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2;
}

/** Sucht für die Beschriftung eines Punkts eine freie Stelle in der Nähe */
export function platziere(label: string, cx: number, cy: number, linien: [number, number][][], belegt: Rect[], senkrechte: number[], feld: Rect): Rect {
  const w = label.length * 6.3 + 12;
  let best: Rect | undefined;
  let bestScore = Infinity;
  for (const dist of [26, 40, 56, 74]) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * Math.PI;
      const mx = cx + Math.cos(a) * (dist + w / 4);
      const my = cy - Math.sin(a) * dist * 0.8;
      const r = { x: mx - w / 2, y: my - TAG_H / 2, w, h: TAG_H };
      if (r.x < feld.x || r.y < feld.y || r.x + r.w > feld.x + feld.w || r.y + r.h > feld.y + feld.h) continue;
      let score = kurvenTreffer(r, linien) * 100 + dist;
      for (const b of belegt) if (ueberlappt(r, b)) score += 1000;
      for (const sxv of senkrechte) if (sxv > r.x - 2 && sxv < r.x + r.w + 2 && r.y > cy) score += 300;
      if (my > cy) score += 5;
      if (score < bestScore) {
        bestScore = score;
        best = r;
      }
    }
    if (bestScore < 200) break;
  }
  return best ?? { x: Math.min(cx + 10, feld.x + feld.w - w), y: Math.max(cy - 30, feld.y), w, h: TAG_H };
}

/** Punkt auf dem Rand des Rechtecks in Richtung (px, py) */
export function randpunkt(r: Rect, px: number, py: number): [number, number] {
  const mx = r.x + r.w / 2;
  const my = r.y + r.h / 2;
  const dx = px - mx;
  const dy = py - my;
  const f = Math.min(dx === 0 ? Infinity : r.w / 2 / Math.abs(dx), dy === 0 ? Infinity : r.h / 2 / Math.abs(dy));
  return [mx + dx * f, my + dy * f];
}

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

const W = 420;
const H = 260;
const PAD = { l: 44, r: 12, t: 12, b: 36 };

export function ticks(min: number, max: number, n = 5): number[] {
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

/** Achsbeschriftung mit Pfeil in Richtung steigender Werte (bei der y-Achse nach oben) */
export function AchsTitel({ x, y, text, pfeil, drehen }: { x: number; y: number; text: string; pfeil: string; drehen?: boolean }) {
  // Text und Pfeil gemeinsam zentrieren, damit der Pfeil nicht aus dem Bild ragt
  const halb = (text.length * 5.6) / 2;
  const tx = x - 12.5;
  const x0 = tx + halb + 5;
  return (
    <g transform={drehen ? `rotate(-90 ${x} ${y})` : undefined}>
      <text x={tx} y={y} textAnchor="middle">{text}</text>
      <line className="axis-arrow" x1={x0} y1={y - 4} x2={x0 + 20} y2={y - 4} markerEnd={pfeil} />
    </g>
  );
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
          <marker id={`${clipId}-pfeil`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 1 L10 5 L0 9 z" className="marker-arrowhead" />
          </marker>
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
        <AchsTitel x={(PAD.l + W - PAD.r) / 2} y={H - 4} text={props.xLabel} pfeil={`url(#${clipId}-pfeil)`} />
        <AchsTitel x={11} y={(PAD.t + H - PAD.b) / 2} text={props.yLabel} pfeil={`url(#${clipId}-pfeil)`} drehen />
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
        {(() => {
          // Beschriftungen als Tag mit Pfeil; Position so wählen, dass keine Kurve überdeckt wird
          const linien = props.series.map((ser) => ser.points.map(([x, y]) => [sx(x), sy(y)] as [number, number]));
          const pkt = (props.markers ?? []).map((m) => ({ m, cx: sx(m.x), cy: sy(m.y) })).filter((p) => Number.isFinite(p.cx) && Number.isFinite(p.cy));
          const belegt: Rect[] = [];
          for (const p of pkt) belegt.push({ x: p.cx - 6, y: p.cy - 6, w: 12, h: 12 });
          const tags = pkt.map((p) => {
            if (!p.m.label) return undefined;
            const t = platziere(p.m.label, p.cx, p.cy, linien, belegt, pkt.map((q) => q.cx), { x: PAD.l + 2, y: PAD.t + 2, w: W - PAD.l - PAD.r - 4, h: H - PAD.t - PAD.b - 4 });
            belegt.push(t);
            return t;
          });
          return pkt.map((p, i) => {
            const col = p.m.color ?? '#b42318';
            const t = tags[i];
            let pfeil: ReactNode = null;
            if (t) {
              // Pfeil vom Tag-Rand zum Punkt
              const mx = t.x + t.w / 2;
              const my = t.y + t.h / 2;
              const [ax, ay] = randpunkt(t, p.cx, p.cy);
              const dx = p.cx - mx;
              const dy = p.cy - my;
              const len = Math.hypot(dx, dy) || 1;
              const ex = p.cx - (dx / len) * 6;
              const ey = p.cy - (dy / len) * 6;
              if (Math.hypot(ex - ax, ey - ay) > 4)
                pfeil = <line className="marker-arrow" x1={ax} y1={ay} x2={ex} y2={ey} />;
            }
            return (
              <g key={i}>
                <line x1={p.cx} x2={p.cx} y1={p.cy} y2={H - PAD.b} stroke={col} strokeDasharray="3 3" />
                <circle className="marker" cx={p.cx} cy={p.cy} r={5} fill={col} />
                {t && (
                  <>
                    {pfeil}
                    <rect className="marker-tag" x={t.x} y={t.y} width={t.w} height={t.h} rx={4} />
                    <text className="marker-label" x={t.x + t.w / 2} y={t.y + t.h / 2 + 4} textAnchor="middle">
                      {p.m.label}
                    </text>
                  </>
                )}
              </g>
            );
          });
        })()}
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
