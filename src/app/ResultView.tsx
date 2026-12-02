import type { CrossSectionResult, LoadType } from '../core';
import { fmt, fmtS } from './format';
import { BEANSPRUCHUNG } from './labels';
import { ermuedung, type BauteilArt } from './model';
import { fmtN, NACHWEISART } from './BetriebView';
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
    { name: ermuedung(r).name, S: ermuedung(r).S, ref: ermuedung(r).ref },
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

      {!r.ok && <Stellschrauben r={r} cols={cols} dauer={massgebend.name !== 'bleibende Verformung'} />}

      {r.notes.length > 0 && (
        <ul className="notes">
          {r.notes.map((n, i) => (
            <li key={i} className={n.level}>
              {n.text}
            </li>
          ))}
        </ul>
      )}

      {r.teil4 && <Teil4Tabelle r={r} cols={cols} />}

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

/** Zwischenwerte des Nachweises nach DIN 743-4 */
function Teil4Tabelle({ r, cols }: { r: CrossSectionResult; cols: LoadType[] }) {
  const t = r.teil4!;
  const k = cols.filter((l) => t.komponenten[l]);
  const zeile = (label: React.ReactNode, f: (l: LoadType) => number | undefined, ref: string, digits = 3) => (
    <tr>
      <td>{label}</td>
      {k.map((l) => (
        <td key={l} className="num">{fmt(f(l), digits)}</td>
      ))}
      <td className="ref">{ref}</td>
    </tr>
  );
  return (
    <>
      <h3>Ermüdung nach DIN 743-4</h3>
      <p className="muted">
        {NACHWEISART[t.art]}
        {t.kollektiv ? `; Σni = ${fmtN(t.kollektiv.summeN)}, N* = ${fmtN(t.kollektiv.Nstern)}, ${t.kollektiv.dauerbereich ? 'Dauerfestigkeitsbereich' : 'Zeitfestigkeitsbereich'}` : `; NL = ${fmtN(t.NL)}`}
        . Zum Vergleich S<sub>D</sub> nach DIN 743-1 = {fmtS(r.SD)}.
      </p>
      {k.length > 0 && (
        <div className="table-wrap">
          <table className="values">
            <thead>
              <tr>
                <th>Größe</th>
                {k.map((l) => (
                  <th key={l} className="num">{BEANSPRUCHUNG[l]}</th>
                ))}
                <th>Quelle</th>
              </tr>
            </thead>
            <tbody>
              {zeile('Wöhlerlinienexponent q', (l) => t.komponenten[l]!.q, '743-4, 4.2.1.3')}
              {t.kollektiv && zeile(<>Amplitude der größten Stufe<span className="muted"> in N/mm²</span></>, (l) => t.komponenten[l]!.a1, '743-4, Gl. (6)', 1)}
              {t.kollektiv && zeile('Völligkeit ν', (l) => t.komponenten[l]!.nu, '743-4, Gl. (9)/(10)')}
              {t.kollektiv && zeile(<>Kollektivfaktor K<sub>K</sub></>, (l) => t.komponenten[l]!.KK, '743-4, Gl. (7)')}
              {zeile(<>schädigungsäquivalente Amplitude<span className="muted"> in N/mm²</span></>, (l) => t.komponenten[l]!.aEq, '743-4, Gl. (6)', 1)}
              {zeile(<>{k.some((l) => t.komponenten[l]!.zeit) ? 'Zeitfestigkeit ANK' : 'ertragbare Amplitude ADK'}<span className="muted"> in N/mm²</span></>, (l) => t.komponenten[l]!.festigkeit, k.some((l) => t.komponenten[l]!.zeit) ? '743-4, Gl. (2)/(3)' : '743-1, 4.3', 1)}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Hinweise, womit sich ein nicht erfüllter Nachweis verbessern lässt, nach dem maßgebenden Einfluss geordnet */
function Stellschrauben({ r, cols, dauer }: { r: CrossSectionResult; cols: LoadType[]; dauer: boolean }) {
  const c = r.components;
  const tipps: React.ReactNode[] = [];
  if (dauer) {
    const betaMax = Math.max(...cols.map((l) => c[l].notch.beta ?? 1));
    const KF = Math.min(...cols.map((l) => c[l].notch.KF ?? 1));
    if (betaMax > 1.8) tipps.push(<>Kerbe entschärfen: größerer Übergangsradius, kleinerer Absatz (D/d) oder Entlastungskerbe (β = {fmt(betaMax)}).</>);
    if (KF < 0.9) tipps.push(<>Feinere Oberfläche im Kerbgrund, z. B. geschliffen statt gedreht (K<sub>F</sub> = {fmt(KF)}).</>);
    tipps.push(<>Größerer Durchmesser: die Spannungen sinken mit d³.</>);
    tipps.push(<>Festerer Werkstoff oder Vergüten; bei hochfesten Stählen wirken Kerbe und Rauheit stärker.</>);
    if (r.components[cols[0]].KV <= 1) tipps.push(<>Randschicht verfestigen (Festwalzen, Kugelstrahlen, Nitrieren), K<sub>V</sub> in den Wellendaten.</>);
  } else {
    tipps.push(<>Faktor für Maximalbelastung prüfen; er geht hier direkt ein.</>);
    tipps.push(<>Größerer Durchmesser oder Werkstoff mit höherer Streckgrenze.</>);
  }
  return (
    <div className="stellschrauben">
      <div className="stellschrauben-titel">Was hilft</div>
      <ul>
        {tipps.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}
