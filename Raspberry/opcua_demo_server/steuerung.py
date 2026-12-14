"""
Steuerung des Demo-Servers auf Port 4840.

Kein Teil der echten Anlage, sondern nur der Schalter für die Lehrkraft:
anhalten, schneller abspielen, (im Simulationsmodus) eine Störung auslösen.
Node-IDs in Namespace 2:

    ns=2;s=Demo.Modus              String   "aufzeichnung" oder "simulation"
    ns=2;s=Demo.Pause              Boolean  schreibbar, hält die Anlage an
    ns=2;s=Demo.Tempo              Double   schreibbar, Zeitraffer 0.1 bis 10
    ns=2;s=Demo.StoerungAusloesen  UInt16   schreibbar, nur im Simulationsmodus:
                                            Stationsnummer 2 bis 9, springt danach auf 0
    ns=2;s=Demo.Status             String   was die Anlage gerade tut
"""
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from pathlib import Path

from asyncua import Server, ua

log = logging.getLogger("demo.steuerung")

NS_STEUERUNG = "urn:datenkrake:opcua-demo:steuerung"


@dataclass
class Steuerung:
    modus: str = "aufzeichnung"
    pause: bool = False
    tempo: float = 1.0
    stoerung_angefordert: set[int] = field(default_factory=set)
    stoerung_wahrscheinlichkeit: float = 0.01
    status: str = "startet"

    async def warte(self, sekunden: float) -> None:
        """Wartet Anlagen-Sekunden: Pause hält an, Tempo beschleunigt."""
        rest = sekunden
        while rest > 0:
            schritt = min(0.1, rest / max(0.1, self.tempo))
            await asyncio.sleep(schritt)
            if not self.pause:
                rest -= schritt * max(0.1, self.tempo)


class Steuerserver:
    def __init__(self, port: int, steuerung: Steuerung, host: str = "0.0.0.0"):
        self.port = port
        self.host = host
        self.steuerung = steuerung
        self.server = Server()
        self.v: dict[str, object] = {}

    async def aufbauen(self, ns0_cache: Path | None = None) -> None:
        s = self.server
        await s.init(shelf_file=ns0_cache)
        s.set_endpoint(f"opc.tcp://{self.host}:{self.port}")
        s.set_server_name("Datenkrake OPC-UA-Demo: Steuerung")
        await s.set_application_uri("urn:datenkrake:opcua-demo:steuerserver")
        s.set_security_policy([ua.SecurityPolicyType.NoSecurity])
        idx = await s.register_namespace(NS_STEUERUNG)
        assert idx == 2, f"Namespace-Index {idx} statt 2"

        demo = await s.nodes.objects.add_object(ua.NodeId("Demo", idx), ua.QualifiedName("Demo", idx))

        async def var(name, wert, typ, schreibbar, beschreibung):
            node = await demo.add_variable(ua.NodeId(f"Demo.{name}", idx), ua.QualifiedName(name, idx),
                                           ua.Variant(wert, typ))
            await node.write_attribute(ua.AttributeIds.Description,
                                       ua.DataValue(ua.Variant(ua.LocalizedText(beschreibung, "de-DE"))))
            if schreibbar:
                await node.set_writable()
            self.v[name] = node

        st = self.steuerung
        await var("Modus", st.modus, ua.VariantType.String, False,
                  "aufzeichnung = echte Aufzeichnung der Anlage, simulation = nachgebildeter Ablauf")
        await var("Pause", False, ua.VariantType.Boolean, True, "true hält die Anlage an")
        await var("Tempo", st.tempo, ua.VariantType.Double, True, "Zeitraffer, 0.1 bis 10")
        await var("StoerungAusloesen", 0, ua.VariantType.UInt16, True,
                  "nur im Simulationsmodus: Stationsnummer 2 bis 9, dort gibt es beim nächsten Werkstück eine Störung")
        await var("Status", "", ua.VariantType.String, False, "was die Anlage gerade tut")

    async def _lies(self, name):
        return await self.v[name].read_value()

    async def _schreib(self, name, wert, typ):
        await self.v[name].write_value(ua.DataValue(ua.Variant(wert, typ)))

    async def start(self) -> None:
        await self.server.start()

    async def stop(self) -> None:
        await self.server.stop()

    async def laufen(self) -> None:
        st = self.steuerung
        while True:
            await asyncio.sleep(0.5)
            st.pause = bool(await self._lies("Pause"))
            tempo = float(await self._lies("Tempo"))
            if not 0.1 <= tempo <= 10:
                tempo = min(10.0, max(0.1, tempo))
                await self._schreib("Tempo", tempo, ua.VariantType.Double)
            st.tempo = tempo
            stoerung = int(await self._lies("StoerungAusloesen"))
            if stoerung:
                if st.modus == "simulation" and 2 <= stoerung <= 9:
                    st.stoerung_angefordert.add(stoerung)
                    log.info("Störung an Station %d angefordert", stoerung)
                await self._schreib("StoerungAusloesen", 0, ua.VariantType.UInt16)
            await self._schreib("Status", ("PAUSE - " if st.pause else "") + st.status, ua.VariantType.String)
