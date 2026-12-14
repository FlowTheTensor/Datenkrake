#!/usr/bin/env python3
"""Richtet n8n für den Unterricht ein: Lehrkraft-Konto und Agenten-Vorlagen.

Auf dem Raspberry im Ordner Raspberry/n8n ausführen, wenn der Container
"n8n" läuft (siehe README.md). Braucht nur Python 3, keine Zusatzpakete.

    ./n8n_einrichten.py lehrkraft
        Lehrkraft-Konto (Besitzer der n8n-Instanz) anlegen, Name und
        Passwort werden abgefragt. Danach werden die Zugänge (MariaDB, LM
        Studio, MQTT, InfluxDB) und die Agenten-Workflows angelegt.

    ./n8n_einrichten.py vorlagen
        Fehlende Workflows und Zugänge nachladen, z. B. nach einem Update
        des Repos oder wenn ein Workflow gelöscht wurde. Vorhandene
        Workflows gleichen Namens bleiben unverändert. Wer eine Vorlage
        frisch haben will, benennt seinen Workflow vorher um.

Beide Schritte können gefahrlos wiederholt werden.

Umgebungsvariablen (alle optional):
    N8N_URL                 Standard http://localhost:5678
    N8N_LEHRKRAFT_EMAIL     Standard lehrkraft@datenkrake.local
    N8N_LEHRKRAFT_PASSWORT  sonst wird gefragt
    DK_READ_PASSWORD        Passwort von mcp_read (Standard aus dem Repo)
    DK_WRITE_PASSWORD       Passwort von anomalie_writer (Standard aus dem Repo)
    LLM_BASE_URL            OpenAI-kompatibler Endpunkt von LM Studio, z. B.
                            http://192.168.1.50:1234/v1 (Standard
                            http://lehrer-laptop.local:1234/v1)
    LLM_API_KEY             Standard lm-studio (LM Studio prüft ihn nicht)
    INFLUX_TOKEN            Token des Historians (Standard aus dem Repo)
"""
import getpass
import http.cookiejar
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

ORDNER = Path(__file__).resolve().parent
VORLAGEN = ORDNER / "vorlagen"
N8N_URL = os.environ.get("N8N_URL", "http://localhost:5678").rstrip("/")
DOMAIN = "datenkrake.local"
LEHRKRAFT_EMAIL = os.environ.get("N8N_LEHRKRAFT_EMAIL", f"lehrkraft@{DOMAIN}")

# Workflows mit Webhooks werden gleich aktiviert. Sie tun nichts, solange
# niemand sie aufruft. Poller und Orchestrator laufen dagegen im Takt und
# bleiben aus, bis jemand sie bewusst einschaltet.
AKTIV_STARTEN = {"2 Wartungs-Agent (LAP)", "3 Report-Agent (A2A)", "4 DB-Agent (A2A)"}

# Platzhalter-IDs in den Vorlagen -> Zugang, der je Konto angelegt wird
ZUGAENGE = {
    "dkMariaDbLesen00": {
        "name": "MariaDB lesen (mcp_read)", "type": "mySql",
        "data": {"host": "db", "port": 3306, "database": "telemetry", "user": "mcp_read",
                 "password": os.environ.get("DK_READ_PASSWORD", "changeMeMcp")},
    },
    "dkMariaDbSchreib": {
        "name": "MariaDB schreiben (anomalie_writer)", "type": "mySql",
        "data": {"host": "db", "port": 3306, "database": "telemetry", "user": "anomalie_writer",
                 "password": os.environ.get("DK_WRITE_PASSWORD", "changeMeAnomalie")},
    },
    "dkLmStudio000000": {
        "name": "LM Studio (lokales LLM)", "type": "openAiApi",
        "data": {"apiKey": os.environ.get("LLM_API_KEY", "lm-studio"),
                 "url": os.environ.get("LLM_BASE_URL", "http://lehrer-laptop.local:1234/v1")},
    },
    "dkInfluxToken000": {
        "name": "InfluxDB (Historian)", "type": "httpHeaderAuth",
        "data": {"name": "Authorization",
                 "value": "Token " + os.environ.get("INFLUX_TOKEN", "changeMeHistorianToken")},
    },
    "dkMqttBroker0000": {
        "name": "MQTT-Broker Datenkrake", "type": "mqtt",
        "data": {"protocol": "mqtt", "host": "mqtt", "port": 1883, "ssl": False},
    },
}


class N8n:
    """Kleiner Client für die REST-Schnittstelle der n8n-Oberfläche."""

    def __init__(self):
        self.oeffner = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def rufe(self, methode, pfad, daten=None):
        body = json.dumps(daten).encode() if daten is not None else None
        anfrage = urllib.request.Request(f"{N8N_URL}/rest{pfad}", data=body, method=methode,
                                         headers={"Content-Type": "application/json"})
        try:
            with self.oeffner.open(anfrage, timeout=30) as antwort:
                inhalt = antwort.read()
        except urllib.error.HTTPError as fehler:
            text = fehler.read().decode(errors="replace")[:300]
            raise RuntimeError(f"{methode} {pfad}: HTTP {fehler.code} {text}") from None
        return json.loads(inhalt or b"{}").get("data")

    def anmelden(self, email, passwort):
        self.rufe("POST", "/login", {"emailOrLdapLoginId": email, "password": passwort})


