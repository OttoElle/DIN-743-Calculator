import { MATERIALS, MATERIAL_GROUP_LABELS, K1, type MaterialGroup } from '../core';
import { K1Diagramm } from './Diagrams';
import { fmt, fmtS } from './format';
import { Collapsible, Explain } from './help';
import { kerbLabel } from './labels';
import { berechne, exportiere, neuerQuerschnitt, uid, werkstoff, type Projekt, type Querschnitt } from './model';
import { Badge, Checkbox, NumberField, SelectField } from './ui';

const GRUPPEN = Object.keys(MATERIAL_GROUP_LABELS) as MaterialGroup[];

export function ProjectView(props: {
  projekt: Projekt;
  onChange: (p: Projekt) => void;
  onOpen: (qid: string) => void;
  onDelete: () => void;
}) {
  const p = props.projekt;
  const set = (patch: Partial<Projekt>) => props.onChange({ ...p, ...patch });
  const w = werkstoff(p);

  const addQuerschnitt = () => {
    const last = p.querschnitte[p.querschnitte.length - 1];
    const q = neuerQuerschnitt(p.querschnitte.length + 1, last?.d ?? 40);
    set({ querschnitte: [...p.querschnitte, q] });
    props.onOpen(q.id);
  };
  const duplicate = (q: Querschnitt) => {
    const copy = { ...structuredClone(q), id: uid(), name: `${q.name} (Kopie)` };
    const i = p.querschnitte.indexOf(q);
    set({ querschnitte: [...p.querschnitte.slice(0, i + 1), copy, ...p.querschnitte.slice(i + 1)] });
  };
  const remove = (q: Querschnitt) => {
    if (confirmDelete(`„${q.name}“ löschen?`)) set({ querschnitte: p.querschnitte.filter((x) => x !== q) });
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
      <section className="card">
        <div className="card-head">
          <h2>Bauteil</h2>
          <div className="actions">
            <a className="button primary" href={`#/p/${p.id}/bericht`}>
              Bericht / PDF
            </a>
            <button onClick={() => exportiere(p)}>Exportieren</button>
            <button className="danger" onClick={() => confirmDelete(`Projekt „${p.name}“ löschen?`) && props.onDelete()}>
              Löschen
            </button>
          </div>
        </div>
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
      </section>

      <section className="card">
        <h2>Werkstoff und Wärmebehandlung</h2>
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
            onChange={(deff) => set({ deff })}
            hint={
              <>
                Ohne genauere Kenntnis der größte Durchmesser der Welle. Ergibt K<sub>1</sub> = {fmt(K1(p.deff, w.group, 'B'))}{' '}
                (σ<sub>B</sub>) und {fmt(K1(p.deff, w.group, 'S'))} (σ<sub>S</sub>).
              </>
            }
          />
        </div>
        <Collapsible summary="Diagramm zum technologischen Größeneinfluss">
          <Explain>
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
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Kritische Querschnitte</h2>
          <button className="primary" onClick={addQuerschnitt}>
            + Querschnitt
          </button>
        </div>
        <Explain>
          Nachzuweisen sind alle Stellen, an denen Kerbe und Belastung zusammentreffen: Absätze an Lager- und Zahnradsitzen,
          Passfedernuten, Sicherungsringnuten und Stellen mit großem Biegemoment.
        </Explain>
        {p.querschnitte.length === 0 ? (
          <p className="empty">Noch keine Querschnitte angelegt.</p>
        ) : (
          <div className="table-wrap">
            <table className="sections">
              <thead>
                <tr>
                  <th>Querschnitt</th>
                  <th>Kerbe</th>
                  <th className="num">d in mm</th>
                  <th className="num">S Dauerbruch</th>
                  <th className="num">S Verformung</th>
                  <th></th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {p.querschnitte.map((q, i) => {
                  const { result, fehler } = berechne(p, q);
                  return (
                    <tr key={q.id}>
                      <td>
                        <button className="link" onClick={() => props.onOpen(q.id)}>
                          {q.name}
                        </button>
                      </td>
                      <td>{kerbLabel(q.notch.kind)}</td>
                      <td className="num">{fmt(q.d)}</td>
                      <td className="num">{result && !fehler ? fmtS(result.SD) : '–'}</td>
                      <td className="num">{result && !fehler ? fmtS(result.SF) : '–'}</td>
                      <td>{fehler ? <span className="muted">unvollständig</span> : result && <Badge ok={result.ok}>{result.ok ? 'erfüllt' : 'nicht erfüllt'}</Badge>}</td>
                      <td className="row-actions">
                        <button title="nach oben" aria-label="nach oben" disabled={i === 0} onClick={() => move(q, -1)}>↑</button>
                        <button title="nach unten" aria-label="nach unten" disabled={i === p.querschnitte.length - 1} onClick={() => move(q, 1)}>↓</button>
                        <button title="duplizieren" onClick={() => duplicate(q)}>Kopie</button>
                        <button title="löschen" className="danger" onClick={() => remove(q)}>✕</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function confirmDelete(text: string): boolean {
  return window.confirm(text);
}
