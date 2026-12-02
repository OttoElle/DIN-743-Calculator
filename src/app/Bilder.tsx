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

/* ---------- Wälzlager: Halbschnitt oberhalb der Achse, Ringe geschnitten (schraffiert) wie im Katalog ---------- */

/** Schraffur für geschnittene Ringe; die id darf mehrfach vorkommen, alle Definitionen sind gleich */
const Schraffur = () => (
  <defs>
    <pattern id="bild-schraffur" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="3" height="3" className="bild-schraffur-grund" />
      <line x1="0" y1="0" x2="0" y2="3" className="bild-schraffur-linie" />
    </pattern>
  </defs>
);

/** Ring als Pfad; Außenring oben (y 3…13), Innenring unten (y 26…36), Breite x 16…48, Kanten gerundet */
function Ringe({ aussen, innen }: { aussen: string; innen: string }) {
  return (
    <>
      <Schraffur />
      <path className="bild-ring" d={aussen} />
      <path className="bild-ring" d={innen} />
    </>
  );
}

/** Kanten: oben links/rechts gerundet, unten mit Laufbahn `lauf` (von rechts nach links) */
const aussenRing = (lauf: string, links = 13, rechts = 13) => `M16 4.5A1.5 1.5 0 0 1 17.5 3H46.5A1.5 1.5 0 0 1 48 4.5V${rechts - 1.2}Q48 ${rechts} 46.8 ${rechts}${lauf}H17.2Q16 ${links} 16 ${links - 1.2}Z`;
const innenRing = (lauf: string, links = 26, rechts = 26) => `M16 34.5A1.5 1.5 0 0 0 17.5 36H46.5A1.5 1.5 0 0 0 48 34.5V${rechts + 1.2}Q48 ${rechts} 46.8 ${rechts}${lauf}H17.2Q16 ${links} 16 ${links + 1.2}Z`;

export const LAGER_BILD: Record<LagerBauart, ReactNode> = {
  rillenkugel: (
    <Bild>
      <Ringe aussen={aussenRing('H37.2A8.3 8.3 0 0 0 26.8 13')} innen={innenRing('H37.2A8.3 8.3 0 0 1 26.8 26')} />
      <circle className="bild-wk" cx={32} cy={19.5} r={8} />
      <Achse y={39} />
    </Bild>
  ),
  schraegkugel: (
    <Bild>
      {/* Außenring rechts, Innenring links mit niedriger Schulter: Kraft unter dem Druckwinkel */}
      <Ringe aussen={aussenRing('H38.6A8.3 8.3 0 0 0 26.8 13', 13, 10.5)} innen={innenRing('H37.2A8.3 8.3 0 0 1 25.4 26', 28.5, 26)} />
      <circle className="bild-wk" cx={32} cy={19.5} r={8} />
      <line className="bild-linie" x1={27.5} y1={8.5} x2={36.5} y2={30.5} />
      <Achse y={39} />
    </Bild>
  ),
  pendelkugel: (
    <Bild>
      {/* Außenring mit hohlkugeliger Laufbahn, Innenring mit zwei Rillen */}
      <Ringe aussen={aussenRing('A24 24 0 0 0 17.2 13')} innen={innenRing('H44.3A5.6 5.6 0 0 1 35.3 26H28.7A5.6 5.6 0 0 1 19.7 26')} />
      <circle className="bild-wk" cx={24.2} cy={20.6} r={5.4} />
      <circle className="bild-wk" cx={39.8} cy={20.6} r={5.4} />
      <Achse y={39} />
    </Bild>
  ),
  zylinderrollen: (
    <Bild>
      {/* Bauform NU: Borde am Außenring, Innenring bordlos */}
      <Ringe aussen={aussenRing('H44V13H20V16.5', 16.5, 16.5)} innen={innenRing('')} />
      <rect className="bild-wk" x={21} y={13} width={22} height={13} rx={1.2} />
      <Achse y={39} />
    </Bild>
  ),
  kegelrollen: (
    <Bild>
      {/* Außenring mit kegeliger Laufbahn, Innenring (Kegel) mit Bord am großen Rollenende */}
      <Ringe aussen={aussenRing('L17.2 15.5', 15.5, 9.5)} innen={innenRing('H44.5V24.4L21 28.5', 28.5, 22)} />
      <path className="bild-wk" d="M22.2 16.4L43.6 10.9Q44.6 10.7 44.3 11.8L43.7 23.6Q43.6 24.6 42.6 24.8L23.1 28.2Q22.1 28.4 22 27.4L21.4 17.4Q21.4 16.6 22.2 16.4Z" />
      <line className="bild-linie" x1={29} y1={3} x2={36} y2={35} />
      <Achse y={39} />
    </Bild>
  ),
  pendelrollen: (
    <Bild>
      {/* Außenring hohlkugelig, zwei tonnenförmige Rollenreihen, Innenring mit Mittelbord */}
      <Ringe aussen={aussenRing('A24 24 0 0 0 17.2 13')} innen={innenRing('H45L33.5 27V22.5H30.5V27L19 26', 26, 26)} />
      <ellipse className="bild-wk" cx={24.6} cy={19.5} rx={5} ry={7.6} transform="rotate(-16 24.6 19.5)" />
      <ellipse className="bild-wk" cx={39.4} cy={19.5} rx={5} ry={7.6} transform="rotate(16 39.4 19.5)" />
      <Achse y={39} />
    </Bild>
  ),
};

/** Gruppen für die Auswahl der Bauart */
export const LAGER_GRUPPE: Record<LagerBauart, string> = {
  rillenkugel: 'Kugellager',
  schraegkugel: 'Kugellager',
  pendelkugel: 'Kugellager',
  zylinderrollen: 'Rollenlager',
  kegelrollen: 'Rollenlager',
  pendelrollen: 'Rollenlager',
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
