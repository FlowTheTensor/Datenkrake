# Lernsimulationen

Fertige Lernsituationen, die direkt von der Datenkrake ausgeliefert werden. Sie laufen ohne Internet und ohne
eigene GitHub-Pages-Seite. Verlinkt sind sie im Projektweg (Startseite) und in den Kapiteln B, F und G.

| Ordner | CRISP-DM-Phase | Auf der Datenkrake | Eigenes Repo |
|---|---|---|---|
| [`datenvorverarbeitung/`](datenvorverarbeitung/README.md) | 3 Data Preparation | `http://datenkrake.local/Lernsimulationen/datenvorverarbeitung/` | LS-Datenvorverarbeitung |
| [`anomalieerkennung/`](anomalieerkennung/README.md) | 4 Modeling, 5 Evaluation | `http://datenkrake.local/Lernsimulationen/anomalieerkennung/` | LS-Anomalieerkennung |
| [`objekterkennung/`](objekterkennung/README.md) | 4 Modeling, 5 Evaluation | `http://datenkrake.local/Lernsimulationen/objekterkennung/` | LS-Objekterkennung |

`vorschau/` enthält die Bilder für die Karten im Projektweg und in den Kapiteln.

## Aktualisieren

Die Ordner sind Kopien der eigenen Repos. **Geändert wird nur dort, nie hier.** So kommt ein neuer Stand hierher:

1. Im LS-Repo ändern und pushen.
2. Im Hauptordner der Datenkrake `Lernsimulationen-aktualisieren.bat` doppelklicken. Das Skript holt den Stand von
   GitHub, stellt die Schriften auf `../../vendor/fonts.css` um und zeigt, welche Dateien sich ändern.
3. Kontrollieren und die Datenkrake pushen.

Vergessen? Die GitHub Action „Lernsimulationen aktuell?“ vergleicht täglich und bei jedem Push. Sind die Kopien
veraltet, wird sie rot. Die Bilder in `vorschau/` erneuert das Skript nicht.

Danach auf dem Raspberry das Web-Image neu bauen:

```bash
cd Raspberry/compose
docker compose up -d --build web
```

## Weitere Lernsituation ergänzen

1. In `Lernsimulationen-aktualisieren.ps1` oben eine Zeile mit Ordner (klein geschrieben, ohne `LS-`) und Repo ergänzen.
2. `Lernsimulationen-aktualisieren.bat` starten.
3. In `content/projektweg.json` bei der passenden Phase und in `content/` beim passenden Kapitel verlinken.

Das `Dockerfile` und GitHub Pages liefern den ganzen Ordner aus, dort ist nichts zu ändern.
