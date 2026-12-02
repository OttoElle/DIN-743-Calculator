import { DIN5480_MODULN, KEILWELLEN, zahnwelle, type KeilwellenMasse } from '../core';
import { fmt } from './format';
import { ZeilenWahl } from './ui';

/** Keilwellen DIN ISO 14 in der Nähe des Wellendurchmessers; Auswahl setzt Reihe (und D, wenn frei) */
export function KeilwellenTabelle(props: { d: number; aktiv?: KeilwellenMasse; onWahl: (k: KeilwellenMasse) => void }) {
  const nah = KEILWELLEN.filter((k) => Math.abs(k.D - props.d) <= Math.max(12, 0.3 * props.d));
  const liste = nah.length ? nah : KEILWELLEN;
  return (
    <ZeilenWahl
      titel="Keilwellen DIN ISO 14 (n × d × D)"
      quelle="DIN ISO 14, Tabelle 1. Gezeigt sind die Profile in der Nähe des Wellendurchmessers."
      spalten={[{ label: 'Profil' }, { label: 'Keile n', num: true }, { label: 'd in mm', num: true }, { label: 'D in mm', num: true }, { label: 'B in mm', num: true }]}
      aktiv={props.aktiv ? `${props.aktiv.reihe}:${props.aktiv.d}` : undefined}
      onWahl={props.onWahl}
      zeilen={liste.map((k) => ({
        key: `${k.reihe}:${k.d}`,
        gruppe: k.reihe === 'leicht' ? 'Leichte Reihe' : 'Mittlere Reihe',
        zellen: [`${k.n} × ${k.d} × ${k.D}`, k.n, k.d, k.D, fmt(k.B)],
        eignung: k.reihe === 'leicht' ? 'feste Naben' : 'verschiebbare oder stark belastete Naben',
        wert: k,
      }))}
    />
  );
}

/** Zahnwellen DIN 5480 für den Bezugsdurchmesser dB: je Modul die Zähnezahl, die sich daraus ergibt */
export function ZahnwellenTabelle(props: { dB: number; aktiv: number; onWahl: (m: number) => void }) {
  const zeilen = DIN5480_MODULN.map((m) => ({ m, z: zahnwelle(props.dB, m) })).filter(({ z }) => z.z >= 6 && z.z <= 82);
  return (
    <ZeilenWahl
      titel={`Zahnwellen DIN 5480 für dB = ${fmt(props.dB)} mm`}
      quelle="Zähnezahl als größte mit nicht negativer Profilverschiebung; Durchmesser nach DIN 5480-1. Vor der Fertigung mit der Normtabelle (DIN 5480-2) abgleichen."
      spalten={[{ label: 'Bezeichnung' }, { label: 'm in mm', num: true }, { label: 'z', num: true }, { label: <>d<sub>f1</sub> in mm</>, num: true }, { label: <>x·m in mm</>, num: true }]}
      aktiv={String(props.aktiv)}
      onWahl={props.onWahl}
      zeilen={zeilen.map(({ m, z }) => ({
        key: String(m),
        zellen: [`W ${fmt(props.dB)} × ${fmt(m)} × ${z.z}`, fmt(m), z.z, fmt(z.df1, 1), fmt(z.xm, 2)],
        eignung: z.z < 10 ? 'wenige, kräftige Zähne; hohe Pressung je Zahn' : z.z > 40 ? 'feine Teilung; kleine Zahnhöhe' : 'üblicher Bereich',
        wert: m,
      }))}
    />
  );
}
