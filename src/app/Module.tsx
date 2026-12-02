/**
 * Ordnerstruktur der App: Projektübersicht → Welle mit ihren Modulen → Modul in Bearbeitung.
 * Hier liegen die Übersichtskarten der Module und die Projektliste.
 */
import { useState, type ReactNode } from 'react';
import { kontur } from '../core';
import { entwurfKennwerte, istDynamisch, lagerMax, ZEIT_LABEL } from './EntwurfView';
import { fmt, fmtS } from './format';
import { gestaltungAnlegen, gestaltungLoeschen } from './GestaltungView';
import { Icon, type IconName } from './Icons';
import { kerbLabel } from './labels';
import {
  berechne,
  ermuedung,
  exportiere,
  gestaltungKerbstellen,
  loeseEntwurf,
  entwurfAnlegen,
  werkstoff,
  querschnittListe,
  type Projekt,
} from './model';
import { Badge } from './ui';
import { BAUART_NAME } from '../core';
import { lagerErgebnis, lagerungAnlegen } from './lagerModel';
import { ART_NAME, rechneVerbindung, verbindungen, verbindungenAnlegen, verbindungenStatus } from './passfederModel';
import { SymErm } from './BetriebView';
import { WellenUmriss } from './WellenUmriss';

export type Modul = 'welle' | 'entwurf' | 'gestaltung' | 'nachweis' | 'lager' | 'verbindungen';

export const MODULE: { key: Modul; titel: string; icon: IconName; optional?: boolean; zweck?: string }[] = [
  { key: 'welle', titel: 'Grunddaten', icon: 'welle' },
  { key: 'entwurf', titel: 'Entwurf', icon: 'entwurf', optional: true, zweck: 'Lager und Lasten eintragen, Schnittgrößen und Mindestdurchmesser d′ erhalten' },
  { key: 'lager', titel: 'Lagerung', icon: 'lager', optional: true, zweck: 'Lebensdauer und statische Sicherheit der Wälzlager' },
  { key: 'verbindungen', titel: 'Welle-Nabe-Verbindungen', icon: 'verbindung', optional: true, zweck: 'Passfeder, Pressverband oder Profilwelle auslegen' },
  { key: 'gestaltung', titel: 'Gestaltung', icon: 'gestaltung', optional: true, zweck: 'Wellenkontur festlegen; die Kerbstellen für den Nachweis entstehen daraus' },
  { key: 'nachweis', titel: 'Nachweis', icon: 'nachweis' },
];

export const modulTitel = (m: Modul) => MODULE.find((x) => x.key === m)!.titel;

export function href(pid: string, modul?: Modul | 'bericht', qid?: string) {
  return `#/p/${pid}${modul ? `/${modul}` : ''}${qid ? `/${qid}` : ''}`;
}

function angelegt(p: Projekt, m: Modul) {
  return m === 'entwurf' ? !!p.entwurf : m === 'gestaltung' ? !!p.gestaltung : m === 'lager' ? !!p.lagerung : m === 'verbindungen' ? !!p.verbindungen : true;
}

/** Ergebnis aller Querschnitte: kleinste Sicherheiten und Gesamtstatus */
function nachweisStatus(p: Projekt) {
  let SD = Infinity;
  let SF = Infinity;
  let offen = 0;
  let ok = true;
  for (const q of p.querschnitte) {
    const { result, fehler } = berechne(p, q);
    if (!result || fehler || !q.bestaetigt) offen++;
    if (result && !fehler) {
      SD = Math.min(SD, ermuedung(result).S);
      SF = Math.min(SF, result.SF);
      ok = ok && result.ok;
    }
  }
  return { SD, SF, offen, ok, n: p.querschnitte.length };
}

