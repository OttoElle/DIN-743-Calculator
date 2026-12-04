import { useEffect, useId, useRef, useState } from 'react';

const W = 150;
const H = 28;
const E = 10; // Länge der Zapfen
const A = 5; // Absatzhöhe
const UE = 6; // Überstand der Mittellinie
const X0 = UE + 0.5;
const X1 = UE + W - 0.5;
const Y0 = 0.5;
const Y1 = H - 0.5;
const YM = H / 2;
const R_BUND = YM - Y0;
const R_ZAPFEN = R_BUND - A;
const BREITE = W + 2 * UE;

const KONTUR = `M${X0} ${Y0 + A}h${E}v-${A}h${W - 2 * E - 1}v${A}h${E}v${H - 2 * A - 1}h-${E}v${A}h-${W - 2 * E - 1}v-${A}h-${E}z`;
const KANTEN = `M${X0 + E} ${Y0 + A}V${Y1 - A}M${X1 - E} ${Y0 + A}V${Y1 - A}`;
const BUND = `M${X0 + E} ${Y0}H${X1 - E}V${Y1}H${X0 + E}z`;
const ZAPFEN = `M${X0} ${Y0 + A}h${E}V${Y1 - A}h-${E}zM${X1 - E} ${Y0 + A}h${E}V${Y1 - A}h-${E}z`;

const rad = (g: number) => (g * Math.PI) / 180;

/**
 * Logo: Schriftzug ShaftCheck in einem Rahmen, der als abgesetzte Welle gezeichnet ist (Absatzkanten, Mittellinie).
 * Mit `winkel` wird die Welle um ihre Mittellinie gedreht gezeichnet: Schriftzug und Passfedernuten laufen über die
 * Zylinderfläche, die Schattierung zeigt die Rundung (Stärke `glanz` 0 … 1). Auf der Rückseite steht `rueckseite`.
 */
export function Logo({ hoehe = 28, dunkel = true, text = 'ShaftCheck', schrift = 14.5, winkel = 0, glanz = 0, rueckseite }: {
  hoehe?: number;
  dunkel?: boolean;
  text?: string;
  schrift?: number;
  winkel?: number;
  glanz?: number;
  rueckseite?: string;
}) {
  const id = useId().replace(/:/g, '');
  const c = dunkel ? '#8b96a3' : '#6b7684';
  const t = dunkel ? '#fff' : 'var(--text)';

  /** Linie auf der Zylinderfläche bei Umfangswinkel ψ (0 = vorn): Höhe in der Ansicht und Sichtbarkeit */
  const aufFlaeche = (psi: number, r: number) => ({ y: YM - r * Math.sin(rad(psi)), sicht: Math.cos(rad(psi)) });

  /** Schriftzug, auf den Zylinder gewickelt: verschoben und in der Höhe gestaucht wie auf einer runden Fläche */
  const schriftAuf = (psi: number, inhalt: string, key: string) => {
    const { y, sicht } = aufFlaeche(psi, R_BUND);
    if (sicht <= 0.02) return null;
    return (
      <text
        key={key}
        x={UE + W / 2}
        y={YM + schrift * 0.31}
        transform={`translate(0 ${y.toFixed(3)}) scale(1 ${sicht.toFixed(4)}) translate(0 ${-YM})`}
        textAnchor="middle"
        fontWeight={500}
        fontSize={schrift}
        letterSpacing={0.6}
        fill={t}
        fillOpacity={Math.min(1, 0.25 + sicht)}
        style={{ fontFamily: 'var(--mono)' }}
      >
        {inhalt}
      </text>
    );
  };

  /** Passfedernut im Zapfen, nur beim Drehen sichtbar */
  const nut = (x: number, psi: number, key: string) => {
    const d = 22; // halbe Nutbreite als Umfangswinkel
    const { sicht } = aufFlaeche(psi, R_ZAPFEN);
    if (sicht <= 0.05) return null;
    const ya = aufFlaeche(psi + d, R_ZAPFEN).y;
    const yb = aufFlaeche(psi - d, R_ZAPFEN).y;
    const h = Math.abs(yb - ya);
    return <rect key={key} x={x} y={Math.min(ya, yb)} width={6} height={h} rx={Math.min(h / 2, 1.4)} fill="none" stroke={c} strokeWidth={0.7} opacity={glanz * sicht} />;
  };

  const gedreht = winkel !== 0 || glanz > 0;
  return (
    <svg className="logo" width={(BREITE * hoehe) / H} height={hoehe} viewBox={`0 0 ${BREITE} ${H}`} role="img" aria-label={text}>
      {gedreht && (
        <defs>
          <clipPath id={`${id}b`}>
            <path d={BUND} />
          </clipPath>
          {/* Rundung: oben ein Glanzstreifen, zu den Rändern dunkler */}
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity={0.45} />
            <stop offset="0.22" stopColor="#fff" stopOpacity={0.05} />
            <stop offset="0.34" stopColor="#fff" stopOpacity={0.2} />
            <stop offset="0.5" stopColor="#fff" stopOpacity={0.05} />
            <stop offset="0.85" stopColor="#000" stopOpacity={0.2} />
            <stop offset="1" stopColor="#000" stopOpacity={0.5} />
          </linearGradient>
        </defs>
      )}
      {gedreht && glanz > 0 && (
        <g opacity={glanz}>
          <path d={BUND} fill={`url(#${id}g)`} />
          <path d={ZAPFEN} fill={`url(#${id}g)`} />
        </g>
      )}
      <path d={KONTUR} fill="none" stroke={c} />
      <path d={KANTEN} fill="none" stroke={c} />
      {/* Mittellinie nur in den Zapfen, damit sie den Schriftzug nicht kreuzt */}
      <path d={`M0 ${YM}H${X0 + E + 5}M${X1 - E - 5} ${YM}H${BREITE}`} stroke={c} strokeWidth={0.7} strokeDasharray="5 1.6 1.2 1.6" />
      {gedreht ? (
        <>
          <g clipPath={`url(#${id}b)`}>
            {schriftAuf(winkel, text, 'v')}
            {rueckseite !== undefined && schriftAuf(winkel + 180, rueckseite, 'h')}
          </g>
          {nut(X0 + 2, winkel + 90, 'nl')}
          {nut(X1 - 8, winkel - 90, 'nr')}
        </>
      ) : (
        <text x={UE + W / 2} y={YM + schrift * 0.31} textAnchor="middle" fontWeight={500} fontSize={schrift} letterSpacing={0.6} fill={t} style={{ fontFamily: 'var(--mono)' }}>
          {text}
        </text>
      )}
    </svg>
  );
}

