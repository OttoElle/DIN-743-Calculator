import { useState } from 'react';
import { Icon } from './Icons';
import { K1, type LoadType, type Notch } from '../core';
import { GroessenDiagramm, HaighDiagramm, KerbDiagramm, RauheitDiagramm } from './Diagrams';
import { Collapsible, Explain } from './help';
import { NotchSketch } from './Sketch';
import { fmt } from './format';
import { BEANSPRUCHUNG, KERBEN, VERLAEUFE, standardKerbe } from './labels';
import { belastungItems, DerivedBar, geometrieItems, oberflaecheItems } from './Derived';
import { berechne, entwurfsLasten, geoFehler, gestaltungKerbstellen, verknuepfteKerbstelle, mittelAmplitude, rauheitFuer, pruefeEingaben, werkstoff, wirksam, type LastEingabe, type Projekt, type Querschnitt } from './model';
import { ResultView } from './ResultView';
import { LastverlaufDiagramme } from './Lastverlauf';
import { Checkbox, NumberField, SelectField } from './ui';

export const SCHRITTE = ['Geometrie und Kerbe', 'Oberfläche', 'Belastung', 'Ergebnis'] as const;

/** Welche Schritte eines Querschnitts sind vollständig? */
export function schrittStatus(p: Projekt, q: Querschnitt): boolean[] {
  const geo = geoFehler(p, q) === undefined && pruefeEingaben(p, wirksam(p, q)) === undefined;
  const ofl = q.oberflaeche.Rz > 0;
  const { result, fehler } = berechne(p, q);
  const last = !!result && !fehler;
  const weiter = q.bestaetigt ? 3 : (q.fortschritt ?? -1);
  return [geo && weiter >= 0, ofl && weiter >= 1, last && weiter >= 2, !!q.bestaetigt && geo && ofl && last];
}

