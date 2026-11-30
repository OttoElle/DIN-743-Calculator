import { describe, expect, it } from 'vitest';
import { istAusdruck, rechne } from './rechnen';

describe('Rechenausdrücke', () => {
  it('rechnet einfache Terme', () => {
    expect(rechne('200 + 68')).toBe(268);
    expect(rechne('75834/2')).toBe(37917);
    expect(rechne('75 834/2')).toBe(37917);
    expect(rechne('1,5*2')).toBe(3);
    expect(rechne('(30 - 2·1,5) / 2')).toBe(13.5);
    expect(rechne('-5 + 2')).toBe(-3);
    expect(rechne('2^3')).toBe(8);
    expect(rechne('2 * -3')).toBe(-6);
    expect(rechne('42')).toBe(42);
    expect(rechne('0,25')).toBe(0.25);
  });
  it('lehnt Ungültiges ab', () => {
    expect(rechne('')).toBeNaN();
    expect(rechne('2+')).toBeNaN();
    expect(rechne('(2')).toBeNaN();
    expect(rechne('abc')).toBeNaN();
    expect(rechne('1/0')).toBeNaN();
  });
  it('erkennt Ausdrücke', () => {
    expect(istAusdruck('200 + 68')).toBe(true);
    expect(istAusdruck('-5')).toBe(false);
    expect(istAusdruck('12,5')).toBe(false);
    expect(istAusdruck('10-2')).toBe(true);
  });
});
