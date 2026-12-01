import { describe, expect, it } from 'vitest';
import { neueRwdrEingabe, pruefeRwdr, rwdrFase, rwdrGroessen, rwdrLaufflaeche, rwdrVmax, umfangsgeschwindigkeit } from './rwdr';

describe('RWDR nach DIN 3760', () => {
  it('Größen aus Tabelle 1', () => {
    expect(rwdrGroessen(25).map((g) => `${g.d2}x${g.b}`)).toEqual(['35x7', '40x7', '47x7', '52x7']);
    expect(rwdrGroessen(40).filter((g) => g.alt).length).toBe(3);
    expect(rwdrGroessen(100).map((g) => g.d2)).toEqual([120, 125, 130]);
    expect(rwdrGroessen(41)).toEqual([]);
    // Vorschlag bevorzugt Breiten nach ISO 6194
    expect(neueRwdrEingabe(35)).toMatchObject({ d2: 47, b: 8 });
  });

  it('Einsatzgrenzen nach Bild 3 (digitalisiert)', () => {
    expect(rwdrVmax('NBR', 80)).toBeCloseTo(9.75, 1);
    expect(rwdrVmax('NBR', 300)).toBeCloseTo(11.9, 1);
    expect(rwdrVmax('FKM', 50)).toBeCloseTo(24.8, 1);
    expect(umfangsgeschwindigkeit(50, 1500)).toBeCloseTo(3.927, 3);
  });

  it('Fase und Laufflächenbereich (Tabellen 6 und 7)', () => {
    expect(rwdrFase(10)).toBe(1.5);
    expect(rwdrFase(50)).toBe(3.5);
    expect(rwdrFase(50.5)).toBe(4);
    expect(rwdrLaufflaeche(8, 'A')).toEqual({ e: 3.5, eMin: 6.8 });
    expect(rwdrLaufflaeche(8, 'AS')).toEqual({ e: 1.5, eMin: 8.3 });
  });

  it('Prüfung drucklos und mit Druck', () => {
    const e = neueRwdrEingabe(50);
    const r = pruefeRwdr(e, 50, 1500);
    expect(r.pruefungen.every((p) => p.ok)).toBe(true);
    expect(r.welle.haerte).toBe(45);
    expect(pruefeRwdr(e, 50, 4000).pruefungen.find((p) => p.name === 'Umfangsgeschwindigkeit')!.ok).toBe(false);
    expect(pruefeRwdr(e, 50, 4000).welle.haerte).toBe(55);
    expect(pruefeRwdr({ ...e, druck: 0.3 }, 50, 1000).pruefungen.find((p) => p.name === 'Druck')!.ok).toBe(true);
    expect(pruefeRwdr({ ...e, druck: 0.3 }, 50, 2500).pruefungen.find((p) => p.name === 'Druck')!.ok).toBe(false);
    expect(pruefeRwdr({ ...e, temperatur: 95 }, 50, 1500).pruefungen.find((p) => p.name === 'Temperatur')!.ok).toBe(false);
    expect(pruefeRwdr({ ...e, werkstoff: 'FKM', temperatur: 95 }, 50, 1500).pruefungen.find((p) => p.name === 'Temperatur')!.ok).toBe(true);
  });
});
