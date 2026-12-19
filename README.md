# Lern-Match

Tägliches Lern-Match mit Mathe, Englisch-Vokabeln und Deutsch-Rechtschreibung für die 5. Klasse – im Tennis-Look mit den Bällen Ace und Lobbi nach Philips Zeichnungen. Mit jedem Match wächst der Tennisplatz.

- Neue Vokabeln, Aufgaben und Tennis-Fragen stehen in `inhalte.js`. Neue Wörter nur hinten an eine Unit anhängen, nie umsortieren oder löschen – der Lernstand hängt an der Position.
- Vokabeln: Neue Wörter kommen aus der im Eltern-Tab gewählten Unit, dazwischen abwechselnd Wörter aus früheren Units und Tennis-Englisch. Sichere Wörter (Stufe 5) kommen nach 2 Wochen, 1 und 2 Monaten zum Auffrischen wieder, 1–2 pro Match.
- Läuft im Browser und lässt sich in Chrome über „App installieren“ auf den Startbildschirm legen.
- Der Lernstand liegt zuerst auf dem Gerät. Wer sich im Eltern-Tab anmeldet, gleicht ihn mit dem Familienspeicher (Supabase, Frankfurt) ab; der neuere Stand gewinnt. Eltern sehen dort Philips Wochenbericht. Die Anbindung steckt in `familie-sync.js` und wird auch von den anderen Apps genutzt.
- Ohne Anmeldung bleibt alles nur auf dem Gerät. Beim ersten Start wird der Lernstand aus Fenneks Lern-Oase übernommen, wenn beide unter derselben GitHub-Pages-Adresse laufen.

- Beispielsätze und Merkhilfen: In `inhalte.js` unter `vokabelSaetze` (Schlüssel = erste englische Antwort). Der deutsche Satz steht bei der Frage, englischer Satz und Merkhilfe kommen nach dem Antworten, Wort und Satz werden vorgelesen.
- „Wo ist Lobbi?“ (Freies Training und Vokabeltest-Karte): Bild eines Zimmers, Philip schreibt auf Englisch, wo Lobbi ist („under the bed“). Präposition und Gegenstand werden getrennt geprüft und zählen im Karteikasten mit. Szenen stehen in `index.html` unter `SCENES`, Gegenstände unter `SC_OBJ`.

## Tie-Break (Rechtschreibung im freien Schreiben)

- Nach dem Match schreibt Philip ein paar Sätze zum Thema des Tages (Mo Bio, Di Erdkunde, Mi Mathe-Textaufgabe, Do Tennis, Fr Detektiv, Wochenende frei). Themen und Schreibanlässe stehen in `inhalte.js` unter `tiebreak`.
- Die Edge Function `tiebreak-check` (Quelle in `supabase/functions/tiebreak-check/`) findet Rechtschreibfehler, verrät sie aber nicht. Philip tippt das falsche Wort selbst an und verbessert es; es gibt zwei Tipps und zuletzt die Lösung.
- Die Prüfung braucht die Anmeldung im Eltern-Tab. Der KI-Schlüssel liegt als Secret `ANTHROPIC_API_KEY` in Supabase, nie im Code. Pro Mitglied sind 25 Prüfungen am Tag möglich.
- `tiebreak.fokus` in `inhalte.js` begrenzt die Prüfung auf bestimmte Fehlerarten (z. B. `["gross","doppel"]`), sobald das Fehlerprofil steht.
- Die Texte, gefundenen Fehler und die häufigsten Fehlerarten stehen im Wochenbericht im Eltern-Tab.
- `familie-sync.js` hat dafür die neue Funktion `fn()` bekommen. In den anderen Repos kann die Datei bei Gelegenheit nachgezogen werden.

## Selbst eingepflegter Stoff (aus dem Lernweg)

- Im Lernweg (Bereich „Stoff“) fotografieren Thomas oder Nadine eine Buch- oder Heftseite. Die Edge Function `lernstoff-foto` (Quelle in `supabase/functions/lernstoff-foto/`) macht daraus einen Vorschlag, den sie prüfen und ändern, bevor er gespeichert wird (Tabelle `learn_sets`).
- `familien-stoff.js` lädt den Stoff zusätzlich zu `inhalte.js`. Der letzte Stand liegt im Browser (`lm-stoff`), damit die App auch offline startet. Nach der Anmeldung holt die App den neuesten Stand und lädt sich neu, sobald Philip auf der Startseite ist.
- Jede Aufgabe hat eine feste Kennung (`s-…`), der Lernstand hängt nicht an der Position. Deutsch läuft im Deutsch-Satz mit, Englisch als eigene Unit, Mathe-Aufgaben aus dem Buch zählen unter `S.bu` (nicht bei den Stufen).
- Mit Testtermin: Bis zum Test kommt der Stoff in jedem Satz des Fachs bevorzugt dran (Deutsch 60 %, am Vortag 80 %; Mathe 50 % bzw. 70 %), dazu eine Karte „Deutschtest/Mathetest … – Testaufgaben üben“. Englisch nutzt den gewohnten Vokabeltest; der nächste anstehende Test gewinnt, egal ob aus `inhalte.js` oder aus dem Lernweg.
- Englisch gibt es als **Vokabeln** (eigene Unit, Vokabeltest) oder als **Aufgaben** (`data.art = "aufgaben"`): Lesetexte mit Verständnisfragen und einzelne Grammatik-Aufgaben. Sie laufen unter „Grammatik & Lesen“ (`S.eg`) mit; im Englisch-Satz kommen sonst 2–3 davon dran, vor einem Englischtest etwa die Hälfte, dazu die Karte „Englischtest … – Testaufgaben üben“.
- Englisch-Aufgaben können auch Schreibaufgaben sein (`typ: "schreiben"`, `frage`, `antworten` = alle richtigen Fassungen, `tipp`): Philip tippt den ganzen Satz; Groß/klein und Satzzeichen sind egal, ein bis zwei Tippfehler zählen als fast richtig. Im Englischtest kommen falsche Aufgaben am Rundenende noch einmal.
- Lesetexte (`typ: "geschichte"`, auch in Deutsch) werden in Einzelfragen aufgelöst (Kennung `s-<id>-<Nummer>`); jede Frage zeigt den Text, Fragen zum selben Text kommen direkt nacheinander.
- `data.fokus`: was die Eltern zu Schwerpunkt und Übungsform angegeben haben; die KI richtet sich danach.
