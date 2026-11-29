/**
 * Werkstoffkennwerte σB(dB) und σS(dB) nach DIN 743-3:2024-07, Anhang A.
 * Die Werte sind Mindestwerte der jeweiligen technischen Lieferbedingungen.
 * Wechselfestigkeiten werden nach DIN 743-3, Gl. (1) bis (3) aus σB berechnet.
 */
import type { Material, MaterialGroup } from './types';

export interface MaterialEntry extends Material {
  /** Werkstoffnorm, aus der die Kennwerte stammen */
  quelle: string;
}

const m = (name: string, group: MaterialGroup, sigmaB: number, sigmaS: number, quelle: string): MaterialEntry => ({
  name,
  group,
  sigmaB,
  sigmaS,
  quelle,
});

export const MATERIALS: MaterialEntry[] = [
  // Tabelle A.1 – unlegierte Baustähle nach DIN EN 10025-2
  m('S185', 'baustahl', 290, 185, 'DIN EN 10025-2'),
  m('S235', 'baustahl', 360, 235, 'DIN EN 10025-2'),
  m('S275', 'baustahl', 410, 275, 'DIN EN 10025-2'),
  m('S355', 'baustahl', 470, 355, 'DIN EN 10025-2'),
  m('S460', 'baustahl', 550, 460, 'DIN EN 10025-2'),
  m('S500', 'baustahl', 580, 500, 'DIN EN 10025-2'),
  m('E295', 'baustahl', 470, 295, 'DIN EN 10025-2'),
  m('E335', 'baustahl', 570, 335, 'DIN EN 10025-2'),
  m('E360', 'baustahl', 670, 360, 'DIN EN 10025-2'),
  // Tabelle A.2 – Feinkornbaustähle nach DIN EN 10025-3
  m('S275N', 'baustahl', 370, 275, 'DIN EN 10025-3'),
  m('S275NL', 'baustahl', 370, 275, 'DIN EN 10025-3'),
  m('S355N', 'baustahl', 470, 355, 'DIN EN 10025-3'),
  m('S355NL', 'baustahl', 470, 355, 'DIN EN 10025-3'),
  m('S420N', 'baustahl', 520, 420, 'DIN EN 10025-3'),
  m('S420NL', 'baustahl', 520, 420, 'DIN EN 10025-3'),
  m('S460N', 'baustahl', 540, 460, 'DIN EN 10025-3'),
  m('S460NL', 'baustahl', 540, 460, 'DIN EN 10025-3'),
  // Tabelle A.3 – Einsatzstähle (Kernfestigkeit) nach DIN EN ISO 683-3
  m('C10E', 'einsatzstahl', 500, 310, 'DIN EN ISO 683-3'),
  m('17Cr3', 'einsatzstahl', 800, 545, 'DIN EN ISO 683-3'),
  m('16MnCr5', 'einsatzstahl', 1000, 695, 'DIN EN ISO 683-3'),
  m('20MnCr5', 'einsatzstahl', 1200, 850, 'DIN EN ISO 683-3'),
  m('18CrMoS4', 'einsatzstahl', 1100, 775, 'DIN EN ISO 683-3'),
  m('18CrNiMo7-6', 'einsatzstahl-crnimo', 1200, 850, 'DIN EN ISO 683-3'),
  // Tabelle A.4 – Vergütungsstähle nach DIN EN ISO 683-1 und -2
  m('C25', 'verguetungsstahl', 550, 370, 'DIN EN ISO 683-1'),
  m('C30', 'verguetungsstahl', 600, 400, 'DIN EN ISO 683-1'),
  m('C35', 'verguetungsstahl', 630, 430, 'DIN EN ISO 683-1'),
  m('C40', 'verguetungsstahl', 650, 460, 'DIN EN ISO 683-1'),
  m('C45', 'verguetungsstahl', 700, 490, 'DIN EN ISO 683-1'),
  m('C50', 'verguetungsstahl', 750, 520, 'DIN EN ISO 683-1'),
  m('C55', 'verguetungsstahl', 800, 550, 'DIN EN ISO 683-1'),
  m('C60', 'verguetungsstahl', 850, 580, 'DIN EN ISO 683-1'),
  m('41Cr4', 'verguetungsstahl', 1000, 800, 'DIN EN ISO 683-2'),
  m('34CrMo4', 'verguetungsstahl', 1000, 800, 'DIN EN ISO 683-2'),
  m('42CrMo4', 'verguetungsstahl', 1100, 900, 'DIN EN ISO 683-2'),
  m('50CrMo4', 'verguetungsstahl', 1100, 900, 'DIN EN ISO 683-2'),
  m('36CrNiMo4', 'verguetungsstahl', 1100, 900, 'DIN EN ISO 683-2'),
  m('30CrNiMo8', 'verguetungsstahl', 1030, 850, 'DIN EN ISO 683-2'),
  m('34CrNiMo6', 'verguetungsstahl', 1200, 1000, 'DIN EN ISO 683-2'),
  // Tabelle A.5 – Nitrierstähle nach DIN EN ISO 683-5
  m('32CrAlMo7-10', 'nitrierstahl', 800, 600, 'DIN EN ISO 683-5'),
  m('34CrAlMo5-10', 'nitrierstahl', 800, 700, 'DIN EN ISO 683-5'),
  m('41CrAlMo7-10', 'nitrierstahl', 850, 650, 'DIN EN ISO 683-5'),
  m('34CrAlNi7-10', 'nitrierstahl', 900, 800, 'DIN EN ISO 683-5'),
  m('8CrMo16-5', 'nitrierstahl', 900, 720, 'DIN EN ISO 683-5'),
  m('24CrMo13-6', 'nitrierstahl', 900, 720, 'DIN EN ISO 683-5'),
  m('31CrMo12', 'nitrierstahl', 980, 785, 'DIN EN ISO 683-5'),
  m('20CrMoV5-7', 'nitrierstahl', 900, 800, 'DIN EN ISO 683-5'),
  m('31CrMoV9', 'nitrierstahl', 1000, 800, 'DIN EN ISO 683-5'),
  m('33CrMoV12-9', 'nitrierstahl', 1050, 850, 'DIN EN ISO 683-5'),
  m('40CrMoV13-9', 'nitrierstahl', 900, 720, 'DIN EN ISO 683-5'),
];

export const MATERIAL_GROUP_LABELS: Record<MaterialGroup, string> = {
  baustahl: 'Baustahl (nicht vergütet)',
  verguetungsstahl: 'Vergütungsstahl (vergütet)',
  einsatzstahl: 'Einsatzstahl',
  'einsatzstahl-crnimo': 'Cr-Ni-Mo-Einsatzstahl',
  nitrierstahl: 'Nitrierstahl',
};

export function findMaterial(name: string): MaterialEntry | undefined {
  return MATERIALS.find((x) => x.name === name);
}
