# Stand

**Aktuell:** Etappen 0 bis 2 fertig, dazu alle 14 Lektionen für A1. Die A2-Lektionen sind geschrieben und werden gegengelesen. Nächster Schritt: A2 übernehmen, Etappe 3 veröffentlichen, dann Pakete für Etappe 4.

## Etappen

- [x] 0 Grundlage: Installation, Speicherung, Abgleich, Sicherung automatisch geprüft. Ton und Aufnahme auf echten Geräten noch offen.
- [x] 1 Karteikarten: 5 Pakete, 100 Wörter, Sicherung
- [x] 2 Verben: Tabellen und Trainer, 80 Verben
- [ ] 3 Grammatik und Lerneinheit: A1, A2, Einstufung, Fehlerheft, Sprechen, Abschluss
- [ ] 4 Version 1 komplett: 50 Pakete, 1.000 Karten, Suche
- [ ] 5 Ausbau bis B2

## Geprüfte Inhalte

- Pakete: saludos, restaurante, verbos-basicos, conectores, rutina
- Lektionen: noch keine
- Verben: alle 200, Formen verglichen, je zwei Beispielsätze gegengelesen

## Offen für die Person

- Dexie Cloud Manager: neue Anmeldungen sperren („Policy for new users“) und den festen Platz des eigenen Kontos ansehen
- Auf iPhone und MacBook installieren und je einmal anmelden

## Entscheidungen und Notizen

- **Kennungen ohne `#`:** Dexie Cloud löscht beim ersten Hochladen Zeilen mit privaten Kennungen (`#…`), die vor der Anmeldung entstanden sind. Gefunden durch `scripts/test-abgleich.sh`. Deshalb zufällige Kennungen. Zusätzlich legt die App vor jeder Anmeldung eine lokale Kopie an und ergänzt danach, was fehlt.
- **Stufen** dürfen doppelt in der Datenbank stehen (zwei Geräte), gezählt wird jede einmal.
- **Datenbankname** immer `spanisch-app` (`nameSuffix: false`), auch vor der Anmeldung.
- **Abgleich gebündelt:** 20 Sekunden nach der letzten Antwort, beim Beenden und beim Wechsel der App. Der kostenlose Tarif erlaubt 50 Abgleiche je 5 Minuten.
- **Verb sitzt:** drei Zeiten an je zwei verschiedenen Tagen richtig. **Lektion abgeschlossen:** vier Fünftel der Übungen einmal richtig.
- **Updates** werden beim nächsten Start übernommen, nie während einer Einheit (Test in `e2e/offline.spec.ts`).
- **Ungeprüftes** bleibt aus der App: Nur Einträge mit `checked: true` werden eingebaut.
- **Abgleichstest** mit zwei Browserprofilen und Testnutzern nur von Hand: `scripts/test-abgleich.sh`. Entfernt die Testnutzer am Ende selbst.
- GitHub Actions veröffentlicht nur, wenn alle Tests bestehen. Die Adresse der Cloud-Datenbank steht als Repository-Variable `VITE_DEXIE_CLOUD_URL`.
