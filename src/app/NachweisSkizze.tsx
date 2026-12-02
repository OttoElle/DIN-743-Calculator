import { useState } from 'react';
import { kontur } from '../core';
import { HoverEtikett, tagReihen } from './skizzeTags';
import { fmtS } from './format';
import { Explain } from './help';
import { entwurfBereich, kerbstellenStatus, querschnittListe, type Projekt } from './model';

const VB = 900;
const RAND = 24;

/**
 * Vereinfachte Wellenskizze über der Querschnittsliste: Kerbstellen der Gestaltung als K-Tags (angelegt, kritisch, offen)
 * und freie Querschnitte als Q-Tags. Ein Klick öffnet den Querschnitt oder legt ihn an.
 */
export function NachweisSkizze(props: { p: Projekt; onOeffnen: (qid: string) => void; onAnlegen: (kid: string) => void }) {
  const { p } = props;
  const [hk, setHk] = useState<string | null>(null);
  const g = p.gestaltung;
  const k = g ? kontur(g.abschnitte) : [];
  const laenge = k.length ? k[k.length - 1].x1 : 0;
  const frei = querschnittListe(p).filter(({ kennung, w }) => kennung.startsWith('Q') && w.x !== undefined);
  if (!k.length && !frei.length) return null;
  let lo = 0;
  let hi = Math.max(laenge, 1);
  if (p.entwurf) {
    const [a, b] = entwurfBereich(p.entwurf);
    lo = Math.min(lo, a);
    hi = Math.max(hi, b);
  }
  for (const { w } of frei) {
    lo = Math.min(lo, w.x!);
    hi = Math.max(hi, w.x!);
  }
  const dmax = Math.max(1, ...(g?.abschnitte.map((a) => a.d) ?? [1]));
  // maßstäblich, nur die obere Hälfte bis zur Mittellinie; der größte Radius ist auf 100 Einheiten begrenzt
  const s = Math.min((VB - 2 * RAND) / (hi - lo), 200 / dmax);
  const x0 = (VB - (hi - lo) * s) / 2;
  const X = (x: number) => x0 + (x - lo) * s;
  const status = kerbstellenStatus(p);
  const klick = (qid: string | undefined, kid: string) => {
    if (qid) props.onOeffnen(qid);
    else props.onAnlegen(kid);
  };
  // Tags bei engem Abstand in höhere Reihen
  const rh = tagReihen(status.map((st) => X(st.k.x)));
  const tags = status.map((st, i) => ({ ...st, px: X(st.k.x), r: rh[i] }));
  const nReihen = Math.max(1, ...rh.map((r) => r + 1));
  const hWelle = (dmax / 2) * s;
  const top = 30 + nReihen * 20 + 8;
  const yM = top + hWelle;
  const R = (d: number) => (d / 2) * s;
  const unten = yM + 6;
  const hoehe = unten + (frei.length ? 26 : 4);

  return (
    <figure className="verlaeufe nachweis-skizze">
      <svg className="chart" viewBox={`0 0 ${VB} ${hoehe}`} role="img" aria-label="Lage der Querschnitte">
        {k.map(({ abschnitt: a, x0, x1, dl, dr }) => (
          <path key={a.id} d={`M${X(x0)} ${yM - R(dl)} L${X(x1)} ${yM - R(dr)} V${yM} H${X(x0)} Z`} fill="var(--surface-2)" stroke="var(--text)" strokeWidth={1} />
        ))}
        <line x1={X(lo) - 6} x2={X(hi) + 6} y1={yM} y2={yM} stroke="var(--muted)" strokeDasharray="14 3 2 3" strokeWidth={1} />
        {tags.map(({ k: kk, nr, status: st, s: sv, q, px, r }) => {
          const y = 30 + (nReihen - 1 - r) * 20;
          const titel = `K${nr} · ${kk.name}${st === 'angelegt' ? ' (öffnen)' : sv !== undefined ? ` · S vorab ${fmtS(sv)}${st === 'kritisch' ? ', kritisch' : ''} (anlegen)` : ' (anlegen)'}`;
          return (
            <g
              key={kk.id}
              className={hk === null ? 'skizze-klick kerb-tag' : hk === kk.id ? 'skizze-klick kerb-tag aktiv' : 'skizze-klick kerb-tag gedimmt'}
              role="button"
              tabIndex={0}
              onMouseEnter={() => setHk(kk.id)}
              onMouseLeave={() => setHk(null)}
              onClick={() => klick(q?.id, kk.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') klick(q?.id, kk.id);
              }}
            >
              <title>{titel}</title>
              <line x1={px} x2={px} y1={y + 15} y2={yM} stroke={st === 'angelegt' ? '#b42318' : st === 'kritisch' ? '#c2410c' : 'var(--muted)'} strokeDasharray="3 3" strokeWidth={0.9} />
              <rect className={`marker-tag ${st}`} x={px - 14} y={y} width={28} height={15} rx={2} />
              <text className="marker-label" x={px} y={y + 11} textAnchor="middle">
                K{nr}
              </text>
            </g>
          );
        })}
        {tags
          .filter((t) => t.k.id === hk)
          .map(({ k: kk, nr, px, r }) => (
            <HoverEtikett key="hover" x={px} y={30 + (nReihen - 1 - r) * 20 - 22} text={`K${nr} · ${kk.name}`} vb={VB} />
          ))}
        {frei.map(({ q, w, kennung }) => (
          <g key={q.id} className="skizze-klick" role="button" tabIndex={0} onClick={() => props.onOeffnen(q.id)} onKeyDown={(e) => e.key === 'Enter' && props.onOeffnen(q.id)}>
            <title>{`${kennung} · ${w.name} (öffnen)`}</title>
            <line x1={X(w.x!)} x2={X(w.x!)} y1={top} y2={unten + 4} stroke="#b42318" strokeDasharray="3 3" strokeWidth={0.9} />
            <rect x={X(w.x!) - 14} y={unten + 4} width={28} height={15} rx={2} fill="#b42318" />
            <text x={X(w.x!)} y={unten + 15} textAnchor="middle" className="skizze-qs">
              {kennung}
            </text>
          </g>
        ))}
      </svg>
      <figcaption>
        <Explain title="Legende">
          K = Kerbstellen aus der Gestaltung. Rot umrandet: Querschnitt angelegt (Klick öffnet ihn). Orange: noch kein Querschnitt, die
          vorläufige Sicherheit mit den Lasten aus dem Entwurf und der Rauheit nach Art liegt unter 2·S<sub>min</sub>. Grau: noch kein
          Querschnitt, vorläufig unkritisch. Ein Klick auf eine offene Kerbstelle legt den Querschnitt an. Q = Querschnitte ohne
          Gestaltung.
        </Explain>
      </figcaption>
    </figure>
  );
}
