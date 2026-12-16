#!/usr/bin/env python3
"""
Schaltet die OPC-UA-Endpoints der Node-RED-Flows zwischen echter Anlage und
Demo-Server um.

    echte Anlage:  opc.tcp://192.168.36.n:4840
    Demo-Server:   opc.tcp://opcua-demo-server:(4840 + n)

Der Demo-Server erlaubt nur anonyme Anmeldung. Im Demo-Modus wird deshalb der
Login (Benutzer MES) der Endpoints abgeschaltet und beim Zurückschalten wieder
eingeschaltet. Ohne das bricht node-red-contrib-opcua beim Start mit
"Cannot read properties of undefined (reading 'toString')" ab, sobald die
verschlüsselten Zugangsdaten (flows_cred.json) fehlen.

Node-IDs, NodesAuswahl.txt, MQTT-Topics und Stationsnamen bleiben gleich.
Deshalb landen die Demo-Werte genauso in MariaDB und im digitalen Zwilling
wie echte Messwerte.

Aufruf auf dem Raspberry (im Repository-Ordner):

    sudo python3 Raspberry/nodered/demo_modus.py an --neustart
    sudo python3 Raspberry/nodered/demo_modus.py aus --neustart
    python3 Raspberry/nodered/demo_modus.py status

Ohne --neustart danach selbst neu starten: docker restart nodered
Vor jeder Änderung wird eine Sicherung flows.json.vor-demo-modus-<Zeit> angelegt.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

HIER = Path(__file__).resolve().parent
DEMO_HOST = "opcua-demo-server"
DEMO_BASIS = 4840
ANLAGE_NETZ = "192.168.36"

ECHT = re.compile(rf"^opc\.tcp://{re.escape(ANLAGE_NETZ)}\.(\d+):4840(/.*)?$")
DEMO = re.compile(rf"^opc\.tcp://{re.escape(DEMO_HOST)}:(\d+)(/.*)?$")


def umschalten(endpoint: str, modus: str) -> str:
    if modus == "an":
        m = ECHT.match(endpoint)
        if m:
            return f"opc.tcp://{DEMO_HOST}:{DEMO_BASIS + int(m.group(1))}"
    else:
        m = DEMO.match(endpoint)
        if m and DEMO_BASIS < int(m.group(1)) <= DEMO_BASIS + 254:
            return f"opc.tcp://{ANLAGE_NETZ}.{int(m.group(1)) - DEMO_BASIS}:4840"
    return endpoint


def anmeldung(n: dict, modus: str) -> bool:
    """Login passend zum Ziel setzen. Gibt True zurück, wenn sich etwas ändert."""
    vorher = (n.get("login"), n.get("none"))
    if modus == "an":
        if "demoVorher" not in n and n.get("login") is not False:
            n["demoVorher"] = {"login": n.get("login", False), "none": n.get("none", False)}
        n["login"] = False
        n["none"] = True
    else:
        alt = n.pop("demoVorher", None) or {"login": True, "none": False}
        n["login"] = alt.get("login", True)
        n["none"] = alt.get("none", False)
    return (n.get("login"), n.get("none")) != vorher


def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("modus", choices=["an", "aus", "status"],
                   help="an = Demo-Server, aus = echte Anlage, status = nur anzeigen")
    p.add_argument("--datei", type=Path, default=HIER / "data" / "flows.json",
                   help="Flow-Datei (Standard: Raspberry/nodered/data/flows.json)")
    p.add_argument("--neustart", action="store_true", help="danach 'docker restart nodered' ausführen")
    args = p.parse_args()

    if not args.datei.is_file():
        print(f"Flow-Datei nicht gefunden: {args.datei}", file=sys.stderr)
        return 1
    flows = json.loads(args.datei.read_text(encoding="utf-8"))
    endpoints = [n for n in flows if n.get("type") == "OpcUa-Endpoint"]

    if args.modus == "status":
        for n in endpoints:
            art = "Demo" if DEMO.match(n.get("endpoint", "")) else "Anlage" if ECHT.match(n.get("endpoint", "")) else "andere"
            login = "Login MES" if n.get("login") else "anonym"
            print(f"{art:<7} {n.get('name', ''):<28} {n.get('endpoint', ''):<36} {login}")
        return 0

    geaendert = 0
    for n in endpoints:
        neu = umschalten(n.get("endpoint", ""), args.modus)
        if neu != n.get("endpoint"):
            print(f"{n.get('name', n['id']):<28} {n['endpoint']}  ->  {neu}")
            n["endpoint"] = neu
            geaendert += 1
        if DEMO.match(n.get("endpoint", "")) if args.modus == "an" else ECHT.match(n.get("endpoint", "")):
            if anmeldung(n, args.modus):
                print(f"{n.get('name', n['id']):<28} Anmeldung: {'anonym' if args.modus == 'an' else 'Login MES'}")
                geaendert += 1

    if not geaendert:
        print("Nichts zu tun: alle Endpoints stehen schon so.")
        return 0

    sicherung = args.datei.with_name(f"{args.datei.name}.vor-demo-modus-{datetime.now():%Y%m%d-%H%M%S}")
    shutil.copy2(args.datei, sicherung)
    # Node-RED speichert die Flows mit 4 Leerzeichen Einrückung
    args.datei.write_text(json.dumps(flows, ensure_ascii=False, indent=4), encoding="utf-8")
    print(f"{geaendert} Änderung(en). Sicherung: {sicherung.name}")

    if args.neustart:
        subprocess.run(["docker", "restart", "nodered"], check=False)
    else:
        print("Jetzt Node-RED neu starten: docker restart nodered")
    return 0


if __name__ == "__main__":
    sys.exit(main())
