"""
Lernserver auf Port 4840: wenige, gut benannte Variablen für den Einstieg.

Struktur (alle Node-IDs in Namespace 2, z. B. ns=2;s=Tank.Fuellstand):

    Station1/      Zykluszeit                     (wie bisher, für alte Flows)
    Tank/          Fuellstand, Temperatur, Pumpe*, Heizung*, Automatik*, SollTemperatur*
    Foerderband/   Laeuft, Geschwindigkeit, SollGeschwindigkeit*, Teilezaehler, Teilegewicht
    Umgebung/      Raumtemperatur, Luftfeuchte
    Simulation/    Pause*, Tempo*, StoerungAusloesen*, AktuellerAuftrag, Status

    * = beschreibbar

Ohne Eingriff regelt der Tank sich selbst (Automatik = true). Wer die
Automatik auf false setzt, muss Pumpe und Heizung selbst schalten, z. B.
mit einem Zweipunktregler in Node-RED.

Der Ordner "Simulation" steuert die nachgebildete Modellanlage auf den
Ports 4841 bis 4850 (Pause, Tempo, Störung an Station n auslösen).
"""
from __future__ import annotations

import asyncio
import logging
import random
from pathlib import Path

from asyncua import Server, ua

from simulation import Steuerung

log = logging.getLogger("demo.lernserver")

NS_LERN = "urn:datenkrake:opcua-demo:lernanlage"


