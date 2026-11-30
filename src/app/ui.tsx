import { useEffect, useId, useState, type ReactNode } from 'react';
import { fmt, parseZahl } from './format';
import { InfoButton } from './help';

export function Field(props: {
  label: ReactNode;
  unit?: string;
  hint?: ReactNode;
  /** Tabelle zum Auswählen des Werts; wird über eine kleine Schaltfläche aufgeklappt */
  tabelle?: (schliessen: () => void) => ReactNode;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [tabOffen, setTabOffen] = useState(false);
  const showHint = props.hint && open;
  return (
    <div className={tabOffen ? 'field field-wide' : 'field'}>
      <div className="field-label">
        <label htmlFor={id}>{props.label}</label>
        {props.hint && <InfoButton open={open} onClick={() => setOpen(!open)} />}
        {props.tabelle && (
          <button type="button" className={tabOffen ? 'table-btn open' : 'table-btn'} aria-expanded={tabOffen} title="Wert aus Tabelle wählen" onClick={() => setTabOffen(!tabOffen)}>
            Tabelle
          </button>
        )}
      </div>
      <div className="field-input">
        {props.children(id)}
        {props.unit && <span className="unit">{props.unit}</span>}
      </div>
      {showHint && <p className="hint">{props.hint}</p>}
      {tabOffen && props.tabelle && <div className="table-pick">{props.tabelle(() => setTabOffen(false))}</div>}
    </div>
  );
}

/** Ein Tabellenwert: Zahl oder Bereich [von, bis] */
export type TabWert = number | [number, number];

export interface Wertetabelle {
  titel: string;
  quelle: string;
  /** Beschriftung der Zeilen- und Spaltenköpfe */
  ecke: string;
  spalten: { label: string; sub?: string }[];
  zeilen: { label: string; sub?: string; werte: (TabWert | null)[] }[];
  /** Hinweis unter der Tabelle */
  hinweis?: string;
}

/** Tabelle, in der man den passenden Wert anklickt (bei Bereichen wird der untere, sichere Wert übernommen) */
export function TabellenWahl(props: { tabelle: Wertetabelle; wert: number | undefined; onWahl: (v: number) => void }) {
  const t = props.tabelle;
  const wahl = (v: TabWert) => (Array.isArray(v) ? v[0] : v);
  return (
    <div className="pick-table">
      <div className="pick-title">{t.titel}</div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t.ecke}</th>
              {t.spalten.map((s) => (
                <th key={s.label}>
                  {s.label}
                  {s.sub && <div className="pick-sub">{s.sub}</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.zeilen.map((z) => (
              <tr key={z.label}>
                <th scope="row">
                  {z.label}
                  {z.sub && <div className="pick-sub">{z.sub}</div>}
                </th>
                {z.werte.map((v, i) => (
                  <td key={i} className="num">
                    {v === null ? (
                      '–'
                    ) : (
                      <button type="button" className={props.wert === wahl(v) ? 'pick-cell active' : 'pick-cell'} onClick={() => props.onWahl(wahl(v))}>
                        {Array.isArray(v) ? `${fmt(v[0])} … ${fmt(v[1])}` : fmt(v, 2)}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {t.hinweis && <p className="hint">{t.hinweis}</p>}
      <p className="pick-source">{t.quelle}</p>
    </div>
  );
}

/** Zahleneingabe mit deutschem Dezimalkomma */
export function NumberField(props: {
  label: ReactNode;
  value: number | undefined;
  onChange: (v: number) => void;
  unit?: string;
  hint?: ReactNode;
  min?: number;
  /** Auswahltabelle für den Wert */
  tabelle?: Wertetabelle;
}) {
  const [text, setText] = useState(props.value === undefined ? '' : fmt(props.value, 6).replace(/\./g, ''));
  useEffect(() => {
    const current = parseZahl(text);
    if (props.value !== undefined && current !== props.value) setText(fmt(props.value, 6).replace(/\./g, ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.value]);
  const v = parseZahl(text);
  const invalid = text !== '' && (Number.isNaN(v) || (props.min !== undefined && v < props.min));
  return (
    <Field
      label={props.label}
      unit={props.unit}
      hint={props.hint}
      tabelle={
        props.tabelle
          ? (schliessen) => (
              <TabellenWahl
                tabelle={props.tabelle!}
                wert={props.value}
                onWahl={(v) => {
                  props.onChange(v);
                  schliessen();
                }}
              />
            )
          : undefined
      }
    >
      {(id) => (
        <input
          id={id}
          inputMode="decimal"
          className={invalid ? 'invalid' : undefined}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const n = parseZahl(e.target.value);
            if (e.target.value.trim() !== '' && !Number.isNaN(n)) props.onChange(n);
          }}
        />
      )}
    </Field>
  );
}

export function SelectField<T extends string | number>(props: {
  label: ReactNode;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: ReactNode;
}) {
  return (
    <Field label={props.label} hint={props.hint}>
      {(id) => (
        <select
          id={id}
          value={String(props.value)}
          onChange={(e) => {
            const o = props.options.find((x) => String(x.value) === e.target.value);
            if (o) props.onChange(o.value);
          }}
        >
          {props.options.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Checkbox(props: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      {props.label}
    </label>
  );
}

export function Badge(props: { ok: boolean; children: ReactNode }) {
  return <span className={props.ok ? 'badge ok' : 'badge fail'}>{props.children}</span>;
}
