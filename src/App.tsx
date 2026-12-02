import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './app/Icons';
import { Logo } from './app/Logo';
import { Explain } from './app/help';
import { Geltungsbereich } from './app/Geltungsbereich';
import { importiere, laden, neuesProjekt, pflegeStandard, speichern, type Projekt } from './app/model';
import { NachweisSeite, WelleSeite } from './app/ProjectView';
import { EntwurfSeite } from './app/EntwurfView';
import { GestaltungSeite } from './app/GestaltungView';
import { href, MODULE, ModulAktionen, ModulKopf, modulTitel, ProjektListe, WellenSeite, type Modul } from './app/Module';
import { Report } from './app/Report';
import { LagerSeite } from './app/LagerView';
import { VerbindungenSeite } from './app/VerbindungenView';
import { beispielWelle } from './app/beispiel';

type Route = { pid?: string; modul?: Modul; qid?: string; bericht?: boolean };

/** Navigation über den URL-Hash: #/p/<welle>[/<modul>[/<querschnitt>]] bzw. #/p/<welle>/bericht */
function useRoute(): [Route, (pid?: string) => void] {
  const parse = (): Route => {
    const m = window.location.hash.match(/^#\/p\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?/);
    if (!m) return {};
    const [, pid, teil, rest] = m;
    if (teil === 'bericht') return { pid, bericht: true };
    if (teil === 'q') return { pid, modul: 'nachweis', qid: rest };
    if (teil && MODULE.some((x) => x.key === teil)) return { pid, modul: teil as Modul, qid: rest };
    return { pid };
  };
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (pid?: string) => {
    window.location.hash = pid ? href(pid) : '#/';
  };
  return [route, go];
}

export default function App() {
  const [projekte, setProjekte] = useState<Projekt[]>(laden);
  const [route, go] = useRoute();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fehler, setFehler] = useState<string>();

  useEffect(() => speichern(projekte), [projekte]);

  const projekt = projekte.find((p) => p.id === route.pid);

  const update = (p: Projekt) =>
    setProjekte((list) => list.map((x) => (x.id === p.id ? { ...pflegeStandard(x, p), geaendert: new Date().toISOString() } : x)));
  const neu = () => {
    const p = neuesProjekt(`Welle ${projekte.length + 1}`);
    setProjekte([...projekte, p]);
    window.location.hash = href(p.id, 'welle');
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
      <header className={projekt ? 'topbar no-print' : 'topbar gross no-print'}>
        <a className="brand" href="#/">
          <Logo hoehe={projekt ? 28 : 50} />
          <span className="brand-sub">{projekt ? 'Wellen und Achsen' : 'Entwurf, Gestaltung und Festigkeitsnachweis von Wellen und Achsen mit Lagern und Welle-Nabe-Verbindungen'}</span>
        </a>
        {projekt && <nav className="crumbs" aria-label="Pfad">
          <span>/</span>
          <a href="#/">Wellen</a>
          <span>/</span>
          <a href={href(projekt.id)}>{projekt.name || 'Unbenannt'}</a>
          {(route.modul || route.bericht) && (
            <>
              <span>/</span>
              <a href={href(projekt.id, route.bericht ? 'bericht' : route.modul)}>{route.bericht ? 'Bericht' : modulTitel(route.modul!)}</a>
            </>
          )}
        </nav>}
      </header>

      <main className="content">
        {projekt && route.bericht ? (
          <Report projekt={projekt} onChange={update} />
        ) : projekt && route.modul ? (
          <ModulInhalt key={projekt.id + route.modul + (route.qid ?? '')} p={projekt} modul={route.modul} qid={route.qid} onChange={update} />
        ) : projekt ? (
          <WellenSeite
            p={projekt}
            set={(patch) => update({ ...projekt, ...patch })}
            onDelete={() => {
              setProjekte(projekte.filter((p) => p !== projekt));
              go();
            }}
          />
        ) : (
          <div className="home">
            <section className="intro">
              <div className="actions">
                <button className="primary" onClick={neu}>
                  <Icon name="plus" /> Neue Welle
                </button>
                <button
                  onClick={() => {
                    const p = beispielWelle();
                    setProjekte([...projekte, p]);
                    window.location.hash = href(p.id);
                  }}
                  title="Ritzelwelle, in der jedes Modul ausgefüllt ist, zum Ausprobieren"
                >
                  <Icon name="welle" /> Beispiel laden
                </button>
                <button onClick={() => fileRef.current?.click()}>
                  <Icon name="import" /> Datei importieren
                </button>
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
              <ol className="schritte" aria-label="So funktioniert es">
                <li><span className="nr">1</span> Welle anlegen: Werkstoff und Sicherheit</li>
                <li>
                  <span className="nr">2</span> Module nach Bedarf anlegen
                  <span className="icons" aria-hidden>
                    {MODULE.filter((m) => m.optional).map((m) => <Icon key={m.key} name={m.icon} size={15} />)}
                  </span>
                </li>
                <li><span className="nr">3</span> Querschnitte nachweisen, Bericht drucken</li>
              </ol>
              <Geltungsbereich />
            </section>
            {projekte.length > 0 && (
              <>
                <h2 className="liste-titel">Wellen</h2>
                <ProjektListe projekte={projekte} onChange={update} onDelete={(p) => setProjekte((list) => list.filter((x) => x.id !== p.id))} />
                <Explain title="Wo die Daten liegen">
                  Wellen werden nur in diesem Browser gespeichert. Mit „Exportieren“ kannst du sie als Datei sichern oder weitergeben.
                </Explain>
              </>
            )}
          </div>
        )}
      </main>
      <footer className="footer no-print">
        Berechnung nach DIN 743-1 bis -4, DIN ISO 281, DIN ISO 76, DIN 6892, DIN 7190-1 und Roloff/Matek. Ohne Gewähr; die Ergebnisse ersetzen keine
        fachkundige Prüfung.
      </footer>
    </div>
  );
}

