/** Verteilt Tags gleicher Breite auf Reihen, sodass sich keine zwei Tags einer Reihe überdecken (Reihe 0 = unterste) */
export function tagReihen(xs: number[], breite = 28, luecke = 3): number[] {
  const rechts: number[] = [];
  return xs.map((px) => {
    let r = rechts.findIndex((re) => re < px - breite / 2 - luecke);
    if (r < 0) r = rechts.length;
    rechts[r] = px + breite / 2;
    return r;
  });
}

/**
 * Ausführliche Beschriftung eines Tags beim Darüberfahren; wird zuletzt gezeichnet und liegt damit über allem, was den Tag
 * sonst verdeckt
 */
export function HoverEtikett({ x, y, text, vb }: { x: number; y: number; text: string; vb: number }) {
  const w = text.length * 6.6 + 14;
  const x0 = Math.min(Math.max(x - w / 2, 2), vb - w - 2);
  return (
    <g className="hover-etikett" pointerEvents="none">
      <rect x={x0} y={y} width={w} height={18} rx={3} />
      <text x={x0 + w / 2} y={y + 12.5} textAnchor="middle">
        {text}
      </text>
    </g>
  );
}
