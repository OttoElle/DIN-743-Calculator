/**
 * Einflussfaktoren nach DIN 743-2: Größeneinfluss (Abschnitt 6), Oberflächenrauheit (7), Stützzahl (4.3).
 */
import type { LoadType, MaterialGroup } from './types';

export const lg = Math.log10;

/** Welche Festigkeitskennwert-Abminderung: Zugfestigkeit (B) oder Streckgrenze (S) */
export type StrengthKind = 'B' | 'S';

/** Nummer der Gleichung aus DIN 743-2, die für K1 verwendet wird */
export function k1Equation(group: MaterialGroup, kind: StrengthKind): 10 | 11 | 12 | 13 | 14 {
  switch (group) {
    case 'nitrierstahl':
      return 10;
    case 'baustahl':
      return kind === 'B' ? 10 : 11;
    case 'verguetungsstahl':
      return kind === 'B' ? 12 : 14;
    case 'einsatzstahl-crnimo':
      return 12;
    case 'einsatzstahl':
      return 13;
  }
}

/** Technologischer Größeneinflussfaktor K1(deff), DIN 743-2, Gl. (10) bis (14) */
export function K1(deff: number, group: MaterialGroup, kind: StrengthKind): number {
  const dB = 16;
  switch (k1Equation(group, kind)) {
    case 10:
      if (deff <= 100) return 1;
      if (deff < 300) return 1 - 0.23 * lg(deff / 100);
      return 0.89;
    case 11:
      if (deff <= 32) return 1;
      if (deff < 300) return 1 - 0.26 * lg(deff / (2 * dB));
      return 0.75;
    case 12:
      if (deff <= 16) return 1;
      if (deff < 300) return 1 - 0.26 * lg(deff / dB);
      return 0.67;
    case 13:
      if (deff <= 16) return 1;
      if (deff < 150) return 1 - 0.41 * lg(deff / dB);
      return 0.6;
    case 14:
      if (deff <= 16) return 1;
      if (deff < 300) return 1 - 0.34 * lg(deff / dB);
      return 0.57;
  }
}

/** Geometrischer Größeneinflussfaktor K2(d), DIN 743-2, Gl. (15) und (16) */
export function K2(d: number, load: LoadType): number {
  if (load === 'zd') return 1;
  if (d < 7.5) return 1;
  if (d < 150) return 1 - (0.2 * lg(d / 7.5)) / lg(20);
  return 0.8;
}

/**
 * Geometrischer Größeneinflussfaktor K3(d), DIN 743-2, Gl. (17).
 * alpha: Formzahl (näherungsweise die experimentelle Kerbwirkungszahl β(dBK)).
 */
export function K3(d: number, alpha: number): number {
  if (d < 7.5) return 1;
  if (d < 150) return 1 - (0.2 * lg(alpha) * lg(d / 7.5)) / lg(20);
  return 1 - 0.2 * lg(alpha);
}

/** Einflussfaktor der Oberflächenrauheit KFσ, DIN 743-2, Gl. (18) */
export function KFsigma(Rz: number, sigmaBd: number): number {
  if (Rz <= 1) return 1;
  return 1 - 0.22 * lg(Rz) * (lg(sigmaBd / 20) - 1);
}

/** Einflussfaktor der Oberflächenrauheit KFτ, DIN 743-2, Gl. (19) */
export function KFtau(Rz: number, sigmaBd: number): number {
  return 0.575 * KFsigma(Rz, sigmaBd) + 0.425;
}

export function KF(Rz: number, sigmaBd: number, load: LoadType): number {
  return load === 't' ? KFtau(Rz, sigmaBd) : KFsigma(Rz, sigmaBd);
}

/**
 * Stützzahl n, DIN 743-2, Gl. (5) bzw. (6). n wird auf α begrenzt (Anmerkung 1 zu Bild 4).
 */
export function stuetzzahl(G: number, sigmaSd: number, hardLayer: boolean, alpha: number): number {
  const exponent = hardLayer ? -0.7 : -(0.33 + sigmaSd / 712);
  const n = 1 + Math.sqrt(G) * Math.pow(10, exponent);
  return Math.min(n, alpha);
}
