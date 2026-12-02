import { describe, expect, it } from 'vitest';
import { fehlendesFeld } from './ui';

describe('Noch einzugeben', () => {
  it('erkennt Meldungen über leere Felder', () => {
    expect(fehlendesFeld('Die Drehzahl n fehlt.')).toBe('Drehzahl n');
    expect(fehlendesFeld('Das Drehmoment fehlt.')).toBe('Drehmoment');
    expect(fehlendesFeld('Der Durchmesser d muss größer als 0 sein.')).toBe('Durchmesser d');
    expect(fehlendesFeld('deff muss größer als 0 sein.')).toBe('deff');
    expect(fehlendesFeld('Welle 1: Durchmesser und Länge müssen größer als 0 sein.')).toBe('Welle 1: Durchmesser und Länge');
  });
  it('lässt echte Widersprüche als Warnung stehen', () => {
    expect(fehlendesFeld('Der große Durchmesser D muss größer als d sein.')).toBeUndefined();
    expect(fehlendesFeld('Der Nabenaußendurchmesser muss größer als d sein.')).toBeUndefined();
  });
});
