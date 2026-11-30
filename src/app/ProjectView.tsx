import { useState } from 'react';
import { Icon } from './Icons';
import { K1, MATERIALS, MATERIAL_GROUP_LABELS, type MaterialGroup } from '../core';
import { K1Diagramm } from './Diagrams';
import { DerivedBar, werkstoffItems } from './Derived';
import { EntwurfKarte } from './EntwurfView';
import { GestaltungKarte } from './GestaltungView';
import { KV_TABELLE } from './tabellen';
import { fmt, fmtS } from './format';
import { Collapsible, Explain } from './help';
import { kerbLabel, VERLAEUFE } from './labels';
import { berechne, exportiere, mittelAmplitude, neuerQuerschnitt, uid, werkstoff, wirksam, type Projekt, type Querschnitt } from './model';
import { SCHRITTE, SectionWizard, schrittStatus } from './SectionEditor';
import { Badge, Checkbox, NumberField, SelectField } from './ui';

const GRUPPEN = Object.keys(MATERIAL_GROUP_LABELS) as MaterialGroup[];

type Ansicht = 'zu' | 'uebersicht' | 'bearbeiten';

export function ProjectView(props: {
  projekt: Projekt;
  onChange: (p: Projekt) => void;
  onDelete: () => void;
  initialOffen?: string;
}) {
  const p = props.projekt;
  const set = (patch: Partial<Projekt>) => props.onChange({ ...p, ...patch });
  const w = werkstoff(p);
  const [welleOffen, setWelleOffen] = useState(p.querschnitte.length === 0);
  const [ansicht, setAnsicht] = useState<Record<string, Ansicht>>(() => {
    const init: Record<string, Ansicht> = {};
    if (props.initialOffen) init[props.initialOffen] = 'bearbeiten';
    return init;
  });
  const zeige = (id: string, a: Ansicht, exklusiv = false) =>
    setAnsicht((s) => {
      const next: Record<string, Ansicht> = exklusiv ? {} : { ...s };
      next[id] = a;
      return next;
    });

  const addQuerschnitt = () => {
    const last = p.querschnitte[p.querschnitte.length - 1];
    const q = { ...neuerQuerschnitt(p.querschnitte.length + 1, last?.d ?? 40), ...(p.entwurf ? { lastQuelle: 'entwurf' as const } : {}) };
    set({ querschnitte: [...p.querschnitte, q] });
    setWelleOffen(false);
    zeige(q.id, 'bearbeiten', true);
    scrollZu(q.id);
  };
  const updateQ = (q: Querschnitt) => set({ querschnitte: p.querschnitte.map((x) => (x.id === q.id ? q : x)) });
  const duplicate = (q: Querschnitt) => {
    const copy = { ...structuredClone(q), id: uid(), name: `${q.name} (Kopie)`, bestaetigt: false };
    const i = p.querschnitte.indexOf(q);
    set({ querschnitte: [...p.querschnitte.slice(0, i + 1), copy, ...p.querschnitte.slice(i + 1)] });
    zeige(copy.id, 'bearbeiten', true);
    scrollZu(copy.id);
  };
  const remove = (q: Querschnitt) => {
    if (window.confirm(`„${q.name}“ löschen?`)) set({ querschnitte: p.querschnitte.filter((x) => x !== q) });
  };
  const move = (q: Querschnitt, dir: -1 | 1) => {
    const list = [...p.querschnitte];
    const i = list.indexOf(q);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ querschnitte: list });
  };

  return (
    <div className="project">
      <div className="project-head">
        <h1>{p.name || 'Unbenannt'}</h1>
        <div className="actions">
          <a className="button primary" href={`#/p/${p.id}/bericht`}>
            <Icon name="report" /> Bericht / PDF
          </a>
          <button onClick={() => exportiere(p)} title="Projekt als Datei speichern">
            <Icon name="export" /> Exportieren
          </button>
          <button className="danger" onClick={() => window.confirm(`Projekt „${p.name}“ löschen?`) && props.onDelete()}>
            <Icon name="trash" /> Löschen
          </button>
        </div>
      </div>

      <section className={welleOffen ? 'card fold open' : 'card fold'}>
        <button className="fold-head" aria-expanded={welleOffen} onClick={() => setWelleOffen(!welleOffen)}>
          <span className="chevron" aria-hidden>▸</span>
          <span className="fold-title">{p.art === 'welle' ? 'Welle' : 'Achse'}: allgemeine Daten</span>
          {!welleOffen && (
            <span className="fold-meta">
              {w.name} · σ<sub>B</sub> {fmt(w.sigmaB)} / σ<sub>S</sub> {fmt(w.sigmaS)} N/mm² · d<sub>eff</sub> {fmt(p.deff)} mm
              {p.di > 0 && <> · d<sub>i</sub> {fmt(p.di)} mm</>}
              {p.KV !== 1 && <> · K<sub>V</sub> {fmt(p.KV)}</>}
              {p.hardLayer && <> · harte Randschicht</>} · S<sub>min</sub> {fmtS(p.Smin)}
            </span>
          )}
        </button>
        {welleOffen && (
          <div className="fold-body">
            <h3>Bauteil</h3>
            <div className="grid">
              <div className="field">
                <label htmlFor="pname">Bezeichnung</label>
                <input id="pname" value={p.name} onChange={(e) => set({ name: e.target.value })} />
              </div>
          <SelectField
            label="Art"
            value={p.art}
            options={[
              { value: 'welle', label: 'Welle (Biegung und Torsion)' },
              { value: 'achse', label: 'Achse (keine Torsion)' },
            ]}
            onChange={(art) => set({ art })}
          />
          <NumberField
            label={<>Innendurchmesser d<sub>i</sub></>}
            unit="mm"
            value={p.di}
            min={0}
            onChange={(di) => set({ di })}
            hint="0 für Vollwelle."
          />
          <NumberField
            label="Mindestsicherheit Smin"
            value={p.Smin}
            min={1}
            onChange={(Smin) => set({ Smin })}
            hint="Die Norm fordert mindestens 1,2. Höhere Werte sind zu vereinbaren."
          />
        </div>
            <h3>Werkstoff und Wärmebehandlung</h3>
        <div className="grid">
          <div className="field">
            <label htmlFor="wst">Werkstoff</label>
            <select id="wst" value={p.werkstoffName} onChange={(e) => set({ werkstoffName: e.target.value })}>
              {GRUPPEN.map((g) => (
                <optgroup key={g} label={MATERIAL_GROUP_LABELS[g]}>
                  {MATERIALS.filter((m) => m.group === g).map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value="eigener">Eigener Werkstoff …</option>
            </select>
            <p className="hint">
              σ<sub>B</sub> = {fmt(w.sigmaB)} N/mm², σ<sub>S</sub> = {fmt(w.sigmaS)} N/mm² für den Bezugsdurchmesser
              (DIN 743-3, Anhang A).
            </p>
          </div>
          <NumberField
            label={<>Wärmebehandlungsdurchmesser d<sub>eff</sub></>}
            unit="mm"
            value={p.deff}
            min={0}
            onChange={(deff) => set({ deff, deffQuelle: 'eigen' })}
            hint={
              <>
                {p.deffQuelle === 'gestaltung' && <>Aus der Gestaltung übernommen (größter Durchmesser). Eine Eingabe hier hebt die Verknüpfung auf. </>}
                Ohne genauere Kenntnis der größte Durchmesser der Welle. Ergibt K<sub>1</sub> = {fmt(K1(p.deff, w.group, 'B'))}{' '}
                (σ<sub>B</sub>) und {fmt(K1(p.deff, w.group, 'S'))} (σ<sub>S</sub>).
              </>
            }
          />
        </div>
        <Collapsible summary="Diagramm zum technologischen Größeneinfluss">
          <Explain title="Warum K₁ die Festigkeit mindert">
            Große Querschnitte lassen sich beim Vergüten oder Härten weniger gut durchhärten. Die Festigkeitswerte aus DIN 743-3
            gelten für den Bezugsdurchmesser und werden deshalb mit K<sub>1</sub> abgemindert.
          </Explain>
          <K1Diagramm deff={p.deff} group={w.group} />
        </Collapsible>
        {p.werkstoffName === 'eigener' && (
          <div className="grid sub">
            <div className="field">
              <label htmlFor="ewn">Name</label>
              <input id="ewn" value={p.eigenerWerkstoff.name} onChange={(e) => set({ eigenerWerkstoff: { ...p.eigenerWerkstoff, name: e.target.value } })} />
            </div>
            <SelectField
              label="Werkstoffgruppe"
              value={p.eigenerWerkstoff.group}
              options={GRUPPEN.map((g) => ({ value: g, label: MATERIAL_GROUP_LABELS[g] }))}
              onChange={(group) => set({ eigenerWerkstoff: { ...p.eigenerWerkstoff, group } })}
              hint="Bestimmt die Gleichung für K1(deff)."
            />
            <NumberField label={<>Zugfestigkeit σ<sub>B</sub>(d<sub>B</sub>)</>} unit="N/mm²" value={p.eigenerWerkstoff.sigmaB} min={0} onChange={(sigmaB) => set({ eigenerWerkstoff: { ...p.eigenerWerkstoff, sigmaB } })} />
            <NumberField label={<>Streckgrenze σ<sub>S</sub>(d<sub>B</sub>)</>} unit="N/mm²" value={p.eigenerWerkstoff.sigmaS} min={0} onChange={(sigmaS) => set({ eigenerWerkstoff: { ...p.eigenerWerkstoff, sigmaS } })} />
          </div>
        )}
        <div className="grid">
          <NumberField
            label={<>Oberflächenverfestigung K<sub>V</sub></>}
            value={p.KV}
            min={1}
            onChange={(KV) => set({ KV })}
            tabelle={KV_TABELLE}
            hint="1 ohne Verfestigung. Richtwerte für Nitrieren, Einsatzhärten, Rollen usw. in DIN 743-2, Tabelle 4."
          />
          <div className="field">
            <span className="label">Randschicht</span>
            <Checkbox label="harte Randschicht (einsatzgehärtet, nitriert, induktiv-/flammgehärtet)" checked={p.hardLayer} onChange={(hardLayer) => set({ hardLayer })} />
            {p.hardLayer && (
              <NumberField
                label={<>Randschichtfestigkeit σ<sub>B,Rand</sub></>}
                unit="N/mm²"
                value={p.sigmaBRand}
                min={0}
                onChange={(sigmaBRand) => set({ sigmaBRand })}
                hint="Für den Anrissnachweis. Bei 700…800 HV etwa 2300 N/mm², nitriert ≥ 1700 N/mm² (DIN 743-1, 5.3)."
              />
            )}
          </div>
        </div>
            <DerivedBar items={werkstoffItems(w, p.deff)} />
            <div className="fold-actions">
              <button className="primary" onClick={() => {
                setWelleOffen(false);
                if (p.querschnitte.length === 0) addQuerschnitt();
              }}>
                <Icon name="check" /> {p.querschnitte.length === 0 ? 'Übernehmen und ersten Querschnitt anlegen' : 'Übernehmen'}
              </button>
            </div>
          </div>
        )}
      </section>

      <EntwurfKarte p={p} set={set} />
      <GestaltungKarte
        p={p}
        set={set}
        onQuerschnittAnlegen={(q) => {
          set({ querschnitte: [...p.querschnitte, q] });
          zeige(q.id, 'bearbeiten', true);
          scrollZu(q.id);
        }}
        onQuerschnittOeffnen={(id) => {
          zeige(id, 'bearbeiten', true);
          scrollZu(id);
        }}
      />

      {p.querschnitte.length > 0 && (
        <Explain title="Welche Querschnitte nachzuweisen sind">
          Nachzuweisen sind alle Stellen, an denen Kerbe und Belastung zusammentreffen: Absätze an Lager- und Zahnradsitzen,
          Passfedernuten, Sicherungsringnuten und Stellen mit großem Biegemoment.
        </Explain>
      )}

      {p.querschnitte.map((q, i) => (
        <QuerschnittKarte
          key={q.id}
          nr={i + 1}
          p={p}
          q={q}
          ansicht={ansicht[q.id] ?? 'zu'}
          setAnsicht={(a) => zeige(q.id, a, a === 'bearbeiten')}
          onChange={updateQ}
          onConfirm={() => {
            zeige(q.id, 'zu');
            scrollZu(q.id);
          }}
          onDuplicate={() => duplicate(q)}
          onRemove={() => remove(q)}
          onMove={(dir) => move(q, dir)}
          first={i === 0}
          last={i === p.querschnitte.length - 1}
        />
      ))}

      <button className="add-card" onClick={addQuerschnitt}>
        <Icon name="plus" /> {p.querschnitte.length === 0 ? 'Ersten Querschnitt hinzufügen' : 'Weiteren Querschnitt hinzufügen'}
      </button>
    </div>
  );
}

function scrollZu(id: string) {
  setTimeout(() => document.getElementById(`qs-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
}

function QuerschnittKarte(props: {
  nr: number;
  p: Projekt;
  q: Querschnitt;
  ansicht: Ansicht;
  setAnsicht: (a: Ansicht) => void;
  onChange: (q: Querschnitt) => void;
  onConfirm: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  first: boolean;
  last: boolean;
}) {
  const { p, q, ansicht } = props;
  const { result, fehler } = berechne(p, q);
  const status = schrittStatus(p, q);
  const fertig = status.filter(Boolean).length;
  const offen = ansicht !== 'zu';

  return (
    <section id={`qs-${q.id}`} className={`card fold qs ${ansicht}`}>
      <div className="fold-head-row">
        <button className="fold-head" aria-expanded={offen} onClick={() => props.setAnsicht(offen ? 'zu' : 'uebersicht')}>
          <span className="chevron" aria-hidden>▸</span>
          <span className="qs-nr">{props.nr}.</span>
          <span className="fold-title">{q.name}</span>
          <span className="fold-meta">
            {kerbLabel(wirksam(p, q).notch.kind)}, d = {fmt(wirksam(p, q).d)} mm{q.geoQuelle === 'gestaltung' && p.gestaltung ? ' · aus Gestaltung' : ''}
          </span>
        </button>
        <div className="qs-status">
          {result && !fehler ? (
            <>
              <span className="s-val">S<sub>D</sub> {fmtS(result.SD)}</span>
              <span className="s-val">S<sub>F</sub> {fmtS(result.SF)}</span>
              {q.bestaetigt ? <Badge ok={result.ok}>{result.ok ? 'erfüllt' : 'nicht erfüllt'}</Badge> : <span className="badge open">in Bearbeitung</span>}
            </>
          ) : (
            <span className="badge open">{fertig} von 4 Schritten</span>
          )}
        </div>
      </div>

      {ansicht === 'uebersicht' && (
        <div className="fold-body">
          <Uebersicht p={p} q={q} />
          <div className="fold-actions">
            <button className="primary" onClick={() => props.setAnsicht('bearbeiten')}>
              <Icon name="edit" /> Schritte anzeigen und bearbeiten
            </button>
            <button onClick={() => props.onMove(-1)} disabled={props.first} title="Nach oben verschieben"><Icon name="up" /> Nach oben</button>
            <button onClick={() => props.onMove(1)} disabled={props.last} title="Nach unten verschieben"><Icon name="down" /> Nach unten</button>
            <button onClick={props.onDuplicate}><Icon name="copy" /> Kopieren</button>
            <button className="danger" onClick={props.onRemove}><Icon name="trash" /> Löschen</button>
          </div>
        </div>
      )}
      {ansicht === 'bearbeiten' && (
        <div className="fold-body">
          <SectionWizard projekt={p} querschnitt={q} onChange={props.onChange} onConfirm={props.onConfirm} />
        </div>
      )}
    </section>
  );
}

function Uebersicht({ p, q: qEingabe }: { p: Projekt; q: Querschnitt }) {
  const q = wirksam(p, qEingabe);
  const n = q.notch;
  const { result, fehler } = berechne(p, q);
  const masse: string[] = [`d = ${fmt(q.d)} mm`];
  if ('D' in n) masse.push(`D = ${fmt(n.D)} mm`);
  if ('r' in n) masse.push(`r = ${fmt(n.r)} mm`);
  if (n.kind === 'rechtecknut') masse.push(`m = ${fmt(n.m)} mm`);
  if (n.kind === 'querbohrung') masse.push(`dL = ${fmt(n.dL)} mm`);
  if (n.kind === 'passfeder') masse.push(`${n.anzahl} Passfeder${n.anzahl === 2 ? 'n' : ''}`);
  const lasten = (['Mb', 'Mt', 'F'] as const)
    .filter((k) => (k !== 'Mt' || p.art === 'welle') && q.lasten[k].verlauf !== 'keine')
    .map((k) => {
      const { m, a } = mittelAmplitude(q.lasten[k]);
      const v = VERLAEUFE.find((x) => x.v === q.lasten[k].verlauf)?.label;
      const unit = k === 'F' ? 'N' : 'Nm';
      return `${k === 'Mb' ? 'Mb' : k === 'Mt' ? 'Mt' : 'F'}: ${fmt(m, 1)} ± ${fmt(a, 1)} ${unit} (${v})`;
    });
  const items: [string, string][] = [
    [SCHRITTE[0], `${kerbLabel(n.kind)}; ${masse.join(', ')}`],
    [SCHRITTE[1], `Rz = ${fmt(q.oberflaeche.Rz)} µm`],
    [SCHRITTE[2], (q.lastQuelle === 'entwurf' && p.entwurf ? 'aus Entwurf: ' : '') + (lasten.length ? `${lasten.join('; ')}; Fall ${q.lastfall}${q.stossfaktor !== 1 ? `, Faktor Maximalbelastung ${fmt(q.stossfaktor)}` : ''}` : 'keine Lasten')],
    [
      SCHRITTE[3],
      result && !fehler
        ? `SD = ${fmtS(result.SD)}, SF = ${fmtS(result.SF)}${result.SA !== undefined ? `, SA = ${fmtS(result.SA)}` : ''} (Smin = ${fmtS(result.Smin)})`
        : (fehler ?? ''),
    ],
  ];
  return (
    <dl className="overview">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
