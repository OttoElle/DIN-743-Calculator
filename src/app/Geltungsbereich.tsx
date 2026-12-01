import { Explain } from './help';

/** Umfang des Tools, Geltungsbereich der Normen und Grenzen (Startseite) */
export function Geltungsbereich() {
  return (
    <Explain title="Was das Tool rechnet, wofür die Normen gelten und was es nicht abdeckt">
      <div className="geltung">
        <h4>Umfang</h4>
        <ul>
          <li>Entwurf: Lager, Lasten, Schnittgrößen und Richtdurchmesser d′ nach Roloff/Matek.</li>
          <li>Gestaltung: Wellenabschnitte, Übergänge, Elemente und Kerbstellen.</li>
          <li>Festigkeitsnachweis nach DIN 743-1 bis -3, Zeit- und Betriebsfestigkeit nach DIN 743-4.</li>
          <li>Wälzlager: Lebensdauer nach DIN ISO 281 (auch modifiziert) und statische Tragsicherheit nach DIN ISO 76.</li>
          <li>Welle-Nabe-Verbindungen: Passfeder nach DIN 6892 (Methode B), Pressverband nach DIN 7190-1 mit ISO-Passungen nach DIN EN ISO 286, Profilwellen (DIN ISO 14, DIN 5480) nach Roloff/Matek.</li>
        </ul>
        <h4>Geltungsbereich DIN 743</h4>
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
          <li>Teil 4: ein gemeinsames Lastkollektiv für alle Querschnitte, mit Lastfaktoren relativ zur eingegebenen Last.</li>
          <li>Wälzlager: Katalogwerte (C, C<sub>0</sub>, C<sub>u</sub>, e, Y …) gibt man selbst ein; es gibt keine Lagerdatenbank.</li>
          <li>Profilwellen nur über die mittlere Flankenpressung, nicht nach DIN 5466. Polygonprofile und Kegelpressverbände fehlen.</li>
          <li>Gewinde gibt es in DIN 743 nicht. Das Tool rechnet sie ersatzweise als Rundnut im Kerndurchmesser, die Längsnut für ein Sicherungsblech als Passfedernut.</li>
          <li>Überlagerte Kerben (z. B. Passfedernut direkt am Absatz) und Absätze in Bohrungen deckt die Norm nicht ab. Das Tool weist nur darauf hin.</li>
          <li>Entwurf: statisch bestimmter Balken auf zwei Lagern, ohne Gewicht, Streckenlasten und Querkraftschub. Der Richtdurchmesser d′ nach Roloff/Matek ist nur ein Startwert.</li>
          <li>Werkstoffkennwerte sind Mindestwerte für den Bezugsdurchmesser und werden über K1(deff) umgerechnet.</li>
        </ul>
      </div>
    </Explain>
  );
}
