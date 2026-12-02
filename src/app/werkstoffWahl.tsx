import { MATERIALS, MATERIAL_GROUP_LABELS, stuetzfaktoren, type MaterialGroup, type PassfederBauteil, type PassfederWerkstoffGruppe } from '../core';
import { fmt } from './format';
import { ZeilenWahl } from './ui';

/**
 * Werkstoffauswahl aus Tabellen mit Kennwerten und Eignung, gemeinsam für Grunddaten (Welle) und Welle-Nabe-Verbindungen
 * (Nabe, Passfeder). Die Eignung ist eine kurze Orientierung für die Konstruktionsübung, keine Norm.
 */

const WELLE_EIGNUNG: Record<MaterialGroup, string> = {
  baustahl: 'gering belastete Wellen und Achsen; nicht vergütbar',
  verguetungsstahl: 'Getriebewellen allgemein; hoch belastet: legierte Sorten',
  einsatzstahl: 'Ritzelwellen mit gehärteter Verzahnung',
  'einsatzstahl-crnimo': 'sehr hoch belastete einsatzgehärtete Ritzelwellen',
  nitrierstahl: 'verschleißfeste Laufflächen, verzugsarm gehärtet',
};
const WELLE_UEBLICH = new Set(['S355', 'E335', 'C45', '42CrMo4', '34CrNiMo6', '16MnCr5', '18CrNiMo7-6']);

export function WellenWerkstoffTabelle(props: { aktiv: string; onWahl: (name: string) => void }) {
  return (
    <ZeilenWahl
      titel="Wellenwerkstoffe nach DIN 743-3, Anhang A"
      quelle="Festigkeiten für den Bezugsdurchmesser dB (meist 16 mm); der Größeneinfluss K1(deff) wird im Nachweis gerechnet. ★ häufig verwendet."
      spalten={[{ label: 'Werkstoff' }, { label: <>σ<sub>B</sub> in N/mm²</>, num: true }, { label: <>σ<sub>S</sub> in N/mm²</>, num: true }, { label: 'Norm' }]}
      aktiv={props.aktiv}
      onWahl={props.onWahl}
      zeilen={MATERIALS.map((m) => ({
        key: m.name,
        gruppe: `${MATERIAL_GROUP_LABELS[m.group]}: ${WELLE_EIGNUNG[m.group]}`,
        zellen: [m.name, fmt(m.sigmaB), fmt(m.sigmaS), m.quelle],
        ueblich: WELLE_UEBLICH.has(m.name),
        wert: m.name,
      }))}
    />
  );
}

/** Naben- und Passfederwerkstoff: Gruppe für DIN 6892, Art für DIN 7190, Streckgrenze (GJL: Zugfestigkeit) */
export interface NabenWerkstoff {
  name: string;
  gruppe: PassfederWerkstoffGruppe;
  /** Schlüssel in PV_WERKSTOFFE */
  pv: string;
  /** Re bzw. Rp0,2; bei GJL Rm */
  R: number;
  Rm: number;
  eignung: string;
  ueblich?: boolean;
}

