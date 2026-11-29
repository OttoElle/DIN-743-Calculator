import { useEffect, useRef, useState } from 'react';
import { HelpProvider, HelpToggle } from './app/help';
import { importiere, laden, neuesProjekt, speichern, type Projekt } from './app/model';
import { ProjectView } from './app/ProjectView';
import { Report } from './app/Report';
import { SectionEditor } from './app/SectionEditor';

/** Navigation über den URL-Hash: #/p/<projekt> bzw. #/p/<projekt>/q/<querschnitt> */
function useRoute(): [{ pid?: string; qid?: string; bericht?: boolean }, (pid?: string, qid?: string) => void] {
  const parse = () => {
    const m = window.location.hash.match(/^#\/p\/([^/]+)(?:\/q\/([^/]+)|\/(bericht))?/);
    return { pid: m?.[1], qid: m?.[2], bericht: m?.[3] === 'bericht' };
  };
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (pid?: string, qid?: string) => {
    window.location.hash = pid ? `#/p/${pid}${qid ? `/q/${qid}` : ''}` : '#/';
  };
  return [route, go];
}

export default function App() {
  return (
    <HelpProvider>
      <AppInner />
    </HelpProvider>
  );
}

function AppInner() {
  const [projekte, setProjekte] = useState<Projekt[]>(laden);
  const [route, go] = useRoute();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fehler, setFehler] = useState<string>();

  useEffect(() => speichern(projekte), [projekte]);

  const projekt = projekte.find((p) => p.id === route.pid);
  const querschnitt = projekt?.querschnitte.find((q) => q.id === route.qid);

  const update = (p: Projekt) =>
    setProjekte((list) => list.map((x) => (x.id === p.id ? { ...p, geaendert: new Date().toISOString() } : x)));
  const neu = () => {
    const p = neuesProjekt(`Welle ${projekte.length + 1}`);
    setProjekte([...projekte, p]);
    go(p.id);
  };
  const onImport = async (file: File) => {
    try {
      const p = importiere(await file.text());
      setProjekte((list) => [...list, p]);
      setFehler(undefined);
      go(p.id);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="layout">
      <header className="topbar no-print">
        <a className="brand" href="#/">
          DIN-743-Rechner
        </a>
        <nav className="crumbs" aria-label="Pfad">
          {projekt && (
            <>
              <span>/</span>
              <a href={`#/p/${projekt.id}`}>{projekt.name}</a>
            </>
          )}
          {querschnitt && (
            <>
              <span>/</span>
              <span>{querschnitt.name}</span>
            </>
          )}
          {projekt && route.bericht && (
            <>
              <span>/</span>
              <span>Bericht</span>
            </>
          )}
        </nav>
        <HelpToggle />
      </header>

      <main className="content">
        {projekt && route.bericht ? (
          <Report projekt={projekt} onChange={update} />
        ) : projekt && querschnitt ? (
          <SectionEditor
            key={querschnitt.id}
            projekt={projekt}
            querschnitt={querschnitt}
            onChange={(q) => update({ ...projekt, querschnitte: projekt.querschnitte.map((x) => (x.id === q.id ? q : x)) })}
          />
        ) : projekt ? (
          <ProjectView
            projekt={projekt}
            onChange={update}
            onOpen={(qid) => go(projekt.id, qid)}
            onDelete={() => {
              setProjekte(projekte.filter((p) => p !== projekt));
              go();
            }}
          />
        ) : (
          <div className="home">
            <section className="intro">
              <h1>Festigkeitsnachweis für Wellen und Achsen</h1>
              <p>
                Der Rechner führt nach DIN 743-1 bis -3 durch den Nachweis gegen Dauerbruch und bleibende Verformung. Lege eine
                Welle an, wähle den Werkstoff und erfasse anschließend alle kritischen Querschnitte.
              </p>
              <div className="actions">
                <button className="primary" onClick={neu}>
                  + Neue Welle
                </button>
                <button onClick={() => fileRef.current?.click()}>Projektdatei öffnen</button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImport(f);
                    e.target.value = '';
                  }}
                />
              </div>
              {fehler && <p className="error">{fehler}</p>}
            </section>
            {projekte.length > 0 && (
              <section className="card">
                <h2>Deine Projekte</h2>
                <ul className="project-list">
                  {[...projekte]
                    .sort((a, b) => b.geaendert.localeCompare(a.geaendert))
                    .map((p) => (
                      <li key={p.id}>
                        <a href={`#/p/${p.id}`}>{p.name}</a>
                        <span className="muted">
                          {p.querschnitte.length} Querschnitt{p.querschnitte.length === 1 ? '' : 'e'} · geändert{' '}
                          {new Date(p.geaendert).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}
                        </span>
                      </li>
                    ))}
                </ul>
                <p className="hint">Projekte werden nur in diesem Browser gespeichert. Mit „Exportieren“ kannst du sie sichern oder weitergeben.</p>
              </section>
            )}
          </div>
        )}
      </main>
      <footer className="footer no-print">
        Berechnung nach DIN 743-1:2012-12, DIN 743-2:2012-12 und DIN 743-3:2024-07. Ohne Gewähr; die Ergebnisse ersetzen keine
        fachkundige Prüfung.
      </footer>
    </div>
  );
}
