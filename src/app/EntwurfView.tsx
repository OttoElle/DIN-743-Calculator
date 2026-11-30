/**
 * Entwurf einer Welle: Lager und äußere Lasten, Schnittgrößenverläufe und Richtdurchmesser.
 */
import { useState, type ReactNode } from 'react';
import { verlaufsPunkte, zahnkraefte, type Balkenergebnis, type Schnittgroessen } from '../core';
import { AchsTitel, FARBEN, platziere, randpunkt, ticks, type Rect } from './Chart';
import { fmt } from './format';
import { Explain } from './help';
import { Icon } from './Icons';
import {
  alpha0An,
  entwurfBereich,
  loeseEntwurf,
  neuerEntwurf,
  richtdurchmesser,
  sigmaZulEntwurf,
  uid,
  wirksam,
  ZEITANTEILE,
  type Entwurf,
  type EntwurfLast,
  type EntwurfLoesung,
  type Projekt,
  type Zeitverlauf,
} from './model';
import { KA_TABELLE } from './tabellen';
import { Checkbox, NumberField, SelectField } from './ui';

const LAST_ART: Record<EntwurfLast['art'], string> = {
  zahnrad: 'Zahnrad',
  kraft: 'Einzelkraft',
  moment: 'Drehmoment',
};

export const ZEIT_LABEL: Record<Zeitverlauf, string> = {
  statisch: 'statisch',
  schwellend: 'schwellend (0 … max)',
  wechselnd: 'wechselnd (−max … +max)',
};

function neueLast(art: EntwurfLast['art'], x: number): EntwurfLast {
  if (art === 'zahnrad') return { id: uid(), art, name: 'Zahnrad', x, d: 100, beta: 0, alphaN: 20, flanke: 'rechts', phi: 0, T: 0 };
  if (art === 'kraft') return { id: uid(), art, name: 'Kraft', x, Fy: 0, Fz: 0, Fa: 0, r: 0, phi: 0 };
  return { id: uid(), art, name: 'Kupplung', x, T: 0 };
}

/** Größte Beträge der Schnittgrößen (Höchstwerte) und ihre Stellen */
export function entwurfKennwerte(p: Projekt, e: Entwurf, l: EntwurfLoesung) {
  const [lo, hi] = entwurfBereich(e);
  const pts = verlaufsPunkte(l.spitze, lo, hi, 400);
  const max = (f: (s: Schnittgroessen) => number) =>
    pts.reduce((b, pt) => (Math.abs(f(pt.s)) > Math.abs(b.v) ? { v: f(pt.s), x: pt.x } : b), { v: 0, x: lo });
  const dmax = pts.reduce(
    (b, pt) => {
      const a0 = alpha0An(e, l, pt.x);
      const d = Math.max(richtdurchmesser(p, e, pt.s, a0), richtdurchmesser(p, e, l.minus.amStelle(pt.x), a0));
      return d > b.v ? { v: d, x: pt.x, a0 } : b;
    },
    { v: 0, x: lo, a0: 0.7 },
  );
  return { Mb: max((s) => s.Mb), T: max((s) => s.T), N: max((s) => s.N), d: dmax };
}

/** Kleines Symbol für den zeitlichen Verlauf einer Last (eine Periode) */
export function Zeitsymbol({ zeit, breite = 56 }: { zeit: Zeitverlauf; breite?: number }) {
  const h = 20;
  const { m, a } = ZEITANTEILE[zeit];
  const Y = (v: number) => h / 2 - v * (h / 2 - 2);
  const pts = Array.from({ length: 41 }, (_, i) => {
    const t = (i / 40) * 2 * Math.PI;
    return `${((i / 40) * breite).toFixed(1)},${Y(m + a * Math.sin(t)).toFixed(1)}`;
  });
  return (
    <svg className="sparkline" width={breite} height={h} viewBox={`0 0 ${breite} ${h}`} aria-hidden>
      <line x1={0} x2={breite} y1={Y(0)} y2={Y(0)} stroke="var(--border-strong)" strokeDasharray="2 2" />
      <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth={1.6} />
    </svg>
  );
}

