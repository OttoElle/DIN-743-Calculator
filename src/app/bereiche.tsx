import { Children, Fragment, isValidElement, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Icon } from './Icons';

/**
 * Einklappbare Bereiche innerhalb eines Moduls, überall gleich: Ein <Kopf> beginnt einen Bereich, alles bis zum nächsten
 * <Kopf> gehört dazu. Eingeklappt zeigt der Kopf rechts eine Kurzinfo. Der Zustand gilt je Browser.
 */
export function Kopf(props: { titel?: ReactNode; info?: ReactNode; id?: string; /** beendet den Bereich davor, ohne einen neuen zu beginnen */ ende?: boolean }) {
  // Platzhalter; gezeichnet wird der Kopf von <Bereiche>
  void props;
  return null;
}

const KEY = 'shaftcheck-zu';
function ladeZu(): Set<string> {
  if (fluechtig) return new Set(fluechtig);
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
const EVENT = 'shaftcheck-zu';
let fluechtig: Set<string> | undefined;
function speichereZu(zu: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...zu]));
  } catch {
    /* ohne Speicher bleibt der Zustand nur bis zum Neuladen */
    fluechtig = zu;
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Fragmente auflösen, damit auch bedingt eingeblendete Köpfe gefunden werden */
function flach(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  for (const c of Children.toArray(children)) {
    if (isValidElement(c) && c.type === Fragment) out.push(...flach((c as ReactElement<{ children?: ReactNode }>).props.children));
    else out.push(c);
  }
  return out;
}

/** Eingeklappt-Zustand eines Listenelements oder Bereichs (je Browser gespeichert) */
export function useEingeklappt(key: string): [boolean, () => void] {
  const [zu, setZu] = useState(() => ladeZu().has(key));
  // folgt „Alle einklappen“ und anderen Karten mit demselben Schlüssel
  useEffect(() => {
    const neu = () => setZu(ladeZu().has(key));
    window.addEventListener(EVENT, neu);
    return () => window.removeEventListener(EVENT, neu);
  }, [key]);
  return [
    zu,
    () => {
      const alle = ladeZu();
      if (zu) alle.delete(key);
      else alle.add(key);
      speichereZu(alle);
      setZu(!zu);
    },
  ];
}

/** „Alle einklappen“ bzw. „Alle aufklappen“ über einer Liste von Karten, gleich in allen Modulen */
export function AlleKlappen({ keys }: { keys: string[] }) {
  const [, neu] = useState(0);
  useEffect(() => {
    const f = () => neu((x) => x + 1);
    window.addEventListener(EVENT, f);
    return () => window.removeEventListener(EVENT, f);
  }, []);
  if (keys.length < 2) return null;
  const zu = ladeZu();
  const alleZu = keys.every((k) => zu.has(k));
  return (
    <button
      type="button"
      className="link alle-klappen"
      onClick={() => {
        const s = ladeZu();
        for (const k of keys) {
          if (alleZu) s.delete(k);
          else s.add(k);
        }
        speichereZu(s);
      }}
    >
      <Icon name={alleZu ? 'down' : 'up'} /> {alleZu ? 'Alle aufklappen' : 'Alle einklappen'}
    </button>
  );
}

export function Bereiche({ schluessel, children }: { schluessel: string; children: ReactNode }) {
  const [zu, setZu] = useState(ladeZu);
  const teile = flach(children);
  const gruppen: { kopf?: ReactElement<{ titel?: ReactNode; info?: ReactNode; id?: string }>; inhalt: ReactNode[] }[] = [{ inhalt: [] }];
  for (const t of teile) {
    if (isValidElement(t) && t.type === Kopf) {
      const kopf = t as ReactElement<{ titel: ReactNode; info?: ReactNode; id?: string; ende?: boolean }>;
      gruppen.push(kopf.props.ende ? { inhalt: [] } : { kopf, inhalt: [] });
    } else gruppen[gruppen.length - 1].inhalt.push(t);
  }
  return (
    <>
      {gruppen.map((g, i) => {
        if (!g.kopf) return <Fragment key={i}>{g.inhalt}</Fragment>;
        const { titel, info, id } = g.kopf.props;
        const k = `${schluessel}:${id ?? (typeof titel === 'string' ? titel : i)}`;
        const offen = !zu.has(k);
        const umschalten = () => {
          const neu = new Set(zu);
          if (offen) neu.add(k);
          else neu.delete(k);
          setZu(neu);
          speichereZu(neu);
        };
        return (
          <section key={k} className={offen ? 'bereich offen' : 'bereich'}>
            <h3 className="bereich-kopf">
              <button type="button" aria-expanded={offen} onClick={umschalten}>
                <Icon name="right" />
                <span className="bereich-titel">{titel}</span>
                {info && <span className="bereich-info">{info}</span>}
              </button>
            </h3>
            {offen && <div className="bereich-inhalt">{g.inhalt}</div>}
          </section>
        );
      })}
    </>
  );
}
