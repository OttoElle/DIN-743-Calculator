import type { Befund } from './befund';
import { fmt, fmtS } from './format';
import type { VerbindungsErgebnis } from './passfederModel';

const TEIL = { welle: 'Welle', nabe: 'Nabe', feder: 'Passfeder' } as const;

/** Warum eine Welle-Nabe-Verbindung nicht hält und was hilft */
export function verbindungBefunde(e: VerbindungsErgebnis): Befund[] {
  const out: Befund[] = [];
  if (e.r && e.eingabe) {
    const r = e.r;
    const x = e.eingabe;
    for (const k of ['welle', 'nabe', 'feder'] as const) {
      const t = r[k];
      const S = Math.min(t.SFeq, t.SFmax);
      if (S >= 1) continue;
      const spitze = t.SFmax < t.SFeq;
      const w = x[k];
      out.push({
        titel: <>Flächenpressung {TEIL[k]}</>,
        vergleich: spitze ? (
          <>p<sub>max</sub> = {fmt(t.p_max, 0)} N/mm², zulässig f<sub>L</sub>·p<sub>zul</sub> = {fmt(t.fL * t.pzul, 0)} N/mm²</>
        ) : (
          <>p<sub>eq</sub> = {fmt(t.p_eq, 0)} N/mm², zulässig f<sub>W</sub>·p<sub>zul</sub> = {fmt(t.fW * t.pzul, 0)} N/mm²</>
        ),
        ursachen: [
          <>
            Moment {spitze ? <>M<sub>tmax</sub> = {fmt(r.Mtmax, 0)}</> : <>M<sub>teq</sub> = {fmt(r.Mteq, 0)}</>} Nm auf die tragende Länge l<sub>tr</sub> = {fmt(r.ltr, 1)} mm
            {x.anzahl === 2 ? ' (zwei Passfedern)' : ''} und die tragende Nuttiefe {fmt(k === 'nabe' ? r.t2tr : r.t1tr, 2)} mm.
          </>,
          ...(r.Klambda > 1.2 ? [<>Lastverteilung K<sub>λ</sub> = {fmt(r.Klambda, 2)}: Die Pressung ist am höchstbelasteten Ende so viel größer als im Mittel.</>] : []),
          <>
            p<sub>zul</sub> = {fmt(t.pzul, 0)} N/mm² aus {w.sproede ? <>R<sub>m</sub></> : <>R<sub>e</sub></>} = {fmt(w.R, 0)} N/mm² ({w.name || TEIL[k]}).
            {spitze && t.fL < 1.5 ? <> Lastspitzen N<sub>L</sub> = {fmt(x.NL)} lassen f<sub>L</sub> = {fmt(t.fL, 2)} zu.</> : null}
            {!spitze && t.fW < 1 ? <> Richtungswechsel mindern auf f<sub>W</sub> = {fmt(t.fW, 2)}.</> : null}
          </>,
        ],
        hilfen: [
          <>Längere Passfeder bzw. Nabe: l<sub>tr</sub> etwa ≥ {fmt(r.ltr / S, 0)} mm (Normlänge wählen, K<sub>λ</sub> ändert sich mit).</>,
          ...(x.anzahl === 1 ? [<>Zweite Passfeder um 180° versetzt (Anzahl 2).</>] : []),
          <>
            Festerer Werkstoff für {TEIL[k] === 'Passfeder' ? 'die Passfeder' : `die ${TEIL[k]}`}: {w.sproede ? <>R<sub>m</sub></> : <>R<sub>e</sub></>} ≥ {fmt(w.R / S, 0)} N/mm².
          </>,
          ...(x.a0Rel !== 0.5 ? [<>Momenteinleitung in Nabenmitte (a0/l<sub>tr</sub> = 0,5) senkt K<sub>λ</sub>.</>] : []),
          <>Bei hohen oder wechselnden Momenten: Pressverband oder Profilwelle statt Passfeder.</>,
        ],
      });
    }
  }
  if (e.pv) {
    const r = e.pv.r;
    const x = e.pv.eingabe;
    const passung = e.pv.passung ? ` (${e.pv.passung})` : '';
    if (!r.okFestigkeit)
      out.push({
        titel: <>Festigkeit beim Höchstübermaß</>,
        vergleich: <>p = {fmt(r.max.p, 0)} N/mm², zulässig Nabe {fmt(r.pzulA, 0)} / Welle {fmt(r.pzulI, 0)} N/mm²</>,
        ursachen: [
          <>Höchstübermaß U<sub>g</sub> = {fmt(x.Ug, 0)} µm{passung} ergibt wirksam {fmt(r.max.Uw, 0)} µm.</>,
          <>Durchmesserverhältnis Q<sub>A</sub> = d/D = {fmt(r.QA, 2)}: Je größer, desto dünner die Nabe und desto kleiner ihr zulässiger Fugendruck.</>,
        ],
        hilfen: [
          <>Passung mit kleinerem Höchstübermaß wählen.</>,
          <>Größerer Nabenaußendurchmesser D (Q<sub>A</sub> ≤ 0,5 anstreben).</>,
          <>Festerer Nabenwerkstoff (R<sub>e</sub> der Nabe).</>,
          ...(!x.plastisch ? [<>Elastisch-plastische Auslegung zulassen, wenn die Bedingungen erfüllt sind.</>] : []),
        ],
      });
    if (!r.okRutschen) {
      const SrMin = Math.min(r.SrEq / x.Sr, r.SrMax);
      out.push({
        titel: <>Rutschsicherheit</>,
        vergleich: (
          <>
            S<sub>r</sub> = {fmtS(r.SrEq)}, gefordert {fmtS(x.Sr)}
            {r.SrMax < 1 ? <>; beim Spitzenmoment {fmtS(r.SrMax)} &lt; 1</> : null}
          </>
        ),
        ursachen: [
          <>Übertragbares Moment T<sub>r</sub> = {fmt(r.Tr, 0)} Nm mit dem Mindestübermaß U<sub>k</sub> = {fmt(x.Uk, 0)} µm{passung}, wirksam {fmt(r.min.Uw, 0)} µm, Fugendruck {fmt(r.min.p, 1)} N/mm².</>,
          <>Moment K<sub>A</sub>·T = {fmt(x.Teq, 0)} Nm, Spitze {fmt(x.Tmax, 0)} Nm; Haftbeiwert ν = {fmt(x.nu, 2)}.</>,
          ...(r.u > 0 && r.pn < r.min.p * 0.9 ? [<>Fliehkraft senkt den Fugendruck bei n auf {fmt(r.pn, 1)} N/mm².</>] : []),
        ],
        hilfen: [
          <>Passung mit größerem Mindestübermaß (Fugendruck und T<sub>r</sub> wachsen etwa linear mit dem wirksamen Übermaß, nötig etwa Faktor {fmt(1 / SrMin, 2)}).</>,
          <>Längere Fuge: T<sub>r</sub> wächst linear mit l<sub>F</sub>, also l<sub>F</sub> ≥ {fmt(x.lF / SrMin, 0)} mm.</>,
          <>Feinere Fugenflächen (kleinere Rz) verlieren weniger Übermaß beim Glätten.</>,
          ...(x.fuegeart === 'laengs' ? [<>Querpressverband (Schrumpfen) statt Einpressen: höherer Haftbeiwert.</>] : []),
        ],
      });
    }
    if (!r.okFuegen)
      out.push({
        titel: <>Fügetemperatur</>,
        vergleich: <>erforderlich {fmt(r.tAerf, 0)} °C, zulässig {fmt(x.tAzul, 0)} °C</>,
        ursachen: [<>Fügespiel plus Höchstübermaß U = {fmt(r.UF, 0)} µm muss allein über die Erwärmung der Nabe entstehen.</>],
        hilfen: [<>Welle zusätzlich unterkühlen (Trockeneis, flüssiger Stickstoff).</>, <>Passung mit kleinerem Höchstübermaß.</>, <>Längspressverband (Einpressen) statt Schrumpfen.</>],
      });
  }
  if (e.pw) {
    const r = e.pw.r;
    const x = e.pw.eingabe;
    const S = Math.min(r.SEq, r.SMax);
    if (S < 1)
      out.push({
        titel: <>Flächenpressung {e.pw.bezeichnung}</>,
        vergleich: r.SMax < r.SEq ? <>p<sub>max</sub> = {fmt(r.pMax, 0)} N/mm², zulässig {fmt(x.pzul, 0)} N/mm²</> : <>p<sub>eq</sub> = {fmt(r.pEq, 0)} N/mm², zulässig {fmt(x.pzul, 0)} N/mm²</>,
        ursachen: [
          <>Moment auf {r.i} Flanken mit tragender Höhe {fmt(r.htr, 2)} mm über L = {fmt(r.Lr, 0)} mm{x.L > r.Lr + 1e-6 ? ' (angesetzt höchstens 1,3·d)' : ''}.</>,
          <>p<sub>zul</sub> = {fmt(x.pzul, 0)} N/mm² vom schwächeren Werkstoff.</>,
        ],
        hilfen: [
          ...(x.L <= r.Lr + 1e-6 ? [<>Längere Nabe: Pressung sinkt mit L, bis 1,3·d angerechnet.</>] : []),
          <>Größeres Profil (mehr Flanken, größerer Durchmesser).</>,
          <>Festerer Werkstoff von Welle oder Nabe.</>,
        ],
      });
  }
  return out;
}
