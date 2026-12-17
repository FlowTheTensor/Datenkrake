# KI-Datensammler Audio
#
# Was diese App macht:
# 1. Sie nimmt Geräusche mit einem USB-Mikrofon auf und speichert sie als WAV-Dateien.
# 2. Sie trainiert DIREKT AUF DEM BOARD Anomalieerkenner und vergleicht sie:
#    Vorverarbeitung (merkmale.py: MFE, MFCC, Spectral, FFT, Zeitmerkmale) und
#    Verfahren (verfahren.py: GMM, K-Means, k-NN, Isolation Forest, Autoencoder, PCA)
#    werden in modell.py zu einem Modell zusammengesetzt.
# 3. Sie führt das ausgewählte Modell live aus und zeigt den Anomalie-Score.
#    Die LED-Matrix zeigt dazu einen Haken (normal) oder ein Kreuz (auffällig), siehe sketch/sketch.ino.
#
# Wichtig: Nur EIN Programmteil liest das Mikrofon (der "Audio-Faden" weiter unten).
# Er verteilt die Audioblöcke: an die Pegelanzeige, an eine laufende Aufnahme
# und – nur im Modus "Erkennen" – an den Anomalieerkenner.

import asyncio
import csv
import io
import json
import os
import queue
import threading
import time
import wave
import zipfile
from collections import deque
from datetime import datetime

import numpy as np
from fastapi import Request
from fastapi.responses import FileResponse, JSONResponse, Response

import merkmale

from arduino.app_bricks.web_ui import WebUI
from arduino.app_peripherals.microphone import Microphone
from arduino.app_utils import App, Bridge, Logger

logger = Logger("datensammler")

# scikit-learn wird beim ersten Start über python/requirements.txt installiert.
# Fehlt es, läuft die App trotzdem (Aufnehmen) und zeigt eine Meldung.
try:
    from modell import Anomaliemodell
    from verfahren import VERFAHREN
    sklearn_fehler = ""
except Exception as e:
    Anomaliemodell = None
    VERFAHREN = {}
    sklearn_fehler = f"scikit-learn fehlt, Training nicht möglich: {e}"
    logger.error(sklearn_fehler)

# --- Ordner und Dateien -----------------------------------------------------

APP_DIR = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DATA_DIR = os.path.join(APP_DIR, "data")
AUDIO_DIR = os.path.join(DATA_DIR, "audio")
SCORES_FILE = os.path.join(DATA_DIR, "scores.csv")
MODELL_DIR = os.path.join(DATA_DIR, "modelle")     # je Kombination eine Datei
os.makedirs(MODELL_DIR, exist_ok=True)
CONFIG_FILE = os.path.join(APP_DIR, "config.json")
os.makedirs(AUDIO_DIR, exist_ok=True)

SPLITS = ("training", "testing")

# Standard-Einstellungen (werden in config.json gespeichert)
DEFAULT_CONFIG = {
    "threshold": 1.0,
    "glaettung": 1,              # über so viele Fenster wird der Score gemittelt (1 = aus)
    "sample_rate": 16000,
    "mic_device": "USB_MIC_1",
    "aktives_modell": "",        # dieses Modell wird beim Erkennen benutzt
    # Einstellungen für das Training (im Reiter "Training" änderbar)
    "training": {
        "label": "normal",       # diese Bezeichnung gilt als Normalbetrieb
        "vorverarbeitung": "mfe",
        "verfahren": "gmm",
        "fenster_ms": 1000,      # so lang ist ein Stück, das bewertet wird
        "schritt_ms": 500,       # so weit rückt das Fenster jeweils weiter
        "anzahl_filter": 40,     # Anzahl der Mel-Bänder (MFE und MFCC)
        "verfahren_params": {},  # z. B. {"gmm": 3, "kmeans": 4}
        "test_anteil": 20,       # so viel Prozent der Trainingsaufnahmen werden zum Testen abgezweigt
    },
}

lock = threading.Lock()


def load_config():
    cfg = dict(DEFAULT_CONFIG)
    cfg["training"] = dict(DEFAULT_CONFIG["training"], verfahren_params={})
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, encoding="utf-8") as f:
                saved = json.load(f)
            cfg["training"].update({k: v for k, v in saved.pop("training", {}).items()
                                    if k in DEFAULT_CONFIG["training"]})
            # nur bekannte Einstellungen übernehmen (alte Einträge fallen weg)
            cfg.update({k: v for k, v in saved.items() if k in DEFAULT_CONFIG})
        except (OSError, ValueError) as e:
            logger.warning(f"config.json konnte nicht gelesen werden: {e}")
    return cfg


def save_config():
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(config, f, indent=2)


config = load_config()

# --- Zustand der App ----------------------------------------------------------

state = {
    "mode": "aufnehmen",        # "aufnehmen" oder "erkennen"
    "level": 0.0,               # Pegel 0..1
    "mic_ok": False,
    "mic_error": "",
    "mic_name": "",
    "mic_rate": 0,              # Abtastrate, mit der das Mikrofon wirklich läuft
}

recording = {"active": False, "chunks": [], "needed": 0, "done": threading.Event()}
restart_mic = threading.Event()
current_mic = None

# Anomalie-Scores der letzten Minuten: (Zeitpunkt, geglätteter Score, Score des einzelnen Fensters)
scores = deque(maxlen=3000)
letzte_roh = deque(maxlen=20)   # die letzten Scores für die Glättung
score_seq = 0                   # zählt alle Scores, damit der Browser nur neue abholt
alerts = deque(maxlen=20)       # letzte Auffälligkeiten
baseline = {"active": False, "until": 0.0, "values": [], "result": None}


# --- Eigenes Anomaliemodell (MFE + GMM) ------------------------------------------

modell = None                   # das aktive Modell für "Erkennen" (oder None)
modell_fehler = ""
training_state = {"laeuft": False, "meldung": "", "fehler": False}
modelle_cache = {}              # geladene Modelle: id -> Anomaliemodell

# Fenster, die noch bewertet werden müssen (der Audio-Faden legt sie hier ab)
bewerten_queue = queue.Queue(maxsize=4)

# Für das GMM-Bild im Modus Erkennen: letzter Punkt mit Abständen und die Spur davor
gmm_live = {"letzter": None, "spur": deque(maxlen=20)}

