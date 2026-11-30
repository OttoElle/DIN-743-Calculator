import { useState, type ReactNode } from 'react';

/**
 * Erklärungen: Hinweistexte liegen hinter kleinen ⓘ-Symbolen, Diagramme sind anfangs aufgeklappt.
 */

/** ⓘ-Symbol, das einen Hinweis aufklappt */
export function InfoButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button type="button" className={open ? 'info-btn open' : 'info-btn'} aria-expanded={open} aria-label="Erklärung anzeigen" title="Erklärung" onClick={onClick}>
      i
    </button>
  );
}

/** Erklärtext hinter einem ⓘ */
export function Explain({ title, children }: { title?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="explain-compact">
      <InfoButton open={open} onClick={() => setOpen(!open)} />
      {title && <span className="muted"> {title}</span>}
      {open && <div className="explain">{children}</div>}
    </div>
  );
}

/** Aufklappbarer Bereich (z. B. Diagramme), anfangs offen */
export function Collapsible({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="collapsible" open>
      <summary>{summary}</summary>
      <div className="collapsible-body">{children}</div>
    </details>
  );
}
