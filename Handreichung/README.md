<img align="right" src="../Images/krake_klein.png" alt="Datenkrake Logo" width="120">

# Handreichung für Lehrkräfte

Diese Handreichung begleitet die Hauptseite der Datenkrake
([online](https://flowthetensor.github.io/Datenkrake/) bzw. `http://datenkrake.local`).
Für jedes der sieben Kapitel A–G gibt es eine eigene Seite mit Lernzielen,
Zeitbedarf, einem Ablaufvorschlag, Aufgaben samt
**Musterlösungen**, typischen Schwierigkeiten und Hinweisen zur Bewertung.

Welche Hardware für welches Kapitel nötig ist, steht in den
[Ausbaustufen](../AUSBAUSTUFEN.md).

> **Hinweis:** Die Musterlösungen stehen öffentlich im Repository. Wer sie für
> Leistungsnachweise nutzt, sollte die Aufgaben leicht abwandeln, etwa durch
> eine andere Station oder ein anderes Signal.

## Kapitel

| Kapitel | Thema | Zeit (Richtwert) | Ab Ausbaustufe |
| --- | --- | --- | --- |
| [A](kapitel-a-agiles-arbeiten.md) | Agiles Arbeiten: Scrum light, Kanban, Forgejo | 1 DS Einführung, danach begleitend | 1 |
| [B](kapitel-b-crisp-dm.md) | CRISP-DM | 1 DS | 0 |
| [C](kapitel-c-infrastruktur.md) | Infrastruktur & Hardware | 1–2 DS | 0, praktisch ab 1 |
| [D](kapitel-d-datenerhebung.md) | Datenerhebung und Kommunikation: Akustik, SPS-Signale, OPC-UA, MQTT, Node-RED, digitaler Zwilling | 4–5 DS | 0, praktisch ab 1 |
| [E](kapitel-e-datenhaltung.md) | Datenhaltung und -analyse | 2 DS | 1 |
| [F](kapitel-f-machine-learning.md) | Machine Learning und Anomalie-Erkennung | 3–4 DS | 1, mit echten Daten ab 2 |
| [G](kapitel-g-agentensysteme.md) | Agentensysteme: MCP, A2A, LAP | 2–3 DS | 0, praktisch ab 4 |

DS = Doppelstunde (90 min). Die Zeiten sind grobe Schätzungen für eine Klasse,
die das Thema neu kennenlernt, und hängen stark von den Vorkenntnissen ab.

## Wie man die Datenkrake im Unterricht einsetzen kann

**Als Lernsituation über mehrere Wochen.** Die Klasse durchläuft CRISP-DM
einmal komplett: von der Frage „Woran erkennen wir, dass mit der Anlage etwas
nicht stimmt?“ (B) über die Datenerhebung (D) und Datenhaltung (E) bis zum
Modell (F) und zur Reaktion der Agenten (G). Kapitel A liefert dazu den
organisatorischen Rahmen mit Sprints und Stationsteams.

**Mit dem Projektweg, selbstständig in Teams.** Die Startseite erklärt
CRISP-DM. Dann wählen die Teams Audio, Video oder Prozessdaten und ordnen
zwölf Textblöcke den Phasen zu. Danach führt der Projektweg durch die sechs
Phasen. Jede Phase hat denselben Aufbau: nachlesen,
ausprobieren, im Projekt umsetzen. Am Ende steht ein Ergebnis, das ihr
gemeinsam ansehen könnt, bevor das Team weitergeht. Die Haken werden nur im
jeweiligen Browser gespeichert.

Der Weg **Prozessdaten** ist absichtlich offen: Das Team wählt Station, Frage,
Signale und Verfahren selbst. Fest sind nur die Zwischenergebnisse. Darauf solltet
ihr vorbereitet sein:

- **Phase 2, Speichern:** Was ein Team in seinem Stations-Tab in Node-RED ergänzt,
  landet über `team/…` nur in MariaDB (`quelle = 'team'`), nicht in InfluxDB und
  Grafana. Zum Ansehen dient die PLC-Übersicht.
- **Phase 3, Abfragen:** Für SQL gibt es den Benutzer `mcp_read`, der nur lesen darf
  (Port 3306, Datenbank `telemetry`). Beispiele stehen in
  [Kapitel E](kapitel-e-datenhaltung.md). Zeitstempel haben ganze Sekunden, sehr
  kurze Laufzeiten lassen sich damit nicht genau messen.
- **Phase 4, Modell:** Die einfache Regel ist Pflicht als Vergleich. Für
  Durchlaufzeiten könnt ihr den n8n-Workflow 8 (LSTM) am Beamer zeigen: Station und
  Quelle (`produktion` oder `team`) einstellen, ab 60 Durchläufen lernt er mit den
  echten Daten. Er zeigt auch den Fehler einer einfachen Regel, die manchmal besser
  ist als das Netz. Andere Verfahren trainieren die Teams zum Beispiel in Python.

**Einzelne Kapitel als Baustein.** Jedes Kapitel funktioniert auch für sich,
z. B. Kapitel D in einer Unterrichtsreihe zu industrieller Kommunikation oder
Kapitel G als Einstieg in KI-Agenten.

## Querschnittsmaterial

- **Quiz:** mindestens zehn Fragen pro Kapitel mit sofortiger Rückmeldung und Erklärung.
  Gut als Abschluss einer Stunde oder als Hausaufgabe. Die Antworten werden
  nicht gespeichert, das Quiz ist also keine Leistungserhebung.
- **Glossar:** alle Fachbegriffe, in den Kapiteln als Tooltip.
- **[Die Reise eines Messwerts](https://flowthetensor.github.io/Datenkrake/reise-eines-messwerts.html):**
  Vertiefung, die einen Sensorimpuls und eine Akustikmessung durch das ganze
  System verfolgt. Jede Station hat eine „Stolperstelle“ aus dem echten Betrieb.
  Gut für Schülerinnen und Schüler, die den Zusammenhang noch nicht sehen.
- **Digitaler Zwilling:** spielt aufgezeichnete Produktionen ab und ist ohne
  Anlage nutzbar.
- **n8n-Werkstatt:** eigene Agentenabläufe im n8n auf dem Schülerlaptop
  (Docker Desktop oder Node.js, [Anleitung](../n8n-werkstatt/README.md)).

## Allgemeines Bewertungsraster

Für Erklärungen, Präsentationen und Sprint Reviews in allen Kapiteln. Die
Kapitelseiten nennen jeweils, woran man die Stufen konkret erkennt.

| | 1 · Anfänge | 2 · Grundlegend | 3 · Sicher | 4 · Souverän |
| --- | --- | --- | --- | --- |
| **Fachbegriffe** | werden genannt, aber verwechselt | werden richtig verwendet | werden richtig verwendet und erklärt | werden voneinander abgegrenzt (z. B. MQTT vs. OPC-UA) |
| **Zusammenhang** | einzelne Bausteine isoliert | Reihenfolge der Bausteine stimmt | kann erklären, warum ein Baustein an dieser Stelle sitzt | kann vorhersagen, was passiert, wenn ein Baustein ausfällt |
| **Bezug zur Anlage** | allgemein, ohne Beispiel | mit Beispiel aus der Datenkrake | mit eigenem Beispiel aus der eigenen Station | mit Messwerten oder Daten belegt |
| **Kritische Bewertung** | – | nennt einen Nachteil | wägt Vor- und Nachteile ab | schlägt begründet eine Verbesserung vor |

Für das agile Arbeiten (Kapitel A) kommt die Bewertung der Teamarbeit über
Forgejo dazu: Issues, Kommentare als Lernjournal und das Sprint Review, siehe
[Kapitel A](kapitel-a-agiles-arbeiten.md#bewertung).

## Entstehung mit KI-Unterstützung

Diese Handreichung wurde, wie große Teile des Projekts, **mit Unterstützung
eines KI-Assistenten** (Claude von Anthropic) erstellt. Die Lehrkraft hat sie
fachlich geprüft und verantwortet sie. Lernziele, Zeitangaben und
Musterlösungen sind Vorschläge. Bitte vor dem Einsatz mit Blick auf die eigene
Klasse und den eigenen Lehrplan durchsehen. Mehr dazu im
[Haupt-README](../README.md#hinweis-zur-entstehung-einsatz-von-ki).

## Lizenz

Wie das ganze Projekt unter [CC BY 4.0](../LICENSE-CC-BY): verwenden,
anpassen und weitergeben erlaubt, mit Quellenangabe.