class Lernserver:
    def __init__(self, port: int, steuerung: Steuerung, host: str = "0.0.0.0"):
        self.port = port
        self.host = host
        self.steuerung = steuerung
        self.server = Server()
        self.v: dict[str, object] = {}

    async def aufbauen(self, ns0_cache: Path | None = None) -> None:
        s = self.server
        await s.init(shelf_file=ns0_cache)
        # Pfad wie beim bisherigen Demo-Server, damit alte Flows weiterlaufen
        s.set_endpoint(f"opc.tcp://{self.host}:{self.port}/freeopcua/server/")
        s.set_server_name("Datenkrake OPC-UA Demo-Server (Lernserver)")
        await s.set_application_uri("urn:datenkrake:opcua-demo:lernserver")
        s.set_security_policy([ua.SecurityPolicyType.NoSecurity])
        idx = await s.register_namespace(NS_LERN)
        assert idx == 2, f"Namespace-Index {idx} statt 2"

        async def objekt(name: str):
            return await s.nodes.objects.add_object(ua.NodeId(name, idx), ua.QualifiedName(name, idx))

        async def var(obj, pfad: str, wert, typ: ua.VariantType, schreibbar=False, beschreibung=""):
            name = pfad.split(".")[-1]
            node = await obj.add_variable(ua.NodeId(pfad, idx), ua.QualifiedName(name, idx), ua.Variant(wert, typ))
            if beschreibung:
                await node.write_attribute(ua.AttributeIds.Description,
                                           ua.DataValue(ua.Variant(ua.LocalizedText(beschreibung, "de-DE"))))
            if schreibbar:
                await node.set_writable()
            self.v[pfad] = node
            return node

        D, B, U32, S, U16 = (ua.VariantType.Double, ua.VariantType.Boolean, ua.VariantType.UInt32,
                             ua.VariantType.String, ua.VariantType.UInt16)

        st1 = await objekt("Station1")
        await var(st1, "Station1.Zykluszeit", 8.0, D, beschreibung="Zykluszeit in s, um 8 s mit seltenen Ausreißern")

        tank = await objekt("Tank")
        await var(tank, "Tank.Fuellstand", 50.0, D, beschreibung="Füllstand in %")
        await var(tank, "Tank.Temperatur", 20.0, D, beschreibung="Wassertemperatur in °C")
        await var(tank, "Tank.Pumpe", False, B, True, "Zulaufpumpe an/aus")
        await var(tank, "Tank.Heizung", False, B, True, "Heizung an/aus")
        await var(tank, "Tank.Automatik", True, B, True, "true = Tank regelt sich selbst, false = selbst steuern")
        await var(tank, "Tank.SollTemperatur", 45.0, D, True, "Solltemperatur in °C für die Automatik")

        band = await objekt("Foerderband")
        await var(band, "Foerderband.Laeuft", True, B, beschreibung="Band läuft")
        await var(band, "Foerderband.Geschwindigkeit", 0.0, D, beschreibung="Istgeschwindigkeit in m/s")
        await var(band, "Foerderband.SollGeschwindigkeit", 0.3, D, True, "Sollgeschwindigkeit in m/s (0 bis 1)")
        await var(band, "Foerderband.Teilezaehler", 0, U32, beschreibung="Anzahl Teile seit Start")
        await var(band, "Foerderband.Teilegewicht", 250.0, D, beschreibung="Gewicht des letzten Teils in g")

        umg = await objekt("Umgebung")
        await var(umg, "Umgebung.Raumtemperatur", 21.0, D, beschreibung="°C")
        await var(umg, "Umgebung.Luftfeuchte", 45.0, D, beschreibung="relative Luftfeuchte in %")

        sim = await objekt("Simulation")
        await var(sim, "Simulation.Pause", False, B, True, "true hält die Modellanlage und das Band an")
        await var(sim, "Simulation.Tempo", 1.0, D, True, "Zeitraffer der Modellanlage, 0.1 bis 10")
        await var(sim, "Simulation.StoerungAusloesen", 0, U16, True,
                  "Stationsnummer 2 bis 9 eintragen: dort gibt es beim nächsten Werkstück eine Störung")
        await var(sim, "Simulation.AktuellerAuftrag", 0, U32, beschreibung="Auftragsnummer der Modellanlage")
        await var(sim, "Simulation.Status", "", S, beschreibung="Was die Modellanlage gerade tut")

        log.info("Lernserver mit %d Variablen", len(self.v))

    async def lies(self, pfad: str):
        return await self.v[pfad].read_value()

    async def schreib(self, pfad: str, wert, typ: ua.VariantType) -> None:
        await self.v[pfad].write_value(ua.DataValue(ua.Variant(wert, typ)))

    async def start(self) -> None:
        await self.server.start()

    async def stop(self) -> None:
        await self.server.stop()

    # ------------------------------------------------------------ Simulation
    async def laufen(self) -> None:
        D, B, U32, S = ua.VariantType.Double, ua.VariantType.Boolean, ua.VariantType.UInt32, ua.VariantType.String
        raum = 21.0
        feuchte = 45.0
        stand = 50.0
        temp = 20.0
        geschw = 0.0
        weg = 0.0
        teile = 0
        takt = 0
        while True:
            await asyncio.sleep(1.0)
            takt += 1

            # Steuerung der Modellanlage übernehmen
            st = self.steuerung
            st.pause = bool(await self.lies("Simulation.Pause"))
            tempo = float(await self.lies("Simulation.Tempo"))
            if not 0.1 <= tempo <= 10:
                tempo = min(10.0, max(0.1, tempo))
                await self.schreib("Simulation.Tempo", tempo, D)
            st.tempo = tempo
            stoerung = int(await self.lies("Simulation.StoerungAusloesen"))
            if stoerung:
                if 2 <= stoerung <= 9:
                    st.stoerung_angefordert.add(stoerung)
                    log.info("Störung an Station %d angefordert", stoerung)
                await self.schreib("Simulation.StoerungAusloesen", 0, ua.VariantType.UInt16)
            await self.schreib("Simulation.AktuellerAuftrag", st.auftrag, U32)
            await self.schreib("Simulation.Status", ("PAUSE - " if st.pause else "") + st.status, S)

            if st.pause:
                continue

            # Umgebung: langsame Drift
            raum += random.gauss(0, 0.03) + (21.0 - raum) * 0.01
            feuchte += random.gauss(0, 0.2) + (45.0 - feuchte) * 0.02
            await self.schreib("Umgebung.Raumtemperatur", round(raum, 2), D)
            await self.schreib("Umgebung.Luftfeuchte", round(feuchte, 1), D)

            # Tank: Zulauf über Pumpe, ständiger Ablauf, Heizung gegen Wärmeverlust
            if await self.lies("Tank.Automatik"):
                soll = float(await self.lies("Tank.SollTemperatur"))
                pumpe = bool(await self.lies("Tank.Pumpe"))
                if stand < 30:
                    pumpe = True
                elif stand > 80:
                    pumpe = False
                heizung = bool(await self.lies("Tank.Heizung"))
                if temp < soll - 2:
                    heizung = True
                elif temp > soll + 2:
                    heizung = False
                await self.schreib("Tank.Pumpe", pumpe, B)
                await self.schreib("Tank.Heizung", heizung, B)
            pumpe = bool(await self.lies("Tank.Pumpe"))
            heizung = bool(await self.lies("Tank.Heizung"))
            stand += (2.0 if pumpe else 0.0) - random.uniform(0.6, 1.0)
            stand = min(100.0, max(0.0, stand))
            temp += (0.6 if heizung else 0.0) - (temp - raum) * 0.01 + random.gauss(0, 0.05)
            if pumpe:
                temp -= (temp - 15.0) * 0.01  # kaltes Wasser läuft zu
            await self.schreib("Tank.Fuellstand", round(stand + random.gauss(0, 0.2), 1), D)
            await self.schreib("Tank.Temperatur", round(temp, 2), D)

            # Förderband: Istgeschwindigkeit folgt dem Sollwert, alle 1,2 m ein Teil
            soll_v = min(1.0, max(0.0, float(await self.lies("Foerderband.SollGeschwindigkeit"))))
            geschw += (soll_v - geschw) * 0.3
            ist = max(0.0, geschw + random.gauss(0, 0.005)) if soll_v > 0 else 0.0
            await self.schreib("Foerderband.Geschwindigkeit", round(ist, 3), D)
            await self.schreib("Foerderband.Laeuft", soll_v > 0, B)
            weg += ist
            if weg >= 1.2:
                weg -= 1.2
                teile += 1
                gewicht = random.gauss(250.0, 2.5)
                if random.random() < 0.03:
                    gewicht += random.choice([-1, 1]) * random.uniform(15, 40)  # Ausreißer
                await self.schreib("Foerderband.Teilezaehler", teile, U32)
                await self.schreib("Foerderband.Teilegewicht", round(gewicht, 1), D)

            # Zykluszeit wie beim bisherigen Demo-Server: alle 3 s neu
            if takt % 3 == 0:
                wert = round(random.gauss(8.0, 0.3), 2)
                if random.random() < 0.03:
                    wert += random.uniform(4.0, 8.0)
                await self.schreib("Station1.Zykluszeit", wert, D)
