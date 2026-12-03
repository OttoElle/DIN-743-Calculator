import { describe, expect, it } from 'vitest';

const dateien = import.meta.glob('./*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('Hilfe-Schema', () => {
  it('jedes Feld erklärt sich mit <Hilfe> (Was / Woher / Wofür), nicht mit einem Freitext', () => {
    const treffer = Object.entries(dateien).flatMap(([f, text]) =>
      text
        .split('\n')
        .map((z, i) => (/\bhint="/.test(z) ? `${f}:${i + 1}` : ''))
        .filter(Boolean),
    );
    expect(Object.keys(dateien).length).toBeGreaterThan(10);
    expect(treffer).toEqual([]);
  });
});
