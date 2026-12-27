---
name: spanisch-inhalte
description: Regeln und Prüfablauf für alle Lerninhalte der App. Immer verwenden, wenn Vokabelkarten, Grammatiklektionen, Übungen, Sprechaufgaben oder Verbformen erstellt, geändert oder geprüft werden.
---

# Spanische Lerninhalte

Ein Fehler auf einer Karte wird mitgelernt. Richtigkeit geht vor Menge. Zielgruppe: deutschsprachig, Schulspanisch, Ziel B2, Spanisch aus Spanien.

## Ablauf

1. **Auswählen.** Paket oder Lektion aus `docs/konzept.md` nehmen. Bei Wörtern die Häufigkeitsliste nutzen und gegen alle vorhandenen Pakete auf Dopplungen prüfen.
2. **Schreiben.** Höchstens ein Paket (20 Karten) oder eine Lektion auf einmal.
3. **Automatisch prüfen.** `npm run check:content` muss fehlerfrei laufen.
4. **Gegenlesen.** Ein eigener Subagent ohne Kenntnis der Entstehung prüft jede Karte und Übung mit der Liste unten. Er bekommt nur die Inhalte und diese Regeln.
5. **Klären.** Bei Zweifeln im Wörterbuch der RAE (dle.rae.es) oder im Diccionario panhispánico de dudas nachsehen. Bleibt der Zweifel, fliegt der Eintrag raus.
6. **Vermerken.** Erst dann `"checked": true` setzen. Die App zeigt nur geprüfte Einträge.

## Karte

```json
{
  "id": "restaurante-001",
  "pack": "restaurante",
  "level": "A1",
  "type": "noun",
  "es": "la cuenta",
  "mark": "la",
  "de": "die Rechnung im Restaurant",
  "hint": "Nicht: la factura",
  "forms": { "plural": "las cuentas" },
  "example": {
    "es": "¿Nos trae la cuenta, por favor?",
    "de": "Bringen Sie uns bitte die Rechnung?"
  },
  "region": null,
  "checked": true
}
```

- `id` ist endgültig. Nie ändern, nie neu vergeben, auch nicht nach dem Löschen.
- Substantive immer mit Artikel. Bei weiblichen Wörtern mit betontem a am Anfang steht *el*, das Geschlecht kommt in den Hinweis: *el agua*, weiblich, *el agua fría*.
- `mark` ist der Teil, der gelb wird: Artikel, Endung oder Akzent. Er muss wörtlich in `es` vorkommen.
- `de` muss die Antwort eindeutig machen. Passen zwei spanische Wörter, grenzt `hint` ab.
- Der Beispielsatz enthält das Wort, hat höchstens 10 Wörter und nutzt nur Grammatik bis zum Niveau der Karte.
- Sätze so schreiben, wie man in Spanien heute spricht. Keine Übersetzungen deutscher Satzmuster.
- Falsche Freunde benennen: *embarazada* heißt schwanger, nicht verlegen.
- `region` nur, wenn Lateinamerika ein anderes Alltagswort hat: *el coche*, dort oft *el carro* oder *el auto*.
- Wörter, die im Alltag anstößig sein können, brauchen einen Hinweis: *coger* ist in Spanien normal, in Teilen Lateinamerikas vulgär.

## Lektion

- **Regel:** höchstens eine Bildschirmseite, einfaches Deutsch, Vergleich zum Deutschen, wo er hilft.
- **Typischer Fehler:** einer, der Deutschsprachigen wirklich passiert, mit richtiger Fassung.
- **Beispiele:** 6 bis 8 Sätze mit Übersetzung.
- **Übungen:** mindestens 20. Etwa ein Viertel Auswahl, ein Viertel Lücken, ein Viertel Satzbau, ein Viertel freie Übersetzung.
- **Sprechaufgabe:** genau eine, mit einem Satzmuster für eigene Inhalte.
- Ausnahmen nennen, statt eine Regel als lückenlos darzustellen.

## Übung

- Die Aufgabe darf nur die hinterlegten Lösungen zulassen. Alle richtigen Antworten in `answers` aufführen, auch mit und ohne Personalpronomen.
- Fehlt nur ein Akzent, gilt die Antwort als fast richtig. Ausnahme: Der Akzent ändert die Form, etwa *hablo* und *habló*.
- Falsche Auswahlantworten müssen plausibel und eindeutig falsch sein.
- Jede Übung hat eine Erklärung in einem Satz.

## Verben

- Formen per Regel erzeugen, Unregelmäßigkeiten als Daten hinterlegen, nicht jede Form von Hand schreiben.
- Jede Form mit der Vergleichsdatenbank abgleichen. Sie ist nur nicht kommerziell nutzbar: nach `.vergleich/` laden, nie einchecken, keine Einträge daraus übernehmen.
- Jede Abweichung einzeln klären und in `docs/verb-abweichungen.md` festhalten.
- Immer alle sechs Personen, auch vosotros. Imperativ ohne yo.
- Häufige Fallen: *vosotros* im Imperativ (*hablad*, *no habléis*), *oír*, *reír*, *construir*, *conducir* (*conduje*), Schreibänderungen wie *busqué*.

## Quellen

- Erlaubt: eigene Sätze, Häufigkeitsliste und Tatoeba mit Namensnennung in `content/QUELLEN.md`.
- Tabu: Sätze, Übungen oder Erklärungen aus Lehrbüchern, anderen Apps oder Webseiten.

## Prüfliste für das Gegenlesen

- [ ] Rechtschreibung, Akzente, ¿ und ¡ stimmen
- [ ] Artikel und Geschlecht stimmen
- [ ] Übersetzung trifft Bedeutung und Ton
- [ ] Der Satz klingt in Spanien natürlich
- [ ] Keine zweite richtige Lösung übersehen
- [ ] Niveau passt, keine unbekannte Grammatik
- [ ] Hinweis ist richtig und nötig
- [ ] Kein Klischee, nichts Abwertendes

Ergebnis je Eintrag: in Ordnung, ändern (mit Vorschlag und Grund) oder streichen.
