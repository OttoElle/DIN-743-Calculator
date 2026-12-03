import { useState } from 'react';

/** Logo: Schriftzug ShaftCheck in einem Rahmen, der als abgesetzte Welle gezeichnet ist (Absatzkanten, Mittellinie) */
export function Logo({ hoehe = 28, dunkel = true, text = 'ShaftCheck', schrift = 14.5 }: { hoehe?: number; dunkel?: boolean; text?: string; schrift?: number }) {
  const c = dunkel ? '#8b96a3' : '#6b7684';
  const t = dunkel ? '#fff' : 'var(--text)';
  const W = 150;
  const H = 28;
  const e = 10;
  const a = 5;
  const ue = 6;
  const x0 = ue + 0.5;
  const x1 = ue + W - 0.5;
  const y0 = 0.5;
  const y1 = H - 0.5;
  const kontur = `M${x0} ${y0 + a}h${e}v-${a}h${W - 2 * e - 1}v${a}h${e}v${H - 2 * a - 1}h-${e}v${a}h-${W - 2 * e - 1}v-${a}h-${e}z`;
  const kanten = `M${x0 + e} ${y0 + a}V${y1 - a}M${x1 - e} ${y0 + a}V${y1 - a}`;
  const breite = W + 2 * ue;
  return (
    <svg className="logo" width={(breite * hoehe) / H} height={hoehe} viewBox={`0 0 ${breite} ${H}`} role="img" aria-label={text}>
      <path d={kontur} fill="none" stroke={c} />
      <path d={kanten} fill="none" stroke={c} />
      {/* Mittellinie nur in den Zapfen, damit sie den Schriftzug nicht kreuzt */}
      <path d={`M0 ${H / 2}H${x0 + e + 5}M${x1 - e - 5} ${H / 2}H${breite}`} stroke={c} strokeWidth={0.7} strokeDasharray="5 1.6 1.2 1.6" />
      <text x={ue + W / 2} y={H / 2 + schrift * 0.31} textAnchor="middle" fontWeight={500} fontSize={schrift} letterSpacing={0.6} fill={t} style={{ fontFamily: 'var(--mono)' }}>
        {text}
      </text>
    </svg>
  );
}

const datum = __DATUM__.split('-').reverse().join('.');

/**
 * Logo, das sich beim Anklicken wie eine Welle um seine Mittellinie dreht.
 * Auf der Rückseite stehen Versionsnummer und Stand.
 */
export function DrehLogo({ hoehe = 50 }: { hoehe?: number }) {
  const [winkel, setWinkel] = useState(0);
  const titel = `ShaftCheck ${__VERSION__}${__STAND__ ? ` (${__STAND__}, ${datum})` : ''}`;
  return (
    <button type="button" className="dreh-logo" aria-label={titel} onClick={() => setWinkel((w) => w + 180)}>
      <span className="dreh-innen" style={{ transform: `rotateX(${winkel}deg)` }}>
        <span className="dreh-seite">
          <Logo hoehe={hoehe} />
        </span>
        <span className="dreh-seite hinten" aria-hidden>
          <Logo hoehe={hoehe} text={`v${__VERSION__}`} />
        </span>
      </span>
    </button>
  );
}
