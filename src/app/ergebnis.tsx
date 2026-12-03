/**
 * Ergebnisblock aller Module nach einem Muster:
 * Kriterien (Ist, Soll, Auslastung, Status) → Befunde → Daraus berechnet → Diagramme → Hinweise.
 */
import type { ReactNode } from 'react';
import { Befunde, type Befund } from './befund';
import { fmt, fmtS } from './format';
import { massgebendesKriterium, type Kriterium } from './kriterien';
import { Auslastung } from './ui';

/** Symbolschreibweise im Namen: p_eq → p<sub>eq</sub>, f_W·p_zul → f<sub>W</sub>·p<sub>zul</sub> */
function mitIndizes(text: string): ReactNode {
  const teile = text.split(/([A-Za-zστϑ]+_[A-Za-z0-9,]+)/);
  return teile.map((t, i) => {
    const m = /^([A-Za-zστϑ]+)_([A-Za-z0-9,]+)$/.exec(t);
    return m ? (
      <span key={i}>
        {m[1]}
        <sub>{m[2]}</sub>
      </span>
    ) : (
      t
    );
  });
}

function wert(k: Kriterium, x: number) {
  if (k.sicherheit) return fmtS(x);
  return `${fmt(x, k.digits ?? 2)}${k.einheit ? ` ${k.einheit}` : ''}`;
}

/** Tabelle der Nachweiskriterien; das maßgebende ist hervorgehoben */
export function KriterienTabelle({ kriterien }: { kriterien: Kriterium[] }) {
  if (!kriterien.length) return null;
  const m = massgebendesKriterium(kriterien);
  return (
    <div className="table-wrap">
      <table className="values kriterien">
        <thead>
          <tr>
            <th>Nachweis</th>
            <th className="num">vorhanden</th>
            <th />
            <th className="num">gefordert</th>
            <th className="num">Auslastung</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {kriterien.map((k) => (
            <tr key={k.name} className={k === m && kriterien.length > 1 ? 'massgebend' : undefined} title={k.quelle}>
              <th scope="row">
                {mitIndizes(k.name)}
                {k === m && kriterien.length > 1 && <span className="muted"> · maßgebend</span>}
              </th>
              {k.text !== undefined ? (
                <td colSpan={3}>{k.text}</td>
              ) : (
                <>
                  <td className="num">{wert(k, k.ist)}</td>
                  <td className="vergleich">{k.vergleich}</td>
                  <td className="num">{wert(k, k.soll)}</td>
                </>
              )}
              <td className="num">
                <Auslastung wert={k.auslastung} />
              </td>
              <td>
                <span className={k.ok ? (k.vorbehalt ? 'badge std' : 'badge ok') : 'badge fail'}>{k.ok ? (k.vorbehalt ? 'prüfen' : 'erfüllt') : 'nicht erfüllt'}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type Hinweis = { art: 'info' | 'warn'; text: ReactNode } | string;

/** Hinweise in einer Form (statt eigener Listen je Modul); ein Text ohne Art ist eine Information */
export function Hinweise({ liste }: { liste: Hinweis[] }) {
  const h = liste.map((x) => (typeof x === 'string' ? { art: 'info' as const, text: x } : x));
  if (!h.length) return null;
  return (
    <ul className="notes">
      {h.map((x, i) => (
        <li key={i} className={x.art}>
          {x.text}
        </li>
      ))}
    </ul>
  );
}

/** Ergebnisblock in fester Reihenfolge */
export function Ergebnis(props: { kriterien: Kriterium[]; befunde?: Befund[]; berechnet?: ReactNode; diagramme?: ReactNode; hinweise?: Hinweis[] }) {
  return (
    <div className="ergebnis">
      <KriterienTabelle kriterien={props.kriterien} />
      {props.befunde && <Befunde befunde={props.befunde} />}
      {props.berechnet}
      {props.diagramme}
      {props.hinweise && <Hinweise liste={props.hinweise} />}
    </div>
  );
}
