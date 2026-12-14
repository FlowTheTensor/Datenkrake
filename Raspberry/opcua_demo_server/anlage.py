"""
Baut die OPC-UA-Adressräume der zehn Stationen der Modellanlage nach.

Grundlage sind die UAExpert-Exporte in ../../UAExpertExport/*.txt. Daraus
übernimmt der Demo-Server für jede Station:

- dieselben Node-IDs (ns=3;s="sBandSensorLinks", ns=3;s="dbMESStation"."Fehler"."Code", ...)
- dieselben Datentypen und Anfangswerte
- eine ähnliche Ordnerstruktur (Inputs, Outputs, DataBlocksGlobal, ...)

Damit funktionieren NodesAuswahl.txt, die Node-RED-Flows und eigene
Schüler-Flows gegen den Demo-Server genauso wie gegen die echte Anlage.
Nur der Endpoint ändert sich (siehe README.md).

Vereinfachungen gegenüber einer echten S7-1500:
- Strukturen (z. B. MES_Zylinder, RFID_AUFTRAG_PRODUKT) sind hier Ordner
  (Objekte). Ihre Einzelwerte darunter sind normal lesbar.
- Symbole (Icons) und Knoten mit numerischer ID (ns=3;i=...) fehlen.
- Unterordner von Instanz-DBs (Static, Inputs, ...) werden zusammengefasst.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from pathlib import Path

from asyncua import Server, ua

log = logging.getLogger("demo.anlage")

# OPC-UA-Datentypen aus dem Export -> asyncua-Variantentyp
BASISTYPEN = {
    "Boolean": ua.VariantType.Boolean,
    "Byte": ua.VariantType.Byte,
    "Int16": ua.VariantType.Int16,
    "UInt16": ua.VariantType.UInt16,
    "Int32": ua.VariantType.Int32,
    "UInt32": ua.VariantType.UInt32,
    "Float": ua.VariantType.Float,
    "String": ua.VariantType.String,
    "LocalizedText": ua.VariantType.LocalizedText,
    # Aufzählung der S7 (8 = Run). Hier vereinfacht als Ganzzahl.
    "SimaticOperatingState": ua.VariantType.Int32,
}

GANZZAHL = {
    ua.VariantType.Byte, ua.VariantType.Int16, ua.VariantType.UInt16,
    ua.VariantType.Int32, ua.VariantType.UInt32,
}

# Bereich je Ganzzahltyp, damit die Simulation nie einen ungültigen Wert schreibt
BEREICH = {
    ua.VariantType.Byte: (0, 255),
    ua.VariantType.Int16: (-32768, 32767),
    ua.VariantType.UInt16: (0, 65535),
    ua.VariantType.Int32: (-2**31, 2**31 - 1),
    ua.VariantType.UInt32: (0, 2**32 - 1),
}

# Die echten SPSen nutzen Namespace-Index 3 für alle Variablen.
NS_DI = "http://opcfoundation.org/UA/DI/"
NS_STATION = "urn:datenkrake:opcua-demo:s7-nachbildung"

ORDNER = ("Inputs", "Outputs", "Memory", "Counters", "Timers",
          "DataBlocksGlobal", "DataBlocksInstance")

_TOKEN = re.compile(r'"[^"]*"|\[\d+\]')


@dataclass
class Zeile:
    node_id: str          # Teil nach "ns=3;s="
    pfad: str
    anzeigename: str
    wert: str
    typ: str


@dataclass
class StationsExport:
    nr: int               # letzte Stelle der IP-Adresse (1 = Leitstand, ...)
    name: str             # z. B. "Presse"
    ip: str               # z. B. "192.168.36.7"
    sps_name: str         # z. B. "MontageDemontage01SPS"
    zeilen: list[Zeile] = field(default_factory=list)


def lese_exporte(ordner: Path) -> dict[int, StationsExport]:
    """Liest alle UAExpert-Exporte eines Ordners ein."""
    stationen: dict[int, StationsExport] = {}
    for datei in sorted(ordner.glob("*.txt")):
        if datei.name.startswith("NodesAuswahl"):
            continue
        export = _lese_export(datei)
        if export:
            stationen[export.nr] = export
    return stationen


def _lese_export(datei: Path) -> StationsExport | None:
    export = None
    for zeile in datei.read_text(encoding="utf-8").splitlines():
        spalten = zeile.split("\t")
        if len(spalten) != 10:
            continue
        _, quelle, node_id, pfad, anzeige, wert, typ, *_ = spalten
        m = re.match(r"^(.*)\s(\d+\.\d+\.\d+\.(\d+)):\d+$", quelle.strip())
        if not m:
            continue
        if export is None:
            export = StationsExport(nr=int(m.group(3)), name=m.group(1).strip(),
                                    ip=m.group(2), sps_name=pfad.split("/")[0])
        if not node_id.startswith("ns=3;s="):
            continue  # Icons (ns=3;i=...) lassen wir weg
        export.zeilen.append(Zeile(node_id[len("ns=3;s="):], pfad, anzeige, wert, typ))
    return export


def zerlege(node_id: str) -> list[str] | None:
    """'"db"."a"[0]."b"' -> ['"db"', '"a"', '[0]', '"b"'] (None, wenn ohne Anführungszeichen)."""
    if not node_id.startswith('"'):
        return None
    teile = _TOKEN.findall(node_id)
    if setze_zusammen(teile) != node_id:
        return None
    return teile


def setze_zusammen(teile: list[str]) -> str:
    text = ""
    for t in teile:
        if t.startswith("[") or not text:
            text += t
        else:
            text += "." + t
    return text


def _wert(text: str, vtyp: ua.VariantType):
    text = text.strip()
    if text.startswith("{") and text.endswith("}"):
        return [_wert(t, vtyp) for t in text[1:-1].split(",") if t.strip()]
    if vtyp == ua.VariantType.Boolean:
        return text.lower() == "true"
    if vtyp in GANZZAHL:
        m = re.match(r"-?\d+", text)
        return int(m.group(0)) if m else 0
    if vtyp == ua.VariantType.Float:
        try:
            return float(text)
        except ValueError:
            return 0.0
    if vtyp == ua.VariantType.LocalizedText:
        teile = re.findall(r'"([^"]*)"', text)
        if len(teile) == 2:
            return ua.LocalizedText(teile[1], teile[0])
        return ua.LocalizedText(text)
    return text


class Station:
    """Eine nachgebildete SPS mit eigenem OPC-UA-Server."""

    def __init__(self, export: StationsExport, port: int, host: str = "0.0.0.0"):
        self.export = export
        self.port = port
        self.host = host
        self.server = Server()
        self.knoten: dict[str, tuple[object, ua.VariantType]] = {}
        self._letzter: dict[str, object] = {}

    @property
    def nr(self) -> int:
        return self.export.nr

    @property
    def name(self) -> str:
        return self.export.name

    async def aufbauen(self, ns0_cache: Path | None = None) -> None:
        s = self.server
        await s.init(shelf_file=ns0_cache)
        s.set_endpoint(f"opc.tcp://{self.host}:{self.port}")
        s.set_server_name(f"Datenkrake Demo {self.export.nr:02d} {self.export.name}")
        await s.set_application_uri(f"urn:datenkrake:opcua-demo:station{self.export.nr:02d}")
        s.set_security_policy([ua.SecurityPolicyType.NoSecurity])

        await s.register_namespace(NS_DI)            # -> ns=2
        idx = await s.register_namespace(NS_STATION)  # -> ns=3, wie bei der S7
        assert idx == 3, f"Namespace-Index {idx} statt 3"

        wurzel = await s.nodes.objects.add_object(ua.NodeId("PLC", 3), ua.QualifiedName(self.export.sps_name, 3))
        ordner = {}
        for name in ORDNER:
            ordner[name] = await wurzel.add_folder(ua.NodeId(name, 3), ua.QualifiedName(name, 3))

        # In welchem Ordner liegt welcher Datenbaustein?
        db_ordner: dict[str, str] = {}
        for z in self.export.zeilen:
            teile = zerlege(z.node_id)
            erster = z.pfad.split("/")[0]
            if teile and len(teile) == 2 and erster in ("DataBlocksGlobal", "DataBlocksInstance"):
                db_ordner.setdefault(teile[0], erster)

        erstellt: dict[str, object] = {}

        async def eltern(teile: list[str], pfad: str):
            """Liefert den Elternknoten, legt fehlende Strukturebenen als Objekte an."""
            if len(teile) == 1:
                ordnername = pfad.split("/")[-2] if "/" in pfad else ""
                return ordner.get(ordnername, wurzel)
            eltern_id = setze_zusammen(teile[:-1])
            if eltern_id in erstellt:
                return erstellt[eltern_id]
            if len(teile) == 2:
                # Datenbaustein selbst, z. B. "dbMESStation"
                grossvater = ordner[db_ordner.get(teile[0], "DataBlocksGlobal")]
            else:
                grossvater = await eltern(teile[:-1], pfad)
            anzeige = teile[-2].strip('"[]')
            obj = await grossvater.add_object(ua.NodeId(eltern_id, 3), ua.QualifiedName(anzeige, 3))
            erstellt[eltern_id] = obj
            return obj

        # Erst flache, dann tiefer verschachtelte Knoten anlegen
        def tiefe(z: Zeile) -> int:
            teile = zerlege(z.node_id)
            return len(teile) if teile else 0

        for z in sorted(self.export.zeilen, key=tiefe):
            if z.node_id in erstellt:
                continue
            teile = zerlege(z.node_id)
            if teile is None:
                parent = wurzel  # Gerätedaten wie DeviceManual, OperatingMode, ...
            else:
                parent = await eltern(teile, z.pfad)
            vtyp = BASISTYPEN.get(z.typ)
            qname = ua.QualifiedName(z.anzeigename or z.node_id, 3)
            nid = ua.NodeId(z.node_id, 3)
            if vtyp is None:
                # Struktur oder unbekannter Typ -> Ordner für die Einzelwerte
                erstellt[z.node_id] = await parent.add_object(nid, qname)
                continue
            wert = _wert(z.wert, vtyp)
            var = await parent.add_variable(nid, qname, ua.Variant(wert, vtyp))
            erstellt[z.node_id] = var
            self.knoten[z.node_id] = (var, vtyp)
            self._letzter[z.node_id] = wert

        log.info("Station %02d %s: %d Variablen", self.nr, self.name, len(self.knoten))

    def hat(self, node_id: str) -> bool:
        return node_id in self.knoten

    def lese(self, node_id: str, standard=None):
        return self._letzter.get(node_id, standard)

    async def setze(self, node_id: str, wert) -> None:
        """Schreibt einen Wert, wenn es den Knoten gibt und sich etwas ändert.

        Wie bei der echten SPS bekommt ein Wert nur dann einen neuen
        Zeitstempel, wenn er sich tatsächlich ändert.
        """
        eintrag = self.knoten.get(node_id)
        if eintrag is None:
            return
        var, vtyp = eintrag
        if vtyp in GANZZAHL:
            lo, hi = BEREICH[vtyp]
            wert = max(lo, min(hi, int(round(wert))))
        elif vtyp == ua.VariantType.Float:
            wert = float(wert)
        elif vtyp == ua.VariantType.Boolean:
            wert = bool(wert)
        if self._letzter.get(node_id) == wert:
            return
        self._letzter[node_id] = wert
        await var.write_value(ua.DataValue(ua.Variant(wert, vtyp)))

    async def start(self) -> None:
        await self.server.start()

    async def stop(self) -> None:
        await self.server.stop()
