import { useEffect, useId, useState, type ReactNode } from 'react';
import { fmt, parseZahl } from './format';
import { InfoButton, useHelp } from './help';

export function Field(props: { label: ReactNode; unit?: string; hint?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  const { ausfuehrlich } = useHelp();
  const [open, setOpen] = useState(false);
  const showHint = props.hint && (ausfuehrlich || open);
  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={id}>{props.label}</label>
        {props.hint && !ausfuehrlich && <InfoButton open={open} onClick={() => setOpen(!open)} />}
      </div>
      <div className="field-input">
        {props.children(id)}
        {props.unit && <span className="unit">{props.unit}</span>}
      </div>
      {showHint && <p className="hint">{props.hint}</p>}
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
    <Field label={props.label} unit={props.unit} hint={props.hint}>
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
