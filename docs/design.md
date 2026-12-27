# Design

Verbindlich sind die Bilder in `design/`. Genaue Maße und Farben stehen in `design/quellen/*.dc.html`. Diese Dateien sind nur Vorlage: Struktur und Werte übernehmen, nicht den Code. Zahlen und Wörter darin sind Beispiele.

| Bild | Bildschirm |
| --- | --- |
| 01-start.png | Start |
| 02-karteikarte.png | Karteikarte, aufgedeckt |
| 03-verben.png | Verbtabelle |
| 04-grammatik.png | Grammatiklektion |
| 05-nach-dem-lernen.png | Abschluss nach „Beenden“ |
| 06-macbook.png | Vokabelpaket auf dem MacBook |
| 07-dunkelmodus.png | Dunkelmodus |

## Idee

Gedruckte spanische Lernkarten: eine Farbe, viel Weiß, ein auffälliges Element. Das Auffällige ist der Kartenrahmen. Seine Lücken oben und unten zeigen den Lernstand (3, 2, 1, 0) und schließen sich mit der Zeit. Vorbild ist die „pinta“ der spanischen Spielkarten.

## Farben

| Name | Hell | Dunkel |
| --- | --- | --- |
| Papier | #FFFFFF | #0E3B2C |
| Tinte | #0E3B2C | #F1F6F3 |
| Tinte leise | #4A6B5F | #B5CBC0 |
| Fläche | #EEF3F0 | #1C4F3D |
| Linie | #C9D6CF | #2F6350 |
| Gelb | #F5C518 | #F5C518 |

Gelb markiert nur Sprachliches: Artikel, Endungen, Akzente. Nie für Knöpfe, Auswahl oder Lob. Text auf Gelb ist immer #0E3B2C. Fehler werden in Worten erklärt, nicht rot eingefärbt.

## Schrift

- Spanisch immer in Ibarra Real Nova (500, 600), mit `lang="es"`.
- Deutsch und Bedienung immer in Fira Sans (400, 500).
- Großes Wort: 60 px auf dem iPhone, 84 px auf dem MacBook. Fließtext 17 px, kleinster Text 15 px.
- Systemschriftgröße respektieren. Lange Wörter dürfen kleiner werden, nie abgeschnitten.

## Regeln

- Tippflächen mindestens 44 px, das Wichtigste unten in Daumenreichweite. Sichere Bereiche oben und unten beachten.
- Listen durch dünne Linien trennen, nicht durch Kästen.
- Die vier Bewertungen sehen gleich aus, damit keine bevorzugt wird.
- MacBook: Leertaste deckt auf, 1 bis 4 bewerten, L spielt den Ton ab.
- Bewegung nur als Antwort auf einen Tipp, höchstens 200 ms. „Bewegung reduzieren“ beachten.
- Kontrast mindestens 4,5:1, sichtbarer Tastaturfokus, VoiceOver liest Spanisch mit spanischer Stimme und nennt die Stufe einer Karte.

## Nie

- Verläufe, Glaseffekte, Leuchten, Schatten unter Kästen
- Lauter gleiche abgerundete Kästen
- Emojis, Funkel-Symbole, Abzeichen, Konfetti
- Inter oder andere Standardschriften
- Großbuchstaben-Etiketten über Überschriften, Pfeile hinter Knopftexten
- Werbliche Texte, Lobsprüche, Ausrufezeichen

## Texte in der App

Kurz, per Du, sachlich. Knöpfe sagen, was passiert: „Weiterlernen“, „Formen üben“, „Beenden“. Leere Bildschirme sagen, wie es losgeht.
