import type { ReactNode } from 'react';
import type { Anordnung, LagerBauart } from '../core/lager';
import type { NotchKind } from '../core';

/**
 * Kleine Prinzipskizzen für Auswahlfelder (Lagerbauart, Anordnung, Verbindungsart, Passfederform, Kerbform …).
 * Eigene, vereinfachte Zeichnungen im 64×40-Raster; Farbe über currentColor, damit die gewählte Kachel den Akzent übernimmt.
 */

function Bild({ children, w = 64, h = 40 }: { children: ReactNode; w?: number; h?: number }) {
  return (
    <svg className="bild" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      {children}
    </svg>
  );
}

const Achse = ({ y = 38, x0 = 4, x1 = 60 }: { y?: number; x0?: number; x1?: number }) => <line className="bild-achse" x1={x0} y1={y} x2={x1} y2={y} />;

/* ---------- Wälzlager: Halbschnitt oberhalb der Achse ---------- */

function LagerRinge({ aussen, innen }: { aussen: string; innen: string }) {
  return (
    <>
      <path className="bild-teil" d={aussen} />
      <path className="bild-teil" d={innen} />
    </>
  );
}

/** Ringe mit gerader Laufbahn: Außenring oben, Innenring unten, Breite x 18…46 */
const RING_I = 'M18 27H46V35H18Z';

export const LAGER_BILD: Record<LagerBauart, ReactNode> = {
  rillenkugel: (
    <Bild>
      <LagerRinge aussen="M18 3H46V11H37A5 4 0 0 0 27 11H18Z" innen="M18 35H46V27H37A5 4 0 0 1 27 27H18Z" />
      <circle className="bild-wk" cx={32} cy={19} r={7} />
      <Achse />
    </Bild>
  ),
  schraegkugel: (
    <Bild>
      <LagerRinge aussen="M18 3H46V11H39L34 13A7 7 0 0 0 27 11H18Z" innen="M18 35H46V27H37A7 7 0 0 1 30 25L25 27H18Z" />
      <circle className="bild-wk" cx={32} cy={19} r={7} />
      <line className="bild-linie" x1={26} y1={7} x2={38} y2={31} />
      <Achse />
    </Bild>
  ),
  pendelkugel: (
    <Bild>
      <LagerRinge aussen="M18 3H46V12A22 22 0 0 0 18 12Z" innen="M18 35H46V27H43A4 3 0 0 1 36 27H28A4 3 0 0 1 21 27H18Z" />
      <circle className="bild-wk" cx={25.5} cy={20} r={5.5} />
      <circle className="bild-wk" cx={38.5} cy={20} r={5.5} />
      <Achse />
    </Bild>
  ),
  zylinderrollen: (
    <Bild>
      <LagerRinge aussen="M18 3H46V13H43V11H21V13H18Z" innen={RING_I} />
      <rect className="bild-wk" x={23} y={11} width={18} height={16} rx={1} />
      <Achse />
    </Bild>
  ),
  kegelrollen: (
    <Bild>
      <LagerRinge aussen="M18 3H46V8.7L18 13.3Z" innen="M18 35H46V23H42L22 27V21H18Z" />
      <path className="bild-wk" d="M23 12.5L41 9.5L41 23.2L23 26.8Z" />
      <line className="bild-linie" x1={29} y1={3} x2={37} y2={33} />
      <Achse />
    </Bild>
  ),
  pendelrollen: (
    <Bild>
      <LagerRinge aussen="M18 3H46V12A22 22 0 0 0 18 12Z" innen="M18 35H46V27H44L38 26L33 27H31L26 26L20 27H18Z" />
      <ellipse className="bild-wk" cx={25.5} cy={19.5} rx={5} ry={7.5} transform="rotate(-18 25.5 19.5)" />
      <ellipse className="bild-wk" cx={38.5} cy={19.5} rx={5} ry={7.5} transform="rotate(18 38.5 19.5)" />
      <Achse />
    </Bild>
  ),
};

/* ---------- Lageranordnung: Welle mit zwei Lagern, ganzer Schnitt ---------- */