/** Richtwerte für Abmessungen 16 < d ≤ 40 mm (Mindestwerte der Werkstoffnormen, gerundet) */
export const NABEN_WERKSTOFFE: NabenWerkstoff[] = [
  { name: 'S235JR', gruppe: 'baustahl', pv: 'stahl', R: 225, Rm: 360, eignung: 'gering belastete Naben, Passfedern' },
  { name: 'S355J2', gruppe: 'baustahl', pv: 'stahl', R: 345, Rm: 470, eignung: 'geschweißte Naben, Kupplungsteile' },
  { name: 'E295', gruppe: 'baustahl', pv: 'stahl', R: 285, Rm: 470, eignung: 'Naben, Passfedern' },
  { name: 'E335', gruppe: 'baustahl', pv: 'stahl', R: 325, Rm: 570, eignung: 'Naben, Passfedern' },
  { name: 'C45+C', gruppe: 'blankstahl', pv: 'stahl', R: 430, Rm: 650, eignung: 'Passfedern (Normwerkstoff)', ueblich: true },
  { name: 'C45+QT', gruppe: 'verguetungsstahl', pv: 'stahl', R: 430, Rm: 650, eignung: 'Zahnräder, Naben, Kupplungen', ueblich: true },
  { name: '42CrMo4+QT', gruppe: 'verguetungsstahl', pv: 'stahl', R: 750, Rm: 1000, eignung: 'hoch belastete Zahnräder und Naben' },
  { name: '34CrNiMo6+QT', gruppe: 'verguetungsstahl', pv: 'stahl', R: 900, Rm: 1100, eignung: 'sehr hoch belastete Zahnräder' },
  { name: '16MnCr5 einsatzgehärtet', gruppe: 'einsatzstahl', pv: 'stahl', R: 590, Rm: 900, eignung: 'Zahnräder mit gehärteter Verzahnung', ueblich: true },
  { name: 'GE240', gruppe: 'stahlguss', pv: 'stahl', R: 240, Rm: 450, eignung: 'große gegossene Naben, Seiltrommeln' },
  { name: 'EN-GJS-400-15', gruppe: 'gjs', pv: 'gjs', R: 250, Rm: 400, eignung: 'Riemenscheiben, Kupplungsnaben' },
  { name: 'EN-GJS-600-3', gruppe: 'gjs', pv: 'gjs', R: 370, Rm: 600, eignung: 'höher belastete Gussnaben' },
  { name: 'EN-GJL-200', gruppe: 'gjl', pv: 'gjl200', R: 200, Rm: 200, eignung: 'Riemenscheiben, Handräder; nur gering belastet' },
  { name: 'EN-GJL-250', gruppe: 'gjl', pv: 'gjl250', R: 250, Rm: 250, eignung: 'Riemenscheiben, Gehäusenaben' },
];

const GRUPPE_TEXT: Record<PassfederWerkstoffGruppe, string> = {
  baustahl: 'Baustahl',
  blankstahl: 'Blankstahl',
  verguetungsstahl: 'Vergütungsstahl',
  einsatzstahl: 'Einsatzstahl',
  stahlguss: 'Stahlguss',
  gjs: 'Gusseisen mit Kugelgraphit',
  gjl: 'Gusseisen mit Lamellengraphit',
};

/**
 * Tabelle der Naben- bzw. Passfederwerkstoffe. `teil` filtert auf die Werkstoffe, für die DIN 6892 Stützfaktoren
 * nennt.
 */
export function NabenWerkstoffTabelle(props: { teil?: PassfederBauteil; aktiv?: string; onWahl: (w: NabenWerkstoff) => void }) {
  const liste = NABEN_WERKSTOFFE.filter((w) => !props.teil || stuetzfaktoren(props.teil, w.gruppe));
  return (
    <ZeilenWahl
      titel={props.teil === 'feder' ? 'Passfederwerkstoffe' : 'Nabenwerkstoffe'}
      quelle="Richtwerte für 16 < d ≤ 40 mm nach den Werkstoffnormen (DIN EN 10025-2, ISO 683-1/-3, DIN EN 10277, DIN EN 1563, DIN EN 1561). Für andere Abmessungen den Wert der Norm eintragen. ★ häufig verwendet."
      spalten={[{ label: 'Werkstoff' }, { label: <>R<sub>e</sub> in N/mm²</>, num: true }, { label: <>R<sub>m</sub> in N/mm²</>, num: true }]}
      aktiv={props.aktiv}
      onWahl={props.onWahl}
      hinweis={liste.some((w) => w.gruppe === 'gjl') ? 'Gusseisen mit Lamellengraphit hat keine Streckgrenze; gerechnet wird mit Rm.' : undefined}
      zeilen={liste.map((w) => ({
        key: w.name,
        gruppe: GRUPPE_TEXT[w.gruppe],
        zellen: [w.name, w.gruppe === 'gjl' ? '–' : fmt(w.R), fmt(w.Rm)],
        eignung: w.eignung,
        ueblich: w.ueblich,
        wert: w,
      }))}
    />
  );
}
