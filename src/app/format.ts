export function fmt(x: number | undefined, digits = 3): string {
  if (x === undefined || Number.isNaN(x)) return '–';
  if (!Number.isFinite(x)) return '∞';
  return x.toLocaleString('de-DE', { maximumFractionDigits: digits, minimumFractionDigits: 0, useGrouping: false });
}

export function fmtS(x: number | undefined): string {
  if (x === undefined) return '–';
  if (!Number.isFinite(x)) return '∞';
  return x.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function parseZahl(s: string): number {
  return Number(s.trim().replace(/\s/g, '').replace(',', '.'));
}
