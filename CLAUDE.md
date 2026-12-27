# Spanisch-Lernapp

Web-App zum Spanischlernen für eine deutschsprachige Person. Läuft installiert auf iPhone 18 Pro (aktuelles iOS) und MacBook, offline, mit abgeglichenem Fortschritt. Laufende Kosten: 0 €.

Vor jeder Arbeit lesen: `docs/stand.md` (wo wir sind). Bei Bedarf: `docs/konzept.md` (was gebaut wird), `docs/design.md` (wie es aussieht).

## Zusammenarbeit

- Antworte auf Deutsch und in einfachen Worten. Setze kein Programmierwissen voraus.
- Alle Etappen sind freigegeben. Baue sie der Reihe nach durch, ohne auf ein Go zu warten. Nach jeder Etappe: testen, veröffentlichen, kurz sagen, was neu ist, weiterbauen.
- Änderungswünsche haben Vorrang: erst umsetzen, dann weiterbauen.
- Kleine Entscheidungen triffst du selbst und nennst sie kurz. Halte nur an, wenn etwas Geld kostet, Fortschritt gefährdet oder persönliche Daten öffentlich macht.
- Halte `docs/stand.md` laufend aktuell, nicht erst am Ende der Sitzung: erledigt, offen, nächster Schritt.
- Passwörter und Codes gibt die Person immer selbst ein. Bitte nie darum, sie in den Chat zu schreiben.

## Unverrückbar

1. **Keine Rückfragen in der App.** „Weiterlernen“ startet sofort. Keine Frage nach Dauer, Ziel oder Niveau, keine Einführungstour, keine Hinweisfenster. Einzige Ausnahmen: Anmeldung pro Gerät und die Mikrofonfreigabe beim ersten Tipp auf „Aufnehmen“.
2. **Kein Druck.** Keine Tagesziele, Serien, Erinnerungen, Rückstände oder Zahlen fälliger Karten.
3. **Der Fortschritt geht nie verloren.** Jede Antwort wird sofort lokal gespeichert. Datenbankänderungen nur mit neuer Dexie-Version und Migrationstest. Kennungen von Karten, Lektionen und Verben werden nie geändert oder neu vergeben.
4. **Der Balken geht nie zurück.**
5. **Keine ungeprüften Inhalte.** Für jede Karte, Lektion, Übung und Verbform gilt der Skill `spanisch-inhalte`.
6. **Spanisch aus Spanien.** vosotros immer, lateinamerikanische Varianten nur als Hinweis.
7. **Das Repository ist öffentlich.** Keine Namen, E-Mail-Adressen, Lernstände oder Schlüssel. `dexie-cloud.key` und `dexie-cloud.json` nie einchecken.
8. **Alles bleibt kostenlos.** Keine kostenpflichtigen Dienste oder Testphasen.

## Abgrenzung zu anderen Projekten

- Diese App hat ein eigenes, neues und öffentliches GitHub-Repository: `spanisch-app`. Andere Repositories der Person werden weder geöffnet noch geändert.
- Nur in diesem Ordner arbeiten.
- Vor jedem Push mit `git remote -v` prüfen, dass das Ziel `spanisch-app` ist. `npm run push` erledigt Prüfung und Push zusammen und bricht bei falschem Ziel ab.
- Diese App hat eine eigene Dexie-Cloud-Datenbank. Keine vorhandene mitbenutzen.
- Alle Namen im Browser beginnen mit `spanisch-app`: Datenbanken, Caches, localStorage. Grund: Alle GitHub-Pages-Seiten eines Kontos teilen sich denselben Browserspeicher.

## Technik

- React, TypeScript (strict), Vite, vite-plugin-pwa. Wenige Abhängigkeiten, kein UI-Baukasten.
- Dexie mit dexie-cloud-addon, Wiederholung mit ts-fsrs.
- Inhalte als JSON unter `content/`, getrennt vom Programm, beim Bau gegen ein Schema geprüft.
- Schriften selbst ausliefern (OFL), nichts von fremden Servern laden. Die App muss im Flugmodus vollständig funktionieren.
- GitHub Pages über GitHub Actions. Vite-`base` auf den Repository-Namen setzen.
- Updates im Hintergrund laden und erst beim nächsten Start aktivieren, nie mitten in einer Einheit.
- Tests: Vitest für Lernlogik und Inhalte, Playwright (WebKit) für Abläufe.

Prüfe vor dem Einsatz die aktuelle Dokumentation der Bibliotheken, besonders bei Dexie Cloud. Verlass dich nicht auf Erinnerung.

## Datenmodell

Zwei Geräte lernen womöglich gleichzeitig offline. Deshalb wird angehängt statt überschrieben:

- `reviews` (abgeglichen): eine Zeile je Antwort mit Kennung, Richtung, Bewertung, Zeitpunkt. Wird nur ergänzt.
- `milestones` (abgeglichen): eine Zeile je erreichter Stufe, eindeutig über Kennung und Stufe. Speist den Balken und wird nie gelöscht.
- `sessions` (abgeglichen): Beginn und aktive Dauer.
- `reports` (abgeglichen): gemeldete Fehler.
- `cardState` (nur lokal): FSRS-Zustand, jederzeit aus `reviews` neu berechenbar.

Tonaufnahmen bleiben auf dem Gerät und werden nach dem Vergleich verworfen.

## Lernlogik

- **Runde:** etwa 10 Wiederholungen, 3 bis 4 neue Wörter, ein kurzer Abschnitt Grammatik oder Verben, eine Sprechaufgabe. Danach folgt ohne Unterbrechung die nächste, bis „Beenden“.
- **Stufen einer Karte:** neu (3 Lücken im Rahmen), erkannt (2), gebildet (1), gesprochen (0). Erkannt heißt Spanisch → Deutsch, gebildet heißt Deutsch → Spanisch, jeweils an zwei verschiedenen Tagen richtig. Gesprochen heißt zusätzlich: in einer Sprechaufgabe laut verwendet und mit „Gut“ oder „Leicht“ bewertet. Nur „gesprochen“ zählt als sicher.
- **Nach Pausen:** erst mehr Wiederholungen, weniger Neues. Ohne Meldung.
- **Dauer:** nur aktive Zeit. Pausiert im Hintergrund und nach 2 Minuten ohne Eingabe.
- **Balken bis B2:** Wörter 35 % (Ziel 3.000), Grammatik 25 % (56 Lektionen), Sprechen 25 % (206 Aufgaben), Verben 15 % (200). Marken bei A1 20 %, A2 40 %, B1 70 %, B2 100 %. Ziele fest hinterlegen, auch solange noch nicht alle Inhalte da sind.
