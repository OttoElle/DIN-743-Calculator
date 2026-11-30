import { useEffect, useRef, useState, type ReactNode } from 'react';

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

/** Auf/zu-Zustand eines ⓘ: schließt sich, sobald außerhalb des Bereichs (ref) geklickt wird */
export function useInfo<T extends HTMLElement = HTMLDivElement>() {
  const [open, setOpen] = useState(false);
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const zu = (ev: PointerEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', zu);
    return () => document.removeEventListener('pointerdown', zu);
  }, [open]);
  return { open, toggle: () => setOpen((o) => !o), ref };
}

/** Erklärtext hinter einem ⓘ */
export function Explain({ title, children }: { title?: ReactNode; children: ReactNode }) {
  const { open, toggle, ref } = useInfo();
  return (
    <div className="explain-compact" ref={ref}>
      <InfoButton open={open} onClick={toggle} />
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
