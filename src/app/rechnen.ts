/**
 * Einfache Rechenausdrücke in Zahlenfeldern, z. B. „200 + 68“, „75834/2“ oder „(30 - 2·1,5) / 2“.
 * Erlaubt sind + − * / ^, Klammern und Dezimalkomma; Leerzeichen werden ignoriert (auch als Tausendertrenner).
 * Liefert NaN, wenn der Text kein gültiger Ausdruck ist.
 */
const HOCH = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Hochgestellte Exponenten (10⁸, 10⁻³) als ^(…) schreiben */
function hochzahlen(t: string): string {
  return t.replace(/[⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `^(${m.replace('⁻', '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String(HOCH.indexOf(c)))})`);
}

export function rechne(eingabe: string): number {
  const s = hochzahlen(eingabe).replace(/\s/g, '').replace(/,/g, '.').replace(/[·×]/g, '*').replace(/[−–]/g, '-').replace(/÷/g, '/');
  if (!s) return NaN;
  let i = 0;
  const zahl = (): number => {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (!m) throw new Error();
    i += m[0].length;
    return Number(m[0]);
  };
  const faktor = (): number => {
    if (s[i] === '-') {
      i++;
      return -faktor();
    }
    if (s[i] === '+') {
      i++;
      return faktor();
    }
    let v: number;
    if (s[i] === '(') {
      i++;
      v = summe();
      if (s[i] !== ')') throw new Error();
      i++;
    } else v = zahl();
    if (s[i] === '^') {
      i++;
      v = v ** faktor();
    }
    return v;
  };
  const produkt = (): number => {
    let v = faktor();
    while (s[i] === '*' || s[i] === '/') {
      const op = s[i++];
      const w = faktor();
      v = op === '*' ? v * w : v / w;
    }
    return v;
  };
  const summe = (): number => {
    let v = produkt();
    while (s[i] === '+' || s[i] === '-') {
      const op = s[i++];
      const w = produkt();
      v = op === '+' ? v + w : v - w;
    }
    return v;
  };
  try {
    const v = summe();
    return i === s.length && Number.isFinite(v) ? v : NaN;
  } catch {
    return NaN;
  }
}

/** true, wenn der Text mehr als eine einfache Zahl ist */
export function istAusdruck(eingabe: string): boolean {
  return /[+*/^()·×÷⁰¹²³⁴⁵⁶⁷⁸⁹]|\d\s*[-−–]/.test(eingabe.trim().replace(/^[-−–]/, ''));
}

// Zuletzt eingegebene Terme je Ergebnis, damit beim erneuten Bearbeiten wieder der Term erscheint
const KEY = 'shaftcheck-terme';
let terme: Record<string, string> | undefined;
function ladeTerme(): Record<string, string> {
  if (!terme) {
    try {
      terme = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
    } catch {
      terme = {};
    }
  }
  return terme;
}
const schluessel = (v: number) => String(Math.round(v * 1e9) / 1e9);

export function termFuer(v: number | undefined): string | undefined {
  return v === undefined ? undefined : ladeTerme()[schluessel(v)];
}

export function merkeTerm(term: string, v: number) {
  const t = ladeTerme();
  delete t[schluessel(v)];
  t[schluessel(v)] = term.trim();
  const keys = Object.keys(t);
  for (const k of keys.slice(0, Math.max(0, keys.length - 500))) delete t[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    /* Speicher nicht verfügbar */
  }
}
