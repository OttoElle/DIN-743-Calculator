import { kontur } from '../core';
import type { Welle } from './model';
import { Mittellinie, WellenKontur } from './wellenZeichnung';

const RAND = 12;

/**
 * Maßstäbliche Wellenskizze ohne Bemaßung: Kontur der Gestaltung und Mittellinie.
 * Gemeinsamer Baustein für die Wellenseite und die Wellenkarten der Startseite; ohne Kontur null.
 */
export function WellenSilhouette({ p, breite = 900, dickeMax = 80 }: { p: Welle; breite?: number; dickeMax?: number }) {
  const g = p.gestaltung;
  const k = g ? kontur(g.abschnitte) : [];
  if (!k.length) return null;
  const laenge = k[k.length - 1].x1;
  if (!(laenge > 0)) return null;
  const dmax = Math.max(...k.map(({ abschnitt: a }) => a.d), 1);
  // maßstäblich: gleicher Maßstab für Längen und Durchmesser, die Höhe ist begrenzt
  const s = Math.min((breite - 2 * RAND) / laenge, dickeMax / dmax);
  const dicke = dmax * s;
  const x0 = (breite - laenge * s) / 2;
  const yM = 8 + dicke / 2;
  const hoehe = yM + dicke / 2 + 8;
  const X = (x: number) => x0 + x * s;
  return (
    <svg viewBox={`0 0 ${breite} ${hoehe}`} role="img" aria-hidden>
      <WellenKontur k={k} X={X} yM={yM} s={s} />
      <Mittellinie x1={X(0) - 8} x2={X(laenge) + 8} y={yM} />
    </svg>
  );
}

/** Wellenskizze auf der Wellenseite; ein Klick öffnet die Gestaltung */
export function WellenUmriss({ p, href }: { p: Welle; href: string }) {
  const svg = WellenSilhouette({ p });
  if (!svg) return null;
  return (
    <a className="wellen-umriss" href={href} title="Gestaltung öffnen" aria-label="Wellenskizze, öffnet die Gestaltung">
      {svg}
    </a>
  );
}
