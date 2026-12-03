import { ISO_VG, oelViskositaet } from '../core';
import type { Befund } from './befund';
import { fmt, fmtS } from './format';
import type { LagerErgebnis, Lagerauslegung } from './lagerModel';

/** Ölsorte, mit der κ ≥ 1 wird */
function vgHilfe(l: Lagerauslegung, nu1: number) {
  const sm = l.schmierung;
  if (sm.eingabe !== 'vg') return [<>Öl mit ν ≥ {fmt(nu1, 0)} mm²/s bei Betriebstemperatur.</>];
  const vg = ISO_VG.map(([v]) => v).find((v) => v > sm.vg && oelViskositaet(v, sm.t) >= nu1);
  return [
    vg ? (
      <>Zäheres Öl: ab ISO VG {vg} ist bei {fmt(sm.t)} °C κ ≥ 1.</>
    ) : (
      <>Auch ISO VG 680 erreicht bei {fmt(sm.t)} °C nicht ν<sub>1</sub> = {fmt(nu1, 0)} mm²/s; Betriebstemperatur senken oder Schmierstoff nach Herstellerempfehlung für langsam drehende Lager.</>
    ),
  ];
}

/** Warum Lebensdauer oder statische Tragsicherheit einer Lagerstelle nicht reichen und was hilft */
export function lagerBefunde(l: Lagerauslegung, r: LagerErgebnis): Befund[] {
  const out: Befund[] = [];
  for (const k of ['A', 'B'] as const) {
    const s = r[k];
    const L = s.leben;
    if (!s.okLeben && L && l.rechnung === 'erweitert' && L.kappaRechnung < 0.1) {
      out.push({
        titel: <>Lebensdauer Lager {k} nicht nachweisbar</>,
        vergleich: (
          <>
            κ = {fmt(L.kappa, 3)}, Gültigkeitsbereich κ ≥ 0,1
          </>
        ),
        ursachen: [
          <>
            κ = ν/ν<sub>1</sub> = {fmt(r.nu, 1)}/{fmt(L.nu1, 0)}: Bei n = {fmt(r.n)} 1/min und d<sub>m</sub> = {fmt(L.dm, 1)} mm bildet sich praktisch kein tragender Schmierfilm. Für κ &lt; 0,1 ist a<sub>ISO</sub> in
            DIN ISO 281 nicht definiert; L<sub>10h</sub> = {fmt(L.L10h, 0)} h wäre hier nicht auf der sicheren Seite.
          </>,
        ],
        hilfen: [
          ...vgHilfe(l, L.nu1),
          ...(!l.schmierung.ep ? [<>Öl mit wirksamen EP-Zusätzen: dann darf bei e<sub>C</sub> ≥ 0,2 mit κ = 1 gerechnet werden.</>] : []),
          <>Für sehr langsam drehende Lager die Schmierung mit dem Hersteller abstimmen (Fett mit hoher Grundölviskosität).</>,
        ],
      });
      continue;
    }
    if (!s.okLeben && L) {
      const erweitert = L.Lnmh !== undefined;
      const ursachen: Befund['ursachen'] = [];
      const hilfen: Befund['hilfen'] = [];
      // Lnmh ∝ C^p bei sonst gleichen Werten (aISO hängt nicht von C ab)
      const Cnoetig = s.lager.C * (r.LhSoll / s.Lh) ** (1 / L.p);
      const faktor = erweitert ? L.Lnmh! / L.L10h : 1;
      const schmierfilm = erweitert && L.kappa < 1;
      if (erweitert && faktor < 0.8) {
        ursachen.push(
          <>
            a<sub>1</sub>·a<sub>ISO</sub> = {fmt(faktor, 2)}: Die erweiterte Lebensdauer ist nur {fmt(faktor * 100, 0)} % der nominellen L<sub>10h</sub> = {fmt(L.L10h, 0)} h.
          </>,
        );
        if (schmierfilm)
          ursachen.push(
            <>
              κ = ν/ν<sub>1</sub> = {fmt(r.nu, 1)}/{fmt(L.nu1, 0)} = {fmt(L.kappa, 2)}: Der Schmierfilm ist zu dünn. Bei n = {fmt(r.n)} 1/min und d<sub>m</sub> = {fmt(L.dm, 1)} mm
              braucht das Lager ν<sub>1</sub> = {fmt(L.nu1, 0)} mm²/s{L.nu1 > 3 * r.nu ? ', vor allem wegen der kleinen Drehzahl' : ''}.
            </>,
          );
        if (L.x < 0.2)
          ursachen.push(
            <>
              e<sub>C</sub>·C<sub>u</sub>/P = {fmt(L.x, 3)}: Last weit über der Ermüdungsgrenzbelastung oder starke Verunreinigung (e<sub>C</sub> = {fmt(l.schmierung.eC)}).
            </>,
          );
      }
      if (L.L10h < r.LhSoll)
        ursachen.push(
          <>
            Tragzahl C = {fmt(s.lager.C / 1000, 1)} kN bei P<sub>eq</sub> = {fmt(L.Peq, 0)} N reicht {erweitert ? 'schon ' : ''}für L<sub>10h</sub> nicht ({fmt(L.L10h, 0)} h).
          </>,
        );

      if (schmierfilm) {
        const sm = l.schmierung;
        hilfen.push(...vgHilfe(l, L.nu1));
        if (!sm.ep) hilfen.push(<>Öl mit wirksamen EP-Zusätzen: dann darf bei e<sub>C</sub> ≥ 0,2 mit κ = 1 gerechnet werden.</>);
      }
      hilfen.push(
        <>
          Lager mit größerer Tragzahl: C ≥ {fmt(Cnoetig / 1000, 1)} kN bei sonst gleichen Werten (schwerere Reihe, z. B. 63.. statt 62.., oder Rollenlager).
        </>,
      );
      if (erweitert && L.x < 0.2) hilfen.push(<>Sauberkeit verbessern (Filterung, Dichtung), damit e<sub>C</sub> steigt.</>);
      hilfen.push(<>Geforderte Lebensdauer L<sub>h</sub> = {fmt(r.LhSoll, 0)} h mit der Aufgabenstellung abgleichen.</>);
      out.push({
        titel: <>Lebensdauer Lager {k}</>,
        vergleich: (
          <>
            {erweitert ? <>L<sub>nmh</sub></> : <>L<sub>10h</sub></>} = {fmt(s.Lh, 0)} h, gefordert {fmt(r.LhSoll, 0)} h
          </>
        ),
        ursachen,
        hilfen,
      });
    }
    if (!s.okStatisch) {
      const st = s.statisch;
      out.push({
        titel: <>Statische Tragsicherheit Lager {k}</>,
        vergleich: (
          <>
            S<sub>0</sub> = {fmtS(st.S0)}, Richtwert {fmtS(st.S0min)}
          </>
        ),
        ursachen: [
          <>
            Statisch äquivalente Höchstlast P<sub>0</sub> = {fmt(st.P0, 0)} N (mit K<sub>A</sub> = {fmt(r.KA)} und Faktor für Maximalbelastung {fmt(r.stossfaktor)}) gegen C<sub>0</sub> = {fmt(s.lager.C0 / 1000, 1)} kN.
          </>,
        ],
        hilfen: [
          <>Lager mit C<sub>0</sub> ≥ {fmt((st.S0min * st.P0) / 1000, 1)} kN.</>,
          <>Faktor für Maximalbelastung prüfen; er geht direkt in P<sub>0</sub> ein.</>,
          <>Richtwert passt zur Betriebsweise? Er hängt von der Einstellung „Betrieb“ ab.</>,
        ],
      });
    }
  }
  return out;
}