/** Kurzinfo eines Moduls für die Kopfzeile */
function modulMeta(p: Projekt, m: Modul): ReactNode {
  if (m === 'welle') {
    const w = werkstoff(p);
    return (
      <>
        {w.name} · d<sub>eff</sub> {fmt(p.deff)} mm{p.di > 0 && <> · d<sub>i</sub> {fmt(p.di)} mm</>} · S<sub>min</sub> {fmtS(p.Smin)}
      </>
    );
  }
  if (m === 'entwurf') {
    const e = p.entwurf;
    if (!e) return 'nicht angelegt';
    const { ergebnis, fehler } = loeseEntwurf(e);
    if (!ergebnis) return fehler;
    const kw = entwurfKennwerte(p, e, ergebnis);
    return (
      <>
        {e.lasten.length} Lasten · M<sub>b,max</sub> {fmt(Math.abs(kw.Mb.v), 1)} Nm · d′<sub>max</sub> {fmt(kw.d.v, 1)} mm
      </>
    );
  }
  if (m === 'gestaltung') {
    const g = p.gestaltung;
    if (!g) return 'nicht angelegt';
    const l = g.abschnitte.reduce((s, a) => s + a.l, 0);
    return (
      <>
        {g.abschnitte.length} Abschnitte · L {fmt(l, 1)} mm · {gestaltungKerbstellen(p).length} Kerbstellen
      </>
    );
  }
  if (m === 'lager') {
    const l = p.lagerung;
    if (!l) return 'nicht angelegt';
    const r = lagerErgebnis(p);
    const name = (k: 'A' | 'B') => l[k].bezeichnung || BAUART_NAME[l[k].bauart];
    if (!r || r.fehler) return `${name('A')} · ${name('B')} · unvollständig`;
    return (
      <>
        {name('A')} · {name('B')} · min L<sub>h</sub> {fmt(Math.min(r.A.Lh, r.B.Lh), 0)} h · min S<sub>0</sub> {fmtS(Math.min(r.A.statisch.S0, r.B.statisch.S0))}
      </>
    );
  }
  if (m === 'verbindungen') {
    if (!p.verbindungen) return 'nicht angelegt';
    const s = verbindungenStatus(p);
    if (!s.n) return 'keine Verbindung';
    return (
      <>
        {s.n} Verbindung{s.n === 1 ? '' : 'en'}
        {Number.isFinite(s.Smin) && <> · max. Auslastung {fmt(100 / s.Smin, 0)} %</>}
      </>
    );
  }
  const s = nachweisStatus(p);
  if (!s.n) return 'keine Querschnitte';
  return (
    <>
      {s.n} Querschnitt{s.n === 1 ? '' : 'e'}
      {Number.isFinite(s.SD) && (
        <>
          {' '}· min <SymErm teil4={!!p.betrieb && p.betrieb.art !== 'dauer'} /> {fmtS(s.SD)} · min S<sub>F</sub> {fmtS(s.SF)}
        </>
      )}
    </>
  );
}

function LagerBadge({ p }: { p: Projekt }) {
  const r = lagerErgebnis(p);
  if (!r) return null;
  if (r.fehler) return <span className="badge open">offen</span>;
  return <Badge ok={r.ok}>{r.ok ? 'erfüllt' : 'nicht erfüllt'}</Badge>;
}

function VerbindungenBadge({ p }: { p: Projekt }) {
  if (!p.verbindungen) return null;
  const s = verbindungenStatus(p);
  if (!s.n) return null;
  if (s.offen) return <span className="badge open">{s.offen} offen</span>;
  return <Badge ok={s.ok}>{s.ok ? 'erfüllt' : 'nicht erfüllt'}</Badge>;
}

function NachweisBadge({ p }: { p: Projekt }) {
  const s = nachweisStatus(p);
  if (!s.n) return null;
  if (s.offen) return <span className="badge open">{s.offen} offen</span>;
  return <Badge ok={s.ok}>{s.ok ? 'erfüllt' : 'nicht erfüllt'}</Badge>;
}