def modell_pfad(mid):
    if not mid or not all(ch.isalnum() or ch == "_" for ch in mid):
        raise ValueError("Ungültiger Modellname")
    return os.path.join(MODELL_DIR, mid + ".joblib")


def lade_modell(mid):
    """Lädt ein gespeichertes Modell (einmal, danach aus dem Zwischenspeicher)."""
    if mid not in modelle_cache:
        modelle_cache[mid] = Anomaliemodell.laden(modell_pfad(mid))
    return modelle_cache[mid]


def alle_modell_ids():
    return sorted(n[:-7] for n in os.listdir(MODELL_DIR) if n.endswith(".joblib"))


if Anomaliemodell is not None and config["aktives_modell"]:
    try:
        modell = lade_modell(config["aktives_modell"])
        logger.info(f"Aktives Modell geladen: {modell.id}")
    except Exception as e:
        modell_fehler = f"Das aktive Modell ist nicht lesbar. Bitte neu trainieren. ({e})"
        logger.warning(modell_fehler)


# --- LED-Matrix -------------------------------------------------------------------
# 0 = leer, 1 = Haken (normal), 2 = Kreuz (auffällig). Gezeichnet wird im Sketch.
matrix_status = None


def zeige_auf_matrix(status):
    """Schickt den Zustand an den Sketch, aber nur wenn er sich geändert hat."""
    global matrix_status
    if status == matrix_status:
        return
    try:
        Bridge.notify("zeige_status", status)
        matrix_status = status
    except Exception as e:
        logger.warning(f"LED-Matrix nicht erreichbar: {e}")


