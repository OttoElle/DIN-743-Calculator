import { Explain } from './help';

/** Geltungsbereich von DIN 743 und Grenzen dieses Tools (Startseite) */
export function Geltungsbereich() {
  return (
    <Explain title="Wofür DIN 743 gilt und was das Tool nicht abdeckt">
      <div className="geltung">
        <h4>DIN 743 (Teile 1 bis 3)</h4>
        <ul>
          <li>Nachweis von Wellen und Achsen gegen Dauerbruch und gegen bleibende Verformung, bei harter Randschicht auch gegen Anriss.</li>
          <li>Nur Stähle. Geschweißte Bauteile sind ausgeschlossen.</li>
          <li>Temperatur von −40 °C bis 150 °C, korrosionsfreie Umgebung (Luft, säurefreies Öl).</li>
          <li>Zug/Druck, Biegung und Torsion, einzeln oder kombiniert. Die Amplituden gelten als phasengleich.</li>
          <li>Kein dominierender Querkraftschub und kein Knicken unter Druck.</li>
          <li>Dauerfestigkeit bezogen auf 10⁷ Lastwechsel. Umlauf- und Flachbiegung werden gleich behandelt.</li>
          <li>Eigenspannungen sind nur pauschal über Stützzahl und KV erfasst.</li>
        </ul>
        <h4>Grenzen dieses Tools</h4>
        <ul>
          <li>Kein Teil 4: keine Zeitfestigkeit und keine Lastkollektive, nur konstante (schädigungsäquivalente) Amplituden.</li>
          <li>Gewinde gibt es in DIN 743 nicht. Das Tool rechnet sie ersatzweise als Rundnut im Kerndurchmesser, die Längsnut für ein Sicherungsblech als Passfedernut.</li>
          <li>Überlagerte Kerben (z. B. Passfedernut direkt am Absatz) und Absätze in Bohrungen deckt die Norm nicht ab. Das Tool weist nur darauf hin.</li>
          <li>Entwurf: statisch bestimmter Balken auf zwei Lagern, ohne Gewicht, Streckenlasten und Querkraftschub. Der Richtdurchmesser d′ nach Roloff/Matek ist nur ein Startwert.</li>
          <li>Werkstoffkennwerte sind Mindestwerte für den Bezugsdurchmesser und werden über K1(deff) umgerechnet.</li>
        </ul>
      </div>
    </Explain>
  );
}