/** Ausführlichere Übersicht eines Moduls im aufgeklappten Zustand */
function modulDetails(p: Projekt, m: Modul): [ReactNode, ReactNode][] {
  if (m === 'welle') {
    const w = werkstoff(p);
    return [
      ['Bauteil', <>{p.art === 'welle' ? 'Welle' : 'Achse'}{p.di > 0 && <>, hohl d<sub>i</sub> = {fmt(p.di)} mm</>}</>],
      ['Werkstoff', <>{w.name}, σ<sub>B</sub> {fmt(w.sigmaB)} / σ<sub>S</sub> {fmt(w.sigmaS)} N/mm²</>],
      [<>d<sub>eff</sub></>, `${fmt(p.deff)} mm${p.deffQuelle === 'gestaltung' && p.gestaltung ? ' (aus Gestaltung)' : ''}`],
      ['Oberfläche', <>K<sub>V</sub> = {fmt(p.KV)}{p.hardLayer ? ', harte Randschicht' : ''}</>],
      [<>S<sub>min</sub></>, fmtS(p.Smin)],
    ];
  }
  if (m === 'entwurf') {
    const e = p.entwurf!;
    const { ergebnis } = loeseEntwurf(e);
    const rows: [ReactNode, ReactNode][] = [
      ['Lager', `A bei ${fmt(e.xA)} mm, B bei ${fmt(e.xB)} mm, Festlager ${e.festlager}`],
      ['Lasten', e.lasten.length ? e.lasten.map((l) => `${l.name} (x = ${fmt(l.x)}, ${ZEIT_LABEL[l.zeit ?? 'statisch'].split(' ')[0]})`).join(', ') : 'keine'],
      ['Faktoren', <>K<sub>A</sub> = {fmt(e.KA)}, S für d′ = {fmt(e.SD)}{e.umlaufend ? ', Umlaufbiegung' : ''}</>],
    ];
    if (ergebnis) {
      const A = lagerMax(ergebnis, 'A');
      const B = lagerMax(ergebnis, 'B');
      const lage = (n: 1 | 2) => (istDynamisch(e) ? ` (Lage ${n})` : '');
      rows.push(['Lagerkräfte', <>F<sub>A</sub> = {fmt(A.radial, 0)} N{lage(A.lage)}, F<sub>B</sub> = {fmt(B.radial, 0)} N{lage(B.lage)}, axial {fmt(Math.max(Math.abs(A.axial), Math.abs(B.axial)), 0)} N</>]);
    }
    return rows;
  }
  if (m === 'gestaltung') {
    const g = p.gestaltung!;
    const b = g.bohrungen;
    return [
      ['Kontur', kontur(g.abschnitte).map(({ abschnitt: a }) => `Ø${fmt(a.d)}×${fmt(a.l)}`).join(' · ') || 'leer'],
      ['Bohrungen', [b?.links && 'von links', b?.rechts && 'von rechts'].filter(Boolean).join(', ') || 'keine'],
      ['Kerbstellen', gestaltungKerbstellen(p).map((k, i) => `K${i + 1} ${kerbLabel(k.notch.kind)}`).join(', ') || 'keine'],
    ];
  }
  if (m === 'lager') {
    const l = p.lagerung!;
    const r = lagerErgebnis(p);
    return (['A', 'B'] as const).map((k) => [
      `Lager ${k}`,
      <>
        {BAUART_NAME[l[k].bauart]}
        {l[k].bezeichnung && ` ${l[k].bezeichnung}`}, d = {fmt(l[k].d)} mm
        {r && !r.fehler ? (
          <>
            {' '}· L<sub>{r[k].leben?.Lnmh !== undefined ? 'nmh' : '10h'}</sub> {fmt(r[k].Lh, 0)} h · S<sub>0</sub> {fmtS(r[k].statisch.S0)}
          </>
        ) : (
          ' · unvollständig'
        )}
      </>,
    ]);
  }
  if (m === 'verbindungen') {
    return verbindungen(p).map(({ v, el }) => {
      const r = rechneVerbindung(p, v, el);
      return [v.name, <>{ART_NAME[v.art]}, d = {fmt(el?.d ?? v.d)} mm, l = {fmt(el?.l ?? v.l)} mm{r.auslastung !== undefined ? <> · Auslastung {fmt(100 * r.auslastung, 0)} %</> : ' · unvollständig'}</>];
    });
  }
  return querschnittListe(p).map(({ q, w: qw, kennung }) => {
    const { result, fehler } = berechne(p, q);
    return [
      `${kennung} · ${qw.name}`,
      <>
        {kerbLabel(qw.notch.kind)}, d = {fmt(qw.d)} mm
        {result && !fehler ? (
          <>
            {' '}· <SymErm teil4={!!result.teil4} /> {fmtS(ermuedung(result).S)} · S<sub>F</sub> {fmtS(result.SF)}
          </>
        ) : (
          ' · unvollständig'
        )}
      </>,
    ];
  });
}

