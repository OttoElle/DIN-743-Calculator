import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/**
 * Erklärmodus: "ausführlich" zeigt Hinweistexte direkt unter den Feldern und klappt Diagramme auf,
 * "kompakt" blendet sie hinter ⓘ-Symbole und zugeklappte Bereiche.
 */
interface HelpState {
  ausfuehrlich: boolean;
  setAusfuehrlich: (v: boolean) => void;
}

const HelpContext = createContext<HelpState>({ ausfuehrlich: true, setAusfuehrlich: () => {} });
const KEY = 'din743-erklaerungen';

export function HelpProvider({ children }: { children: ReactNode }) {
  const [ausfuehrlich, setAusfuehrlich] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== 'kompakt';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, ausfuehrlich ? 'ausfuehrlich' : 'kompakt');
    } catch {
      /* ignorieren */
    }
  }, [ausfuehrlich]);
  return <HelpContext.Provider value={{ ausfuehrlich, setAusfuehrlich }}>{children}</HelpContext.Provider>;
}

export const useHelp = () => useContext(HelpContext);

export function HelpToggle() {
  const { ausfuehrlich, setAusfuehrlich } = useHelp();
  return (
    <div className="help-toggle" role="group" aria-label="Erklärungen">
      <span className="muted">Erklärungen</span>
      <button className={ausfuehrlich ? 'active' : undefined} aria-pressed={ausfuehrlich} onClick={() => setAusfuehrlich(true)}>
        ausführlich
      </button>
      <button className={!ausfuehrlich ? 'active' : undefined} aria-pressed={!ausfuehrlich} onClick={() => setAusfuehrlich(false)}>
        kompakt
      </button>
    </div>
  );
}

/** ⓘ-Symbol, das im kompakten Modus einen Hinweis aufklappt */
export function InfoButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button type="button" className={open ? 'info-btn open' : 'info-btn'} aria-expanded={open} aria-label="Erklärung anzeigen" title="Erklärung" onClick={onClick}>
      i
    </button>
  );
}

/** Erklärtext: im ausführlichen Modus sichtbar, im kompakten Modus hinter einem ⓘ */
export function Explain({ title, children }: { title?: ReactNode; children: ReactNode }) {
  const { ausfuehrlich } = useHelp();
  const [open, setOpen] = useState(false);
  if (ausfuehrlich) return <div className="explain">{children}</div>;
  return (
    <div className="explain-compact">
      <InfoButton open={open} onClick={() => setOpen(!open)} />
      {title && <span className="muted"> {title}</span>}
      {open && <div className="explain">{children}</div>}
    </div>
  );
}

/** Aufklappbarer Bereich (z. B. Diagramm); im ausführlichen Modus anfangs offen */
export function Collapsible({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  const { ausfuehrlich } = useHelp();
  return (
    <details className="collapsible" open={ausfuehrlich || undefined} key={String(ausfuehrlich)}>
      <summary>{summary}</summary>
      <div className="collapsible-body">{children}</div>
    </details>
  );
}
