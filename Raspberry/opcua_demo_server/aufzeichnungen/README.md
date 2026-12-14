# Aufzeichnungen der Modellanlage

CSV-Exporte der Tabelle `plc_telemetry` (Leitstand → Export), die der
Demo-Server abspielt. Alle `*.csv` in diesem Ordner werden nacheinander in
einer Schleife abgespielt, nur Zeilen mit `quelle = produktion`.

| Datei | Inhalt |
| --- | --- |
| `2026-10-26_produktion.csv` | eine Produktion (Seriennummer 14246) durch den Hauptkreis, gut 2 Minuten, 102 Wertänderungen. Dieselben Daten wie `Raspberry/web/plc_daten.csv`, nur die Zeilen der Produktion |

Eine neue Aufzeichnung möglichst so exportieren, dass sie genau eine oder
mehrere vollständige Produktionen enthält (Seriennummer von 0 auf einen Wert
und zurück auf 0).
