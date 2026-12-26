<img align="right" src="../../Images/krake_klein.png" alt="Datenkrake Logo" width="120">

# MQTT Subscriber

Der Subscriber abonniert MQTT-Nachrichten und speichert Audio- sowie PLC-Daten in MariaDB. Verarbeitet werden die Topics `audio/spectrum`, `plc/#` und `team/#` (Daten der Stationsteams).

Der Dienst wird automatisch ueber Docker Compose gestartet und wartet beim Start auf MariaDB.