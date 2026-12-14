"""
Datenkrake OPC-UA-Demo-Server: Unterricht ohne echte SPS.

Startet in einem Programm:

- Port 4840: Lernserver mit wenigen, gut benannten Variablen
  (Tank, Förderband, Umgebung, Station1.Zykluszeit) und dem Ordner
  "Simulation" zum Steuern der Modellanlage
- Port 4841 bis 4850: je eine nachgebildete SPS der Modellanlage
  (4841 = Leitstand = 192.168.36.1, 4842 = Palettenlager1 = 192.168.36.2, ...)
  mit denselben Node-IDs wie die echte Anlage

Start ohne Docker (Python 3.10 oder neuer):

    pip install -r requirements.txt
    python server.py

Optionen: python server.py --help
"""
from __future__ import annotations

import argparse
import asyncio
import logging
import os
import tempfile
from pathlib import Path

from importlib.metadata import version

from asyncua import ua

from anlage import Station, lese_exporte
from lernserver import Lernserver
from simulation import Produktion, Steuerung

HIER = Path(__file__).resolve().parent


def standard_exportordner() -> Path:
    for kandidat in (os.environ.get("UAEXPORT_DIR"), HIER / "UAExpertExport", HIER.parent.parent / "UAExpertExport"):
        if kandidat and Path(kandidat).is_dir():
            return Path(kandidat)
    return HIER.parent.parent / "UAExpertExport"


def argumente() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Datenkrake OPC-UA-Demo-Server")
    p.add_argument("--port", type=int, default=int(os.environ.get("OPCUA_PORT", 4840)),
                   help="Port des Lernservers; Station n bekommt Port + n (Standard 4840)")
    p.add_argument("--host", default=os.environ.get("OPCUA_HOST", "0.0.0.0"),
                   help="Adresse, auf der gelauscht wird (Standard 0.0.0.0 = alle)")
    p.add_argument("--exporte", type=Path, default=standard_exportordner(),
                   help="Ordner mit den UAExpert-Exporten der Stationen")
    p.add_argument("--nur-lernserver", action="store_true",
                   help="nur Port 4840 starten, ohne Nachbildung der Modellanlage")
    p.add_argument("--tempo", type=float, default=float(os.environ.get("SIM_TEMPO", 1.0)),
                   help="Zeitraffer der Modellanlage (Standard 1.0)")
    p.add_argument("--stoerungen", type=float, default=float(os.environ.get("SIM_STOERUNGEN", 0.01)),
                   help="Wahrscheinlichkeit einer zufälligen Störung je Station und Werkstück (Standard 0.01)")
    p.add_argument("-v", "--ausfuehrlich", action="store_true", help="mehr Meldungen ausgeben")
    return p.parse_args()


async def main() -> None:
    args = argumente()
    logging.basicConfig(level=logging.INFO if args.ausfuehrlich else logging.WARNING,
                        format="%(asctime)s %(name)s: %(message)s", datefmt="%H:%M:%S")
    logging.getLogger("demo").setLevel(logging.INFO)
    logging.getLogger("asyncua").setLevel(logging.ERROR)

    # Der OPC-UA-Standard-Adressraum wird einmal in eine Datei geschrieben und
    # von allen elf Servern geteilt: spart auf dem Raspberry viel Speicher.
    ns0_cache = Path(tempfile.gettempdir()) / f"datenkrake_opcua_ns0_{version('asyncua')}"

    steuerung = Steuerung(tempo=args.tempo, stoerung_wahrscheinlichkeit=args.stoerungen)
    lern = Lernserver(args.port, steuerung, args.host)
    await lern.aufbauen(ns0_cache)
    await lern.schreib("Simulation.Tempo", args.tempo, ua.VariantType.Double)

    stationen: dict[int, Station] = {}
    if not args.nur_lernserver:
        exporte = lese_exporte(args.exporte)
        if not exporte:
            logging.getLogger("demo").warning(
                "Keine UAExpert-Exporte in %s gefunden, starte nur den Lernserver.", args.exporte)
        for nr, export in sorted(exporte.items()):
            station = Station(export, args.port + nr, args.host)
            await station.aufbauen(ns0_cache)
            stationen[nr] = station

    await lern.start()
    for station in stationen.values():
        await station.start()

    print("Datenkrake OPC-UA-Demo-Server läuft", flush=True)
    print(f"  Lernserver        opc.tcp://<rechner>:{args.port}/freeopcua/server/", flush=True)
    for nr, st in stationen.items():
        print(f"  {st.name:<30} opc.tcp://<rechner>:{st.port}   (echte Anlage: {st.export.ip}:4840)", flush=True)
    print("  <rechner> = localhost, datenkrake.local oder im Docker-Netz opcua-demo-server", flush=True)
    print("Beenden mit Strg+C", flush=True)

    aufgaben = [asyncio.create_task(lern.laufen())]
    if stationen:
        produktion = Produktion(stationen, steuerung)
        aufgaben += [asyncio.create_task(produktion.laufen()), asyncio.create_task(produktion.analog())]
    try:
        await asyncio.gather(*aufgaben)
    finally:
        for station in stationen.values():
            await station.stop()
        await lern.stop()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Demo-Server beendet.")
