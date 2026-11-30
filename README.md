# DIN-743-Rechner

Web-App für den Festigkeitsnachweis von Wellen und Achsen nach **DIN 743-1 bis -3** (Ausgaben 2012-12 bzw. 2024-07).
Online: https://ottoelle.github.io/DIN-743-Calculator/

Gedacht für Studium und Konstruktionsübungen: Eine Welle wird als Projekt angelegt, darunter beliebig viele kritische
Querschnitte, und die App führt Schritt für Schritt durch den Nachweis.

> Die Norm selbst ist nicht Teil dieses Repositorys. Für die Anwendung sollte DIN 743 vorliegen.
> Die Ergebnisse ersetzen keine Prüfung durch eine fachkundige Person.

## Stand

- [x] **Rechenkern** (`src/core`) mit Tests gegen alle drei Beispiele aus DIN 743 Beiblatt 1:2024-07
- [x] Oberfläche mit Projekt- und Querschnittsverwaltung (Speicherung im Browser, JSON-Export/-Import)
- [x] Hilfen: Skizzen der Kerbformen, Diagramme aus den Normformeln, Erklärungen hinter ⓘ-Symbolen, Diagramme anfangs aufgeklappt
- [x] Druckbarer Nachweis (Bericht mit Rechengang, Druck bzw. PDF über den Browser)

## Rechenkern

| Bereich | Umfang |
| --- | --- |
| DIN 743-1 | Nennspannungen (Voll- und Hohlwelle), Gesamteinflussfaktor, Bauteil-Wechselfestigkeit, Mittelspannungseinfluss für Fall 1 und Fall 2 einschließlich Druckbereich (Anhang A), Sicherheit gegen Dauerbruch, bleibende Verformung und Anriss bei harter Randschicht |
| DIN 743-2 | Formzahlen und Spannungsgefälle für Absatz, Absatz mit Freistich, Rundnut und Querbohrung; Stützzahl; experimentelle Kerbwirkungszahlen für Passfeder, Pressverband, Keil-/Kerbzahn-/Zahnwelle, Spitzkerbe und Rechtecknut (Sicherungsring); K1, K2, K3, KF; eigene Formzahlen oder Kerbwirkungszahlen |
| DIN 743-3 | Wechselfestigkeiten aus σB; Werkstoffkennwerte der Tabellen A.1 bis A.5 |

Zeitfestigkeit und Lastkollektive (DIN 743-4) sind nicht enthalten.

```ts
import { berechneQuerschnitt, findMaterial } from './src/core';

const r = berechneQuerschnitt({
  d: 50, di: 0, deff: 50,
  notch: { kind: 'passfeder', anzahl: 1 },
  material: findMaterial('42CrMo4')!,
  surface: { Rz: 12.5, KV: 1, hardLayer: false },
  loads: {
    F: { m: 0, a: 0, max: 0 },
    Mb: { m: 0, a: 1200, max: 1800 },   // Nm
    Mt: { m: 3000, a: 0, max: 4500 },   // Nm
  },
  loadCase: 1,
});
r.SD; // 1,27 Sicherheit gegen Dauerbruch
r.SF; // 2,57 Sicherheit gegen bleibende Verformung
```

Einheiten: Längen in mm, Spannungen in N/mm², Kräfte in N, Momente in Nm.

## Entwicklung

```bash
npm install
npm test        # Tests
npm run dev     # Entwicklungsserver
npm run build   # Produktionsbuild
```