/** Eingabe eines Querschnitts in vier Schritten mit Schrittleiste links */
export function SectionWizard(props: {
  projekt: Projekt;
  querschnitt: Querschnitt;
  onChange: (q: Querschnitt) => void;
  onConfirm: () => void;
  naechster?: string;
}) {
  const { projekt: p, querschnitt: q } = props;
  const status = schrittStatus(p, q);
  const [schritt, setSchrittRaw] = useState(0);
  const setSchritt = (i: number) => {
    if (i > schritt && schritt > (q.fortschritt ?? -1)) props.onChange({ ...q, fortschritt: schritt });
    setSchrittRaw(i);
  };
  const set = (patch: Partial<Querschnitt>) => props.onChange({ ...q, ...patch });
  const { result, fehler } = berechne(p, q);
  const fertig = status.filter(Boolean).length;
  // wirksame Werte (Geometrie aus der Gestaltung, Lasten aus dem Entwurf) für die Anzeige
  const qw = wirksam(p, q);

  return (
    <div className="wizard">
      <nav className="stepper" aria-label="Schritte">
        <div className="progress" aria-label={`${fertig} von 4 Schritten erledigt`}>
          <div className="progress-bar" style={{ width: `${(fertig / 4) * 100}%` }} />
        </div>
        <div className="progress-text muted">{fertig} von 4 erledigt</div>
        <ol>
          {SCHRITTE.map((s, i) => (
            <li key={s}>
              <button className={[i === schritt ? 'active' : '', status[i] ? 'done' : ''].join(' ')} onClick={() => setSchritt(i)}>
                <span className="step-nr">{status[i] ? '✓' : i + 1}</span>
                <span>{s}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="wizard-body">
        {schritt === 0 && (
          <>
            <div className="field name-field">
              <label htmlFor={`qn-${q.id}`}>Bezeichnung des Querschnitts</label>
              <input
                id={`qn-${q.id}`}
                value={wirksam(p, q).name}
                onChange={(e) => props.onChange({ ...q, name: e.target.value, eigenerName: e.target.value.trim() !== '' })}
              />
            </div>
            <GeometrieSchritt p={p} q={q} qw={qw} set={set} />
          </>
        )}
        {schritt === 1 && <OberflaecheSchritt p={p} q={qw} set={set} />}
        {schritt === 2 && <BelastungSchritt p={p} q={qw} set={set} />}
        {schritt === 3 &&
          (result && !fehler ? (
            <>
              <ResultView result={result} art={p.art} />
              <Collapsible summary="Dauerfestigkeitsschaubild">
                <Explain title="So liest man das Schaubild">
                  Die Kurve zeigt, welche Spannungsamplitude das Bauteil bei einer bestimmten Mittelspannung dauerhaft erträgt. Je
                  weiter der rote Betriebspunkt unter der Kurve liegt, desto größer ist die Sicherheit. Bei großer Mittelspannung
                  begrenzt die Fließgrenze die Kurve.
                </Explain>
                <div className="chart-grid">
                  {(['b', 't', 'zd'] as LoadType[]).map((l) => (
                    <HaighDiagramm key={l} result={result} load={l} />
                  ))}
                </div>
              </Collapsible>
            </>
          ) : (
            <p className="muted">{fehler}</p>
          ))}

        <div className="step-nav">
          <button disabled={schritt === 0} onClick={() => setSchritt(schritt - 1)}>
            <Icon name="left" /> Zurück
          </button>
          {schritt < SCHRITTE.length - 1 ? (
            <button className="primary" onClick={() => setSchritt(schritt + 1)}>
              Weiter: {SCHRITTE[schritt + 1]} <Icon name="right" />
            </button>
          ) : (
            <button
              className="primary"
              disabled={!result || !!fehler}
              onClick={() => {
                props.onChange({ ...q, bestaetigt: true });
                props.onConfirm();
              }}
            >
              <Icon name="check" /> {props.naechster ? <>Bestätigen, weiter zu „{props.naechster}“</> : 'Querschnitt bestätigen'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

type SetQ = (patch: Partial<Querschnitt>) => void;

function festigkeiten(p: Projekt) {
  const w = werkstoff(p);
  return { sigmaBd: K1(p.deff, w.group, 'B') * w.sigmaB, sigmaSd: K1(p.deff, w.group, 'S') * w.sigmaS };
}

function GeometrieSchritt({ p, q, qw, set }: { p: Projekt; q: Querschnitt; qw: Querschnitt; set: SetQ }) {
  if (!p.gestaltung) return <GeometrieEigen p={p} q={q} set={set} />;
  const ks = gestaltungKerbstellen(p);
  const naechste = () => {
    if (!ks.length) return undefined;
    const x = q.x ?? 0;
    return ks.reduce((b, k) => (Math.abs(k.x - x) < Math.abs(b.x - x) ? k : b), ks[0]).id;
  };
  return (
    <>
      <SelectField
        label="Herkunft von Durchmesser und Kerbe"
        value={q.geoQuelle}
        options={[
          { value: 'gestaltung', label: 'aus der Gestaltung (Kerbstelle wählen)' },
          { value: 'eigen', label: 'eigene Werte' },
        ]}
        onChange={(geoQuelle) =>
          set(
            geoQuelle === 'eigen'
              ? { geoQuelle, d: qw.d, notch: qw.notch, x: qw.x }
              : { geoQuelle, kerbstelle: q.kerbstelle && ks.some((k) => k.id === q.kerbstelle) ? q.kerbstelle : naechste() },
          )
        }
        hint="Aus der Gestaltung: Durchmesser, Kerbform und Lage x kommen aus der gewählten Kerbstelle und ändern sich mit, wenn du die Gestaltung änderst. Eigene Werte: Eingabe von Hand, ausgehend von den zuletzt übernommenen Werten."
      />
      {q.geoQuelle === 'gestaltung' ? <GeometrieAusGestaltung p={p} q={q} qw={qw} set={set} /> : <GeometrieEigen p={p} q={q} set={set} />}
    </>
  );
}

function GeometrieAusGestaltung({ p, q, qw, set }: { p: Projekt; q: Querschnitt; qw: Querschnitt; set: SetQ }) {
  const ks = gestaltungKerbstellen(p);
  const k = verknuepfteKerbstelle(p, q);
  const n = qw.notch;
  return (
    <>
      <SelectField
        label="Kerbstelle"
        value={k?.id ?? ''}
        options={[...(k ? [] : [{ value: '', label: 'bitte wählen' }]), ...ks.map((x) => ({ value: x.id, label: `${x.name} (x = ${fmt(x.x, 1)} mm)` }))]}
        onChange={(kerbstelle) => kerbstelle && set({ kerbstelle })}
      />
      {!k ? (
        <p className="warn-box">{geoFehler(p, q)}</p>
      ) : (
        <>
          <h3>Abmessungen aus der Gestaltung</h3>
          <div className="geo-layout">
            <div className="source-box">
              <table>
                <tbody>
                  <tr><td>Kerbform</td><td>{KERBEN.find((x) => x.kind === n.kind)?.label}</td></tr>
                  <tr><td>Durchmesser d</td><td className="num">{fmt(qw.d)} mm</td></tr>
                  {'D' in n && <tr><td>großer Durchmesser D</td><td className="num">{fmt(n.D)} mm</td></tr>}
                  {'r' in n && <tr><td>Radius r</td><td className="num">{fmt(n.r)} mm</td></tr>}
                  {n.kind === 'rechtecknut' && <tr><td>Nutbreite m</td><td className="num">{fmt(n.m)} mm</td></tr>}
                  {n.kind === 'querbohrung' && <tr><td>Bohrungsdurchmesser d<sub>L</sub></td><td className="num">{fmt(n.dL)} mm</td></tr>}
                  {n.kind === 'passfeder' && <tr><td>Anzahl Passfedern</td><td className="num">{n.anzahl}</td></tr>}
                  <tr><td>Lage x</td><td className="num">{fmt(qw.x, 1)} mm</td></tr>
                  {(qw.di ?? 0) > 0 && <tr><td>Innendurchmesser d<sub>i</sub> (Bohrung)</td><td className="num">{fmt(qw.di)} mm</td></tr>}
                </tbody>
              </table>
              {k.bereich && (
                <p className="hint">
                  Die Kerbe reicht von x = {fmt(k.bereich[0], 1)} bis {fmt(k.bereich[1], 1)} mm. Nachgewiesen wird die Stelle mit dem größten
                  Biegemoment{p.entwurf ? '' : ' (ohne Entwurf: das rechte Ende)'}.
                </p>
              )}
              <p className="hint">Ändern kannst du die Maße in der Gestaltung.</p>
            </div>
            <NotchSketch notch={n} d={qw.d} />
          </div>
          {qw.d > 0 && (
            <Collapsible summary="Diagramme zu Kerbe und Größeneinfluss">
              <div className="chart-grid">
                <KerbDiagramm notch={n} d={qw.d} {...festigkeiten(p)} />
                <GroessenDiagramm d={qw.d} />
              </div>
            </Collapsible>
          )}
          <AbgeleitetGeo p={p} q={qw} />
        </>
      )}
    </>
  );
}

function GeometrieEigen({ p, q, set }: { p: Projekt; q: Querschnitt; set: SetQ }) {
  const n = q.notch;
  const info = KERBEN.find((k) => k.kind === n.kind)!;
  const setN = (patch: Partial<Notch>) => set({ notch: { ...n, ...patch } as Notch });
  const dLabel =
    n.kind === 'rundnut' || n.kind === 'rechtecknut' ? 'Kerbgrunddurchmesser d' : n.kind === 'freistich' ? 'Durchmesser im Freistichgrund d' : n.kind === 'keilwelle' ? 'Fußkreisdurchmesser d' : 'Durchmesser d';

  return (
    <>
      <h3>Kerbform</h3>
      <div className="kerb-grid" role="radiogroup" aria-label="Kerbform">
        {KERBEN.map((k) => (
          <button
            key={k.kind}
            role="radio"
            aria-checked={k.kind === n.kind}
            className={k.kind === n.kind ? 'kerb active' : 'kerb'}
            onClick={() => set({ notch: standardKerbe(k.kind, q.d, n) })}
          >
            {k.label}
          </button>
        ))}
      </div>
      <Explain title={`Zur Kerbform ${info.label}`}>
        {info.beschreibung} <span className="ref">{info.quelle}</span>
      </Explain>

      <h3>Abmessungen</h3>
      <div className="geo-layout">
      <div className="grid">
        <NumberField label={dLabel} unit="mm" value={q.d} min={0} onChange={(d) => set({ d })} hint="Durchmesser im Nachweisquerschnitt; auf ihn beziehen sich die Nennspannungen." />
        {'D' in n && <NumberField label="großer Durchmesser D" unit="mm" value={n.D} min={0} onChange={(D) => setN({ D })} hint={`Kerbtiefe t = (D − d)/2 = ${fmt((n.D - q.d) / 2)} mm`} />}
        {'r' in n && <NumberField label={n.kind === 'rechtecknut' ? 'Radius im Nutgrund r' : 'Kerbradius r'} unit="mm" value={n.r} min={0} onChange={(r) => setN({ r })} />}
        {n.kind === 'rechtecknut' && <NumberField label="Nutbreite m" unit="mm" value={n.m} min={0} onChange={(m) => setN({ m })} />}
        {n.kind === 'querbohrung' && <NumberField label={<>Bohrungsdurchmesser d<sub>L</sub></>} unit="mm" value={n.dL} min={0} onChange={(dL) => setN({ dL })} />}
        {n.kind === 'passfeder' && (
          <SelectField label="Anzahl Passfedern" value={n.anzahl} options={[{ value: 1, label: 'eine' }, { value: 2, label: 'zwei' }]} onChange={(anzahl) => setN({ anzahl })} />
        )}
        {n.kind === 'keilwelle' && (
          <SelectField
            label="Profil"
            value={n.profil}
            options={[
              { value: 'keilwelle', label: 'Keilwelle' },
              { value: 'kerbzahnwelle', label: 'Kerbzahnwelle' },
              { value: 'zahnwelle', label: 'Zahnwelle (Evolvente)' },
            ]}
            onChange={(profil) => setN({ profil })}
          />
        )}
        <NumberField label="Lage x auf der Welle (optional, ab linkem Wellenende)" unit="mm" value={q.x} onChange={(x) => set({ x })} />
      </div>
      <NotchSketch notch={n} d={q.d} />
      </div>
      {(n.kind === 'formzahl' || n.kind === 'kerbwirkungszahl') && <EigeneWerte q={q} set={set} />}
      {q.d > 0 && (
        <Collapsible summary="Diagramme zu Kerbe und Größeneinfluss">
          <div className="chart-grid">
            <KerbDiagramm notch={n} d={q.d} {...festigkeiten(p)} />
            <GroessenDiagramm d={q.d} />
          </div>
        </Collapsible>
      )}
      <AbgeleitetGeo p={p} q={q} />
    </>
  );
}

function EigeneWerte({ q, set }: { q: Querschnitt; set: SetQ }) {
  const n = q.notch;
  const loads: LoadType[] = ['zd', 'b', 't'];
  if (n.kind === 'formzahl') {
    return (
      <>
        <div className="grid three">
          {loads.map((l) => (
            <NumberField key={'a' + l} label={`α ${BEANSPRUCHUNG[l]}`} value={n.alpha[l]} min={1} onChange={(v) => set({ notch: { ...n, alpha: { ...n.alpha, [l]: v } } })} />
          ))}
          {loads.map((l) => (
            <NumberField key={'g' + l} label={`G′ ${BEANSPRUCHUNG[l]}`} unit="1/mm" value={n.G[l]} min={0} onChange={(v) => set({ notch: { ...n, G: { ...n.G, [l]: v } } })} />
          ))}
        </div>
        <Checkbox label="Umdrehungskerbe (umlaufend, für γF)" checked={n.umlaufend} onChange={(umlaufend) => set({ notch: { ...n, umlaufend } })} />
      </>
    );
  }
  if (n.kind === 'kerbwirkungszahl') {
    return (
      <>
        <div className="grid three">
          {loads.map((l) => (
            <NumberField key={l} label={`β ${BEANSPRUCHUNG[l]}`} value={n.beta[l]} min={1} onChange={(v) => set({ notch: { ...n, beta: { ...n.beta, [l]: v } } })} />
          ))}
        </div>
        <Checkbox label="Umdrehungskerbe (umlaufend, für γF)" checked={n.umlaufend} onChange={(umlaufend) => set({ notch: { ...n, umlaufend } })} />
      </>
    );
  }
  return null;
}

const RZ_TYPISCH = [
  { label: 'geschliffen', Rz: 3.2 },
  { label: 'feingedreht', Rz: 6.3 },
  { label: 'geschlichtet', Rz: 16 },
  { label: 'gedreht', Rz: 25 },
  { label: 'Walzhaut', Rz: 200 },
];

function OberflaecheSchritt({ p, q, set }: { p: Projekt; q: Querschnitt; set: SetQ }) {
  const exp = ['passfeder', 'pressverband', 'keilwelle'].includes(q.notch.kind);
  // Vorschlag aus der Art des Abschnitts, wenn der Querschnitt mit einer Kerbstelle der Gestaltung verknüpft ist
  const k = q.geoQuelle === 'gestaltung' && q.kerbstelle ? gestaltungKerbstellen(p).find((x) => x.id === q.kerbstelle) : undefined;
  const ab = p.gestaltung?.abschnitte ?? [];
  const vorschlag = k ? rauheitFuer(ab, k) : undefined;
  return (
    <>
      <h3>Oberflächenrauheit im Kerbgrund</h3>
      <div className="grid">
        <NumberField label={<>gemittelte Rautiefe R<sub>z</sub></>} unit="µm" value={q.oberflaeche.Rz} min={0} onChange={(Rz) => set({ oberflaeche: { Rz } })} />
      </div>
      <div className="chips">
        {RZ_TYPISCH.map((t) => (
          <button key={t.label} className={q.oberflaeche.Rz === t.Rz ? 'chip active' : 'chip'} onClick={() => set({ oberflaeche: { Rz: t.Rz } })}>
            {t.label} ({fmt(t.Rz)} µm)
          </button>
        ))}
      </div>
      {vorschlag !== undefined && (
        <p className="hint">
          Vorschlag aus der Art des Abschnitts: R<sub>z</sub> = {fmt(vorschlag)} µm
          {q.oberflaeche.Rz !== vorschlag && (
            <>
              {' '}
              <button className="link" onClick={() => set({ oberflaeche: { Rz: vorschlag } })}>übernehmen</button>
            </>
          )}
        </p>
      )}
      {exp && <p className="hint">Für diese Kerbform ist die Rauheit bereits in den Kerbwirkungszahlen enthalten (K<sub>F</sub> = 1, DIN 743-2, Abschnitt 7).</p>}
      <Explain title="Warum die Rauheit zählt">
        Raue Oberflächen wirken wie viele kleine Kerben und senken die Dauerfestigkeit. Der Einfluss wächst mit der Festigkeit des
        Werkstoffs. Oberflächenverfestigung und Randschicht werden für das ganze Bauteil in der Projektansicht festgelegt.
      </Explain>
      {!exp && (
        <Collapsible summary="Diagramm zum Rauheitsfaktor">
          <RauheitDiagramm Rz={q.oberflaeche.Rz} sigmaBd={festigkeiten(p).sigmaBd} />
        </Collapsible>
      )}
      <Abgeleitet p={p} q={q} build={oberflaecheItems} />
    </>
  );
}

function LastZeile(props: { titel: string; einheit: string; last: LastEingabe; onChange: (l: LastEingabe) => void; verlaeufe: typeof VERLAEUFE }) {
  const l = props.last;
  const hilfe = VERLAEUFE.find((v) => v.v === l.verlauf)?.hilfe;
  const { m, a } = mittelAmplitude(l);
  return (
    <div className="last">
      <h4>{props.titel}</h4>
      <div className="grid">
        <SelectField label="Verlauf" value={l.verlauf} options={props.verlaeufe.map((v) => ({ value: v.v, label: v.label }))} onChange={(verlauf) => props.onChange({ ...l, verlauf })} hint={hilfe} />
        {l.verlauf === 'allgemein' ? (
          <>
            <NumberField label="Mittelwert" unit={props.einheit} value={l.mittel} onChange={(mittel) => props.onChange({ ...l, mittel })} />
            <NumberField label="Amplitude" unit={props.einheit} value={l.amplitude} min={0} onChange={(amplitude) => props.onChange({ ...l, amplitude })} />
          </>
        ) : l.verlauf !== 'keine' ? (
          <NumberField label={l.verlauf === 'umlaufend' ? 'Moment' : 'Größtwert'} unit={props.einheit} value={l.wert} onChange={(wert) => props.onChange({ ...l, wert })} />
        ) : null}
      </div>
      {l.verlauf !== 'keine' && (
        <p className="hint">
          Mittelwert {fmt(m)} {props.einheit}, Amplitude {fmt(a)} {props.einheit}
        </p>
      )}
    </div>
  );
}

function BelastungSchritt({ p, q, set }: { p: Projekt; q: Querschnitt; set: SetQ }) {
  const setL = (k: keyof Querschnitt['lasten']) => (l: LastEingabe) => set({ lasten: { ...q.lasten, [k]: l } });
  const ohneUmlauf = VERLAEUFE.filter((v) => v.v !== 'umlaufend');
  return (
    <>
      <Explain title="Welche Lasten gesucht sind">
        Gesucht sind die Schnittgrößen im Querschnitt, also Biegemoment, Torsionsmoment und Längskraft an dieser Stelle der Welle.
        Bei einer drehenden Welle mit ruhender Querkraft (z. B. Zahnkraft) ist das Biegemoment eine Umlaufbiegung, also eine reine
        Wechselbelastung.
      </Explain>
      {p.entwurf && (
        <SelectField
          label="Herkunft der Lasten"
          value={q.lastQuelle}
          options={[
            { value: 'entwurf', label: 'aus dem Entwurf an der Stelle x' },
            { value: 'eigen', label: 'eigene Werte' },
          ]}
          onChange={(lastQuelle) =>
            // beim Wechsel auf eigene Werte die aktuellen Entwurfswerte als Startwerte übernehmen
            set(lastQuelle === 'eigen' ? { lastQuelle, lasten: wirksam(p, q).lasten, stossfaktor: wirksam(p, q).stossfaktor } : { lastQuelle })
          }
          hint="Aus dem Entwurf: Mb, Mt und F werden an der Lage x des Querschnitts abgelesen, mit KA multipliziert und ändern sich mit, wenn du den Entwurf änderst. Eigene Werte: Eingabe von Hand, ausgehend von den zuletzt übernommenen Werten."
        />
      )}
      {!p.entwurf && q.lastQuelle === 'entwurf' && (
        <p className="warn-box">Der Entwurf dieser Welle wurde gelöscht. Es gelten die zuletzt eingegebenen eigenen Werte.</p>
      )}
      {p.entwurf && q.lastQuelle === 'entwurf' ? (
        <EntwurfsLastenAnzeige p={p} q={q} />
      ) : (
        <>
          <LastZeile titel="Biegemoment Mb" einheit="Nm" last={q.lasten.Mb} onChange={setL('Mb')} verlaeufe={VERLAEUFE} />
          {p.art === 'welle' ? (
            <LastZeile titel="Torsionsmoment Mt" einheit="Nm" last={q.lasten.Mt} onChange={setL('Mt')} verlaeufe={ohneUmlauf} />
          ) : (
            <p className="hint">Achse: Torsion wird nicht berücksichtigt.</p>
          )}
          <LastZeile titel="Längskraft F (Druck negativ)" einheit="N" last={q.lasten.F} onChange={setL('F')} verlaeufe={ohneUmlauf} />
        </>
      )}

      <Collapsible summary="Zeitlicher Verlauf über eine Periode">
        <LastverlaufDiagramme p={p} q={q} />
      </Collapsible>

      <h3>Maximalbelastung und Beanspruchungsfall</h3>
      <div className="grid">
        {!(p.entwurf && q.lastQuelle === 'entwurf') && <NumberField
          label="Faktor für Maximalbelastung"
          value={q.stossfaktor}
          min={1}
          onChange={(stossfaktor) => set({ stossfaktor })}
          hint="Maximalwert = Faktor · (|Mittelwert| + Amplitude), z. B. Anfahr- oder Stoßfaktor. Er geht in den Nachweis gegen bleibende Verformung ein."
        />}
        <SelectField
          label="Beanspruchungsfall"
          value={q.lastfall}
          options={[
            { value: 2, label: 'Fall 2: Verhältnis Mittel-/Ausschlagspannung konstant' },
            { value: 1, label: 'Fall 1: Mittelspannung konstant' },
          ]}
          onChange={(lastfall) => set({ lastfall })}
          hint="Fall 2 gilt, wenn alle Lasten bei Überlast gemeinsam steigen, was bei Getriebewellen üblich ist. Im Zweifel ist Fall 2 bei nicht negativer Mittelspannung zulässig (DIN 743-1, 4.3)."
        />
      </div>
      <AbgeleitetLast p={p} q={q} />
    </>
  );
}

function EntwurfsLastenAnzeige({ p, q }: { p: Projekt; q: Querschnitt }) {
  const r = entwurfsLasten(p, q.x);
  if ('fehler' in r) return <p className="warn-box">{r.fehler}</p>;
  const e = p.entwurf!;
  const zeile = (titel: string, l: LastEingabe, einheit: string) => {
    const v = VERLAEUFE.find((x) => x.v === l.verlauf)?.label ?? l.verlauf;
    return (
      <tr>
        <td>{titel}</td>
        <td className="num">{l.verlauf === 'keine' ? '0' : fmt(l.wert, 1)} {einheit}</td>
        <td>{l.verlauf === 'keine' ? 'keine' : v}</td>
      </tr>
    );
  };
  return (
    <div className="source-box">
      <div>
        Aus dem Entwurf an x = {fmt(q.x)} mm, Nennwerte mal K<sub>A</sub> = {fmt(e.KA)}
        {' '}(M<sub>b</sub> = {fmt(r.schnitt.Mb, 1)} Nm, T = {fmt(Math.abs(r.schnitt.T), 1)} Nm, N = {fmt(r.schnitt.N, 0)} N):
      </div>
      <table>
        <tbody>
          {zeile('Biegemoment Mb', r.lasten.Mb, 'Nm')}
          {p.art === 'welle' && zeile('Torsionsmoment Mt', r.lasten.Mt, 'Nm')}
          {zeile('Längskraft F', r.lasten.F, 'N')}
          <tr>
            <td>Faktor Maximalbelastung</td>
            <td className="num">{fmt(r.stossfaktor)}</td>
            <td />
          </tr>
        </tbody>
      </table>
      <p className="hint">Liegt x genau an einer Last, gilt der ungünstigere Wert links oder rechts davon.</p>
    </div>
  );
}

function Abgeleitet({ p, q, build }: { p: Projekt; q: Querschnitt; build: typeof oberflaecheItems }) {
  const { result } = berechne(p, q);
  if (!result) return null;
  return <DerivedBar items={build(p, q, result)} />;
}

function AbgeleitetGeo({ p, q }: { p: Projekt; q: Querschnitt }) {
  return <Abgeleitet p={p} q={q} build={geometrieItems} />;
}

function AbgeleitetLast({ p, q }: { p: Projekt; q: Querschnitt }) {
  return <Abgeleitet p={p} q={q} build={(pp, _q, r) => belastungItems(pp, r)} />;
}
