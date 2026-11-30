/**
 * Entwurf einer Welle: Lager und äußere Lasten, Schnittgrößenverläufe und Richtdurchmesser.
 */
import { useState, type ReactNode } from 'react';
import { verlaufsPunkte, zahnkraefte, type Balkenergebnis, type Schnittgroessen } from '../core';
import { fmt } from './format';
import { Explain } from './help';
import { Icon } from './Icons';
import {
  alpha0,
  entwurfBereich,
  loeseEntwurf,
  neuerEntwurf,
  richtdurchmesser,
  sigmaZulEntwurf,
  uid,
  type Entwurf,
  type EntwurfLast,
  type Projekt,
} from './model';
import { NumberField, SelectField } from './ui';

const LAST_ART: Record<EntwurfLast['art'], string> = {
  zahnrad: 'Zahnrad',
  kraft: 'Einzelkraft',
  moment: 'Drehmoment',
};

function neueLast(art: EntwurfLast['art'], x: number): EntwurfLast {
  if (art === 'zahnrad') return { id: uid(), art, name: 'Zahnrad', x, d: 100, beta: 0, alphaN: 20, flanke: 'rechts', phi: 0, T: 0 };
  if (art === 'kraft') return { id: uid(), art, name: 'Kraft', x, Fy: 0, Fz: 0, Fa: 0, r: 0, phi: 0 };
  return { id: uid(), art, name: 'Kupplung', x, T: 0 };
}