/** Übersichtskarte eines Moduls auf der Wellenseite */
function ModulKarte({ p, m, set }: { p: Projekt; m: (typeof MODULE)[number]; set: (patch: Partial<Projekt>) => void }) {
  const [offen, setOffen] = useState(false);
  const da = angelegt(p, m.key);
  const anlegen = (patch: Partial<Projekt>) => {
    set(patch);
    window.location.hash = href(p.id, m.key);
  };
  return (
    <section className={['card fold modul', offen && da ? 'open' : '', da ? '' : 'leer'].filter(Boolean).join(' ')}>
      <div className="fold-head-row">
        <button className="fold-head" aria-expanded={offen} disabled={!da} onClick={() => setOffen(!offen)}>
          <span className="chevron" aria-hidden>▸</span>
          <span className="modul-icon"><Icon name={m.icon} size={18} /></span>
          <span className="fold-title">{m.titel}</span>
          <span className="fold-meta">{da ? modulMeta(p, m.key) : m.zweck}</span>
        </button>
        <div className="qs-status">
          {m.key === 'nachweis' && <NachweisBadge p={p} />}
          {m.key === 'lager' && <LagerBadge p={p} />}
          {m.key === 'verbindungen' && <VerbindungenBadge p={p} />}
          {da ? (
            <a className="button" href={href(p.id, m.key)}>
              <Icon name="oeffnen" /> Öffnen
            </a>
          ) : m.key === 'lager' ? (
            <button onClick={() => anlegen(lagerungAnlegen(p))} title={p.entwurf ? 'Lagerkräfte aus dem Entwurf, Bohrungen aus den Lagersitzen' : undefined}>
              <Icon name="plus" /> Anlegen
            </button>
          ) : m.key === 'verbindungen' ? (
            <button onClick={() => anlegen(verbindungenAnlegen())} title="Verbindungen an den Lasten des Entwurfs oder aus der Gestaltung">
              <Icon name="plus" /> Anlegen
            </button>
          ) : m.key === 'entwurf' ? (
            <button onClick={() => anlegen(entwurfAnlegen(p))}>
              <Icon name="plus" /> Anlegen
            </button>
          ) : (
            <>
              <button onClick={() => anlegen(gestaltungAnlegen(p, true))}>
                <Icon name="plus" /> Leer beginnen
              </button>
              {p.entwurf && (
                <button onClick={() => anlegen(gestaltungAnlegen(p, false))} title="Abschnitte aus Lagern, Lasten und d′ vorschlagen">
                  <Icon name="plus" /> Vorschlag aus Entwurf
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {offen && da && (
        <div className="fold-body">
          <dl className="overview">
            {modulDetails(p, m.key).map(([k, v], i) => (
              <div key={i}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {m.optional && (
            <div className="fold-actions">
              <button
                className="danger"
                onClick={() => {
                  if (!window.confirm(m.key === 'lager' ? 'Lager löschen?' : m.key === 'verbindungen' ? 'Welle-Nabe-Verbindungen löschen?' : `${m.titel} löschen? Verknüpfte Querschnitte behalten ihre zuletzt übernommenen Werte.`)) return;
                  set(m.key === 'entwurf' ? { entwurf: undefined } : m.key === 'lager' ? { lagerung: undefined } : m.key === 'verbindungen' ? { verbindungen: undefined } : gestaltungLoeschen(p));
                  setOffen(false);
                }}
              >
                <Icon name="trash" /> {m.titel} löschen
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Wellenseite: Kopf mit Aktionen und die Karten der Module */
export function WellenSeite({ p, set, onDelete }: { p: Projekt; set: (patch: Partial<Projekt>) => void; onDelete: () => void }) {
  return (
    <div className="project">
      <div className="project-head">
        <h1>{p.name || 'Unbenannt'}</h1>
        <div className="actions">
          <a className="button primary" href={href(p.id, 'bericht')}>
            <Icon name="report" /> Bericht
          </a>
          <button onClick={() => exportiere(p)} title="Als Datei speichern">
            <Icon name="export" /> Exportieren
          </button>
          <button className="danger" onClick={() => window.confirm(`„${p.name}“ löschen?`) && onDelete()} title="Welle löschen">
            <Icon name="trash" />
          </button>
        </div>
      </div>
      <WellenUmriss p={p} href={href(p.id, 'gestaltung')} />
      {MODULE.map((m) => (
        <ModulKarte key={m.key} p={p} m={m} set={set} />
      ))}
    </div>
  );
}

/** Kopf einer Modulseite */
export function ModulKopf({ p, m, children }: { p: Projekt; m: Modul; children?: ReactNode }) {
  const info = MODULE.find((x) => x.key === m)!;
  return (
    <div className="project-head">
      <h1 className="modul-titel">
        <Icon name={info.icon} size={22} /> {info.titel}
        <span className="muted modul-welle">{p.name}</span>
      </h1>
      <div className="actions">{children}</div>
    </div>
  );
}

/** Fertig und Verwerfen: Eingaben werden sofort gespeichert, „Verwerfen“ stellt den Stand beim Öffnen wieder her */
export function ModulAktionen({ p, geaendert, onVerwerfen }: { p: Projekt; geaendert: boolean; onVerwerfen: () => void }) {
  return (
    <>
      <button
        disabled={!geaendert}
        title="Alle Änderungen seit dem Öffnen dieser Seite zurücknehmen"
        onClick={() => {
          if (window.confirm('Alle Änderungen seit dem Öffnen dieser Seite verwerfen?')) onVerwerfen();
        }}
      >
        <Icon name="verwerfen" /> Verwerfen
      </button>
      <a className="button primary" href={href(p.id)} title="Änderungen sind gespeichert, zurück zur Welle">
        <Icon name="check" /> Fertig
      </a>
    </>
  );
}

/** Projektübersicht: alle Wellen als aufklappbare Zeilen */
export function ProjektListe(props: {
  projekte: Projekt[];
  onChange: (p: Projekt) => void;
  onDelete: (p: Projekt) => void;
}) {
  const [offen, setOffen] = useState<string>();
  const [umbenennen, setUmbenennen] = useState<string>();
  const sortiert = [...props.projekte].sort((a, b) => b.geaendert.localeCompare(a.geaendert));
  return (
    <>
      {sortiert.map((p) => {
        const auf = offen === p.id;
        return (
          <section key={p.id} className={auf ? 'card fold open modul' : 'card fold modul'}>
            <div className="fold-head-row">
              {umbenennen === p.id ? (
                <form
                  className="fold-head umbenennen"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setUmbenennen(undefined);
                  }}
                >
                  <span className="modul-icon"><Icon name="welle" size={18} /></span>
                  <input autoFocus aria-label="Name" value={p.name} onChange={(e) => props.onChange({ ...p, name: e.target.value })} onBlur={() => setUmbenennen(undefined)} />
                </form>
              ) : (
                <button className="fold-head" aria-expanded={auf} onClick={() => setOffen(auf ? undefined : p.id)}>
                  <span className="chevron" aria-hidden>▸</span>
                  <span className="modul-icon"><Icon name="welle" size={18} /></span>
                  <span className="fold-title">{p.name || 'Unbenannt'}</span>
                  <span className="fold-meta">
                    {MODULE.filter((m) => angelegt(p, m.key)).map((m) => m.titel).join(' · ')} · geändert{' '}
                    {new Date(p.geaendert).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </button>
              )}
              <div className="qs-status">
                <NachweisBadge p={p} />
                <a className="button primary" href={href(p.id)}>
                  <Icon name="oeffnen" /> Öffnen
                </a>
              </div>
            </div>
            {auf && (
              <div className="fold-body">
                <dl className="overview">
                  {MODULE.map((m) => (
                    <div key={m.key}>
                      <dt>
                        <a href={angelegt(p, m.key) ? href(p.id, m.key) : href(p.id)} className="modul-link">
                          <Icon name={m.icon} /> {m.titel}
                        </a>
                      </dt>
                      <dd>{modulMeta(p, m.key)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="fold-actions">
                  <button onClick={() => setUmbenennen(p.id)}>
                    <Icon name="edit" /> Umbenennen
                  </button>
                  <button onClick={() => exportiere(p)}>
                    <Icon name="export" /> Exportieren
                  </button>
                  <button className="danger" onClick={() => window.confirm(`„${p.name}“ löschen?`) && props.onDelete(p)}>
                    <Icon name="trash" /> Löschen
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
