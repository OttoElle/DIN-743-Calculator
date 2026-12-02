import { RWDR_MEDIEN, RWDR_TIEF, rwdrVmax, type RwdrEingabe, type RwdrErgebnis } from '../core';
import type { Befund } from './befund';
import { fmt } from './format';

/** Warum eine Prüfung des RWDR nicht erfüllt ist und was hilft */
export function rwdrBefunde(r: RwdrEingabe, e: RwdrErgebnis, d: number, n: number): Befund[] {
  const anders = r.werkstoff === 'NBR' ? 'FKM' : 'NBR';
  const m = RWDR_MEDIEN.find((x) => x.key === r.medium);
  return e.pruefungen
    .filter((p) => !p.ok)
    .map((p): Befund => {
      const b: Befund = { titel: p.name, vergleich: p.text, ursachen: [], hilfen: [] };
      if (p.name === 'Größe') {
        b.ursachen.push(<>Zu d<sub>1</sub> = {fmt(d)} mm gibt es die Kombination d<sub>2</sub>×b nicht in DIN 3760.</>);
        b.hilfen.push(<>Eine der angebotenen Größen wählen oder den Durchmesser der Lauffläche auf ein genormtes d<sub>1</sub> ändern.</>);
      } else if (p.name === 'Umfangsgeschwindigkeit') {
        if (!(n > 0)) b.hilfen.push(<>Drehzahl der Welle eingeben.</>);
        else {
          b.ursachen.push(<>v = π·d<sub>1</sub>·n = π·{fmt(d)} mm·{fmt(n, 0)} 1/min = {fmt(e.v, 2)} m/s; {r.werkstoff} erlaubt bei diesem Durchmesser {fmt(e.vmax, 1)} m/s.</>);
          const vAnders = rwdrVmax(anders, d);
          if (vAnders > e.vmax) b.hilfen.push(<>Dichtungswerkstoff {anders}: erlaubt {fmt(vAnders, 1)} m/s.</>);
          b.hilfen.push(<>Kleinerer Durchmesser der Lauffläche: v sinkt linear mit d<sub>1</sub>, nötig d<sub>1</sub> ≤ {fmt((d * e.vmax) / e.v, 0)} mm.</>);
          b.hilfen.push(<>Bei noch höheren Geschwindigkeiten berührungslose Dichtung (Labyrinth) oder Hersteller fragen.</>);
        }
      } else if (p.name === 'Druck') {
        b.ursachen.push(<>Normale RWDR sind für nahezu drucklosen Betrieb gebaut; mit Druck gelten Δp, n und v gleichzeitig.</>);
        b.hilfen.push(<>Gehäuse entlüften, damit kein Druck entsteht.</>, <>Druck-RWDR einsetzen oder den Hersteller fragen.</>);
      } else if (p.name === 'Temperatur' && m) {
        const tz = m[r.werkstoff];
        const tAnders = m[anders];
        if (tz === 'nein') b.ursachen.push(<>{r.werkstoff} ist gegen {m.name} nicht beständig.</>);
        else if (typeof tz === 'number' && r.temperatur > tz) b.ursachen.push(<>{fmt(r.temperatur, 0)} °C liegt über der Grenze {tz} °C von {r.werkstoff} in {m.name}.</>);
        else b.ursachen.push(<>{fmt(r.temperatur, 0)} °C liegt unter der Tieftemperaturgrenze {RWDR_TIEF[r.werkstoff]} °C von {r.werkstoff}.</>);
        if (tAnders !== 'nein' && (typeof tAnders !== 'number' || (r.temperatur <= tAnders && r.temperatur >= RWDR_TIEF[anders])))
          b.hilfen.push(<>Dichtungswerkstoff {anders}{typeof tAnders === 'number' ? <> (bis {tAnders} °C in {m.name})</> : null}.</>);
        b.hilfen.push(<>Öltemperatur senken (Kühlung, größeres Ölvolumen).</>);
      } else if (p.name === 'Lauffläche' && e.welle.lauf) {
        b.ursachen.push(<>Der Abschnitt ist kürzer als der Bereich, den die Dichtlippe samt Einbautoleranz braucht.</>);
        b.hilfen.push(<>Abschnitt der Dichtungslauffläche auf mindestens {fmt(e.welle.lauf.eMin)} mm verlängern.</>);
      }
      return b;
    });
}
