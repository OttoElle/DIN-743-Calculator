# ShaftCheck

Web-App für den Festigkeitsnachweis von Wellen und Achsen nach **DIN 743-1 bis -3** (Ausgaben 2012-12 bzw. 2024-07).
Online: https://ottoelle.github.io/ShaftCheck/

Gedacht für Studium und Konstruktionsübungen. Eine Welle oder Achse wird als Projekt angelegt und in vier Modulen
bearbeitet (Navigation: Projekte → Welle → Modul):

| Modul | Inhalt |
| --- | --- |
| **Welle** | Werkstoff, Bauteilart, deff, Hohlwelle, Randschicht, Mindestsicherheit |
| **Entwurf** (optional) | Lager, Zahnräder, Kräfte und Momente mit zeitlichem Verlauf; Lagerkräfte, Schnittgrößenverläufe und Richtdurchmesser d′ nach Roloff/Matek |
| **Gestaltung** (optional) | Wellenabsätze mit Passfedern, Pressverbänden, Sicherungsringnuten, Querbohrungen, Gewinden und Bohrungen; daraus Kontur, Kerbstellen und Gestaltungshinweise |
| **Nachweis** | beliebig viele kritische Querschnitte, Schritt für Schritt nach DIN 743; Geometrie aus der Gestaltung und Lasten aus dem Entwurf lassen sich übernehmen |

Dazu kommt ein druckbarer Bericht mit vollständigem Rechengang (PDF über den Browser). Projekte liegen im Browser und
lassen sich als Datei (`.shaftcheck.json`) exportieren und importieren.

> Die Norm selbst ist nicht Teil dieses Repositorys. Für die Anwendung sollte DIN 743 vorliegen.
> Die Ergebnisse ersetzen keine Prüfung durch eine fachkundige Person.

## Rechenkern

| Bereich | Umfang |
| --- | --- |
| DIN 743-1 | Nennspannungen (Voll- und Hohlwelle), Gesamteinflussfaktor, Bauteil-Wechselfestigkeit, Mittelspannungseinfluss für Fall 1 und Fall 2 einschließlich Druckbereich (Anhang A), Sicherheit gegen Dauerbruch, bleibende Verformung und Anriss bei harter Randschicht |
| DIN 743-2 | Formzahlen und Spannungsgefälle für Absatz, Absatz mit Freistich, Rundnut und Querbohrung; Stützzahl; experimentelle Kerbwirkungszahlen für Passfeder, Pressverband, Keil-/Kerbzahn-/Zahnwelle, Spitzkerbe und Rechtecknut (Sicherungsring); K1, K2, K3, KF; eigene Formzahlen oder Kerbwirkungszahlen |
| DIN 743-3 | Wechselfestigkeiten aus σB; Werkstoffkennwerte der Tabellen A.1 bis A.5 |
| Entwurf | Balken auf zwei Lagern (zwei Ebenen, Axialkräfte mit Hebel), Zahnkräfte von Stirnrädern, Vergleichsmoment und Richtdurchmesser |
| Gestaltung | Kontur aus Abschnitten, Übersetzung der Kerbstellen in die Kerbformen der DIN 743-2 |

Zeitfestigkeit und Lastkollektive (DIN 743-4) sind nicht enthalten. Die Tests rechnen alle drei Beispiele aus DIN 743 Beiblatt 1:2024-07 nach.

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
npm run lint    # Lint
npm run dev     # Entwicklungsserver
npm run build   # Produktionsbuild
```