const datum = __DATUM__.split('-').reverse().join('.');
const DAUER = 1600;
const UMDREHUNG = 540; // anderthalb Umdrehungen, danach liegt die andere Seite vorn

/** sanft anlaufen und auslaufen wie eine Welle, die hochdreht und abbremst */
const verlauf = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

/**
 * Logo, das sich beim Anklicken wie eine Welle um seine Mittellinie dreht: Schriftzug und Nuten laufen über die runde
 * Oberfläche. Auf der Rückseite steht die Versionsnummer.
 */
export function DrehLogo({ hoehe = 50 }: { hoehe?: number }) {
  const [winkel, setWinkel] = useState(0);
  const [glanz, setGlanz] = useState(0);
  const lauf = useRef<number | undefined>(undefined);
  useEffect(() => () => cancelAnimationFrame(lauf.current ?? 0), []);
  const titel = `ShaftCheck ${__VERSION__}${__STAND__ ? ` (${__STAND__}, ${datum})` : ''}`;

  const drehen = () => {
    const start = Math.round(winkel / 180) * 180;
    cancelAnimationFrame(lauf.current ?? 0);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setWinkel((start + 180) % 360);
      return;
    }
    const t0 = performance.now();
    const schritt = (jetzt: number) => {
      const u = Math.min(1, (jetzt - t0) / DAUER);
      setWinkel(start + UMDREHUNG * verlauf(u));
      setGlanz(Math.min(1, 3 * Math.sin(Math.PI * u)));
      if (u < 1) lauf.current = requestAnimationFrame(schritt);
      else {
        setWinkel((start + UMDREHUNG) % 360);
        setGlanz(0);
      }
    };
    lauf.current = requestAnimationFrame(schritt);
  };

  return (
    <button type="button" className="dreh-logo" aria-label={titel} onClick={drehen}>
      <Logo hoehe={hoehe} winkel={winkel} glanz={glanz} rueckseite={`v${__VERSION__}`} />
    </button>
  );
}