def on_score(anomaly_score: float):
    """Wird nach jedem bewerteten Fenster aufgerufen.
    Glättung: Der Score, der zählt, ist der Mittelwert der letzten N Fenster.
    Ein einzelner Ausreißer (z. B. ein Husten) löst so keinen Alarm aus."""
    global score_seq
    if state["mode"] != "erkennen":
        return
    now = time.time()
    roh = float(anomaly_score)
    letzte_roh.append(roh)
    n = max(1, int(config["glaettung"]))
    score = float(np.mean(list(letzte_roh)[-n:]))
    threshold = float(config["threshold"])
    auffaellig = score >= threshold
    with lock:
        scores.append((now, score, roh))
        score_seq += 1
        if auffaellig:
            alerts.appendleft({"zeit": datetime.now().strftime("%H:%M:%S"), "score": round(score, 3)})
        if baseline["active"]:
            baseline["values"].append(score)
    zeige_auf_matrix(2 if auffaellig else 1)
    try:
        new_file = not os.path.exists(SCORES_FILE)
        with open(SCORES_FILE, "a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if new_file:
                w.writerow(["zeit", "score", "schwelle", "auffaellig"])
            w.writerow([datetime.now().isoformat(timespec="milliseconds"),
                        f"{score:.4f}", threshold, "ja" if auffaellig else "nein"])
    except OSError as e:
        logger.warning(f"scores.csv nicht beschreibbar: {e}")


def bewerten_loop():
    """Eigener Faden: holt Fenster aus der Warteschlange und berechnet den Score.
    So muss der Audio-Faden nie auf die Rechnung warten."""
    while True:
        fenster = bewerten_queue.get()
        m = modell
        if m is None or state["mode"] != "erkennen":
            continue
        try:
            erkl = m.erklaere_fenster(fenster)
            with lock:
                gmm_live["letzter"] = erkl
                gmm_live["spur"].append(erkl["punkt"])
            on_score(erkl["score"])
        except Exception as e:
            logger.warning(f"Bewerten fehlgeschlagen: {e}")


# --- Audio-Hilfsfunktionen ------------------------------------------------------

def to_int16_mono(chunk, channels):
    """Macht aus einem Audioblock eine Mono-Reihe mit 16-Bit-Werten (-32768..32767),
    so wie sie auch in WAV-Dateien stehen."""
    a = np.asarray(chunk)
    if a.ndim == 1 and channels > 1:
        a = a[: len(a) - len(a) % channels].reshape(-1, channels)
    if a.ndim == 2:
        a = a.mean(axis=1)
    if np.issubdtype(a.dtype, np.floating):
        a = np.clip(a, -1.0, 1.0) * 32767.0          # float -1..1  ->  16 Bit
    elif a.dtype == np.int32:
        a = a.astype(np.float64) / 65536.0             # 32 Bit -> 16 Bit
    return np.clip(a, -32768, 32767).astype(np.int16)


def resample(a, rate_in, rate_out):
    """Rechnet eine Aufnahme auf eine andere Abtastrate um (einfache Interpolation)."""
    if rate_in == rate_out or len(a) == 0:
        return a
    n_out = int(round(len(a) * rate_out / rate_in))
    x = np.linspace(0, len(a) - 1, n_out)
    return np.interp(x, np.arange(len(a)), a.astype(np.float64)).astype(np.int16)


def level_of(samples16):
    """Pegel 0..1: Spitzenwert des Blocks im Verhältnis zum größten möglichen Wert."""
    if len(samples16) == 0:
        return 0.0
    return float(np.max(np.abs(samples16.astype(np.int32)))) / 32767.0


def mic_device_arg(name):
    """Übersetzt den Namen aus den Einstellungen in das Gerät für Microphone()."""
    if name in ("", "Standard"):
        return None
    if hasattr(Microphone, name):
        return getattr(Microphone, name)
    return name  # z. B. ein ALSA-Name wie "hw:1,0"


def open_microphone():
    """Öffnet das Mikrofon mit der gewünschten Abtastrate. Klappt das nicht,
    mit der Standardrate öffnen; die App rechnet dann selbst um."""
    device = mic_device_arg(config["mic_device"])
    kwargs = {"channels": Microphone.CHANNELS_MONO, "format": "float32"}
    if device is not None:
        kwargs["device"] = device
    try:
        mic = Microphone(sample_rate=int(config["sample_rate"]), **kwargs)
        mic.start()
        return mic
    except Exception as e:
        logger.warning(f"Abtastrate {config['sample_rate']} Hz geht nicht ({e}), nehme Standard")
        mic = Microphone(**kwargs)
        mic.start()
        return mic


def audio_loop():
    """Der Audio-Faden: liest das Mikrofon ohne Pause und verteilt die Blöcke."""
    global current_mic
    while True:
        restart_mic.clear()
        try:
            mic = open_microphone()
            current_mic = mic
            state.update(mic_ok=True, mic_error="", mic_name=str(mic.name), mic_rate=int(mic.sample_rate))
            logger.info(f"Mikrofon bereit: {mic.name}, {mic.sample_rate} Hz")
            puffer = np.zeros(0, dtype=np.int16)   # gleitendes Fenster für das Erkennen
            neu_seit_bewertung = 0
            for chunk in mic.stream():
                if restart_mic.is_set():
                    break
                if chunk is None:
                    continue
                samples = to_int16_mono(chunk, mic.channels)
                state["level"] = level_of(samples)

                # 1. Laufende Aufnahme? Block anhängen.
                if recording["active"]:
                    recording["chunks"].append(samples)
                    if sum(len(c) for c in recording["chunks"]) >= recording["needed"]:
                        recording["active"] = False
                        recording["done"].set()

                # 2. Modus "Erkennen"? Gleitendes Fenster füllen und regelmäßig bewerten lassen.
                m = modell
                if state["mode"] == "erkennen" and m is not None:
                    neu = resample(samples, int(mic.sample_rate), m.abtastrate)
                    puffer = np.concatenate((puffer, neu))[-m.fenster:]
                    neu_seit_bewertung += len(neu)
                    if len(puffer) >= m.fenster and neu_seit_bewertung >= m.schritt:
                        neu_seit_bewertung = 0
                        try:
                            bewerten_queue.put_nowait(puffer.copy())
                        except queue.Full:
                            pass  # Rechner kommt nicht hinterher: dieses Fenster auslassen
                else:
                    puffer = puffer[:0]
                    neu_seit_bewertung = 0
            try:
                mic.stop()
            except Exception:
                pass
        except Exception as e:
            state.update(mic_ok=False, mic_error=f"Kein Mikrofon gefunden oder Fehler: {e}", level=0.0)
            logger.warning(state["mic_error"])
            time.sleep(3)
        current_mic = None


# --- WAV-Dateien ----------------------------------------------------------------

def safe_path(rel):
    """Erlaubt nur Dateien innerhalb von data/audio (Schutz vor ../-Tricks)."""
    full = os.path.abspath(os.path.join(AUDIO_DIR, rel))
    if not full.startswith(AUDIO_DIR + os.sep) or not full.endswith(".wav"):
        raise ValueError("Ungültiger Dateiname")
    return full


def safe_label(label):
    label = (label or "").strip()
    ok = "".join(ch for ch in label if ch.isalnum() or ch in "-_")
    if not ok:
        raise ValueError("Bitte eine Bezeichnung eingeben (nur Buchstaben, Zahlen, - und _).")
    return ok


def write_wav(path, samples16, rate):
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(samples16.tobytes())


def read_wav(path):
    """Liest eine WAV-Datei und gibt (16-Bit-Mono-Werte, Abtastrate) zurück."""
    with wave.open(path, "rb") as w:
        rate, ch, width, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if width == 2:
        a = np.frombuffer(raw, dtype=np.int16)
    elif width == 1:
        a = ((np.frombuffer(raw, dtype=np.uint8).astype(np.int16) - 128) * 256).astype(np.int16)
    elif width == 4:
        a = (np.frombuffer(raw, dtype=np.int32) >> 16).astype(np.int16)
    else:
        raise ValueError(f"WAV mit {width * 8} Bit wird nicht unterstützt")
    if ch > 1:
        a = a[: len(a) - len(a) % ch].reshape(-1, ch).mean(axis=1).astype(np.int16)
    return a, rate


def wav_duration(path):
    try:
        with wave.open(path, "rb") as w:
            return w.getnframes() / float(w.getframerate())
    except Exception:
        return 0.0


def waveform(samples16, points=120):
    """Verkleinert die Aufnahme auf wenige Punkte für die kleine Wellenform."""
    if len(samples16) == 0:
        return []
    parts = np.array_split(np.abs(samples16.astype(np.int32)), points)
    return [round(float(p.max()) / 32767.0, 3) if len(p) else 0 for p in parts]


def quality_warning(samples16):
    """Warnung, wenn die Aufnahme fast still oder übersteuert ist."""
    if len(samples16) == 0:
        return "Die Aufnahme ist leer."
    a = np.abs(samples16.astype(np.int32))
    if a.max() < 0.02 * 32767:
        return "Fast still: Mikrofon näher an die Geräuschquelle oder lauter stellen."
    if np.mean(a >= 32000) > 0.001:
        return "Übersteuert: Das Geräusch ist zu laut. Mikrofon weiter weg stellen."
    return ""


def list_recordings():
    files = []
    for split in SPLITS:
        base = os.path.join(AUDIO_DIR, split)
        if not os.path.isdir(base):
            continue
        for label in sorted(os.listdir(base)):
            folder = os.path.join(base, label)
            if not os.path.isdir(folder):
                continue
            for name in sorted(os.listdir(folder)):
                if name.endswith(".wav"):
                    files.append({
                        "pfad": f"{split}/{label}/{name}", "split": split, "label": label, "name": name,
                        "dauer": round(wav_duration(os.path.join(folder, name)), 2),
                    })
    return files


def counters(files):
    """Anzahl und Gesamtdauer je Bezeichnung, getrennt nach Training und Test."""
    out = {}
    for f in files:
        c = out.setdefault(f["label"], {"training": 0, "training_dauer": 0.0,
                                        "testing": 0, "testing_dauer": 0.0})
        c[f["split"]] += 1
        c[f["split"] + "_dauer"] = round(c[f["split"] + "_dauer"] + f["dauer"], 1)
    return out


# --- Schnittstelle für den Browser ----------------------------------------------

def fail(message, code=400):
    return JSONResponse({"ok": False, "fehler": message}, status_code=code)


async def body_of(request: Request):
    try:
        return await request.json()
    except Exception:
        return {}


def api_status(seit: int = 0):
    """Wird vom Browser mehrmals pro Sekunde abgefragt."""
    now = time.time()
    with lock:
        neu = max(0, min(score_seq - seit, len(scores)))
        neue_scores = [(round(t, 2), round(s, 4), round(r, 4))
                       for t, s, r in list(scores)[len(scores) - neu:]] if neu else []
        if baseline["active"] and now >= baseline["until"]:
            vals = baseline["values"]
            baseline["active"] = False
            if vals:
                mean, top = float(np.mean(vals)), float(np.max(vals))
                baseline["result"] = {"mittel": round(mean, 3), "max": round(top, 3),
                                      "vorschlag": round(top + 0.2 * max(top - mean, 0.1 * top, 0.05), 3),
                                      "anzahl": len(vals)}
            else:
                baseline["result"] = {"fehler": "In 30 s kam kein Score. Ist das Mikrofon angeschlossen?"}
        return {
            "modus": state["mode"],
            "pegel": round(state["level"], 3),
            "mikrofon_ok": state["mic_ok"],
            "mikrofon_fehler": state["mic_error"],
            "seq": score_seq,
            "scores": neue_scores,
            "schwelle": config["threshold"],
            "glaettung": config["glaettung"],
            "auffaelligkeiten": list(alerts),
            "normalwert": {"laeuft": baseline["active"], "rest": max(0, round(baseline["until"] - now)),
                           "ergebnis": baseline["result"]},
            "modell_da": modell is not None,
            "aktives_modell": modell.id if modell is not None else "",
            "modell_fehler": sklearn_fehler or modell_fehler,
            "gmm_live": {"letzter": gmm_live["letzter"], "spur": list(gmm_live["spur"])},
            "training": {k: training_state[k] for k in ("laeuft", "meldung", "fehler")},
        }


async def api_mode(request: Request):
    data = await body_of(request)
    mode = data.get("modus")
    if mode not in ("aufnehmen", "erkennen"):
        return fail("Unbekannter Modus.")
    if mode == "erkennen" and modell is None:
        return fail(sklearn_fehler or "Noch kein Modell. Bitte zuerst im Reiter „2. Training“ trainieren.")
    if recording["active"]:
        return fail("Bitte warten, bis die Aufnahme fertig ist.")
    state["mode"] = mode
    if mode == "aufnehmen":
        zeige_auf_matrix(0)   # beim Aufnehmen bleibt die Matrix leer
    logger.info(f"Modus: {mode}")
    return {"ok": True, "modus": mode}


async def api_record(request: Request):
    data = await body_of(request)
    if state["mode"] != "aufnehmen":
        return fail("Aufnehmen geht nur im Modus Aufnehmen.")
    if not state["mic_ok"]:
        return fail(state["mic_error"] or "Kein Mikrofon bereit.")
    if recording["active"]:
        return fail("Es läuft schon eine Aufnahme.")
    try:
        label = safe_label(data.get("label", "normal"))
        split = data.get("split", "training")
        if split not in SPLITS:
            raise ValueError("Bitte Training oder Test wählen.")
        dauer = float(data.get("dauer", 2))
        if not 0.2 <= dauer <= 60:
            raise ValueError("Die Dauer muss zwischen 0,2 und 60 Sekunden liegen.")
    except ValueError as e:
        return fail(str(e))

    rate_in = state["mic_rate"]
    recording.update(chunks=[], needed=int(dauer * rate_in))
    recording["done"].clear()
    recording["active"] = True
    # Warten, bis der Audio-Faden genug Daten gesammelt hat (in einem eigenen Faden,
    # damit der Webserver nicht blockiert).
    ok = await asyncio.get_running_loop().run_in_executor(None, recording["done"].wait, dauer + 5)
    recording["active"] = False
    if not ok:
        return fail("Das Mikrofon liefert keine Daten. Ist es eingesteckt?")

    samples = np.concatenate(recording["chunks"])[: recording["needed"]]
    rate_out = int(config["sample_rate"])
    samples = resample(samples, rate_in, rate_out)
    folder = os.path.join(AUDIO_DIR, split, label)
    os.makedirs(folder, exist_ok=True)
    name = datetime.now().strftime("%Y%m%d-%H%M%S-%f")[:-3] + ".wav"
    write_wav(os.path.join(folder, name), samples, rate_out)
    logger.info(f"Gespeichert: {split}/{label}/{name}")
    return {"ok": True, "pfad": f"{split}/{label}/{name}", "label": label, "split": split,
            "dauer": round(len(samples) / rate_out, 2), "welle": waveform(samples),
            "warnung": quality_warning(samples)}


def api_recordings():
    files = list_recordings()
    return {"dateien": files, "zaehler": counters(files)}


def api_audio(pfad: str):
    try:
        full = safe_path(pfad)
    except ValueError as e:
        return fail(str(e))
    if not os.path.exists(full):
        return fail("Datei nicht gefunden.", 404)
    return FileResponse(full, media_type="audio/wav")


def api_wave(pfad: str):
    try:
        samples, _ = read_wav(safe_path(pfad))
    except Exception as e:
        return fail(f"Datei nicht lesbar: {e}")
    return {"ok": True, "welle": waveform(samples), "warnung": quality_warning(samples)}


async def api_delete(request: Request):
    data = await body_of(request)
    try:
        full = safe_path(data.get("pfad", ""))
        os.remove(full)
    except FileNotFoundError:
        return fail("Datei nicht gefunden.", 404)
    except Exception as e:
        return fail(f"Löschen ging nicht: {e}")
    logger.info(f"Gelöscht (vom Nutzer): {data.get('pfad')}")
    return {"ok": True}


# --- Sichern und Übertragen (ZIP) -------------------------------------------------

def api_export():
    """Alle Aufnahmen als ZIP-Datei zum Herunterladen (Sicherung oder Umzug in eine andere App)."""
    puffer = io.BytesIO()
    with zipfile.ZipFile(puffer, "w", zipfile.ZIP_DEFLATED) as z:
        for f in list_recordings():
            z.write(safe_path(f["pfad"]), f"audio/{f['pfad']}")
    name = f"aufnahmen-{datetime.now().strftime('%Y%m%d-%H%M')}.zip"
    return Response(puffer.getvalue(), media_type="application/zip",
                    headers={"Content-Disposition": f'attachment; filename="{name}"'})


def importiere_wav(inhalt, split, label, name):
    """Prüft eine WAV-Datei und speichert sie. Gibt True zurück, wenn sie neu ist."""
    if split not in SPLITS:
        raise ValueError(f"{name}: unbekannte Verwendung „{split}“")
    label = safe_label(label)
    if not name.lower().endswith(".wav"):
        name += ".wav"
    name = "".join(ch for ch in os.path.basename(name) if ch.isalnum() or ch in "-_.")
    ziel = safe_path(f"{split}/{label}/{name}")
    if os.path.exists(ziel):
        return False                     # schon vorhanden: nichts überschreiben
    with wave.open(io.BytesIO(inhalt), "rb") as w:   # ist es wirklich eine WAV-Datei?
        if w.getnframes() == 0:
            raise ValueError(f"{name}: Die Datei ist leer.")
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    with open(ziel, "wb") as f:
        f.write(inhalt)
    return True


async def api_import(request: Request, name: str = "", label: str = "", split: str = ""):
    """Nimmt eine ZIP-Datei (aus „Alle als ZIP herunterladen“) oder eine einzelne WAV-Datei an.
    Die Datei kommt direkt im Rumpf der Anfrage."""
    inhalt = await request.body()
    if not inhalt:
        return fail("Es kam keine Datei an.")
    neu, doppelt, fehler = 0, 0, []
    try:
        if name.lower().endswith(".zip"):
            with zipfile.ZipFile(io.BytesIO(inhalt)) as z:
                for eintrag in z.namelist():
                    teile = eintrag.split("/")
                    # erwartet: audio/<training|testing>/<bezeichnung>/<datei>.wav
                    if len(teile) != 4 or teile[0] != "audio" or not teile[3].lower().endswith(".wav"):
                        continue
                    try:
                        if importiere_wav(z.read(eintrag), teile[1], teile[2], teile[3]):
                            neu += 1
                        else:
                            doppelt += 1
                    except Exception as e:
                        fehler.append(str(e))
        elif name.lower().endswith(".wav"):
            if importiere_wav(inhalt, split, label, name):
                neu += 1
            else:
                doppelt += 1
        else:
            return fail("Bitte eine .zip- oder .wav-Datei wählen.")
    except zipfile.BadZipFile:
        return fail("Die ZIP-Datei ist beschädigt.")
    except Exception as e:
        return fail(f"Import ging nicht: {e}")
    logger.info(f"Import: {neu} neu, {doppelt} schon vorhanden, {len(fehler)} Fehler")
    return {"ok": True, "neu": neu, "doppelt": doppelt, "fehler": fehler[:5]}


# --- Einstellungen ------------------------------------------------------------------

def list_alsa_cards():
    """Liest die angeschlossenen Audiogeräte (nur zur Anzeige)."""
    try:
        with open("/proc/asound/cards", encoding="utf-8") as f:
            lines = [l.strip() for l in f if l.strip() and l.strip()[0].isdigit()]
        return lines
    except OSError:
        return []


def api_settings():
    choices = ["Standard"] + [n for n in ("USB_MIC_1", "USB_MIC_2", "USB_MIC_3") if hasattr(Microphone, n)]
    return {
        "schwelle": config["threshold"],
        "abtastrate": config["sample_rate"],
        "mikrofon": config["mic_device"],
        "mikrofon_auswahl": choices,
        "geraete": list_alsa_cards(),
        "mikrofon_laeuft": {"name": state["mic_name"], "rate": state["mic_rate"], "ok": state["mic_ok"]},
        "modell_rate": modell.abtastrate if modell is not None else None,
    }


async def api_save_settings(request: Request):
    data = await body_of(request)
    neu_mic = False
    if "abtastrate" in data:
        rate = int(data["abtastrate"])
        if rate not in (8000, 16000, 22050, 44100, 48000):
            return fail("Diese Abtastrate wird nicht unterstützt.")
        neu_mic |= rate != config["sample_rate"]
        config["sample_rate"] = rate
    if "mikrofon" in data:
        neu_mic |= data["mikrofon"] != config["mic_device"]
        config["mic_device"] = str(data["mikrofon"])
    save_config()
    if neu_mic:
        # Mikrofon mit den neuen Einstellungen neu öffnen
        restart_mic.set()
        if current_mic is not None:
            try:
                current_mic.stop()
            except Exception:
                pass
    return {"ok": True}


async def api_threshold(request: Request):
    data = await body_of(request)
    try:
        value = float(data.get("schwelle"))
        if value < 0:
            raise ValueError
    except (TypeError, ValueError):
        return fail("Die Schwelle muss eine Zahl ab 0 sein.")
    config["threshold"] = round(value, 4)
    save_config()
    return {"ok": True, "schwelle": config["threshold"]}


async def api_glaettung(request: Request):
    data = await body_of(request)
    try:
        n = int(data.get("glaettung"))
        if not 1 <= n <= 20:
            raise ValueError
    except (TypeError, ValueError):
        return fail("Die Glättung muss zwischen 1 und 20 Fenstern liegen.")
    config["glaettung"] = n
    save_config()
    return {"ok": True, "glaettung": n}


def api_baseline():
    if state["mode"] != "erkennen":
        return fail("Normalwert messen geht nur im Reiter „3. Anwenden“.")
    with lock:
        baseline.update(active=True, until=time.time() + 30, values=[], result=None)
    return {"ok": True}


# --- Training ----------------------------------------------------------------------

def lade_aufnahme(pfad_rel, rate):
    """Liest eine Aufnahme und rechnet sie auf die Abtastrate des Modells um."""
    samples, r = read_wav(safe_path(pfad_rel))
    return resample(samples, r, rate)


def roc_kurve(normal, auffaellig, punkte=60):
    """ROC-Kurve: Für jede mögliche Schwelle – wie viele Fehlalarme (x) und wie viele Treffer (y)?
    Rückgabe: Liste von [Fehlalarme, Treffer, Schwelle], von hoher zu niedriger Schwelle."""
    if not len(normal) or not len(auffaellig):
        return None
    alle = np.concatenate([normal, auffaellig])
    schwellen = np.unique(np.quantile(alle, np.linspace(0, 1, punkte)))[::-1]
    kurve = [[0.0, 0.0, None]]
    for s in schwellen:
        kurve.append([round(float(np.mean(normal >= s)), 3), round(float(np.mean(auffaellig >= s)), 3),
                      round(float(s), 3)])
    kurve.append([1.0, 1.0, None])
    return kurve


def flaeche_unter_kurve(normal, auffaellig):
    """AUC (Trennschärfe): Wie wahrscheinlich bekommt ein zufälliges Fehler-Fenster einen höheren
    Score als ein zufälliges Normal-Fenster? 1,0 = perfekt getrennt, 0,5 = reines Raten."""
    if not len(normal) or not len(auffaellig):
        return None
    n = np.asarray(normal)[:2000]
    a = np.asarray(auffaellig)[:2000]
    return round(float(np.mean(a[:, None] > n[None, :]) + 0.5 * np.mean(a[:, None] == n[None, :])), 3)


def auswerten(m, merkmale_je_datei, dateien, normal_label, abgezweigt):
    """Bewertet alle Aufnahmen mit dem fertigen Modell und berechnet die Vergleichswerte.
    'abgezweigt': Trainingsaufnahmen, die beim Training NICHT benutzt wurden (der 20-%-Testteil)."""
    gruppen, gruppen_merkmale = {}, {}
    start = time.time()
    anzahl = 0
    for f in dateien:
        X = merkmale_je_datei.get(f["pfad"])
        if X is None or not len(X):
            continue
        key = (f["label"], "abgezweigt" if f["pfad"] in abgezweigt else f["split"])
        gruppen.setdefault(key, []).extend(m.scores(X).tolist())
        gruppen_merkmale.setdefault(key, []).append(X)
        anzahl += len(X)
    ms_bewerten = 1000 * (time.time() - start) / max(anzahl, 1)

    # Punkte der anderen Gruppen (Test, Fehlerfälle) für das Bild
    m.bild["normal_label"] = normal_label
    for (label, split), bl in sorted(gruppen_merkmale.items()):
        if (label, split) != (normal_label, "training"):
            m.bild["gruppen"].append({"label": label, "split": split, "punkte": m.punkte_2d(np.vstack(bl))})

    tabelle = []
    for (label, split), werte in sorted(gruppen.items()):
        w = np.array(werte)
        tabelle.append({
            "label": label, "split": split, "fenster": int(len(w)),
            "mittel": round(float(w.mean()), 3), "max": round(float(w.max()), 3),
            "ueber_1": round(float(np.mean(w >= 1.0)) * 100, 1),
            "verteilung": np.histogram(np.clip(w, 0, 5), bins=25, range=(0, 5))[0].tolist(),
        })
    # Vergleichswerte: normale Aufnahmen, die das Modell NICHT gelernt hat
    # (Testaufnahmen und abgezweigter Teil), gegen alle Fehlerfälle
    normal_test = np.array(gruppen.get((normal_label, "testing"), []) +
                           gruppen.get((normal_label, "abgezweigt"), []))
    fehler = np.array([s for (label, _), w in gruppen.items() if label != normal_label for s in w])
    return tabelle, {
        "auc": flaeche_unter_kurve(normal_test, fehler),
        "fehlalarme": round(float(np.mean(normal_test >= 1.0)) * 100, 1) if len(normal_test) else None,
        "treffer": round(float(np.mean(fehler >= 1.0)) * 100, 1) if len(fehler) else None,
        "ms_bewerten": round(ms_bewerten, 2),
        "roc": roc_kurve(normal_test, fehler),
    }


def training_worker(auftraege, gemeinsam, normal_label):
    """Trainiert ein oder mehrere Modelle nacheinander in einem eigenen Faden.
    Die Merkmale werden je Vorverarbeitung nur einmal berechnet."""
    global modell, modell_fehler
    ts = training_state
    ts.update(laeuft=True, fehler=False, meldung="Training startet …")
    fertig, probleme = [], []
    try:
        dateien = list_recordings()
        alle_train = [f for f in dateien if f["split"] == "training" and f["label"] == normal_label]
        if not alle_train:
            raise ValueError(f"Keine Trainingsaufnahmen mit der Bezeichnung „{normal_label}“ gefunden.")
        # Aufteilen, z. B. 80:20. Ganze Aufnahmen werden abgezweigt (nicht einzelne Fenster),
        # sonst wären sich Training und Test zu ähnlich. Fester Zufall (seed 0): bei jedem
        # Training dieselbe Aufteilung, damit die Modelle fair verglichen werden.
        anteil = int(config["training"]["test_anteil"])
        reihenfolge = np.random.default_rng(0).permutation(len(alle_train))
        n_test = int(round(len(alle_train) * anteil / 100)) if len(alle_train) >= 5 else 0
        abgezweigt = {alle_train[i]["pfad"] for i in reihenfolge[:n_test]}
        train = [f for f in alle_train if f["pfad"] not in abgezweigt]
        merkmal_cache = {}
        for nr, (vorv, verf) in enumerate(auftraege, 1):
            params = dict(gemeinsam, vorverarbeitung=vorv, verfahren=verf,
                          verfahren_param=config["training"]["verfahren_params"].get(verf, VERFAHREN[verf]["standard"]))
            name = f"{merkmale.VORVERARBEITUNGEN[vorv]['name']} + {VERFAHREN[verf]['name']}"
            vorspann = f"Modell {nr} von {len(auftraege)} ({name})"
            try:
                m = Anomaliemodell(params)
                # 1. Merkmale aller Aufnahmen (einmal je Vorverarbeitung)
                if vorv not in merkmal_cache:
                    start = time.time()
                    je_datei, fenster_anzahl = {}, 0
                    for i, f in enumerate(dateien, 1):
                        ts["meldung"] = f"{vorspann}: Merkmale werden berechnet, Datei {i} von {len(dateien)}"
                        X = m.merkmale_aus_aufnahme(lade_aufnahme(f["pfad"], m.abtastrate))
                        je_datei[f["pfad"]] = X
                        fenster_anzahl += len(X)
                    ms = 1000 * (time.time() - start) / max(fenster_anzahl, 1)
                    merkmal_cache[vorv] = (je_datei, ms)
                je_datei, ms_merkmale = merkmal_cache[vorv]
                bloecke = [je_datei[f["pfad"]] for f in train if len(je_datei[f["pfad"]])]
                if not bloecke:
                    raise ValueError("Alle Aufnahmen sind kürzer als ein Fenster.")
                X_train = np.vstack(bloecke)

                # 2. Verfahren trainieren
                ts["meldung"] = f"{vorspann}: wird mit {len(X_train)} Fenstern trainiert …"
                m.trainieren(X_train)

                # 3. Auswerten und speichern
                ts["meldung"] = f"{vorspann}: wird geprüft …"
                tabelle, vergleich = auswerten(m, je_datei, dateien, normal_label, abgezweigt)
                vergleich["ms_fenster"] = round(ms_merkmale + vergleich.pop("ms_bewerten"), 1)
                m.info["ergebnis"] = {
                    "auswertung": tabelle, "vergleich": vergleich, "dateien": len(train),
                    "abgezweigt": len(abgezweigt), "test_anteil": anteil,
                    "normal_label": normal_label, "params": params,
                    "vorverarbeitung_name": merkmale.VORVERARBEITUNGEN[vorv]["name"],
                    "verfahren_name": VERFAHREN[verf]["name"],
                    "param_name": VERFAHREN[verf]["param"],
                    **{k: m.info[k] for k in ("fenster_anzahl", "merkmale_anzahl", "dauer_s", "zeit")},
                }
                m.speichern(modell_pfad(m.id))
                modelle_cache[m.id] = m
                fertig.append(m.id)
                # Wurde das aktive Modell neu trainiert (oder gibt es noch keins), gilt das neue
                if modell is None or modell.id == m.id:
                    setze_aktiv(m)
            except Exception as e:
                probleme.append(f"{name}: {e}")
                logger.warning(f"Training {name} fehlgeschlagen: {e}")
        if not fertig:
            raise ValueError("; ".join(probleme) or "Kein Modell trainiert.")
        ts["meldung"] = f"Fertig: {len(fertig)} Modell(e) trainiert." + (
            f" Probleme: {'; '.join(probleme)}" if probleme else "")
        ts["fehler"] = bool(probleme)
        ts["zuletzt"] = fertig[-1]
        logger.info(ts["meldung"])
    except Exception as e:
        ts.update(fehler=True, meldung=f"Training fehlgeschlagen: {e}")
        logger.warning(ts["meldung"])
    ts["laeuft"] = False


def setze_aktiv(m):
    """Macht ein Modell zum aktiven Modell für 'Erkennen'."""
    global modell, modell_fehler
    modell = m
    modell_fehler = ""
    config["aktives_modell"] = m.id
    save_config()
    with lock:                              # alte Punkte passen nicht zum neuen Bild
        gmm_live["letzter"] = None
        gmm_live["spur"].clear()


def api_get_training():
    return {"einstellungen": config["training"], "abtastrate": config["sample_rate"],
            "laeuft": training_state["laeuft"], "meldung": training_state["meldung"],
            "fehler": training_state["fehler"], "zuletzt": training_state.get("zuletzt"),
            "modell_fehler": sklearn_fehler or modell_fehler,
            "vorverarbeitungen": {k: {"name": v["name"], "erklaerung": v["erklaerung"],
                                      "nutzt_filter": v["nutzt_filter"]}
                                  for k, v in merkmale.VORVERARBEITUNGEN.items()},
            "verfahren": {k: {kk: v[kk] for kk in ("name", "erklaerung", "param", "standard", "min", "max")}
                          for k, v in VERFAHREN.items()}}


async def api_start_training(request: Request):
    """Startet das Training. 'umfang': einzeln | alle_verfahren | alle_vorverarbeitungen | alle"""
    data = await body_of(request)
    if Anomaliemodell is None:
        return fail(sklearn_fehler)
    if training_state["laeuft"]:
        return fail("Das Training läuft schon.")
    try:
        t = config["training"]
        t["label"] = safe_label(data.get("label", t["label"]))
        t["vorverarbeitung"] = str(data.get("vorverarbeitung", t["vorverarbeitung"]))
        t["verfahren"] = str(data.get("verfahren", t["verfahren"]))
        if t["vorverarbeitung"] not in merkmale.VORVERARBEITUNGEN:
            raise ValueError("Unbekannte Vorverarbeitung.")
        if t["verfahren"] not in VERFAHREN:
            raise ValueError("Unbekanntes Verfahren.")
        t["fenster_ms"] = int(data.get("fenster_ms", t["fenster_ms"]))
        t["schritt_ms"] = int(data.get("schritt_ms", t["schritt_ms"]))
        t["anzahl_filter"] = int(data.get("anzahl_filter", t["anzahl_filter"]))
        t["test_anteil"] = int(data.get("test_anteil", t["test_anteil"]))
        if not 0 <= t["test_anteil"] <= 50:
            raise ValueError("Der Testanteil muss zwischen 0 und 50 % liegen.")
        info = VERFAHREN[t["verfahren"]]
        wert = int(data.get("verfahren_param", t["verfahren_params"].get(t["verfahren"], info["standard"])))
        if not info["min"] <= wert <= info["max"]:
            raise ValueError(f"{info['param']} muss zwischen {info['min']} und {info['max']} liegen.")
        t["verfahren_params"][t["verfahren"]] = wert
        if not 200 <= t["fenster_ms"] <= 5000:
            raise ValueError("Die Fensterlänge muss zwischen 200 und 5000 ms liegen.")
        if not 50 <= t["schritt_ms"] <= t["fenster_ms"]:
            raise ValueError("Der Fensterschritt muss zwischen 50 ms und der Fensterlänge liegen.")
        if not 8 <= t["anzahl_filter"] <= 128:
            raise ValueError("Die Anzahl der Mel-Filter muss zwischen 8 und 128 liegen.")
    except (TypeError, ValueError) as e:
        return fail(str(e) or "Bitte gültige Zahlen eingeben.")
    save_config()
    umfang = data.get("umfang", "einzeln")
    vorv_liste = list(merkmale.VORVERARBEITUNGEN) if umfang in ("alle_vorverarbeitungen", "alle") else [t["vorverarbeitung"]]
    verf_liste = list(VERFAHREN) if umfang in ("alle_verfahren", "alle") else [t["verfahren"]]
    auftraege = [(a, b) for a in vorv_liste for b in verf_liste]
    gemeinsam = {k: t[k] for k in ("fenster_ms", "schritt_ms", "anzahl_filter")}
    gemeinsam["abtastrate"] = int(config["sample_rate"])
    threading.Thread(target=training_worker, args=(auftraege, gemeinsam, t["label"]), daemon=True).start()
    return {"ok": True, "anzahl": len(auftraege)}


def modell_zusammenfassung(mid):
    m = lade_modell(mid)
    e = m.info.get("ergebnis", {})
    return {"id": mid, "vorverarbeitung": e.get("vorverarbeitung_name", m.params["vorverarbeitung"]),
            "verfahren": e.get("verfahren_name", m.params["verfahren"]),
            "param_name": e.get("param_name", ""), "param": m.params.get("verfahren_param"),
            "merkmale": m.info.get("merkmale_anzahl"), "fenster": m.info.get("fenster_anzahl"),
            "zeit": m.info.get("zeit"), "dauer_s": m.info.get("dauer_s"),
            "fenster_ms": m.params["fenster_ms"],
            **e.get("vergleich", {}), "aktiv": modell is not None and modell.id == mid}


def api_modelle():
    """Liste aller trainierten Modelle für die Vergleichstabelle."""
    liste, fehler = [], []
    for mid in alle_modell_ids():
        try:
            liste.append(modell_zusammenfassung(mid))
        except Exception as e:
            fehler.append(f"{mid}: {e}")
    return {"ok": True, "modelle": liste, "fehler": fehler,
            "aktiv": modell.id if modell is not None else ""}


def api_modell(id: str = ""):
    """Ergebnis und Bild eines Modells (ohne id: das aktive Modell)."""
    try:
        m = lade_modell(id) if id else modell
    except Exception as e:
        return fail(f"Modell nicht lesbar: {e}")
    if m is None:
        return fail("Noch kein Modell. Bitte zuerst im Reiter „2. Training“ trainieren.")
    return {"ok": True, "id": m.id, "ergebnis": m.info.get("ergebnis"), "bild": m.bild,
            "aktiv": modell is not None and modell.id == m.id}


async def api_modell_aktiv(request: Request):
    data = await body_of(request)
    try:
        setze_aktiv(lade_modell(str(data.get("id", ""))))
    except Exception as e:
        return fail(f"Modell konnte nicht aktiviert werden: {e}")
    logger.info(f"Aktives Modell: {modell.id}")
    return {"ok": True}


async def api_modell_loeschen(request: Request):
    global modell
    data = await body_of(request)
    mid = str(data.get("id", ""))
    try:
        os.remove(modell_pfad(mid))
    except FileNotFoundError:
        return fail("Modell nicht gefunden.", 404)
    except Exception as e:
        return fail(f"Löschen ging nicht: {e}")
    modelle_cache.pop(mid, None)
    if modell is not None and modell.id == mid:
        modell = None
        config["aktives_modell"] = ""
        save_config()
        state["mode"] = "aufnehmen"
        zeige_auf_matrix(0)
    logger.info(f"Modell gelöscht (vom Nutzer): {mid}")
    return {"ok": True}


async def api_check_file(request: Request):
    """Datei prüfen: Aufnahme in Fenster teilen, jedes Fenster bewerten, MFE-Bild mitschicken."""
    data = await body_of(request)
    m = modell
    if m is None:
        return fail("Noch kein Modell. Bitte zuerst im Reiter „2. Training“ trainieren.")
    try:
        samples = lade_aufnahme(data.get("pfad", ""), m.abtastrate)
    except Exception as e:
        return fail(f"Datei nicht lesbar: {e}")
    if len(samples) < m.fenster:
        return fail(f"Die Aufnahme ist zu kurz. Das Modell braucht {m.fenster / m.abtastrate:.1f} s.")
    try:
        X = m.merkmale_aus_aufnahme(samples)
        werte = [round(float(s), 3) for s in m.scores(X)]
        punkte = m.punkte_2d(X)
        bild = merkmale.mfe(samples, m.abtastrate, anzahl_filter=40)   # MFE-Bild immer zum Anschauen
    except Exception as e:
        return fail(f"Das Modell konnte die Datei nicht bewerten: {e}")
    # MFE-Bild für die Anzeige auf 0..1 bringen und auf höchstens 200 Spalten verkleinern
    if len(bild) > 200:
        bild = bild[np.linspace(0, len(bild) - 1, 200).astype(int)]
    lo, hi = float(bild.min()), float(bild.max())
    bild = np.round((bild - lo) / max(hi - lo, 1e-6), 2)
    top = max(werte)
    return {"ok": True, "scores": werte, "mittel": round(float(np.mean(werte)), 3), "max": top,
            "schwelle": config["threshold"], "auffaellig": top >= config["threshold"],
            "mfe": bild.tolist(), "mfe_db": [round(lo, 1), round(hi, 1)], "punkte": punkte}


ui = WebUI()
ui.expose_api("GET", "/api/status", api_status)
ui.expose_api("POST", "/api/modus", api_mode)
ui.expose_api("POST", "/api/aufnehmen", api_record)
ui.expose_api("GET", "/api/aufnahmen", api_recordings)
ui.expose_api("GET", "/api/audio", api_audio)
ui.expose_api("GET", "/api/welle", api_wave)
ui.expose_api("POST", "/api/loeschen", api_delete)
ui.expose_api("GET", "/api/export", api_export)
ui.expose_api("POST", "/api/import", api_import)
ui.expose_api("GET", "/api/einstellungen", api_settings)
ui.expose_api("POST", "/api/einstellungen", api_save_settings)
ui.expose_api("POST", "/api/schwelle", api_threshold)
ui.expose_api("POST", "/api/normalwert", api_baseline)
ui.expose_api("POST", "/api/glaettung", api_glaettung)
ui.expose_api("POST", "/api/pruefen", api_check_file)
ui.expose_api("GET", "/api/training", api_get_training)
ui.expose_api("POST", "/api/training", api_start_training)
ui.expose_api("GET", "/api/modelle", api_modelle)
ui.expose_api("GET", "/api/modell", api_modell)
ui.expose_api("POST", "/api/modell/aktiv", api_modell_aktiv)
ui.expose_api("POST", "/api/modell/loeschen", api_modell_loeschen)

threading.Thread(target=audio_loop, daemon=True).start()
threading.Thread(target=bewerten_loop, daemon=True).start()

App.run()
