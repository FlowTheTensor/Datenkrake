# Lernsimulationen

Fertige Lernsituationen, die direkt von der Datenkrake ausgeliefert werden. Sie laufen ohne Internet und ohne
eigene GitHub-Pages-Seite. Verlinkt sind sie in Kapitel B (CRISP-DM) der Hauptseite.

| Ordner | CRISP-DM-Phase | Auf der Datenkrake | Eigenes Repo |
|---|---|---|---|
| [`datenvorverarbeitung/`](datenvorverarbeitung/README.md) | 3 Data Preparation | `http://datenkrake.local/Lernsimulationen/datenvorverarbeitung/` | LS-Datenvorverarbeitung |
| [`anomalieerkennung/`](anomalieerkennung/README.md) | 4 Modeling, 5 Evaluation | `http://datenkrake.local/Lernsimulationen/anomalieerkennung/` | LS-Anomalieerkennung |

`vorschau/` enthält die beiden Bilder für die Karten in Kapitel B.

## Aktualisieren

Die Ordner sind Kopien der eigenen Repos. Nach einer Änderung dort die Dateien hierher kopieren, **außer
`index.html`**: Diese lädt die Schriften hier aus `../../vendor/fonts.css` statt von Google Fonts. Ändert sich auch
die `index.html`, muss der Block mit den Schriften danach wieder angepasst werden.

Danach auf dem Raspberry das Web-Image neu bauen:

```bash
cd Raspberry/compose
docker compose up -d --build web
```

## Weitere Lernsituation ergänzen

1. Ordner hier anlegen, Name klein geschrieben und ohne `LS-`.
2. Schriften auf `../../vendor/fonts.css` umstellen.
3. In `content/` beim passenden Kapitel verlinken.

Das `Dockerfile` und GitHub Pages liefern den ganzen Ordner aus, dort ist nichts zu ändern.
