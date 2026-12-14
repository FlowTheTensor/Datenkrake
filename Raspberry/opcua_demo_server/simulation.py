"""
Simulierter Materialfluss der Modellanlage.

Ein Auftrag nach dem anderen läuft wie im digitalen Zwilling durch den
Hauptkreis:

    Palettenlager 1 -> Rohlager Dosen -> Abfüllen -> Transfersystem Roboter
    -> Qualität Kamera -> Handling Saugarm -> Presse -> Palettenlager 2

An jeder Station passiert dasselbe wie an der echten Anlage:

1. Einfahrt:   Band läuft rechts (+AL-MA1.Rechtslauf), Sensor links meldet das Werkstück
2. Bearbeitung: Band steht, stationstypische Werte ändern sich (Füllstand, Presse, ...)
3. Ausfahrt:   Band läuft wieder, Sensor rechts meldet das Werkstück

Der Leitstand setzt zu Beginn eines Auftrags dbHMI.uiSeriennummer > 0 und am
Ende wieder auf 0, genau das wertet der digitale Zwilling aus.

Zeiten und Bewegungen (Rechtslauf, kurzes Zurückfahren mit Linkslauf zum
Positionieren) sind an der Aufzeichnung einer echten Produktion
(aufzeichnungen/2026-10-26_produktion.csv) ausgerichtet.

Dieser Modus ist für längere Datenreihen gedacht. Standard ist das Abspielen
echter Aufzeichnungen (aufzeichnung.py). Dazu kommen hier:
- Störungen (selten zufällig oder per Demo.StoerungAusloesen auf Port 4840)
- Ausschuss an der Qualitätskontrolle
- Verschleiß an der Presse: der Pressvorgang wird langsam länger, bis nach
  einer Störung "Wartung" wieder alles normal ist (Predictive Maintenance)
- Rauschen auf Analogwerten (Füllstände, Bandgeschwindigkeit, Induktivsensor)
"""
from __future__ import annotations

import asyncio
import logging
import random

from anlage import Station
from steuerung import Steuerung

log = logging.getLogger("demo.simulation")

LEITSTAND = 1
PL1, ROHLAGER, ABFUELLEN, KAMERA, HANDLING, PRESSE, PL2, TS_ROBOTER, TS_HRL = 2, 3, 4, 5, 6, 7, 8, 9, 10
WEG = [PL1, ROHLAGER, ABFUELLEN, TS_ROBOTER, KAMERA, HANDLING, PRESSE, PL2]

# Bearbeitungszeit je Station in Sekunden (bei Tempo 1)
BEARBEITUNG = {PL1: 2, ROHLAGER: 5, ABFUELLEN: 8, TS_ROBOTER: 5, KAMERA: 7,
               HANDLING: 6, PRESSE: 7, PL2: 3}
# An diesen Stationen fährt das Band in der Aufzeichnung kurz zurück (Linkslauf)
PENDELN = {ROHLAGER, ABFUELLEN, KAMERA, HANDLING, PRESSE}

STOERUNGEN = [
    (101, "Lichtschranke verschmutzt"),
    (102, "Stopper klemmt"),
    (103, "Druckluft zu gering"),
    (104, "Werkstück nicht erkannt"),
    (105, "Not-Halt betätigt"),
]

# Zustand (dbMESStation.Zustand) - Konvention des Demo-Servers
ZUSTAND_WARTET, ZUSTAND_ARBEITET, ZUSTAND_STOERUNG = 2, 3, 4

MES = '"dbMESStation".'
AUFTRAG = '"dbOPCLeitstand"."uvlaVonLeitstandAuftrag"."uiAuftragsnummer"'