/** Größte Beträge der Schnittgrößen und ihre Stellen */
export function entwurfKennwerte(p: Projekt, e: Entwurf, erg: Balkenergebnis) {
  const [lo, hi] = entwurfBereich(e);
  const pts = verlaufsPunkte(erg, lo, hi, 400);
  const max = (f: (s: Schnittgroessen) => number) =>
    pts.reduce((b, pt) => (Math.abs(f(pt.s)) > Math.abs(b.v) ? { v: f(pt.s), x: pt.x } : b), { v: 0, x: lo });
  const dmax = pts.reduce(
    (b, pt) => {
      const d = richtdurchmesser(p, e, pt.s);
      return d > b.v ? { v: d, x: pt.x } : b;
    },
    { v: 0, x: lo },
  );
  return { Mb: max((s) => s.Mb), T: max((s) => s.T), N: max((s) => s.N), d: dmax };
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
              hint="Die Verläufe zeigen Nennwerte. Für den Richtdurchmesser und den Nachweis werden sie mit KA multipliziert (äquivalente Last)."
            />
            <NumberField
              label="Faktor für Maximalbelastung"
              value={e.stossfaktor}
              min={1}
              onChange={(stossfaktor) => setE({ stossfaktor })}
              hint="Verhältnis von seltener Höchstlast (z. B. Anfahren) zur äquivalenten Last. Wird an verknüpfte Querschnitte für den statischen Nachweis übergeben."
            />
            {p.art === 'welle' && (
              <SelectField
                label="Zeitlicher Verlauf der Torsion"
                value={e.mtVerlauf}
                options={[
                  { value: 'statisch', label: 'statisch (gleichmäßiger Betrieb)' },
                  { value: 'schwellend', label: 'schwellend (häufiges An- und Abschalten)' },
                  { value: 'wechselnd', label: 'wechselnd (Drehrichtungswechsel)' },
                ]}
                onChange={(mtVerlauf) => setE({ mtVerlauf })}
                hint="Die Biegung einer drehenden Welle ist immer umlaufend. Der Torsionsverlauf bestimmt α0 im Vergleichsmoment und wird an den Nachweis übergeben."
              />
            )}
            <NumberField
              label={<>Sicherheit für Richtdurchmesser S<sub>D</sub></>}
              value={e.SD}
              min={1}
              onChange={(SD) => setE({ SD })}
              hint="Roloff/Matek verwendet für die überschlägige Auslegung SD = 4, weil Kerben und Oberfläche noch unbekannt sind."
            />
          </div>

          {fehler && <p className="error">{fehler}</p>}
          {ergebnis && kw && (
            <>
              {ergebnis.hinweise.map((h) => (
                <p key={h} className="warn-box">{h}</p>
              ))}
              <h3>Lagerkräfte (Nennwerte)</h3>
              <Lagerkraefte erg={ergebnis} />

              <h3>Verläufe</h3>
              <Verlaeufe p={p} e={e} erg={ergebnis} />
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
  let felder: ReactNode;
  let info: ReactNode = null;
  if (l.art === 'zahnrad') {
    const z = zahnkraefte(l);
    felder = (
      <>
        <NumberField label="Teilkreis-Ø d" unit="mm" value={l.d} min={0} onChange={(d) => set({ d })} />
        <NumberField label="Drehmoment T" unit="Nm" value={l.T} onChange={(T) => set({ T })} hint="Eingeleitet positiv (treibendes Rad), abgegeben negativ (getriebenes Rad nimmt Moment ab)." />
        <NumberField label="Schrägungswinkel β" unit="°" value={l.beta} onChange={(beta) => set({ beta })} hint="0 für Geradverzahnung." />
        <NumberField label="Eingriffswinkel αn" unit="°" value={l.alphaN} onChange={(alphaN) => set({ alphaN })} />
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
        <NumberField label={<>F<sub>y</sub></>} unit="N" value={l.Fy} onChange={(Fy) => set({ Fy })} hint="Querkraft in y-Richtung (nach oben)." />
        <NumberField label={<>F<sub>z</sub></>} unit="N" value={l.Fz} onChange={(Fz) => set({ Fz })} hint="Querkraft in z-Richtung (von links gesehen nach rechts)." />
        <NumberField label={<>F<sub>a</sub></>} unit="N" value={l.Fa} onChange={(Fa) => set({ Fa })} hint="Axialkraft, positiv in +x-Richtung." />
        <NumberField label="Hebelarm von Fa" unit="mm" value={l.r} min={0} onChange={(r) => set({ r })} hint="Abstand des Angriffspunkts von der Achse, z. B. halber Scheibendurchmesser. 0, wenn Fa in der Achse wirkt." />
        {l.r > 0 && <NumberField label="Lage des Angriffs φ" unit="°" value={l.phi} onChange={(phi) => set({ phi })} />}
      </>
    );
  } else {
    felder = <NumberField label="Drehmoment T" unit="Nm" value={l.T} onChange={(T) => set({ T })} hint="Eingeleitet positiv, abgegeben negativ." />;
  }
  return (
    <div className="entwurf-last">
      <div className="entwurf-last-head">
        <span className="badge open">{LAST_ART[l.art]}</span>
        <input className="entwurf-last-name" aria-label="Bezeichnung" value={l.name} onChange={(ev) => set({ name: ev.target.value })} />
        <button className="danger" onClick={onRemove} title="Last entfernen">
          <Icon name="trash" />
        </button>
      </div>
      <div className="grid three">
        <NumberField label="Lage x" unit="mm" value={l.x} onChange={(x) => set({ x })} />
        {felder}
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
      Richtdurchmesser d′ = ∛(32·M<sub>v</sub> / (π·σ<sub>b,zul</sub>)) mit M<sub>v</sub> = √((K<sub>A</sub>·M<sub>b</sub>)² + 0,75·(α<sub>0</sub>·K<sub>A</sub>·T)²),
      α<sub>0</sub> = {fmt(alpha0(e))}, σ<sub>b,zul</sub> = σ<sub>bW</sub>/S<sub>D</sub> = {fmt(sigmaBW, 0)}/{fmt(e.SD)} = {fmt(sigmaZul, 1)} N/mm²
      (Roloff/Matek, Gl. 11.7 und 11.8). Größter Wert {fmt(kw.d.v, 1)} mm bei x = {fmt(kw.d.x, 0)} mm. Das ist ein Richtwert für
      die Gestaltung, kein Festigkeitsnachweis.
    </p>
  );
}

// ---------- Verlaufsdiagramme ----------

const VB = 900;
const LINKS = 150;
const RECHTS = 24;
const ZEILE = 78;
const LUECKE = 14;
const SKIZZE = 112;

interface Zeile {
  titel: string;
  einheit: string;
  wert: (s: Schnittgroessen) => number;
  /** nur positive Werte als Linie (Richtdurchmesser) */
  linie?: boolean;
}

/** Skizze der Welle mit Lagern und Lasten, darunter die Verläufe auf gemeinsamer x-Achse */
export function Verlaeufe({ p, e, erg }: { p: Projekt; e: Entwurf; erg: Balkenergebnis }) {
  const [lo, hi] = entwurfBereich(e);
  const pts = verlaufsPunkte(erg, lo, hi, 300);
  const X = (x: number) => LINKS + ((x - lo) / (hi - lo)) * (VB - LINKS - RECHTS);
  const zeilen: Zeile[] = [
    { titel: 'Mb Ebene x-y', einheit: 'Nm', wert: (s) => s.Mby },
    { titel: 'Mb Ebene x-z', einheit: 'Nm', wert: (s) => s.Mbz },
    { titel: 'Mb resultierend', einheit: 'Nm', wert: (s) => s.Mb },
  ];
  if (p.art === 'welle') zeilen.push({ titel: 'Torsion T', einheit: 'Nm', wert: (s) => s.T });
  if (pts.some((pt) => Math.abs(pt.s.N) > 1e-9)) zeilen.push({ titel: 'Längskraft N', einheit: 'N', wert: (s) => s.N });
  zeilen.push({ titel: "Richtdurchmesser d'", einheit: 'mm', wert: (s) => richtdurchmesser(p, e, s), linie: true });
  const hoehe = SKIZZE + zeilen.length * (ZEILE + LUECKE) + 8;
  const querschnitte = p.querschnitte.map((q, i) => ({ q, nr: i + 1 })).filter(({ q }) => q.x !== undefined && q.x >= lo && q.x <= hi);

  return (
    <figure className="verlaeufe">
      <svg viewBox={`0 0 ${VB} ${hoehe}`} role="img" aria-label="Schnittgrößenverläufe entlang der Welle">
        {/* Querschnitte als senkrechte Hilfslinien */}
        {querschnitte.map(({ q, nr }) => (
          <g key={q.id}>
            <line x1={X(q.x!)} x2={X(q.x!)} y1={14} y2={hoehe - 4} stroke="var(--muted)" strokeDasharray="3 4" strokeWidth={0.8} />
            <text x={X(q.x!)} y={10} textAnchor="middle" fontSize={11} fill="var(--muted)">
              {nr}
            </text>
          </g>
        ))}
        <Skizze e={e} X={X} y0={18} />
        {zeilen.map((z, i) => (
          <Diagrammzeile key={z.titel} zeile={z} pts={pts} X={X} y0={SKIZZE + i * (ZEILE + LUECKE)} />
        ))}
      </svg>
      <figcaption className="hint">
        Nennwerte ohne K<sub>A</sub>; der Richtdurchmesser enthält K<sub>A</sub>. Gestrichelte Linien mit Nummer: Querschnitte mit
        angegebener Lage x.
      </figcaption>
    </figure>
  );
}

function Skizze({ e, X, y0 }: { e: Entwurf; X: (x: number) => number; y0: number }) {
  const ya = y0 + 40;
  const xs = [e.xA, e.xB, ...e.lasten.map((l) => l.x)];
  const lager = (x: number, name: string, fest: boolean) => (
    <g key={name}>
      <path d={`M${X(x)} ${ya + 4} l-8 14 h16 z`} fill={fest ? 'var(--text)' : 'var(--surface)'} stroke="var(--text)" strokeWidth={1.2} />
      {!fest && <line x1={X(x) - 10} x2={X(x) + 10} y1={ya + 22} y2={ya + 22} stroke="var(--text)" strokeWidth={1.2} />}
      <text x={X(x)} y={ya + 38} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--text)">
        {name}
      </text>
    </g>
  );
  return (
    <g>
      <text x={8} y={ya + 4} fontSize={12} fontWeight={600} fill="var(--text)">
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
          <text x={X(l.x)} y={ya - 30} textAnchor="middle" fontSize={11.5} fill="var(--accent)">
            {l.name}
          </text>
        </g>
      ))}
    </g>
  );
}

