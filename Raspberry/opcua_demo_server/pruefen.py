"""
Prüft den Demo-Server und zeigt Wertänderungen live an.

Liest die Knoten aus UAExpertExport/NodesAuswahl.txt, setzt statt der echten
SPS-Adressen (192.168.36.n:4840) den Demo-Server ein (<rechner>:4840+n) und
abonniert alle Knoten. Jede Änderung wird als Zeile ausgegeben.

    python pruefen.py                      # Demo-Server auf diesem Rechner
    python pruefen.py --rechner datenkrake.local
    python pruefen.py --sekunden 30        # nach 30 s beenden
"""
from __future__ import annotations

import argparse
import asyncio
import re
from datetime import datetime
from pathlib import Path

from asyncua import Client

HIER = Path(__file__).resolve().parent


def lies_auswahl(datei: Path) -> list[tuple[str, int, str]]:
    """-> [(station, nr, node_id), ...]"""
    station = "?"
    knoten = []
    for zeile in datei.read_text(encoding="utf-8").splitlines():
        zeile = zeile.strip()
        if zeile.startswith("#"):
            station = zeile.lstrip("#").strip()
            continue
        m = re.match(r"^\d+\.\d+\.\d+\.(\d+):\d+\s+(ns=\d+;[sigb]=\S+)", zeile)
        if m:
            knoten.append((station, int(m.group(1)), m.group(2)))
    return knoten


class Ausgabe:
    def __init__(self, namen: dict[str, str]):
        self.namen = namen

    def datachange_notification(self, node, val, data):
        name = self.namen.get(node.nodeid.to_string(), str(node))
        print(f"{datetime.now():%H:%M:%S}  {name:<62} {val}", flush=True)


async def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--rechner", default="localhost")
    p.add_argument("--port", type=int, default=4840, help="Port des Lernservers (Station n = Port + n)")
    p.add_argument("--auswahl", type=Path, default=HIER.parent.parent / "UAExpertExport" / "NodesAuswahl.txt")
    p.add_argument("--sekunden", type=float, default=0, help="nach so vielen Sekunden beenden (0 = nie)")
    args = p.parse_args()

    auswahl = lies_auswahl(args.auswahl) if args.auswahl.is_file() else []
    nach_station: dict[int, list[tuple[str, str]]] = {}
    for station, nr, node_id in auswahl:
        nach_station.setdefault(nr, []).append((station, node_id))

    clients = []
    # Lernserver: alle Variablen außer der Steuerung
    lern = Client(f"opc.tcp://{args.rechner}:{args.port}/freeopcua/server/")
    await lern.connect()
    clients.append(lern)
    lern_ids = ["Station1.Zykluszeit", "Tank.Fuellstand", "Tank.Temperatur", "Tank.Pumpe", "Tank.Heizung",
                "Foerderband.Geschwindigkeit", "Foerderband.Teilezaehler", "Foerderband.Teilegewicht",
                "Simulation.Status"]
    namen = {f"ns=2;s={i}": f"Lernserver {i}" for i in lern_ids}
    sub = await lern.create_subscription(500, Ausgabe(namen))
    await sub.subscribe_data_change([lern.get_node(f"ns=2;s={i}") for i in lern_ids])

    for nr, eintraege in sorted(nach_station.items()):
        c = Client(f"opc.tcp://{args.rechner}:{args.port + nr}")
        await c.connect()
        clients.append(c)
        knoten = [c.get_node(node_id) for _, node_id in eintraege]
        namen = {k.nodeid.to_string(): f"{station} {nid}" for k, (station, nid) in zip(knoten, eintraege)}
        sub = await c.create_subscription(250, Ausgabe(namen))
        await sub.subscribe_data_change(knoten)

    print(f"{len(clients)} Server verbunden, {len(auswahl)} Knoten aus NodesAuswahl abonniert.", flush=True)
    try:
        if args.sekunden:
            await asyncio.sleep(args.sekunden)
        else:
            while True:
                await asyncio.sleep(3600)
    finally:
        for c in clients:
            await c.disconnect()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
