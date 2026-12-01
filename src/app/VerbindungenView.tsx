/**
 * Modul Verbindungen: Passfederverbindungen nach DIN 6892, Methode B.
 */
import type { ReactNode } from 'react';
import { PF_GRUPPE_NAME, passfederFuer, stuetzfaktoren, type PassfederBauteil, type PassfederWerkstoffGruppe } from '../core';
import { DerivedBar, type Derived } from './Derived';
import { fmt, fmtS } from './format';
import { Explain } from './help';
import { Icon } from './Icons';
import type { Projekt } from './model';
import { erforderlicheLaenge, freieLasten, freiePassfedern, inGestaltung, passfederAnLast, momentLasten, neueVerbindung, rechneVerbindung, verbindungAnLast, verbindungAusElement, verbindungen, type PassfederElement, type PassfederVerbindung, type PfWerkstoffEingabe, type VerbindungsErgebnis } from './passfederModel';
import { Badge, Checkbox, Field, NumberField, SelectField } from './ui';

const LAGE = [
  { value: 0, label: 'vorn (a0/ltr = 0)' },
  { value: 0.5, label: 'Mitte (a0/ltr = 0,5)' },
  { value: 1, label: 'hinten (a0/ltr = 1)' },
];

function WerkstoffEingabe(props: { titel: string; teil: PassfederBauteil; w: PfWerkstoffEingabe; onChange: (w: PfWerkstoffEingabe) => void }) {
  const { w } = props;
  const gruppen = (Object.keys(PF_GRUPPE_NAME) as PassfederWerkstoffGruppe[]).filter((g) => stuetzfaktoren(props.teil, g));
  const sf = stuetzfaktoren(props.teil, w.gruppe);
  return (
    <div className="grid three">
      <SelectField
        label={props.titel}
        value={w.gruppe}
        options={gruppen.map((g) => ({ value: g, label: PF_GRUPPE_NAME[g] }))}
        onChange={(gruppe) => props.onChange({ ...w, gruppe, fS: stuetzfaktoren(props.teil, gruppe)?.fS[0] ?? w.fS })}
      />
      <Field label="Bezeichnung">{(id) => <input id={id} value={w.name} onChange={(e) => props.onChange({ ...w, name: e.target.value })} />}</Field>
      <NumberField
        label={w.gruppe === 'gjl' ? <>Zugfestigkeit R<sub>m</sub></> : <>Streckgrenze R<sub>e</sub></>}
        unit="N/mm²"
        value={w.R}
        min={0}
        onChange={(R) => props.onChange({ ...w, R })}
        hint="Aus dem Werkstoffnormblatt für die vorliegende Abmessung. Bei Gusseisen mit Lamellengraphit die Zugfestigkeit."
      />
      <NumberField
        label={<>Stützfaktor f<sub>S</sub></>}
        value={w.fS}
        min={1}
        onChange={(fS) => props.onChange({ ...w, fS })}
        hint={sf ? `DIN 6892, Tabelle B.1: ${sf.fS[0] === sf.fS[1] ? fmt(sf.fS[0]) : `${fmt(sf.fS[0])} bis ${fmt(sf.fS[1])}`}${sf.fS[0] !== sf.fS[1] ? '; bei ungenügender Kenntnis des Werkstoffs der kleinere Wert' : ''}.` : undefined}
      />
    </div>
  );
}