function LagerKasten({ x, oben, schraeg }: { x: number; oben: boolean; schraeg?: 1 | -1 }) {
  const y = oben ? 3 : 27;
  const cy = y + 5;
  return (
    <>
      <rect className="bild-teil" x={x - 6} y={y} width={12} height={10} />
      <circle className="bild-wk" cx={x} cy={cy} r={3} />
      {schraeg && <line className="bild-linie dick" x1={x - 6 * schraeg * (oben ? 1 : -1)} y1={y - 2} x2={x + 6 * schraeg * (oben ? 1 : -1)} y2={y + 12} />}
    </>
  );
}

function Welle() {
  return (
    <>
      <rect className="bild-welle" x={2} y={14} width={76} height={12} />
      <line className="bild-achse" x1={1} y1={20} x2={79} y2={20} />
    </>
  );
}

export const ANORDNUNG_BILD: Record<Anordnung, ReactNode> = {
  festlos: (
    <Bild w={80}>
      <Welle />
      {[true, false].map((o) => (
        <g key={String(o)}>
          <LagerKasten x={18} oben={o} />
          <LagerKasten x={62} oben={o} />
          {/* Festlager: Außenring beidseitig gehalten */}
          <path className="bild-halt" d={o ? 'M10 2V13M26 2V13' : 'M10 27V38M26 27V38'} />
        </g>
      ))}
      {/* Loslager: axial verschiebbar */}
      <path className="bild-linie dick" d="M55 20H69M57 18L55 20L57 22M67 18L69 20L67 22" />
    </Bild>
  ),
  O: (
    <Bild w={80}>
      <Welle />
      {[true, false].map((o) => (
        <g key={String(o)}>
          <LagerKasten x={18} oben={o} schraeg={-1} />
          <LagerKasten x={62} oben={o} schraeg={1} />
        </g>
      ))}
    </Bild>
  ),
  X: (
    <Bild w={80}>
      <Welle />
      {[true, false].map((o) => (
        <g key={String(o)}>
          <LagerKasten x={18} oben={o} schraeg={1} />
          <LagerKasten x={62} oben={o} schraeg={-1} />
        </g>
      ))}
    </Bild>
  ),
};

/* ---------- Welle-Nabe-Verbindungen: Querschnitt ---------- */

/** Zahnkranz als Pfad: n Zähne zwischen Fußradius rf und Kopfradius ra */
function verzahnung(cx: number, cy: number, n: number, rf: number, ra: number, rechteckig: boolean): string {
  const pkt: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const t = (2 * Math.PI) / n;
    const p = (r: number, w: number) => `${(cx + r * Math.sin(w)).toFixed(2)} ${(cy - r * Math.cos(w)).toFixed(2)}`;
    if (rechteckig) {
      pkt.push(p(rf, a - t * 0.25), p(ra, a - t * 0.22), p(ra, a + t * 0.22), p(rf, a + t * 0.25));
    } else {
      pkt.push(p(rf, a - t * 0.4), p(ra, a - t * 0.15), p(ra, a + t * 0.15), p(rf, a + t * 0.4));
    }
  }
  return `M${pkt.join('L')}Z`;
}

const NABE = 'M32 2A18 18 0 1 1 31.99 2ZM32 10A10 10 0 1 0 32.01 10Z';

export const VERBINDUNG_BILD = {
  passfeder: (
    <Bild>
      <path className="bild-teil" fillRule="evenodd" d={NABE} />
      <circle className="bild-welle" cx={32} cy={20} r={10} />
      <rect className="bild-wk" x={29} y={7} width={6} height={6} />
    </Bild>
  ),
  pressverband: (
    <Bild>
      <path className="bild-teil" fillRule="evenodd" d={NABE} />
      <circle className="bild-welle" cx={32} cy={20} r={10} />
      <circle className="bild-fuge" cx={32} cy={20} r={10} />
      <path className="bild-linie" d="M32 4V8M32 36V32M16 20H20M48 20H44M30.5 6.5L32 8L33.5 6.5M30.5 33.5L32 32L33.5 33.5M17.5 18.5L19 20L17.5 21.5M46.5 18.5L45 20L46.5 21.5" />
    </Bild>
  ),
  profil: (
    <Bild>
      <path className="bild-teil" fillRule="evenodd" d={`M32 2A18 18 0 1 1 31.99 2Z${verzahnung(32, 20, 6, 8.5, 11.5, true)}`} />
      <path className="bild-welle" d={verzahnung(32, 20, 6, 8.5, 11.5, true)} />
    </Bild>
  ),
} as const;

