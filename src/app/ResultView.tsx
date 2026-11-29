import type { CrossSectionResult, LoadType } from '../core';
import { fmt, fmtS } from './format';
import { BEANSPRUCHUNG } from './labels';
import type { BauteilArt } from './model';
import { Badge } from './ui';

interface Row {
  label: React.ReactNode;
  unit?: string;
  value: (l: LoadType) => number | string | undefined;
  ref?: string;
  digits?: number;
}

export function ResultView({ result: r, art }: { result: CrossSectionResult; art: BauteilArt }) {
  const aktiv = (['zd', 'b', 't'] as LoadType[]).filter((l) => {
    const c = r.components[l];
    return (art === 'welle' || l !== 't') && (c.m !== 0 || c.a !== 0 || c.max !== 0);
  });
  const cols: LoadType[] = aktiv.length ? aktiv : ['b'];
  const c = r.components;

  const rows: Row[] = [
    { label: 'Mittelspannung', unit: 'N/mm²', value: (l) => c[l].m, ref: '743-1 Tab. 1', digits: 1 },
    { label: 'Spannungsamplitude', unit: 'N/mm²', value: (l) => c[l].a, ref: '743-1 Tab. 1', digits: 1 },
    { label: 'Maximalspannung', unit: 'N/mm²', value: (l) => c[l].max, ref: '743-1 Tab. 4', digits: 1 },
    { label: 'Formzahl α', value: (l) => c[l].notch.alpha, ref: '743-2 Abschn. 5' },
    { label: "bez. Spannungsgefälle G'", unit: '1/mm', value: (l) => c[l].notch.G, ref: '743-2 Tab. 2' },
    { label: 'Stützzahl n', value: (l) => c[l].notch.n, ref: '743-2 Gl. (5)' },
    { label: <>Kerbwirkungszahl β(d<sub>BK</sub>)</>, value: (l) => c[l].notch.betaDBK, ref: '743-2 Abschn. 4.2' },
    { label: <>K<sub>3</sub>(d<sub>BK</sub>) / K<sub>3</sub>(d)</>, value: (l) => (c[l].notch.K3d ? `${fmt(c[l].notch.K3dBK)} / ${fmt(c[l].notch.K3d)}` : undefined), ref: '743-2 Gl. (17)' },
    { label: 'Kerbwirkungszahl β', value: (l) => c[l].notch.beta, ref: '743-2 Gl. (3)/(4)' },
    { label: <>Größeneinfluss K<sub>2</sub>(d)</>, value: (l) => c[l].K2, ref: '743-2 Gl. (16)' },
    { label: <>Rauheitsfaktor K<sub>F</sub></>, value: (l) => c[l].notch.KF, ref: '743-2 Abschn. 7' },
    { label: <>Verfestigung K<sub>V</sub></>, value: (l) => c[l].KV, ref: '743-2 Tab. 4' },
    { label: 'Gesamteinflussfaktor K', value: (l) => c[l].K, ref: '743-1 Gl. (8)/(9)' },
    { label: <>Werkstoff-Wechselfestigkeit (d<sub>B</sub>)</>, unit: 'N/mm²', value: (l) => c[l].W, ref: '743-3 Gl. (1)–(3)', digits: 1 },
    { label: 'Bauteil-Wechselfestigkeit', unit: 'N/mm²', value: (l) => c[l].WK, ref: '743-1 Gl. (5)–(7)', digits: 1 },
    { label: 'Mittelspannungsempfindlichkeit ψ', value: (l) => c[l].psi, ref: '743-1 Gl. (20)–(22)', digits: 4 },
    { label: 'ertragbare Amplitude ADK', unit: 'N/mm²', value: (l) => c[l].adk?.ADK, ref: '743-1 Abschn. 4.3', digits: 1 },
    { label: 'angewendete Gleichung', value: (l) => (c[l].adk ? `743-1 ${c[l].adk!.gleichung}` : undefined) },
    { label: <>statische Stützwirkung K<sub>2F</sub></>, value: (l) => c[l].K2F, ref: '743-1 Tab. 3' },
    { label: <>Erhöhungsfaktor γ<sub>F</sub></>, value: (l) => c[l].gammaF, ref: '743-1 Tab. 2' },
    { label: 'Bauteilfließgrenze FK', unit: 'N/mm²', value: (l) => c[l].FK, ref: '743-1 Gl. (31)/(32)', digits: 1 },
  ];

  const nachweise = [
    { name: 'Dauerbruch', S: r.SD, ref: 'DIN 743-1, Gl. (2)' },
    { name: 'bleibende Verformung', S: r.SF, ref: 'DIN 743-1, Gl. (25)' },
    ...(r.SA !== undefined ? [{ name: 'Anriss der Randschicht', S: r.SA, ref: 'DIN 743-1, Gl. (28)' }] : []),
  ];
  const massgebend = nachweise.reduce((a, b) => (b.S < a.S ? b : a));

  return (
    <div className="result">
      <div className="result-cards">
        {nachweise.map((n) => (
          <div key={n.name} className={n.S >= r.Smin ? 'result-card ok' : 'result-card fail'}>
            <div className="result-label">Sicherheit gegen {n.name}</div>
            <div className="result-value">{fmtS(n.S)}</div>
            <div className="result-ref">
              {n.ref} · S<sub>min</sub> = {fmtS(r.Smin)}
            </div>
          </div>
        ))}
      </div>
      <p>
        <Badge ok={r.ok}>{r.ok ? 'Nachweis erfüllt' : 'Nachweis nicht erfüllt'}</Badge> Maßgebend ist der Nachweis gegen {massgebend.name}.
      </p>

      {r.notes.length > 0 && (
        <ul className="notes">
          {r.notes.map((n, i) => (
            <li key={i} className={n.level}>
              {n.text}
            </li>
          ))}
        </ul>
      )}

      <h3>Werkstoff</h3>
      <div className="table-wrap">
        <table className="values">
          <tbody>
            <tr><td>K<sub>1</sub>(d<sub>eff</sub>) für σ<sub>B</sub></td><td className="num">{fmt(r.K1B)}</td><td className="ref">743-2 Gl. ({r.k1GleichungB})</td></tr>
            <tr><td>K<sub>1</sub>(d<sub>eff</sub>) für σ<sub>S</sub></td><td className="num">{fmt(r.K1S)}</td><td className="ref">743-2 Gl. ({r.k1GleichungS})</td></tr>
            <tr><td>σ<sub>B</sub>(d) in N/mm²</td><td className="num">{fmt(r.sigmaBd, 1)}</td><td className="ref">σ<sub>B</sub>(d<sub>B</sub>) · K<sub>1</sub></td></tr>
            <tr><td>σ<sub>S</sub>(d) in N/mm²</td><td className="num">{fmt(r.sigmaSd, 1)}</td><td className="ref">σ<sub>S</sub>(d<sub>B</sub>) · K<sub>1</sub></td></tr>
            {r.rho !== undefined && <tr><td>Strukturradius ρ* in mm</td><td className="num">{fmt(r.rho, 4)}</td><td className="ref">743-2 Abschn. 4.2.4</td></tr>}
            <tr><td>Vergleichsmittelspannung σ<sub>mv</sub> in N/mm²</td><td className="num">{fmt(r.sigmaMv, 1)}</td><td className="ref">743-1 Gl. (23)</td></tr>
            <tr><td>Vergleichsmittelspannung τ<sub>mv</sub> in N/mm²</td><td className="num">{fmt(r.tauMv, 1)}</td><td className="ref">743-1 Gl. (24)</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Rechengang je Beanspruchungsart</h3>
      <div className="table-wrap">
        <table className="values">
          <thead>
            <tr>
              <th>Größe</th>
              {cols.map((l) => (
                <th key={l} className="num">{BEANSPRUCHUNG[l]}</th>
              ))}
              <th>Quelle</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((row) => cols.some((l) => row.value(l) !== undefined))
              .map((row, i) => (
                <tr key={i}>
                  <td>
                    {row.label}
                    {row.unit && <span className="muted"> in {row.unit}</span>}
                  </td>
                  {cols.map((l) => {
                    const v = row.value(l);
                    return (
                      <td key={l} className="num">
                        {typeof v === 'number' ? fmt(v, row.digits ?? 3) : (v ?? '–')}
                      </td>
                    );
                  })}
                  <td className="ref">{row.ref}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