function ErgebnisTabelle({ r }: { r: NonNullable<VerbindungsErgebnis['r']> }) {
  const zeilen: [string, typeof r.welle][] = [
    ['Welle', r.welle],
    ['Nabe', r.nabe],
    ['Passfeder', r.feder],
  ];
  return (
    <div className="table-wrap">
      <table className="values lager-tabelle">
        <thead>
          <tr>
            <th />
            <th>p<sub>eq</sub></th>
            <th>f<sub>W</sub>·p<sub>zul</sub></th>
            <th>S<sub>eq</sub></th>
            <th>p<sub>max</sub></th>
            <th>f<sub>L</sub>·p<sub>zul</sub></th>
            <th>S<sub>max</sub></th>
            <th />
          </tr>
        </thead>
        <tbody>
          {zeilen.map(([name, t]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td className="num">{r.ohneEq ? '–' : fmt(t.p_eq, 0)}</td>
              <td className="num">{fmt(t.fW * t.pzul, 0)}</td>
              <td className="num">{fmtS(t.SFeq)}</td>
              <td className="num">{r.ohneMax ? '–' : fmt(t.p_max, 0)}</td>
              <td className="num">{fmt(t.fL * t.pzul, 0)}</td>
              <td className="num">{fmtS(t.SFmax)}</td>
              <td>
                <Badge ok={t.SFeq >= 1 && t.SFmax >= 1}>{t.SFeq >= 1 && t.SFmax >= 1 ? 'erfüllt' : 'nicht erfüllt'}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">Pressungen in N/mm². Nachweis erfüllt, wenn p ≤ f·p<sub>zul</sub>, also S ≥ 1 (DIN 6892, Gl. (19), (20)).</p>
    </div>
  );
}

/** berechnete Zwischenwerte einer Verbindung */
export function passfederItems(e: VerbindungsErgebnis): Derived[] {
  const r = e.r!;
  const x = e.eingabe!;
  return [
    { key: 'Mt', sym: <>M<sub>teq</sub></>, wert: r.Mteq, digits: 1, einheit: 'Nm', formel: <>K<sub>A</sub>·M<sub>tnenn</sub> = {fmt(x.KA)}·{fmt(x.Mtnenn, 1)}</>, info: e.momentQuelle ? `aus dem Entwurf: ${e.momentQuelle}` : undefined, quelle: 'DIN 6892, Gl. (1)' },
    { key: 'Mtmax', sym: <>M<sub>tmax</sub></>, wert: r.Mtmax, digits: 1, einheit: 'Nm', info: x.MtmaxRueck > 0 ? 'in beiden Richtungen (wechselnd)' : 'nur in einer Richtung' },
    { key: 't1', sym: <>t<sub>1tr</sub></>, wert: r.t1tr, digits: 2, einheit: 'mm', formel: <>t<sub>1</sub> − (r + s<sub>1</sub>) − ½(d − √(d² − (b + 2s<sub>1</sub>)²))</>, info: `b × h = ${fmt(x.b)} × ${fmt(x.h)}, t1 = ${fmt(x.t1)}, r = ${fmt(x.r, 2)} mm`, quelle: 'DIN 6892, Gl. (4); DIN 6885-1' },
    { key: 't2', sym: <>t<sub>2tr</sub></>, wert: r.t2tr, digits: 2, einheit: 'mm', formel: <>h − t<sub>1</sub> − (r + s<sub>2</sub>) + ½(d − √(d² − (b + 2s<sub>2</sub>)²))</>, quelle: 'DIN 6892, Gl. (5)' },
    { key: 'ltr', sym: <>l<sub>tr</sub></>, wert: r.ltr, digits: 1, einheit: 'mm', info: <>Welle l<sub>1tr</sub> = {fmt(r.l1tr, 1)} mm, Nabe l<sub>2tr</sub> = {fmt(r.l2tr, 1)} mm</>, quelle: 'DIN 6892, Gl. (6) bis (8)' },
    { key: 'Kl', sym: <>K<sub>λ</sub></>, wert: r.Klambda, digits: 3, info: <>K<sub>λe</sub> = {fmt(r.KlambdaE, 3)} bei Q<sub>A</sub> = {fmt(r.QA, 3)}, l<sub>tr</sub>/d = {fmt(Math.min(r.ltr, r.l2tr) / x.d, 2)}, a<sub>0</sub>/l<sub>tr</sub> = {fmt(x.a0Rel)}; aus den Diagrammen abgelesen und interpoliert (Näherung)</>, quelle: 'DIN 6892, Gl. (14), (15), Bilder 4 bis 6' },
    { key: 'Kn', sym: <>K<sub>ν</sub></>, wert: r.KnuEq, digits: 3, info: x.anzahl === 2 ? <>für p<sub>max</sub>: {fmt(r.KnuMax, 3)}</> : 'eine Passfeder', quelle: 'DIN 6892, Gl. (13)' },
    { key: 'KR', sym: <>K<sub>R,eq</sub></>, wert: r.KReq, digits: 3, info: <>K<sub>R,max</sub> = {fmt(r.KRmax, 3)}{x.MtRmin > 0 ? '' : '; ohne Übermaßpassung 1'}</>, quelle: 'DIN 6892, Gl. (17), (18)' },
    {
      key: 'C',
      sym: 'Methode C',
      wert: r.methodeC.zulaessig ? `${fmt(r.methodeC.Mtzul, 0)} Nm` : 'nicht zulässig',
      info: r.methodeC.zulaessig ? <>zulässiges Moment mit p<sub>zul</sub> = 0,9·R<sub>e,min</sub> = {fmt(r.methodeC.pzul, 0)} N/mm²; M<sub>teq</sub> = {fmt(r.Mteq, 0)} Nm</> : 'bei Richtungsumkehr des Moments nur Methode B (DIN 6892, 8.2 c)',
      quelle: 'DIN 6892, Gl. (34), (35), zum Vergleich',
    },
  ];
}

function VerbindungKarte(props: {
  p: Projekt;
  v: PassfederVerbindung;
  el?: PassfederElement;
  onChange: (v: PassfederVerbindung) => void;
  onPatch: (patch: Partial<Projekt>) => void;
  onRemove: () => void;
}) {
  const { p, v, el } = props;
  const set = (patch: Partial<PassfederVerbindung>) => props.onChange({ ...v, ...patch });
  const e = rechneVerbindung(p, v, el);
  const d = el?.d ?? v.d;
  const m = passfederFuer(d);
  const l = el?.l ?? v.l;
  const anzahl = el?.anzahl ?? v.anzahl;
  const lasten = momentLasten(p);
  const last = lasten.find((x) => x.id === v.lastId);
  const ausEntwurf = v.lastQuelle === 'entwurf' && !!p.entwurf && (!!el || !!last);
  const lErf = erforderlicheLaenge(p, v, el);
  // bei Verknüpfung gehen Länge und Anzahl in die Gestaltung
  const setGestaltung = (patch: Partial<PassfederVerbindung>) => {
    const r = inGestaltung(p, { ...v, ...patch });
    if (r.patch) props.onPatch(r.patch);
  };
  const setGeo = (patch: Partial<PassfederVerbindung>) => (el ? setGestaltung(patch) : set(patch));
  const uebernahme = !el && p.gestaltung && last ? inGestaltung(p, v) : undefined;
  const titel: ReactNode = (
    <>
      {v.name} <span className="muted">d = {fmt(d)} mm{m && <>, Passfeder {v.form} {fmt(m.b)}×{fmt(m.h)}×{fmt(l)}{anzahl === 2 ? ', zwei Stück' : ''}</>}</span>
    </>
  );
  return (
    <section className="card verbindung">
      <div className="card-body">
        <div className="lager-kopf">
          <h3>{titel}</h3>
          <div className="actions">
            {e.r && <Badge ok={e.r.ok}>{e.r.ok ? 'erfüllt' : 'nicht erfüllt'}</Badge>}
            <button className="danger" onClick={props.onRemove} title="Verbindung löschen">
              <Icon name="trash" />
            </button>
          </div>
        </div>

        <div className="grid three">
          <Field label="Name">{(id) => <input id={id} value={v.name} onChange={(ev) => set({ name: ev.target.value })} />}</Field>
          {lasten.length > 0 && (
            <SelectField
              label="Sitz an der Last"
              value={v.lastId ?? ''}
              options={[{ value: '', label: 'keine (eigene Lage)' }, ...lasten.map((x) => ({ value: x.id, label: `${x.name} (x = ${fmt(x.x)} mm)` }))]}
              onChange={(lastId) => set({ lastId: lastId || undefined, lastQuelle: lastId ? v.lastQuelle : 'eigen' })}
              hint="Die Nabe sitzt an dieser Last des Entwurfs: Von dort kommen Lage und Drehmoment."
            />
          )}
          {el ? (
            <Field label="Wellendurchmesser d">{(id) => <input id={id} value={`${fmt(d)} mm (Gestaltung)`} readOnly />}</Field>
          ) : (
            <NumberField label="Wellendurchmesser d" unit="mm" value={v.d} onChange={(d) => set({ d })} hint={p.gestaltung ? undefined : 'Ohne Gestaltung aus d′ des Entwurfs an der Last, auf 5 mm aufgerundet.'} />
          )}
          <NumberField
            label="Passfederlänge l"
            unit="mm"
            value={l}
            min={0}
            onChange={(l) => setGeo({ l })}
            hint={`Normlängen nach DIN 6885-1. ${el ? 'Änderungen gehen direkt in die Gestaltung.' : ''}`}
          />
          <SelectField
            label="Anzahl"
            value={anzahl}
            options={[
              { value: 1, label: 'eine Passfeder' },
              { value: 2, label: 'zwei Passfedern (180°)' },
            ]}
            onChange={(anzahl) => setGeo({ anzahl })}
          />
          <SelectField
            label="Passfederform"
            value={v.form}
            options={[
              { value: 'A', label: 'rundstirnig (A, E, C)' },
              { value: 'B', label: 'geradstirnig (B, D, F)' },
              { value: 'AB', label: 'kombiniert (AB)' },
            ]}
            onChange={(form) => set({ form })}
            hint="Nur der prismatische Teil trägt: rundstirnig ltr = l − b, geradstirnig ltr = l, kombiniert ltr = l − b/2."
          />
          <NumberField
            label="Nabenaußen-Ø D"
            unit="mm"
            value={v.D}
            min={0}
            onChange={(D) => set({ D })}
            hint="Bei abgesetzter Nabe der Ersatzdurchmesser mit gleicher Verdrehsteifigkeit (DIN 6892, Gl. (16)). Bei Zahnrädern etwa der Fußkreis bzw. der Steg."
          />
          <NumberField
            label="Nabenlänge"
            unit="mm"
            value={v.nabenlaenge}
            min={0}
            onChange={(nabenlaenge) => set({ nabenlaenge })}
            hint="Tragende Länge der Nabennut. 0, wenn die Passfeder ganz in der Nabe liegt. Ragt die Passfeder heraus, trägt sie in der Welle höchstens 1·b über die Nabe hinaus mit."
          />
          <SelectField
            label="Lastein- bzw. -ableitung"
            value={v.a0Rel}
            options={LAGE}
            onChange={(a0Rel) => set({ a0Rel })}
            hint="Abstand a0 zwischen der Stelle, an der die Nabe das Moment ein- oder ableitet (z. B. Mitte Zahnkranz), und dem Beginn der Kraftübertragung zwischen Welle und Passfeder (DIN 6892, Bild 3). Ein großer Abstand („hinten“) ist günstig."
          />
          <NumberField label={<>Fase Wellennut s<sub>1</sub></>} unit="mm" value={v.s1} min={0} onChange={(s1) => set({ s1 })} />
          <NumberField label={<>Fase Nabennut s<sub>2</sub></>} unit="mm" value={v.s2} min={0} onChange={(s2) => set({ s2 })} />
        </div>
        <ul className="notes">
          {el ? (
            <li className="info">Verknüpft mit der Passfeder in „{el.name.replace(': Passfeder', '')}“ der Gestaltung; Durchmesser, Länge und Anzahl gelten dort.</li>
          ) : null}
          {lErf !== undefined ? (
            <li className={lErf > l ? 'warn' : 'info'}>
              Kleinste ausreichende Normlänge: l = {fmt(lErf)} mm{lErf !== l && (
                <>
                  {' '}
                  <button className="link" onClick={() => setGeo({ l: lErf })}>übernehmen</button>
                </>
              )}
            </li>
          ) : e.r && !e.r.ok ? (
            <li className="warn">Auch mit einer Länge von 2·d reicht eine Passfeder nicht. Zwei Passfedern, ein größerer Durchmesser oder eine andere Verbindung helfen.</li>
          ) : null}
        </ul>
        {uebernahme && (
          <div className="actions">
            {uebernahme.patch ? (
              <>
                <button onClick={() => props.onPatch(uebernahme.patch!)}>
                  <Icon name="gestaltung" /> In die Gestaltung übernehmen
                </button>
                <span className="hint">{uebernahme.text}</span>
              </>
            ) : (
              <span className="hint">{uebernahme.fehler}</span>
            )}
          </div>
        )}

        <div className="grid three">
          {(el || last) && p.entwurf && (
            <SelectField
              label="Drehmoment"
              value={v.lastQuelle}
              options={[
                { value: 'entwurf', label: 'aus dem Entwurf' },
                { value: 'eigen', label: 'eigene Eingabe' },
              ]}
              onChange={(lastQuelle) => set({ lastQuelle })}
            />
          )}
          {!ausEntwurf && (
            <>
              <NumberField label={<>Nennmoment M<sub>tnenn</sub></>} unit="Nm" value={v.Mtnenn} min={0} onChange={(Mtnenn) => set({ Mtnenn })} />
              <NumberField label={<>Anwendungsfaktor K<sub>A</sub></>} value={v.KA} min={1} onChange={(KA) => set({ KA })} />
              <NumberField label="Faktor für Maximalbelastung" value={v.stossfaktor} min={1} onChange={(stossfaktor) => set({ stossfaktor })} hint="Mtmax = Faktor · KA · Mtnenn." />
            </>
          )}
          <NumberField
            label={<>Reibschlussmoment M<sub>tR,min</sub></>}
            unit="Nm"
            value={v.MtRmin}
            min={0}
            onChange={(MtRmin) => set({ MtRmin })}
            hint="Kleinstes Rutschmoment einer Übermaßpassung nach DIN 7190-1 für die nutfreie Bohrung. 0 bei Spiel- oder Übergangspassung."
          />
          <NumberField
            label={<>Lastspitzen N<sub>L</sub></>}
            value={v.NL}
            min={0}
            onChange={(NL) => set({ NL })}
            hint="Anzahl der Spitzenmomente (Anfahren, Blockieren) über die ganze Lebensdauer. Ab 10⁸ ist fL = 1; seltene Spitzen erlauben bis zum 1,5-fachen."
          />
          {(ausEntwurf ? e.eingabe?.MtmaxRueck : v.wechselnd) ? (
            <NumberField
              label={<>Lastrichtungswechsel N<sub>W</sub></>}
              value={v.NW}
              min={0}
              onChange={(NW) => set({ NW })}
              hint="Anzahl der Richtungswechsel des Moments über die Lebensdauer; fW = 2·NW^−0,1 ≤ 1 (DIN 6892, Gl. (25)). Bei einer Kurbel zwei Wechsel je Umdrehung."
            />
          ) : null}
          <NumberField
            label={<>Stützfaktor Welle f<sub>S</sub></>}
            value={v.fSWelle}
            min={1}
            onChange={(fSWelle) => set({ fSWelle })}
            hint="Der Wellenwerkstoff kommt aus den Wellendaten (Re = σS). DIN 6892, Tabelle B.1: 1,3 bis 1,7."
          />
        </div>
        {!ausEntwurf && <Checkbox label="Drehmoment wechselt die Richtung (Reversierbetrieb)" checked={v.wechselnd} onChange={(wechselnd) => set({ wechselnd })} />}

        <WerkstoffEingabe titel="Nabenwerkstoff" teil="nabe" w={v.nabe} onChange={(nabe) => set({ nabe })} />
        <WerkstoffEingabe titel="Passfederwerkstoff" teil="feder" w={v.feder} onChange={(feder) => set({ feder })} />

        {e.fehler ? (
          <ul className="notes">
            <li className="warn">{e.fehler}</li>
          </ul>
        ) : (
          e.r && (
            <>
              <ErgebnisTabelle r={e.r} />
              <DerivedBar items={passfederItems(e)} />
              {e.r.hinweise.length > 0 && (
                <ul className="notes">
                  {e.r.hinweise.map((h) => (
                    <li key={h} className="info">{h}</li>
                  ))}
                </ul>
              )}
            </>
          )
        )}
      </div>
    </section>
  );
}

/** Bearbeitungsseite des Moduls Verbindungen */
export function VerbindungenSeite({ p, set }: { p: Projekt; set: (patch: Partial<Projekt>) => void }) {
  const liste = verbindungen(p);
  const gespeichert = p.verbindungen ?? [];
  const speichere = (v: PassfederVerbindung) => set({ verbindungen: gespeichert.map((x) => (x.id === v.id ? v : x)) });
  const neu = (v: PassfederVerbindung) => set({ verbindungen: [...gespeichert, v] });
  const lasten = freieLasten(p);
  const anLast = new Set(lasten.map((x) => passfederAnLast(p, x)?.id));
  const federn = freiePassfedern(p).filter((x) => !anLast.has(x.id));
  return (
    <>
      <section className="card">
        <div className="card-body">
          <Explain title="Was hier berechnet wird">
            Passfederverbindungen nach DIN 6892, Methode B: Flächenpressung an Wellennut, Nabennut und Passfeder, dauerhaft
            mit dem äquivalenten Moment KA·Mtnenn und kurzzeitig mit dem Spitzenmoment. Eine Verbindung wird an einer Last des
            Entwurfs angelegt (Lage und Drehmoment), am besten vor der Gestaltung: Das Modul schlägt die kleinste ausreichende
            Normlänge vor und überträgt die Passfeder in den Nabensitz. Maße nach DIN 6885-1 passend zum Durchmesser. Die
            Kerbwirkung der Nut auf die Welle wird im Nachweis nach DIN 743 bewertet.
          </Explain>
          <div className="actions">
            {lasten.map((x) => (
              <button key={x.id} onClick={() => neu(verbindungAnLast(p, x))} title={`Nabe an der Last „${x.name}“ bei x = ${fmt(x.x)} mm`}>
                <Icon name="plus" /> An {x.name}
              </button>
            ))}
            {federn.map((x) => (
              <button key={x.id} onClick={() => neu(verbindungAusElement(p, x))} title="Passfeder aus der Gestaltung übernehmen">
                <Icon name="plus" /> {x.name}
              </button>
            ))}
            <button onClick={() => neu(neueVerbindung(p))}>
              <Icon name="plus" /> Eigene Verbindung
            </button>
          </div>
          {!liste.length && <p className="hint">Noch keine Verbindung angelegt.{p.entwurf ? ' Am einfachsten an einer Last mit Drehmoment, z. B. am Zahnrad oder an der Kupplung.' : ''}</p>}
        </div>
      </section>
      {liste.map(({ v, el }) => (
        <VerbindungKarte
          key={v.id}
          p={p}
          v={v}
          el={el}
          onChange={speichere}
          onPatch={set}
          onRemove={() => set({ verbindungen: gespeichert.filter((x) => x.id !== v.id) })}
        />
      ))}
    </>
  );
}