export const PROFIL_BILD = {
  zahnwelle: (
    <Bild>
      <circle className="bild-teil" cx={32} cy={20} r={18} />
      <path className="bild-welle" d={verzahnung(32, 20, 18, 9.5, 12, false)} />
    </Bild>
  ),
  keilwelle: (
    <Bild>
      <circle className="bild-teil" cx={32} cy={20} r={18} />
      <path className="bild-welle" d={verzahnung(32, 20, 6, 9, 12.5, true)} />
    </Bild>
  ),
} as const;

/* ---------- Passfederformen: Draufsicht ---------- */

export const PASSFEDER_BILD = {
  A: (
    <Bild>
      <rect className="bild-wk" x={8} y={13} width={48} height={14} rx={7} />
    </Bild>
  ),
  B: (
    <Bild>
      <rect className="bild-wk" x={8} y={13} width={48} height={14} />
    </Bild>
  ),
  AB: (
    <Bild>
      <path className="bild-wk" d="M15 13H56V27H15A7 7 0 0 1 15 13Z" />
    </Bild>
  ),
} as const;

/* ---------- Fügeart Pressverband: Längsschnitt ---------- */

export const FUEGE_BILD = {
  quer: (
    <Bild>
      <rect className="bild-teil" x={22} y={9} width={22} height={7} />
      <rect className="bild-welle" x={6} y={16} width={52} height={10} />
      <rect className="bild-teil" x={22} y={26} width={22} height={7} />
      {/* Wärme an der Nabe */}
      <path className="bild-linie" d="M27 7Q25 5 27 3Q29 1 27 -1M33 7Q31 5 33 3Q35 1 33 -1M39 7Q37 5 39 3Q41 1 39 -1" />
    </Bild>
  ),
  laengs: (
    <Bild>
      <rect className="bild-teil" x={30} y={4} width={22} height={9} />
      <rect className="bild-welle" x={4} y={13} width={36} height={14} />
      <rect className="bild-teil" x={30} y={27} width={22} height={9} />
      <path className="bild-linie dick" d="M44 20H60M48 16L44 20L48 24" />
    </Bild>
  ),
} as const;

/* ---------- Kerbformen: obere Wellenhälfte in der Seitenansicht ---------- */

export const KERB_BILD: Partial<Record<NotchKind, ReactNode>> = {
  absatz: (
    <Bild>
      <path className="bild-welle" d="M4 38V10H28A6 6 0 0 0 34 16V16H60V38Z" />
      <Achse />
    </Bild>
  ),
  freistich: (
    <Bild>
      <path className="bild-welle" d="M4 38V10H28V20A3 3 0 0 0 31 23H35V16H60V38Z" />
      <Achse />
    </Bild>
  ),
  rundnut: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H25A7 7 0 0 0 39 14H60V38Z" />
      <Achse />
    </Bild>
  ),
  rechtecknut: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H29V20H35V14H60V38Z" />
      <Achse />
    </Bild>
  ),
  passfeder: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H18A4 4 0 0 0 22 18H42A4 4 0 0 0 46 14H60V38Z" />
      <path className="bild-nabe" d="M16 4H48V14H16Z" />
      <Achse />
    </Bild>
  ),
  pressverband: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H60V38Z" />
      <path className="bild-nabe" d="M20 3H44V14H20Z" />
      <line className="bild-fuge" x1={20} y1={14} x2={44} y2={14} />
      <Achse />
    </Bild>
  ),
  keilwelle: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H24V20H60V38Z" />
      <path className="bild-linie" d="M24 14H60M24 17H60" />
      <Achse />
    </Bild>
  ),
  querbohrung: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H60V38Z" />
      <rect className="bild-loch" x={29} y={14} width={6} height={24} />
      <Achse />
    </Bild>
  ),
  spitzkerbe: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H27L32 22L37 14H60V38Z" />
      <Achse />
    </Bild>
  ),
  none: (
    <Bild>
      <path className="bild-welle" d="M4 38V14H60V38Z" />
      <Achse />
    </Bild>
  ),
  formzahl: (
    <Bild>
      <text className="bild-text" x={32} y={27} textAnchor="middle">α, G′</text>
    </Bild>
  ),
  kerbwirkungszahl: (
    <Bild>
      <text className="bild-text" x={32} y={27} textAnchor="middle">β</text>
    </Bild>
  ),
};
