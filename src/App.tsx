import { MATERIALS } from './core';

/** Platzhalter, bis die Oberfläche (Schritt 2) steht */
export default function App() {
  return (
    <main style={{ maxWidth: 720, margin: '3rem auto', padding: '0 1rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1>DIN-743-Rechner</h1>
      <p>
        Festigkeitsnachweis für Wellen und Achsen nach DIN 743. Der Rechenkern ist fertig und getestet,
        die Oberfläche folgt.
      </p>
      <p>{MATERIALS.length} Werkstoffe aus DIN 743-3 hinterlegt.</p>
    </main>
  );
}