def warten_bis_bereit(sekunden=180):
    """Direkt nach dem Containerstart antwortet n8n schon, die REST-Schnittstelle aber noch nicht."""
    for _ in range(sekunden // 3):
        try:
            with urllib.request.urlopen(f"{N8N_URL}/rest/settings", timeout=5):
                return
        except (urllib.error.URLError, OSError):
            time.sleep(3)
    raise RuntimeError(f"n8n unter {N8N_URL} antwortet nicht. Läuft der Container (docker ps)?")


def lehrkraft_passwort():
    return os.environ.get("N8N_LEHRKRAFT_PASSWORT") or getpass.getpass(f"Passwort von {LEHRKRAFT_EMAIL}: ")


def als_lehrkraft():
    n8n = N8n()
    n8n.anmelden(LEHRKRAFT_EMAIL, lehrkraft_passwort())
    return n8n


def projekt_von(n8n, email):
    for projekt in n8n.rufe("GET", "/projects") or []:
        if projekt.get("type") == "personal" and f"<{email}>" in projekt.get("name", ""):
            return projekt["id"]
    raise RuntimeError(f"Kein persönliches Projekt für {email} gefunden.")


def liste(n8n, art, projekt_id):
    filt = urllib.parse.quote(json.dumps({"projectId": projekt_id}))
    return n8n.rufe("GET", f"/{art}?filter={filt}") or []


def vorlage_anpassen(wf, zugang_ids, zugang_namen):
    """Zugänge der Knoten auf die echten IDs dieses n8n umbiegen: über die
    Platzhalter-ID der Vorlage oder, bei aus n8n heruntergeladenen
    Workflows, über den Namen des Zugangs."""
    for node in wf["nodes"]:
        for zugang in (node.get("credentials") or {}).values():
            if zugang.get("id") in zugang_ids:
                zugang["id"] = zugang_ids[zugang["id"]]
            elif zugang.get("name") in zugang_namen:
                zugang["id"] = zugang_namen[zugang["name"]]
        if "webhookId" in node:  # frische IDs, falls eine Vorlage erneut geladen wird
            node["webhookId"] = str(uuid.uuid4())
    return wf


def vorlagen_laden(n8n, email):
    projekt_id = projekt_von(n8n, email)

    vorhanden = {z["name"]: z["id"] for z in liste(n8n, "credentials", projekt_id)}
    zugang_ids = {}
    for platzhalter, zugang in ZUGAENGE.items():
        if zugang["name"] not in vorhanden:
            neu = n8n.rufe("POST", "/credentials", {**zugang, "projectId": projekt_id})
            vorhanden[zugang["name"]] = neu["id"]
        zugang_ids[platzhalter] = vorhanden[zugang["name"]]

    workflows = {w["name"] for w in liste(n8n, "workflows", projekt_id)}
    neu_angelegt = 0
    for datei in sorted(VORLAGEN.glob("*.json")):
        wf = json.loads(datei.read_text(encoding="utf-8"))
        if wf["name"] in workflows:
            continue
        wf = vorlage_anpassen(wf, zugang_ids, vorhanden)
        # Nur den Inhalt übernehmen, IDs und Status vergibt n8n neu
        wf = {k: wf[k] for k in ("name", "nodes", "connections", "settings", "pinData", "meta") if k in wf}
        wf["projectId"] = projekt_id
        angelegt = n8n.rufe("POST", "/workflows", wf)
        neu_angelegt += 1
        if wf["name"] in AKTIV_STARTEN:
            try:
                n8n.rufe("POST", f"/workflows/{angelegt['id']}/activate",
                         {"versionId": angelegt["versionId"]})
            except RuntimeError as fehler:
                print(f"  Hinweis: {wf['name']} nicht aktiviert ({fehler})")
    print(f"{neu_angelegt} Workflow(s) neu angelegt. Webhooks unter {N8N_URL}/webhook/dk/...")


def cmd_lehrkraft():
    n8n = N8n()
    vorname = input("Vorname der Lehrkraft: ").strip() or "Lehrkraft"
    nachname = input("Nachname der Lehrkraft: ").strip() or "Datenkrake"
    while True:
        pw = getpass.getpass("Passwort (mind. 8 Zeichen, mit Ziffer und Großbuchstabe): ")
        if pw == getpass.getpass("Passwort wiederholen: ") and len(pw) >= 8:
            break
        print("Passwörter stimmen nicht überein oder sind zu kurz.")
    try:
        n8n.rufe("POST", "/owner/setup", {"email": LEHRKRAFT_EMAIL, "firstName": vorname,
                                          "lastName": nachname, "password": pw})
        print(f"Lehrkraft-Konto {LEHRKRAFT_EMAIL} angelegt.")
    except RuntimeError as fehler:
        if "already" not in str(fehler).lower():
            # z. B. zu schwaches Passwort: nicht fälschlich als "gibt es schon" behandeln
            raise SystemExit(f"Konto konnte nicht angelegt werden: {fehler}\n"
                             "Tipp: Passwort mit mindestens 8 Zeichen, einer Ziffer und einem Großbuchstaben.")
        print("Lehrkraft-Konto gab es schon, melde mich damit an.")
    n8n.anmelden(LEHRKRAFT_EMAIL, pw)
    vorlagen_laden(n8n, LEHRKRAFT_EMAIL)


def cmd_vorlagen():
    vorlagen_laden(als_lehrkraft(), LEHRKRAFT_EMAIL)


def main(argv):
    if argv[:1] in (["lehrkraft"], ["vorlagen"]):
        warten_bis_bereit()
    if argv[:1] == ["lehrkraft"]:
        cmd_lehrkraft()
    elif argv[:1] == ["vorlagen"]:
        cmd_vorlagen()
    else:
        print(__doc__)
        return 1
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except (RuntimeError, urllib.error.URLError) as fehler:
        print(f"Fehler: {fehler}", file=sys.stderr)
        sys.exit(1)