/** Inhalt einer Modulseite: Kopf mit Pfad zurück zur Welle, darunter nur dieses Modul */
function ModulInhalt({ p, modul, qid, onChange }: { p: Projekt; modul: Modul; qid?: string; onChange: (p: Projekt) => void }) {
  const set = (patch: Partial<Projekt>) => onChange({ ...p, ...patch });
  const fehlt = (modul === 'entwurf' && !p.entwurf) || (modul === 'gestaltung' && !p.gestaltung) || (modul === 'lager' && !p.lagerung) || (modul === 'verbindungen' && !p.verbindungen);
  // Stand beim Öffnen, für „Verwerfen“
  const [start] = useState(p);
  const [runde, setRunde] = useState(0);
  const ohneZeit = (x: Projekt) => JSON.stringify({ ...x, geaendert: '' });
  const geaendert = useMemo(() => ohneZeit(p) !== ohneZeit(start), [p, start]);
  const aktionen = (
    <ModulAktionen
      p={p}
      geaendert={geaendert}
      onVerwerfen={() => {
        onChange(start);
        setRunde((r) => r + 1);
      }}
    />
  );
  return (
    <div className="project" key={runde}>
      <ModulKopf p={p} m={modul}>{aktionen}</ModulKopf>
      {fehlt ? (
        <p className="hint">Dieses Modul ist für die Welle nicht angelegt. <a href={href(p.id)}>Zur Welle</a></p>
      ) : modul === 'welle' ? (
        <WelleSeite p={p} set={set} />
      ) : modul === 'entwurf' ? (
        <EntwurfSeite p={p} set={set} />
      ) : modul === 'gestaltung' ? (
        <GestaltungSeite
          p={p}
          set={set}
          onQuerschnittAnlegen={(qs) => {
            set({ querschnitte: [...p.querschnitte, ...qs] });
            window.location.hash = href(p.id, 'nachweis', qs[0].id);
          }}
          onQuerschnittOeffnen={(id) => {
            window.location.hash = href(p.id, 'nachweis', id);
          }}
        />
      ) : modul === 'lager' ? (
        <LagerSeite p={p} set={set} />
      ) : modul === 'verbindungen' ? (
        <VerbindungenSeite p={p} set={set} />
      ) : (
        <NachweisSeite projekt={p} onChange={onChange} initialOffen={qid} />
      )}
      <div className="modul-fuss actions">{aktionen}</div>
    </div>
  );
}
