import type { ReactNode } from 'react';

/**
 * Einheitliche Erklärung eines nicht erfüllten Nachweises, in allen Modulen gleich aufgebaut:
 * was nicht reicht (Ist gegen Soll), woran es liegt (die maßgebenden Einflüsse mit ihren Werten, wichtigster zuerst)
 * und was hilft (konkrete Änderungen, wirksamste zuerst, möglichst mit dem Wert, der reichen würde).
 */
export interface Befund {
  /** Nachweis, um den es geht, z. B. „Lebensdauer Lager B“ */
  titel: ReactNode;
  /** Ist gegen Soll, z. B. „L_nmh = 1 412 h, gefordert 20 000 h“ */
  vergleich: ReactNode;
  /** Woran es liegt */
  ursachen: ReactNode[];
  /** Was hilft */
  hilfen: ReactNode[];
}

/** Kasten mit allen nicht erfüllten Nachweisen eines Moduls; ohne Befunde wird nichts angezeigt */
export function Befunde({ befunde }: { befunde: Befund[] }) {
  if (!befunde.length) return null;
  return (
    <div className="befunde">
      {befunde.map((b, i) => (
        <section key={i} className="befund">
          <div className="befund-kopf">
            <span className="befund-titel">{b.titel}</span> <span className="befund-vergleich">{b.vergleich}</span>
          </div>
          {b.ursachen.length > 0 && (
            <div className="befund-teil">
              <div className="befund-label">Woran es liegt</div>
              <ul>
                {b.ursachen.map((u, j) => (
                  <li key={j}>{u}</li>
                ))}
              </ul>
            </div>
          )}
          {b.hilfen.length > 0 && (
            <div className="befund-teil">
              <div className="befund-label">Was hilft</div>
              <ul>
                {b.hilfen.map((h, j) => (
                  <li key={j}>{h}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