export function EntwurfKarte({ p, set }: { p: Projekt; set: (patch: Partial<Projekt>) => void }) {
  const [offen, setOffen] = useState(false);
  const e = p.entwurf;

  if (!e) {
    return (
      <button
        className="add-card"
        onClick={() => {
          set({ entwurf: neuerEntwurf() });
          setOffen(true);
        }}
      >
        <Icon name="plus" /> Entwurf anlegen (optional): Lager und Lasten, Momentenverläufe, Richtdurchmesser
      </button>
    );
  }

  const setE = (patch: Partial<Entwurf>) => set({ entwurf: { ...e, ...patch } });
  const { ergebnis, fehler } = loeseEntwurf(e);
  const kw = ergebnis ? entwurfKennwerte(p, e, ergebnis) : undefined;

  return (
    <section className={offen ? 'card fold open' : 'card fold'}>
      <button className="fold-head" aria-expanded={offen} onClick={() => setOffen(!offen)}>
        <span className="chevron" aria-hidden>▸</span>
        <span className="fold-title">Entwurf: Lager, Lasten und Momentenverläufe</span>
        {!offen && (
          <span className="fold-meta">
            {e.lasten.length} Lasten
            {kw && (
              <>
                {' '}· M<sub>b,max</sub> {fmt(kw.Mb.v, 1)} Nm
                {p.art === 'welle' && <> · T<sub>max</sub> {fmt(Math.abs(kw.T.v), 1)} Nm</>} · d′<sub>max</sub> {fmt(kw.d.v, 1)} mm
              </>
            )}
            {fehler && <> · {fehler}</>}
          </span>
        )}
      </button>
      {offen && (
        <div className="fold-body">
          <Explain title="Koordinaten und Vorzeichen">
            Alle Lagen x in mm ab dem linken Wellenende. Blickt man von links auf die Welle (in +x-Richtung), zeigt y nach oben
            und z nach rechts. Winkel φ werden von +y nach +z gezählt, also im Uhrzeigersinn. Drehmomente zählen positiv, wenn
            sie in die Welle eingeleitet werden (Antrieb), und negativ, wenn sie abgegeben werden (Abtrieb). Die Summe aller
            Drehmomente muss null sein. Das Modell ist ein Balken auf zwei Lagern; Gewichtskräfte und Streckenlasten werden
            vernachlässigt.
          </Explain>

          <h3>Lagerung</h3>
          <div className="grid three">
            <NumberField label={<>Lager A bei x<sub>A</sub></>} unit="mm" value={e.xA} onChange={(xA) => setE({ xA })} />
            <NumberField label={<>Lager B bei x<sub>B</sub></>} unit="mm" value={e.xB} onChange={(xB) => setE({ xB })} />
            <SelectField
              label="Festlager"
              value={e.festlager}
              options={[
                { value: 'A', label: 'Lager A (B ist Loslager)' },
                { value: 'B', label: 'Lager B (A ist Loslager)' },
              ]}
              onChange={(festlager) => setE({ festlager })}
              hint="Das Festlager nimmt die gesamte Axialkraft auf. Das bestimmt, in welchem Bereich die Welle eine Längskraft trägt."
            />
          </div>

          <h3>Lasten</h3>
          <Explain title="Zeitlicher Verlauf der Lasten">
            Eingegeben wird immer der Höchstwert einer Last. Der zeitliche Verlauf legt fest, wie sie sich über eine Periode
            ändert: statisch bleibt sie konstant, schwellend pendelt sie zwischen 0 und dem Höchstwert, wechselnd zwischen dem
            negativen und dem positiven Höchstwert. Alle veränderlichen Lasten gelten als phasengleich. Beispiel Kurbel: Eine
            konstante, senkrechte Kurbelkraft F erzeugt das Drehmoment F·r·sin φ, also ein wechselndes Drehmoment mit dem
            Höchstwert F·r. Abtriebsmoment und Zahnkräfte, die es abstützen, sind dann ebenfalls wechselnd. Dass sich die Welle
            unter raumfesten Querkräften dreht, wird unter „Faktoren“ als Umlaufbiegung berücksichtigt.
          </Explain>
          {e.lasten.map((l) => (
            <LastZeile
              key={l.id}
              last={l}
              onChange={(neu) => setE({ lasten: e.lasten.map((x) => (x.id === l.id ? neu : x)) })}
              onRemove={() => setE({ lasten: e.lasten.filter((x) => x.id !== l.id) })}
            />
          ))}
          <div className="actions">
            {(['zahnrad', 'kraft', 'moment'] as const).map((art) => (
              <button key={art} onClick={() => setE({ lasten: [...e.lasten, neueLast(art, (e.xA + e.xB) / 2)] })}>
                <Icon name="plus" /> {LAST_ART[art]}
              </button>
            ))}
          </div>

          <h3>Faktoren</h3>
          <div className="grid">
            <NumberField
              label={<>Anwendungsfaktor K<sub>A</sub></>}
              value={e.KA}
              min={1}
              onChange={(KA) => setE({ KA })}
              tabelle={KA_TABELLE}
              hint="Die Verläufe zeigen Nennwerte. Für den Richtdurchmesser und den Nachweis werden sie mit KA multipliziert (äquivalente Last)."
            />
            <NumberField
              label="Faktor für Maximalbelastung"
              value={e.stossfaktor}
              min={1}
              onChange={(stossfaktor) => setE({ stossfaktor })}
              hint="Verhältnis von seltener Höchstlast (z. B. Anfahren) zur äquivalenten Last. Wird an verknüpfte Querschnitte für den statischen Nachweis übergeben."
            />
            <NumberField
              label={<>Sicherheit für Richtdurchmesser S<sub>D</sub></>}
              value={e.SD}
              min={1}
              onChange={(SD) => setE({ SD })}
              hint="Roloff/Matek verwendet für die überschlägige Auslegung SD = 4, weil Kerben und Oberfläche noch unbekannt sind."
            />
            <div className="field">
              <span className="label">Drehung</span>
              <Checkbox
                label="Welle dreht sich, Querkräfte stehen still (Umlaufbiegung)"
                checked={e.umlaufend}
                onChange={(umlaufend) => setE({ umlaufend })}
              />
              <p className="hint">Der Normalfall bei Getriebewellen. Abwählen für eine stillstehende Achse.</p>
            </div>
          </div>

          {fehler && <p className="error">{fehler}</p>}
          {ergebnis && kw && (
            <>
              {ergebnis.hinweise.map((h) => (
                <p key={h} className="warn-box">{h}</p>
              ))}
              <h3>Lagerkräfte (Höchstwerte, ohne K<sub>A</sub>)</h3>
              <Lagerkraefte erg={ergebnis.spitze} />

              <h3>Verläufe</h3>
              <Verlaeufe p={p} e={e} l={ergebnis} />
              <RichtdurchmesserText p={p} e={e} kw={kw} />
            </>
          )}

          <div className="fold-actions">
            <button className="primary" onClick={() => setOffen(false)}>
              <Icon name="check" /> Übernehmen
            </button>
            <button
              className="danger"
              onClick={() => {
                if (window.confirm('Entwurf löschen? Verknüpfte Querschnitte behalten ihre zuletzt übernommenen Lasten.')) set({ entwurf: undefined });
              }}
            >
              <Icon name="trash" /> Entwurf löschen
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function LastZeile({ last: l, onChange, onRemove }: { last: EntwurfLast; onChange: (l: EntwurfLast) => void; onRemove: () => void }) {
  const set = (patch: Partial<EntwurfLast>) => onChange({ ...l, ...patch } as EntwurfLast);
  const zeit = l.zeit ?? 'statisch';
  let felder: ReactNode;
  let info: ReactNode = null;
  if (l.art === 'zahnrad') {
    const z = zahnkraefte(l);
    felder = (
      <>
        <NumberField label="Teilkreis-Ø d" unit="mm" value={l.d} min={0} onChange={(d) => set({ d })} />
        <NumberField label="Drehmoment T" unit="Nm" value={l.T} onChange={(T) => set({ T })} hint="Höchstwert. Eingeleitet positiv (treibendes Rad), abgegeben negativ (getriebenes Rad nimmt Moment ab)." />
        <NumberField label="Schrägungswinkel β" unit="°" value={l.beta} onChange={(beta) => set({ beta })} hint="0 für Geradverzahnung." />
        <NumberField label="Eingriffswinkel αn" unit="°" value={l.alphaN} onChange={(alphaN) => set({ alphaN })} hint="Genormter Eingriffswinkel ist 20°." />
        <SelectField
          label="Flankenrichtung"
          value={l.flanke}
          options={[
            { value: 'rechts', label: 'rechtssteigend' },
            { value: 'links', label: 'linkssteigend' },
          ]}
          onChange={(flanke) => set({ flanke })}
          hint="Flankenrichtung dieses Rades. Bestimmt zusammen mit der Drehmomentrichtung die Richtung der Axialkraft."
        />
        <NumberField label="Lage des Eingriffs φ" unit="°" value={l.phi} onChange={(phi) => set({ phi })} hint="Wo das Gegenrad eingreift: 0° oben (+y), 90° rechts (+z), 180° unten, 270° links." />
      </>
    );
    info = (
      <p className="hint">
        F<sub>t</sub> = {fmt(z.Ft, 0)} N, F<sub>r</sub> = {fmt(z.Fr, 0)} N{z.Fa > 0 && <>, F<sub>a</sub> = {fmt(z.Fa, 0)} N in {z.last.Fa > 0 ? '+x' : '−x'}-Richtung</>}
      </p>
    );
  } else if (l.art === 'kraft') {
    felder = (
      <>
        <NumberField label={<>F<sub>y</sub></>} unit="N" value={l.Fy} onChange={(Fy) => set({ Fy })} hint="Querkraft in y-Richtung (nach oben), Höchstwert." />
        <NumberField label={<>F<sub>z</sub></>} unit="N" value={l.Fz} onChange={(Fz) => set({ Fz })} hint="Querkraft in z-Richtung (von links gesehen nach rechts), Höchstwert." />
        <NumberField label={<>F<sub>a</sub></>} unit="N" value={l.Fa} onChange={(Fa) => set({ Fa })} hint="Axialkraft, positiv in +x-Richtung." />
        <NumberField label="Hebelarm von Fa" unit="mm" value={l.r} min={0} onChange={(r) => set({ r })} hint="Abstand des Angriffspunkts von der Achse, z. B. halber Scheibendurchmesser. 0, wenn Fa in der Achse wirkt." />
        {l.r > 0 && <NumberField label="Lage des Angriffs φ" unit="°" value={l.phi} onChange={(phi) => set({ phi })} />}
      </>
    );
  } else {
    felder = <NumberField label="Drehmoment T" unit="Nm" value={l.T} onChange={(T) => set({ T })} hint="Höchstwert. Eingeleitet positiv, abgegeben negativ." />;
  }
  return (
    <div className="entwurf-last">
      <div className="entwurf-last-head">
        <span className="badge open">{LAST_ART[l.art]}</span>
        <input className="entwurf-last-name" aria-label="Bezeichnung" value={l.name} onChange={(ev) => set({ name: ev.target.value })} />
        <span className="entwurf-zeit" title={ZEIT_LABEL[zeit]}>
          <Zeitsymbol zeit={zeit} />
        </span>
        <button className="danger" onClick={onRemove} title="Last entfernen">
          <Icon name="trash" />
        </button>
      </div>
      <div className="grid three">
        <NumberField label="Lage x" unit="mm" value={l.x} onChange={(x) => set({ x })} />
        {felder}
        <SelectField
          label="Zeitlicher Verlauf"
          value={zeit}
          options={(Object.keys(ZEIT_LABEL) as Zeitverlauf[]).map((v) => ({ value: v, label: ZEIT_LABEL[v] }))}
          onChange={(z) => set({ zeit: z })}
          hint="Wie sich diese Last über eine Periode ändert. Die eingegebenen Werte sind Höchstwerte."
        />
      </div>
      {info}
    </div>
  );
}

function Lagerkraefte({ erg }: { erg: Balkenergebnis }) {
  const zeile = (name: string, k: Balkenergebnis['lager']['A']) => (
    <tr>
      <td>{name}</td>
      <td className="num">{fmt(k.y, 0)}</td>
      <td className="num">{fmt(k.z, 0)}</td>
      <td className="num">{fmt(k.radial, 0)}</td>
      <td className="num">{fmt(k.axial, 0)}</td>
    </tr>
  );
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Lager</th>
            <th className="num">F<sub>y</sub> in N</th>
            <th className="num">F<sub>z</sub> in N</th>
            <th className="num">F<sub>r</sub> (radial) in N</th>
            <th className="num">F<sub>a</sub> (axial) in N</th>
          </tr>
        </thead>
        <tbody>
          {zeile('A', erg.lager.A)}
          {zeile('B', erg.lager.B)}
        </tbody>
      </table>
    </div>
  );
}

export function RichtdurchmesserText({ p, e, kw }: { p: Projekt; e: Entwurf; kw: ReturnType<typeof entwurfKennwerte> }) {
  const { sigmaBW, sigmaZul } = sigmaZulEntwurf(p, e);
  return (
    <p className="hint">
      Richtdurchmesser d′ = ∛(32·M<sub>v</sub> / (π·σ<sub>b,zul</sub>)) mit M<sub>v</sub> = √((K<sub>A</sub>·M<sub>b</sub>)² + 0,75·(α<sub>0</sub>·K<sub>A</sub>·T)²)
      und σ<sub>b,zul</sub> = σ<sub>bW</sub>/S<sub>D</sub> = {fmt(sigmaBW, 0)}/{fmt(e.SD)} = {fmt(sigmaZul, 1)} N/mm² (Roloff/Matek, Gl. 11.7
      und 11.8). α<sub>0</sub> = 1,0, wenn Torsion und Biegung beide wechselnd sind, sonst 0,7. Größter Wert {fmt(kw.d.v, 1)} mm bei
      x = {fmt(kw.d.x, 0)} mm (α<sub>0</sub> = {fmt(kw.d.a0)}). Das ist ein Richtwert für die Gestaltung, kein Festigkeitsnachweis.
    </p>
  );
}

// ---------- Verlaufsdiagramme ----------

const VB = 900;
/** linker Rand des Diagrammbereichs (Zeilentitel und Skalenwerte davor) */
const PL = 196;
const PR = 24;
const ZEILE = 112;
const LUECKE = 22;
const SKIZZE = 112;
const XACHSE = 36;

interface Zeile {
  titel: string;
  einheit: string;
  farbe: string;
  wert: (s: Schnittgroessen, x: number) => number;
  /** nur als Linie ohne Fläche (Richtdurchmesser) */
  linie?: boolean;
}

/** Skizze der Welle mit Lagern und Lasten, darunter die Verläufe auf gemeinsamer x-Achse */
export function Verlaeufe({ p, e, l }: { p: Projekt; e: Entwurf; l: EntwurfLoesung }) {
  const [lo, hi] = entwurfBereich(e);
  const pts = verlaufsPunkte(l.spitze, lo, hi, 300);
  const X = (x: number) => PL + ((x - lo) / (hi - lo)) * (VB - PL - PR);
  const zeilen: Zeile[] = [
    { titel: 'Mb Ebene x-y', einheit: 'Nm', farbe: FARBEN.b, wert: (s) => s.Mby },
    { titel: 'Mb Ebene x-z', einheit: 'Nm', farbe: FARBEN.b, wert: (s) => s.Mbz },
    { titel: 'Mb resultierend', einheit: 'Nm', farbe: FARBEN.b, wert: (s) => s.Mb },
  ];
  if (p.art === 'welle') zeilen.push({ titel: 'Torsion T', einheit: 'Nm', farbe: FARBEN.t, wert: (s) => s.T });
  if (pts.some((pt) => Math.abs(pt.s.N) > 1e-9)) zeilen.push({ titel: 'Längskraft N', einheit: 'N', farbe: FARBEN.zd, wert: (s) => s.N });
  zeilen.push({ titel: "Richtdurchmesser d'", einheit: 'mm', farbe: '#3d4652', wert: (s, x) => {
      const a0 = alpha0An(e, l, x);
      return Math.max(richtdurchmesser(p, e, s, a0), richtdurchmesser(p, e, l.minus.amStelle(x), a0));
    }, linie: true });
  const yAchse = SKIZZE + zeilen.length * (ZEILE + LUECKE);
  const hoehe = yAchse + XACHSE;
  const xt = ticks(lo, hi, 8);
  const querschnitte = p.querschnitte.map((q, i) => ({ q: wirksam(p, q), nr: i + 1 })).filter(({ q }) => q.x !== undefined && q.x >= lo && q.x <= hi);

  return (
    <figure className="verlaeufe">
      <svg className="chart" viewBox={`0 0 ${VB} ${hoehe}`} role="img" aria-label="Schnittgrößenverläufe entlang der Welle">
        <defs>
          <marker id="verlauf-pfeil" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 1 L10 5 L0 9 z" className="marker-arrowhead" />
          </marker>
        </defs>
        {/* senkrechte Gitterlinien über alle Diagramme */}
        {xt.map((v) => (
          <line key={v} className="grid-line" x1={X(v)} x2={X(v)} y1={SKIZZE} y2={yAchse - LUECKE} />
        ))}
        <Skizze e={e} X={X} y0={8} />
        {zeilen.map((z, i) => (
          <Diagrammzeile key={z.titel} zeile={z} pts={pts} X={X} y0={SKIZZE + i * (ZEILE + LUECKE)} senkrechte={querschnitte.map(({ q }) => X(q.x!))} />
        ))}
        {/* x-Achse */}
        <line className="axis-line" x1={PL} x2={VB - PR} y1={yAchse - LUECKE} y2={yAchse - LUECKE} />
        {xt.map((v) => (
          <text key={v} x={X(v)} y={yAchse - LUECKE + 14} textAnchor="middle">
            {fmt(v, 1)}
          </text>
        ))}
        <AchsTitel x={(PL + VB - PR) / 2} y={hoehe - 6} text="x in mm" pfeil="url(#verlauf-pfeil)" />
        {/* Querschnitte als senkrechte Hilfslinien mit Nummer */}
        {querschnitte.map(({ q, nr }) => (
          <g key={q.id}>
            <line x1={X(q.x!)} x2={X(q.x!)} y1={SKIZZE - 6} y2={yAchse - LUECKE} stroke="#b42318" strokeDasharray="3 4" strokeWidth={1} />
            <rect className="marker-tag" x={X(q.x!) - 9} y={SKIZZE - 22} width={18} height={16} rx={3} />
            <text className="marker-label" x={X(q.x!)} y={SKIZZE - 10} textAnchor="middle">
              {nr}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="hint">
        Höchstwerte (alle Lasten gleichzeitig auf ihrem Höchstwert), Nennwerte ohne K<sub>A</sub>; der Richtdurchmesser enthält K<sub>A</sub>.
        Rot gestrichelt mit Nummer: Querschnitte mit angegebener Lage x.
      </figcaption>
    </figure>
  );
}

function Skizze({ e, X, y0 }: { e: Entwurf; X: (x: number) => number; y0: number }) {
  const ya = y0 + 50;
  const xs = [e.xA, e.xB, ...e.lasten.map((l) => l.x)];
  const lager = (x: number, name: string, fest: boolean) => (
    <g key={name}>
      <path d={`M${X(x)} ${ya + 4} l-8 14 h16 z`} fill={fest ? 'var(--text)' : 'var(--surface)'} stroke="var(--text)" strokeWidth={1.2} />
      {!fest && <line x1={X(x) - 10} x2={X(x) + 10} y1={ya + 22} y2={ya + 22} stroke="var(--text)" strokeWidth={1.2} />}
      <text x={X(x)} y={ya + 38} textAnchor="middle" className="verlauf-name">
        {name}
      </text>
    </g>
  );
  return (
    <g>
      <text x={8} y={ya + 4} className="verlauf-titel">
        Welle
      </text>
      <line x1={X(Math.min(...xs))} x2={X(Math.max(...xs))} y1={ya} y2={ya} stroke="var(--text)" strokeWidth={3} />
      {lager(e.xA, 'A', e.festlager === 'A')}
      {lager(e.xB, 'B', e.festlager === 'B')}
      {e.lasten.map((l) => (
        <g key={l.id}>
          {l.art === 'moment' ? (
            <path d={`M${X(l.x) - 7} ${ya - 12} a9 9 0 1 1 6 8`} fill="none" stroke="var(--accent)" strokeWidth={1.6} />
          ) : (
            <>
              <line x1={X(l.x)} x2={X(l.x)} y1={ya - 26} y2={ya - 5} stroke="var(--accent)" strokeWidth={1.6} />
              <path d={`M${X(l.x)} ${ya - 3} l-4 -8 h8 z`} fill="var(--accent)" />
            </>
          )}
          <text x={X(l.x)} y={ya - 30} textAnchor="middle" className="verlauf-last">
            {l.name}
          </text>
        </g>
      ))}
    </g>
  );
}

function Diagrammzeile(props: { zeile: Zeile; pts: { x: number; s: Schnittgroessen }[]; X: (x: number) => number; y0: number; senkrechte: number[] }) {
  const { zeile, pts, X, y0 } = props;
  const vals = pts.map((pt) => ({ x: pt.x, v: zeile.wert(pt.s, pt.x) })).filter((p) => Number.isFinite(p.v));
  const vmin = Math.min(0, ...vals.map((p) => p.v));
  const vmax = Math.max(0, ...vals.map((p) => p.v));
  const spanne = vmax - vmin || 1;
  // etwas Platz oberhalb und unterhalb für die Tags
  const lo = vmin - spanne * (vmin < 0 ? 0.3 : 0.06);
  const hi = vmax + spanne * (vmax > 0 ? 0.3 : 0.06);
  const Y = (v: number) => y0 + ZEILE - ((v - lo) / (hi - lo)) * ZEILE;
  const yt = ticks(lo, hi, 4).filter((v) => v >= lo && v <= hi);
  const linie = vals.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const flaeche = vals.length
    ? `M${X(vals[0].x)} ${Y(0)}${vals.map((p) => `L${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('')}L${X(vals[vals.length - 1].x)} ${Y(0)}Z`
    : '';
  const feld: Rect = { x: PL + 2, y: y0 + 2, w: VB - PL - PR - 4, h: ZEILE - 4 };

  // Extremwerte (größter positiver und kleinster negativer Wert) als Tag mit Pfeil
  const extreme: { x: number; v: number }[] = [];
  const pmax = vals.reduce((b, p) => (p.v > b.v ? p : b), { x: 0, v: 0 });
  const pmin = vals.reduce((b, p) => (p.v < b.v ? p : b), { x: 0, v: 0 });
  const schwelle = spanne * 1e-6;
  if (pmax.v > schwelle) extreme.push(pmax);
  if (pmin.v < -schwelle) extreme.push(pmin);
  // Kurve und Querschnittslinien sollen nicht verdeckt werden
  const kurve = [
    vals.map((p) => [X(p.x), Y(p.v)] as [number, number]),
    ...props.senkrechte.map((sx) => [[sx, y0], [sx, y0 + ZEILE]] as [number, number][]),
  ];
  const belegt: Rect[] = extreme.map((p) => ({ x: X(p.x) - 5, y: Y(p.v) - 5, w: 10, h: 10 }));
  const tags = extreme.map((p) => {
    const label = `${fmt(p.v, zeile.einheit === 'N' ? 0 : 1)} ${zeile.einheit}`;
    const r = platziere(label, X(p.x), Y(p.v), kurve, belegt, [], feld);
    belegt.push(r);
    return { p, r, label };
  });

  return (
    <g>
      <text x={8} y={y0 + ZEILE / 2 - 3} className="verlauf-titel">
        {zeile.titel}
      </text>
      <text x={8} y={y0 + ZEILE / 2 + 13}>in {zeile.einheit}</text>
      {yt.map((v) => (
        <g key={v}>
          <line className="grid-line" x1={PL} x2={VB - PR} y1={Y(v)} y2={Y(v)} />
          <text x={PL - 6} y={Y(v) + 4} textAnchor="end">
            {fmt(v, 3)}
          </text>
        </g>
      ))}
      <line className="axis-line" x1={PL} x2={PL} y1={y0} y2={y0 + ZEILE} />
      {!zeile.linie && <path d={flaeche} fill={zeile.farbe} fillOpacity={0.12} />}
      <line x1={PL} x2={VB - PR} y1={Y(0)} y2={Y(0)} stroke="var(--muted)" strokeWidth={1} />
      <path className="series" d={linie} stroke={zeile.farbe} />
      {tags.map(({ p, r, label }) => {
        const cx = X(p.x);
        const cy = Y(p.v);
        const [ax, ay] = randpunkt(r, cx, cy);
        const dx = cx - (r.x + r.w / 2);
        const dy = cy - (r.y + r.h / 2);
        const len = Math.hypot(dx, dy) || 1;
        const ex = cx - (dx / len) * 6;
        const ey = cy - (dy / len) * 6;
        return (
          <g key={label}>
            <circle className="marker" cx={cx} cy={cy} r={4.5} fill={zeile.farbe} />
            {Math.hypot(ex - ax, ey - ay) > 4 && <line className="marker-arrow" x1={ax} y1={ay} x2={ex} y2={ey} />}
            <rect className="marker-tag" x={r.x} y={r.y} width={r.w} height={r.h} rx={3} />
            <text className="marker-label" x={r.x + r.w / 2} y={r.y + r.h / 2 + 4} textAnchor="middle">
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
