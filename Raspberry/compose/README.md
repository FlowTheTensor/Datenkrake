<img align="right" src="../../Images/krake_klein.png" alt="Datenkrake Logo" width="120">

# Docker-Compose-Stack

Die Compose-Datei in diesem Ordner startet den zentralen IoT-Stack fuer den Raspberry Pi. Dazu gehoeren MQTT, MariaDB, Subscriber, Weboberflaeche, Historian, Grafana, Node-RED, OPC-UA-Demo-Server, Forgejo und n8n. Alle Container und Ports stehen in [Raspberry/README.md](../README.md#container-und-ports).

## Start

```text
cd Raspberry/compose
docker compose up -d
```

Die Container verwenden das gemeinsame Docker-Netzwerk `iot-net`.