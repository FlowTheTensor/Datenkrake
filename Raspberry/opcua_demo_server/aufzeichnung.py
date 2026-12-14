"""
Spielt echte Aufzeichnungen der Modellanlage über die nachgebildeten SPSen ab.

Eine Aufzeichnung ist ein CSV-Export der Tabelle plc_telemetry, so wie ihn
der Leitstand unter "Export" liefert (Trennzeichen ;, Spalten ts, endpoint,
node_id, datatype, wert_num, wert_bool, wert_text, quelle, ...).

Jede Zeile ist eine Wertänderung, die Node-RED an der echten Anlage gesehen
hat. Der Demo-Server schreibt sie mit denselben zeitlichen Abständen wieder
auf denselben Knoten derselben Station. Am Ende beginnt die Aufzeichnung von
vorn. Wer weitere echte Produktionen hat, legt ihren Export einfach in den
Ordner aufzeichnungen/.
"""
from __future__ import annotations

import csv
import logging
import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

log = logging.getLogger("demo.aufzeichnung")


@dataclass
class Ereignis:
    sekunde: float     # Abstand zum Beginn der Aufzeichnung
    station: int       # letzte Stelle der IP-Adresse
    node_id: str       # Teil nach "ns=3;s="
    wert: object


@dataclass
class Aufzeichnung:
    name: str
    ereignisse: list[Ereignis]

    @property
    def dauer(self) -> float:
        return self.ereignisse[-1].sekunde if self.ereignisse else 0.0


def _zeit(text: str) -> datetime | None:
    text = text.strip().strip('"')
    for fmt in ("%Y-%m-%d %H:%M:%S.%f", "%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%SZ"):
        try:
            return datetime.strptime(text, fmt)
        except ValueError:
            pass
    return None


def _wert(zeile: dict) -> object | None:
    typ = (zeile.get("datatype") or "").strip()
    if typ == "Boolean":
        b = (zeile.get("wert_bool") or "").strip()
        return None if b == "" else b in ("1", "true", "True")
    if typ in ("String", "LocalizedText"):
        return zeile.get("wert_text") or ""
    n = (zeile.get("wert_num") or "").strip()
    if n == "":
        return None
    return float(n) if typ in ("Float", "Double") else int(float(n))


def lade(datei: Path) -> Aufzeichnung:
    """Liest einen plc_telemetry-Export. Nur Zeilen mit quelle = produktion."""
    with datei.open(encoding="utf-8", newline="") as f:
        zeilen = list(csv.DictReader(f, delimiter=";"))
    ereignisse: list[tuple[datetime, Ereignis]] = []
    for z in zeilen:
        if (z.get("quelle") or "produktion").strip() != "produktion":
            continue  # Kopien der Stationsteams nicht doppelt abspielen
        m = re.match(r"^\d+\.\d+\.\d+\.(\d+):\d+$", (z.get("endpoint") or "").strip())
        nid = (z.get("node_id") or "").strip()
        if not m or not nid.startswith("ns=3;s="):
            continue
        # Bevorzugt den Zeitstempel aus Node-RED (Millisekunden) statt der DB-Sekunde
        # (per Muster gesucht, weil der Export das JSON nicht immer sauber maskiert)
        m_zeit = re.search(r"zeitstempel\W+(\d{4}-\d\d-\d\dT[\d:.]+Z)", z.get("payload_json") or "")
        zeit = (_zeit(m_zeit.group(1)) if m_zeit else None) or _zeit(z.get("ts") or "")
        wert = _wert(z)
        if zeit is None or wert is None:
            continue
        ereignisse.append((zeit, Ereignis(0.0, int(m.group(1)), nid[len("ns=3;s="):], wert)))
    ereignisse.sort(key=lambda e: e[0])
    if not ereignisse:
        return Aufzeichnung(datei.stem, [])
    start = ereignisse[0][0]
    for zeit, e in ereignisse:
        e.sekunde = (zeit - start).total_seconds()
    # Der Export beginnt meist mit dem Ruhezustand aller Knoten und einer langen
    # Wartezeit bis zum ersten Auftrag. Diese Wartezeit auf 5 s kürzen.
    zweite = next((e.sekunde for _, e in ereignisse if e.sekunde > 1.0), None)
    if zweite is not None and zweite > 5.0:
        for _, e in ereignisse:
            if e.sekunde > 1.0:
                e.sekunde -= zweite - 5.0
    log.info("Aufzeichnung %s: %d Wertänderungen, %.0f s", datei.name, len(ereignisse), ereignisse[-1][1].sekunde)
    return Aufzeichnung(datei.stem, [e for _, e in ereignisse])


def lade_ordner(ordner: Path) -> list[Aufzeichnung]:
    aufzeichnungen = []
    for datei in sorted(ordner.glob("*.csv")):
        a = lade(datei)
        if a.ereignisse:
            aufzeichnungen.append(a)
    return aufzeichnungen


class Wiedergabe:
    """Spielt die Aufzeichnungen nacheinander in einer Endlosschleife ab."""

    def __init__(self, stationen: dict, aufzeichnungen: list[Aufzeichnung], steuerung, pause_zwischen: float = 15.0):
        self.st = stationen
        self.aufzeichnungen = aufzeichnungen
        self.steuerung = steuerung
        self.pause_zwischen = pause_zwischen

    async def laufen(self) -> None:
        durchlauf = 0
        while True:
            for a in self.aufzeichnungen:
                durchlauf += 1
                await self.abspielen(a, durchlauf)
                self.steuerung.status = f"Aufzeichnung {a.name} zu Ende, nächster Durchlauf gleich"
                await self.steuerung.warte(self.pause_zwischen)

    async def abspielen(self, a: Aufzeichnung, durchlauf: int) -> None:
        log.info("Durchlauf %d: %s", durchlauf, a.name)
        jetzt = 0.0
        for e in a.ereignisse:
            if e.sekunde > jetzt:
                await self.steuerung.warte(e.sekunde - jetzt)
                jetzt = e.sekunde
            station = self.st.get(e.station)
            if station is not None:
                await station.setze(e.node_id, e.wert)
            m, s = divmod(int(jetzt), 60)
            gm, gs = divmod(int(a.dauer), 60)
            self.steuerung.status = (f"Aufzeichnung {a.name}, Durchlauf {durchlauf}: "
                                     f"{m:02d}:{s:02d} von {gm:02d}:{gs:02d}")
