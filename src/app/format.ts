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

const HOCH = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** große Zahlen als a·10ⁿ (z. B. 6,31·10⁵), kleine normal */
export function fmtN(n: number | undefined): string {
  if (n === undefined || !Number.isFinite(n)) return fmt(n);
  if (Math.abs(n) < 1e4) return fmt(n, 0);
  const e = Math.floor(Math.log10(Math.abs(n)));
  const m = n / 10 ** e;
  const hoch = String(e).split('').map((c) => HOCH[Number(c)]).join('');
  return `${Math.abs(m - 1) < 1e-9 ? '' : `${fmt(m, 3)}·`}10${hoch}`;
}
