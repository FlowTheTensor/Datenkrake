"""
Datenkrake OPC-UA-Demo-Server: Unterricht ohne Verbindung zur Modellanlage.

Bildet die zehn SPSen der Modellanlage nach, jede auf einem eigenen Port
(4841 = Leitstand = 192.168.36.1, 4842 = Palettenlager1 = 192.168.36.2, ...),
mit denselben Node-IDs, Datentypen und Startwerten wie die echte Anlage.

Die Werte kommen aus echten Aufzeichnungen der Anlage (Ordner
aufzeichnungen/), die in einer Schleife abgespielt werden. Mit
--modus simulation läuft stattdessen ein nachgebildeter Ablauf mit
zufälligen Aufträgen, Störungen und Verschleiß.

Port 4840 ist nur die Steuerung für die Lehrkraft (Pause, Tempo, Status).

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
from importlib.metadata import version
from pathlib import Path

from anlage import Station, lese_exporte
from aufzeichnung import Wiedergabe, lade_ordner
from simulation import Produktion
from steuerung import Steuerserver, Steuerung

HIER = Path(__file__).resolve().parent
log = logging.getLogger("demo")


def standard_exportordner() -> Path:
    for kandidat in (os.environ.get("UAEXPORT_DIR"), HIER / "UAExpertExport", HIER.parent.parent / "UAExpertExport"):
        if kandidat and Path(kandidat).is_dir():
            return Path(kandidat)
    return HIER.parent.parent / "UAExpertExport"


def argumente() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Datenkrake OPC-UA-Demo-Server")
    p.add_argument("--modus", choices=["aufzeichnung", "simulation"],
                   default=os.environ.get("DEMO_MODUS", "aufzeichnung"),
                   help="aufzeichnung = echte Aufzeichnungen abspielen (Standard), "
                        "simulation = nachgebildeter Ablauf mit Zufall")
    p.add_argument("--port", type=int, default=int(os.environ.get("OPCUA_PORT", 4840)),
                   help="Port der Steuerung; Station n bekommt Port + n (Standard 4840)")
    p.add_argument("--host", default=os.environ.get("OPCUA_HOST", "0.0.0.0"),
                   help="Adresse, auf der gelauscht wird (Standard 0.0.0.0 = alle)")
    p.add_argument("--exporte", type=Path, default=standard_exportordner(),
                   help="Ordner mit den UAExpert-Exporten der Stationen")
    p.add_argument("--aufzeichnungen", type=Path,
                   default=Path(os.environ.get("AUFZEICHNUNGEN_DIR", HIER / "aufzeichnungen")),
                   help="Ordner mit CSV-Exporten der Tabelle plc_telemetry")
    p.add_argument("--tempo", type=float, default=float(os.environ.get("DEMO_TEMPO", 1.0)),
                   help="Zeitraffer (Standard 1.0)")
    p.add_argument("--stoerungen", type=float, default=float(os.environ.get("SIM_STOERUNGEN", 0.01)),
                   help="nur Simulation: Wahrscheinlichkeit einer Störung je Station und Werkstück (Standard 0.01)")
    p.add_argument("-v", "--ausfuehrlich", action="store_true", help="mehr Meldungen ausgeben")
    return p.parse_args()


async def main() -> None:
    args = argumente()
    logging.basicConfig(level=logging.INFO if args.ausfuehrlich else logging.WARNING,
                        format="%(asctime)s %(name)s: %(message)s", datefmt="%H:%M:%S")
    log.setLevel(logging.INFO)
    logging.getLogger("asyncua").setLevel(logging.ERROR)

    exporte = lese_exporte(args.exporte)
    if not exporte:
        raise SystemExit(f"Keine UAExpert-Exporte in {args.exporte} gefunden (Option --exporte).")

    aufzeichnungen = []
    if args.modus == "aufzeichnung":
        aufzeichnungen = lade_ordner(args.aufzeichnungen)
        if not aufzeichnungen:
            log.warning("Keine Aufzeichnungen in %s gefunden, starte im Simulationsmodus.", args.aufzeichnungen)
            args.modus = "simulation"

    # Der OPC-UA-Standard-Adressraum wird einmal in eine Datei geschrieben und
    # von allen Servern geteilt: spart auf dem Raspberry viel Speicher.
    ns0_cache = Path(tempfile.gettempdir()) / f"datenkrake_opcua_ns0_{version('asyncua')}"

    steuerung = Steuerung(modus=args.modus, tempo=args.tempo, stoerung_wahrscheinlichkeit=args.stoerungen)
    steuerserver = Steuerserver(args.port, steuerung, args.host)
    await steuerserver.aufbauen(ns0_cache)

    stationen: dict[int, Station] = {}
    for nr, export in sorted(exporte.items()):
        station = Station(export, args.port + nr, args.host)
        await station.aufbauen(ns0_cache)
        stationen[nr] = station

    await steuerserver.start()
    for station in stationen.values():
        await station.start()

    print(f"Datenkrake OPC-UA-Demo-Server läuft (Modus: {args.modus})", flush=True)
    for st in stationen.values():
        print(f"  {st.name:<30} opc.tcp://<rechner>:{st.port}   (echte Anlage: {st.export.ip}:4840)", flush=True)
    print(f"  {'Steuerung (Pause, Tempo)':<30} opc.tcp://<rechner>:{args.port}", flush=True)
    print("  <rechner> = localhost, datenkrake.local oder im Docker-Netz opcua-demo-server", flush=True)
    if aufzeichnungen:
        print("  Aufzeichnungen: " + ", ".join(f"{a.name} ({a.dauer:.0f} s)" for a in aufzeichnungen), flush=True)
    print("Beenden mit Strg+C", flush=True)

    aufgaben = [asyncio.create_task(steuerserver.laufen())]
    if args.modus == "aufzeichnung":
        aufgaben.append(asyncio.create_task(Wiedergabe(stationen, aufzeichnungen, steuerung).laufen()))
    else:
        produktion = Produktion(stationen, steuerung)
        aufgaben += [asyncio.create_task(produktion.laufen()), asyncio.create_task(produktion.analog())]
    try:
        await asyncio.gather(*aufgaben)
    finally:
        for station in stationen.values():
            await station.stop()
        await steuerserver.stop()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Demo-Server beendet.")
