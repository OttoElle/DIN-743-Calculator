import { kontur } from '../core';
import type { Welle } from './model';
import { Mittellinie, WellenKontur } from './wellenZeichnung';

const VB = 900;
const RAND = 12;

/**
 * Vereinfachte Wellenskizze ohne Bemaßung für die Wellenseite: Kontur der Gestaltung und Mittellinie. Dient nur dem Wiedererkennen der Welle; ein Klick öffnet die Gestaltung.
 */
export function WellenUmriss({ p, href }: { p: Welle; href: string }) {
  const g = p.gestaltung;
  const k = g ? kontur(g.abschnitte) : [];
  if (!k.length) return null;
  const laenge = k[k.length - 1].x1;
  if (!(laenge > 0)) return null;
  const dmax = Math.max(...k.map(({ abschnitt: a }) => a.d), 1);
  // maßstäblich: gleicher Maßstab für Längen und Durchmesser, die Höhe ist auf 80 Einheiten begrenzt
  const s = Math.min((VB - 2 * RAND) / laenge, 80 / dmax);
  const dicke = dmax * s;
  const x0 = (VB - laenge * s) / 2;
  const yM = 8 + dicke / 2;
  const hoehe = yM + dicke / 2 + 8;
  const X = (x: number) => x0 + x * s;
  return (
    <a className="wellen-umriss" href={href} title="Gestaltung öffnen" aria-label="Wellenskizze, öffnet die Gestaltung">
      <svg viewBox={`0 0 ${VB} ${hoehe}`} role="img" aria-hidden>
        <WellenKontur k={k} X={X} yM={yM} s={s} />
        <Mittellinie x1={X(0) - 8} x2={X(laenge) + 8} y={yM} />
      </svg>
    </a>
  );
}