class Produktion:
    def __init__(self, stationen: dict[int, Station], steuerung: Steuerung):
        self.st = stationen
        self.steuerung = steuerung
        self.seriennummer = 1000
        self.auftragsnummer = 0
        self.verschleiss_presse = 0.0   # 0 = neu, 1 = stark verschlissen
        self.band_laeuft: dict[int, bool] = {nr: False for nr in stationen}
        # Lagerbestände (Stück) und Kugelvorrat am Leitstand
        self.paletten_pl1 = 8
        self.paletten_pl2 = 1
        self.dosen = 12
        self.kugeln = {"Blau": 30, "Gruen": 30, "Rot": 30}

    # ------------------------------------------------------------------ Hilfen
    async def setze(self, nr: int, node_id: str, wert) -> None:
        station = self.st.get(nr)
        if station is not None:
            await station.setze(node_id, wert)

    async def warte(self, sekunden: float) -> None:
        await self.steuerung.warte(sekunden)

    async def band(self, nr: int, rechts: bool = False, links: bool = False) -> None:
        self.band_laeuft[nr] = rechts or links
        await self.setze(nr, '"+AL-MA1.Rechtslauf"', rechts)
        await self.setze(nr, '"+AL-MA1.Linkslauf"', links)

    async def sensor(self, nr: int, links: bool | None = None, rechts: bool | None = None) -> None:
        # Eingang an der Klemme und gespiegeltes Statussignal der SPS
        if links is not None:
            await self.setze(nr, '"+AL-BG1_Bandsensor_Links"', links)
            await self.setze(nr, '"sBandSensorLinks"', links)
        if rechts is not None:
            await self.setze(nr, '"+AL-BG2_Bandsensor_Rechts"', rechts)
            await self.setze(nr, '"sBandSensorRechts"', rechts)

    # ------------------------------------------------------------- Grundzustand
    async def grundzustand(self) -> None:
        for nr in self.st:
            if nr == LEITSTAND:
                continue
            await self.band(nr)
            await self.sensor(nr, links=False, rechts=False)
            await self.setze(nr, '"sWartet"', True)
            await self.setze(nr, '"sStillstand"', False)
            await self.setze(nr, MES + '"Zustand"', ZUSTAND_WARTET)
            await self.setze(nr, MES + '"GeschwindigkeitOptimal"', 0.25)
            await self.setze(nr, MES + '"Fehler"."Code"', 0)
            await self.setze(nr, MES + '"Fehler"."Bezeichnung"', "")
        await self.setze(LEITSTAND, '"dbHMI"."uiSeriennummer"', 0)
        await self.setze(LEITSTAND, '"dbHMI"."xMESAktiv"', True)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."BereitFürAuftrag"', True)
        await self.lager_anzeigen()

    async def lager_anzeigen(self) -> None:
        await self.setze(PL1, MES + '"Füllstand1"', self.paletten_pl1)
        await self.setze(PL2, MES + '"Füllstand1"', self.paletten_pl2)
        await self.setze(ROHLAGER, MES + '"Füllstand1"', self.dosen)
        for i, farbe in enumerate(("Blau", "Gruen", "Rot"), start=1):
            await self.setze(LEITSTAND, f'"dbHMI"."uiHMIKugeln{farbe}"', self.kugeln[farbe])
            await self.setze(ABFUELLEN, MES + f'"Füllstand{i}"', self.kugeln[farbe])
            await self.setze(ABFUELLEN, f'"+AM-BG1{i}_FüllstandMag{i}"', self.kugeln[farbe] > 5)

    # --------------------------------------------------------------- Ablauf
    async def laufen(self) -> None:
        await self.grundzustand()
        while True:
            await self.auftrag()
            self.steuerung.status = "Leitstand wartet auf nächsten Auftrag"
            await self.warte(random.uniform(6, 12))

    async def auftrag(self) -> None:
        self.auftragsnummer += 1
        self.seriennummer = self.seriennummer + 1 if self.seriennummer < 65000 else 1001
        nr_auftrag = self.auftragsnummer

        farbe = random.choice([1, 2, 3])
        mengen = [random.randint(0, 3) for _ in range(3)]
        if sum(mengen) == 0:
            mengen[farbe - 1] = 1
        log.info("Auftrag %d, Seriennummer %d, Mengen %s", nr_auftrag, self.seriennummer, mengen)

        await self.setze(LEITSTAND, '"dbMESLeitstand"."Auftragsnummer"', nr_auftrag % 32768)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."Farbe"', farbe)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."Inhalt"', sum(1 for m in mengen if m))
        for i, m in enumerate(mengen, start=1):
            await self.setze(LEITSTAND, f'"dbMESLeitstand"."MengeInhalt{i}"', m)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."BereitFürAuftrag"', False)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."AuftragÜbernommen"', True)
        await self.setze(LEITSTAND, '"dbTransferV2"."xHMIProduktOK"', False)
        await self.setze(LEITSTAND, '"dbTransferV2"."xHMIProduktFehlerhaft"', False)
        await self.setze(LEITSTAND, '"dbHMI"."uiSeriennummer"', self.seriennummer)

        ausschuss = False
        for nr in WEG:
            if nr not in self.st:
                continue
            self.steuerung.status = f"Auftrag {nr_auftrag}: {self.st[nr].name}"
            ergebnis = await self.station_durchlaufen(nr, nr_auftrag, mengen)
            ausschuss = ausschuss or ergebnis

        await self.setze(LEITSTAND, '"dbHMI"."uiSeriennummer"', 0)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."AuftragÜbernommen"', False)
        await self.setze(LEITSTAND, '"dbMESLeitstand"."BereitFürAuftrag"', True)

    async def station_durchlaufen(self, nr: int, auftrag: int, mengen: list[int]) -> bool:
        """Ein Werkstück fährt ein, wird bearbeitet und fährt aus. True = Ausschuss."""
        st = self.st[nr]
        await self.setze(nr, AUFTRAG, auftrag % 65536)
        await self.setze(nr, MES + '"Auftragsnummern"[0]', auftrag % 65536)
        await self.setze(nr, '"sWartet"', False)
        await self.setze(nr, MES + '"Zustand"', ZUSTAND_ARBEITET)

        # 1. Einfahrt
        await self.band(nr, rechts=True)
        await self.warte(random.uniform(1.0, 1.5))
        await self.sensor(nr, links=True)
        await self.warte(random.uniform(1.0, 2.0))
        if nr in PENDELN:
            # kurz zurück und wieder vor, um das Werkstück zu positionieren
            await self.band(nr, links=True)
            await self.warte(random.uniform(1.0, 2.5))
            await self.band(nr, rechts=True)
            await self.warte(random.uniform(1.0, 2.5))
        await self.band(nr)
        await self.setze(nr, MES + '"Arbeitsgang"', 1)

        # 2. Bearbeitung (ggf. mit Störung)
        if nr in self.steuerung.stoerung_angefordert or random.random() < self.steuerung.stoerung_wahrscheinlichkeit:
            self.steuerung.stoerung_angefordert.discard(nr)
            await self.stoerung(nr)
        await self.setze(nr, MES + '"Arbeitsgang"', 2)
        ausschuss = await self.bearbeiten(nr, mengen)
        await self.setze(nr, MES + '"Arbeitsgang"', 3)

        # 3. Ausfahrt
        await self.sensor(nr, links=False)
        await self.band(nr, rechts=True)
        await self.warte(random.uniform(1.0, 2.0))
        await self.sensor(nr, rechts=True)
        await self.warte(random.uniform(1.5, 2.5))
        await self.sensor(nr, rechts=False)
        await self.band(nr)

        if ausschuss:
            await self.setze(nr, MES + '"MengeAusschuss"', st.lese(MES + '"MengeAusschuss"', 0) + 1)
        else:
            await self.setze(nr, MES + '"MengeProduziert"', st.lese(MES + '"MengeProduziert"', 0) + 1)
        await self.setze(nr, MES + '"Arbeitsgang"', 0)
        await self.setze(nr, MES + '"Zustand"', ZUSTAND_WARTET)
        await self.setze(nr, '"sWartet"', True)
        return ausschuss

    async def stoerung(self, nr: int) -> None:
        code, text = random.choice(STOERUNGEN)
        if nr == PRESSE and self.verschleiss_presse > 0.5:
            code, text = 110, "Wartung Presse"
        log.info("Störung an %s: %s", self.st[nr].name, text)
        self.steuerung.status = f"STÖRUNG {self.st[nr].name}: {text}"
        await self.setze(nr, '"sStillstand"', True)
        await self.setze(nr, MES + '"Zustand"', ZUSTAND_STOERUNG)
        await self.setze(nr, MES + '"Fehler"."Code"', code)
        await self.setze(nr, MES + '"Fehler"."Bezeichnung"', text)
        await self.setze(nr, '"dbOPCLeitstand"."uzlsZuLeitstandStatus"."strFehlermeldung"', text)
        await self.setze(nr, '"dbOPCLeitstand"."uzlsZuLeitstandStatus"."bFehlermeldung"', 1)
        await self.warte(random.uniform(10, 20))
        if code == 110:
            self.verschleiss_presse = 0.0
        await self.setze(nr, '"sStillstand"', False)
        await self.setze(nr, MES + '"Zustand"', ZUSTAND_ARBEITET)
        await self.setze(nr, MES + '"Fehler"."Code"', 0)
        await self.setze(nr, MES + '"Fehler"."Bezeichnung"', "")
        await self.setze(nr, '"dbOPCLeitstand"."uzlsZuLeitstandStatus"."strFehlermeldung"', "")
        await self.setze(nr, '"dbOPCLeitstand"."uzlsZuLeitstandStatus"."bFehlermeldung"', 0)

    async def bearbeiten(self, nr: int, mengen: list[int]) -> bool:
        dauer = BEARBEITUNG.get(nr, 3) * random.uniform(0.85, 1.15)
        ausschuss = False

        if nr == PL1:
            self.paletten_pl1 -= 1
            if self.paletten_pl1 <= 0:
                self.paletten_pl1 = 8   # Lehrkraft hat nachgefüllt
            await self.lager_anzeigen()
        elif nr == ROHLAGER:
            self.dosen -= 1
            if self.dosen <= 0:
                self.dosen = 12
            await self.lager_anzeigen()
        elif nr == ABFUELLEN:
            for farbe, menge in zip(("Blau", "Gruen", "Rot"), mengen):
                self.kugeln[farbe] -= menge
                if self.kugeln[farbe] < 3:
                    self.kugeln[farbe] = 30
            await self.lager_anzeigen()
        elif nr == KAMERA:
            ausschuss = random.random() < 0.08
            await self.warte(dauer)
            await self.setze(LEITSTAND, '"dbTransferV2"."xHMIProduktOK"', not ausschuss)
            await self.setze(LEITSTAND, '"dbTransferV2"."xHMIProduktFehlerhaft"', ausschuss)
            return ausschuss
        elif nr == HANDLING:
            await self.setze(nr, '"+AM-BG08_SchwenkarmBand"', True)
            await self.warte(dauer)
            await self.setze(nr, '"+AM-BG08_SchwenkarmBand"', False)
            return False
        elif nr == PRESSE:
            # Verschleiß: jeder Pressvorgang dauert etwas länger
            self.verschleiss_presse = min(1.0, self.verschleiss_presse + random.uniform(0.005, 0.015))
            dauer *= 1 + 0.8 * self.verschleiss_presse
        elif nr == PL2:
            self.paletten_pl2 += 1
            if self.paletten_pl2 > 8:
                self.paletten_pl2 = 1   # Lehrkraft hat ausgeräumt
            await self.lager_anzeigen()

        await self.warte(dauer)
        return ausschuss

    # -------------------------------------------------------- Analogwerte
    async def analog(self) -> None:
        """Rauschen und Analogwerte, einmal pro Sekunde."""
        while True:
            await asyncio.sleep(1.0)
            if self.steuerung.pause:
                continue
            for nr in self.st:
                if nr == LEITSTAND:
                    continue
                if self.band_laeuft.get(nr):
                    v = random.gauss(0.25, 0.01) * (1 - 0.15 * self.verschleiss_presse * (nr == PRESSE))
                else:
                    v = 0.0
                await self.setze(nr, MES + '"GeschwindigkeitReal"', round(v, 3))

            # Füllstandssensoren der Lager (Rohwert des Analogeingangs)
            await self.setze(PL1, '"+AM-BL1_Füllstand"', 2000 + self.paletten_pl1 * 2200 + random.gauss(0, 60))
            await self.setze(PL1, '"+AN-BL2_Füllstand"', 6600 + random.gauss(0, 40))
            await self.setze(PL2, '"+AM-BL1_Füllstand"', 2000 + self.paletten_pl2 * 2200 + random.gauss(0, 60))
            await self.setze(PL2, '"+AN-BL2_Füllstand"', 6500 + random.gauss(0, 40))
            await self.setze(ROHLAGER, '"+AM-BL1_Füllstand"', 300 + self.dosen * 130 + random.gauss(0, 15))
            await self.setze(ROHLAGER, '"+AO-BL2_Füllstand"', 2800 + random.gauss(0, 20))

            # Induktivsensor der Presse: frei = 32767, Werkstück darunter ~ 9000
            presse = self.st.get(PRESSE)
            if presse is not None:
                belegt = presse.lese('"sBandSensorLinks"', False)
                await self.setze(PRESSE, '"+AN-BL1_AnalogInduktiv"',
                                 random.gauss(9000, 150) if belegt else 32767)
