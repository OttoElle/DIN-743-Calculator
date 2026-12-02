import { kontur } from '../core';
import type { Projekt } from './model';

const VB = 900;
const RAND = 12;

/**
 * Vereinfachte Wellenskizze ohne Bemaßung für die Wellenseite: Kontur der Gestaltung und Mittellinie. Dient nur dem Wiedererkennen der Welle; ein Klick öffnet die Gestaltung.
 */
export function WellenUmriss({ p, href }: { p: Projekt; href: string }) {
  const g = p.gestaltung;
  const k = g ? kontur(g.abschnitte) : [];
  if (!k.length) return null;
  const laenge = k[k.length - 1].x1;
  if (!(laenge > 0)) return null;
  const dmax = Math.max(...k.map(({ abschnitt: a }) => a.d), 1);
  // maßstäblich: gleicher Maßstab für Längen und Durchmesser, die Höhe ist auf 80 Einheiten begrenzt
  const s = Math.min((VB - 2 * RAND) / laenge, 80 / dmax);
  const dicke = dmax * s;
  const R = (d: number) => (d / 2) * s;
  const x0 = (VB - laenge * s) / 2;
  const yM = 8 + dicke / 2;
  const hoehe = yM + dicke / 2 + 8;
  const X = (x: number) => x0 + x * s;
  return (
    <a className="wellen-umriss" href={href} title="Gestaltung öffnen" aria-label="Wellenskizze, öffnet die Gestaltung">
      <svg viewBox={`0 0 ${VB} ${hoehe}`} role="img" aria-hidden>
        {k.map(({ abschnitt: a, x0, x1, dl, dr }) => (
          <path key={a.id} d={`M${X(x0)} ${yM - R(dl)} L${X(x1)} ${yM - R(dr)} V${yM + R(dr)} L${X(x0)} ${yM + R(dl)} Z`} fill="var(--surface-2)" stroke="var(--text)" strokeWidth={1.2} />
        ))}
        <line x1={X(0) - 8} x2={X(laenge) + 8} y1={yM} y2={yM} stroke="var(--muted)" strokeDasharray="14 3 2 3" strokeWidth={0.8} />
      </svg>
    </a>
  );
}