function Diagrammzeile({ zeile, pts, X, y0 }: { zeile: Zeile; pts: { x: number; s: Schnittgroessen }[]; X: (x: number) => number; y0: number }) {
  const vals = pts.map((pt) => ({ x: pt.x, v: zeile.wert(pt.s) }));
  const absmax = Math.max(1e-9, ...vals.map((p) => Math.abs(p.v)));
  const hatNeg = !zeile.linie && vals.some((p) => p.v < -absmax * 1e-6);
  const hatPos = vals.some((p) => p.v > absmax * 1e-6);
  // Nulllinie: mittig bei gemischten Vorzeichen, sonst am Rand
  const y0Linie = hatNeg && hatPos ? y0 + ZEILE / 2 : hatNeg ? y0 + 6 : y0 + ZEILE - 4;
  const spanne = hatNeg && hatPos ? ZEILE / 2 - 6 : ZEILE - 12;
  const Y = (v: number) => y0Linie - (v / absmax) * spanne;
  const linie = vals.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const flaeche = `M${X(vals[0].x)} ${y0Linie}${vals.map((p) => `L${X(p.x).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('')}L${X(vals[vals.length - 1].x)} ${y0Linie}Z`;
  const extrem = vals.reduce((b, p) => (Math.abs(p.v) > Math.abs(b.v) ? p : b), vals[0]);
  const xLabel = Math.min(Math.max(X(extrem.x), LINKS + 40), VB - RECHTS - 40);
  return (
    <g>
      <rect x={LINKS} y={y0} width={VB - LINKS - RECHTS} height={ZEILE} fill="var(--surface-2)" />
      <text x={8} y={y0 + ZEILE / 2 - 2} fontSize={12} fontWeight={600} fill="var(--text)">
        {zeile.titel}
      </text>
      <text x={8} y={y0 + ZEILE / 2 + 14} fontSize={11} fill="var(--muted)">
        in {zeile.einheit}
      </text>
      {!zeile.linie && <path d={flaeche} fill="var(--accent)" fillOpacity={0.14} />}
      <line x1={LINKS} x2={VB - RECHTS} y1={y0Linie} y2={y0Linie} stroke="var(--border-strong)" strokeWidth={1} />
      <path d={linie} fill="none" stroke="var(--accent)" strokeWidth={1.6} />
      {Math.abs(extrem.v) > 1e-9 && (
        <text x={xLabel} y={extrem.v >= 0 ? Math.max(Y(extrem.v) - 4, y0 + 11) : Math.min(Y(extrem.v) + 13, y0 + ZEILE - 2)} textAnchor="middle" fontSize={11} fontFamily="var(--mono)" fill="var(--text)">
          {fmt(extrem.v, 1)}
        </text>
      )}
    </g>
  );
}
