# Merkmale (Features) aus Audio berechnen – die "Vorverarbeitung"
#
# Ein Modell kann mit 16000 Messwerten pro Sekunde wenig anfangen. Darum wird jedes
# Fenster (z. B. 1 Sekunde Audio) zuerst in wenige, aussagekräftige Zahlen verwandelt.
# Diese Zahlen heißen Merkmale. Hier gibt es fünf Arten, das zu tun:
#
#   mfe       Mel-Filterbank-Energien: Lautstärke in Tonhöhen-Bändern, wie unser Ohr hört
#   mfcc      wie MFE, danach mit einer Kosinus-Transformation verdichtet
#   spectral  wie bei Edge Impulse: Frequenzbänder + Statistik + stärkste Spitzen
#   fft       einfaches Frequenzspektrum in gleich breiten Bändern
#   zeit      nur 6 einfache Zahlen aus der Wellenform (Lautstärke, Spitzen, ...)
#
# Jede Vorverarbeitung liefert für ein Fenster eine Zahlenreihe (einen Vektor)
# und eine Liste mit Namen, damit man sieht, was jede Zahl bedeutet.

import numpy as np

# Kleinster erlaubter Wert in dB, damit Stille nicht "minus unendlich" ergibt
NOISE_FLOOR_DB = -100.0


# ======================================================================
# Hilfsfunktionen
# ======================================================================

def als_float(samples16):
    """16-Bit-Werte (-32768..32767) auf -1..1 bringen."""
    return np.asarray(samples16, dtype=np.float64) / 32768.0


def db(x):
    """Leistung in Dezibel umrechnen (logarithmisch, wie unser Hörempfinden)."""
    return np.maximum(10.0 * np.log10(np.maximum(x, 1e-30)), NOISE_FLOOR_DB)


def frames(x, laenge, schritt):
    """Signal in überlappende Stücke (Frames) schneiden. Rückgabe: Matrix (Frames x laenge)."""
    if len(x) < laenge:
        raise ValueError("Audio ist kürzer als ein Frame")
    anzahl = 1 + (len(x) - laenge) // schritt
    idx = np.arange(laenge)[None, :] + schritt * np.arange(anzahl)[:, None]
    return x[idx]


def leistungsspektrum(x, abtastrate, fft_laenge=512):
    """Gemitteltes Frequenzspektrum (Welch-Verfahren): viele kurze FFTs, dann Mittelwert.
    Rückgabe: (Leistung je Frequenz, Frequenzen in Hz)."""
    f = frames(x, fft_laenge, fft_laenge // 2) * np.hanning(fft_laenge)
    leistung = (np.abs(np.fft.rfft(f, axis=1)) ** 2).mean(axis=0) / fft_laenge
    return leistung, np.fft.rfftfreq(fft_laenge, 1.0 / abtastrate)


def baender(leistung, anzahl):
    """Fasst das Spektrum zu 'anzahl' gleich breiten Bändern zusammen (Summe je Band)."""
    grenzen = np.linspace(0, len(leistung), anzahl + 1).astype(int)
    return np.array([leistung[a:max(b, a + 1)].sum() for a, b in zip(grenzen[:-1], grenzen[1:])])


def schiefe_woelbung(x):
    """Schiefe: Ist die Wellenform einseitig? Wölbung: Gibt es einzelne heftige Spitzen (Klopfen)?"""
    x = x - x.mean()
    s = x.std() + 1e-12
    return float(np.mean((x / s) ** 3)), float(np.mean((x / s) ** 4))


# ======================================================================
# MFE und MFCC
# ======================================================================

def hz_zu_mel(hz):
    return 2595.0 * np.log10(1.0 + np.asarray(hz, dtype=float) / 700.0)


def mel_zu_hz(mel):
    return 700.0 * (10.0 ** (np.asarray(mel, dtype=float) / 2595.0) - 1.0)


def mel_filterbank(anzahl_filter, fft_laenge, abtastrate, tief_hz=0.0, hoch_hz=None):
    """Erzeugt dreieckige Filter, die die FFT-Werte zu Mel-Bändern zusammenfassen."""
    hoch_hz = hoch_hz or abtastrate / 2
    mel_punkte = np.linspace(hz_zu_mel(tief_hz), hz_zu_mel(hoch_hz), anzahl_filter + 2)
    bins = np.floor((fft_laenge + 1) * mel_zu_hz(mel_punkte) / abtastrate).astype(int)
    filter_bank = np.zeros((anzahl_filter, fft_laenge // 2 + 1))
    for m in range(1, anzahl_filter + 1):
        links, mitte, rechts = bins[m - 1], bins[m], bins[m + 1]
        mitte = max(mitte, links + 1)
        rechts = max(rechts, mitte + 1)
        for k in range(links, min(mitte, filter_bank.shape[1])):
            filter_bank[m - 1, k] = (k - links) / (mitte - links)
        for k in range(mitte, min(rechts, filter_bank.shape[1])):
            filter_bank[m - 1, k] = (rechts - k) / (rechts - mitte)
    return filter_bank


_filter_cache = {}


def mfe(samples16, abtastrate, frame_s=0.02, schritt_s=0.01, anzahl_filter=40):
    """Berechnet das MFE-Spektrogramm.
    Rückgabe: Matrix (Anzahl Frames x Anzahl Filter) mit Werten in dB."""
    x = als_float(samples16)
    frame = int(round(frame_s * abtastrate))
    schritt = int(round(schritt_s * abtastrate))
    fft_laenge = 1 << int(np.ceil(np.log2(frame)))               # nächste Zweierpotenz

    key = (anzahl_filter, fft_laenge, abtastrate)
    if key not in _filter_cache:
        _filter_cache[key] = mel_filterbank(anzahl_filter, fft_laenge, abtastrate)
    filter_bank = _filter_cache[key]

    # 1. In Frames zerschneiden (überlappend) und mit einem Fenster weich ausblenden
    f = frames(x, frame, schritt) * np.hamming(frame)
    # 2. Energie je Frequenz (Leistungsspektrum)
    spektrum = np.abs(np.fft.rfft(f, n=fft_laenge)) ** 2 / fft_laenge
    # 3. Zu Mel-Bändern zusammenfassen und 4. in Dezibel umrechnen
    return db(spektrum @ filter_bank.T)


def merkmale_mfe(samples16, abtastrate, p):
    """MFE: Mittelwert und Schwankung (Standardabweichung) jedes Mel-Bandes."""
    s = mfe(samples16, abtastrate, anzahl_filter=p["anzahl_filter"])
    return np.concatenate([s.mean(axis=0), s.std(axis=0)])


def namen_mfe(p):
    n = p["anzahl_filter"]
    return [f"Mel-Band {i + 1} Mittel" for i in range(n)] + [f"Mel-Band {i + 1} Schwankung" for i in range(n)]


def dct_matrix(n_ein, n_aus):
    """Kosinus-Transformation (DCT-II): beschreibt die Form einer Kurve mit wenigen Zahlen.
    Die 1. Zahl ist der Durchschnitt, die 2. die grobe Neigung, die weiteren immer feinere Wellen."""
    k = np.arange(n_aus)[:, None]
    n = np.arange(n_ein)[None, :]
    return np.cos(np.pi * k * (2 * n + 1) / (2 * n_ein)) * np.sqrt(2.0 / n_ein)


ANZAHL_MFCC = 13


def merkmale_mfcc(samples16, abtastrate, p):
    """MFCC: Für jedes Zeitstück wird die Kurve über die Mel-Bänder mit 13 Zahlen beschrieben.
    Dann Mittelwert und Schwankung jeder dieser 13 Zahlen."""
    s = mfe(samples16, abtastrate, anzahl_filter=p["anzahl_filter"])
    n = min(ANZAHL_MFCC, s.shape[1])
    c = s @ dct_matrix(s.shape[1], n).T
    return np.concatenate([c.mean(axis=0), c.std(axis=0)])


def namen_mfcc(p):
    n = min(ANZAHL_MFCC, p["anzahl_filter"])
    return [f"MFCC {i + 1} Mittel" for i in range(n)] + [f"MFCC {i + 1} Schwankung" for i in range(n)]


# ======================================================================
# Spectral (wie der Block "Spectral Analysis" bei Edge Impulse)
# ======================================================================

SPECTRAL_BAENDER = 32
SPECTRAL_SPITZEN = 3


def merkmale_spectral(samples16, abtastrate, p):
    """1. Statistik der Wellenform: Effektivwert (RMS), Schiefe, Wölbung.
    2. Energie in 32 Frequenzbändern (in dB).
    3. Die 3 stärksten Spitzen im Spektrum: Frequenz und Höhe.
       Bei einem Ventilator sind das oft Drehzahl und ihre Vielfachen."""
    x = als_float(samples16)
    x = x - x.mean()
    rms = float(np.sqrt(np.mean(x ** 2)))
    schiefe, woelbung = schiefe_woelbung(x)
    leistung, freq = leistungsspektrum(x, abtastrate)
    band = db(baender(leistung, SPECTRAL_BAENDER))
    # Spitzen: Stellen, die höher sind als beide Nachbarn
    ldb = db(leistung)
    kandidaten = np.where((ldb[1:-1] > ldb[:-2]) & (ldb[1:-1] >= ldb[2:]))[0] + 1
    beste = kandidaten[np.argsort(ldb[kandidaten])[::-1][:SPECTRAL_SPITZEN]]
    beste = np.sort(beste)
    spitzen = []
    for i in range(SPECTRAL_SPITZEN):
        if i < len(beste):
            spitzen += [freq[beste[i]] / 1000.0, ldb[beste[i]]]   # Frequenz in kHz, Höhe in dB
        else:
            spitzen += [0.0, NOISE_FLOOR_DB]
    return np.concatenate([[20 * np.log10(rms + 1e-9), schiefe, woelbung], band, spitzen])


def namen_spectral(p):
    namen = ["RMS (dB)", "Schiefe", "Wölbung"]
    namen += [f"Band {i + 1}" for i in range(SPECTRAL_BAENDER)]
    for i in range(SPECTRAL_SPITZEN):
        namen += [f"Spitze {i + 1} Frequenz (kHz)", f"Spitze {i + 1} Höhe (dB)"]
    return namen


# ======================================================================
# FFT-Spektrum roh
# ======================================================================

FFT_BAENDER = 64


def merkmale_fft(samples16, abtastrate, p):
    """Das gemittelte Frequenzspektrum in 64 gleich breiten Bändern (in dB).
    Anders als bei MFE sind hohe Töne hier genauso fein aufgelöst wie tiefe."""
    leistung, _ = leistungsspektrum(als_float(samples16), abtastrate)
    return db(baender(leistung, FFT_BAENDER))


def namen_fft(p):
    breite = p["abtastrate"] / 2 / FFT_BAENDER
    return [f"{int(i * breite)}–{int((i + 1) * breite)} Hz" for i in range(FFT_BAENDER)]


# ======================================================================
# Einfache Zeitmerkmale
# ======================================================================

def merkmale_zeit(samples16, abtastrate, p):
    """Sechs Zahlen, die man sich gut vorstellen kann:
    - Lautstärke (RMS in dB)
    - Spitzenwert (größter Ausschlag, 0..1)
    - Crest-Faktor (Spitze geteilt durch RMS: hoch bei Klopfen und Knacken)
    - Nulldurchgänge pro Sekunde (hoch = heller, zischender Klang)
    - Schiefe und Wölbung der Wellenform"""
    x = als_float(samples16)
    x = x - x.mean()
    rms = float(np.sqrt(np.mean(x ** 2))) + 1e-9
    spitze = float(np.max(np.abs(x)))
    nulldurchgaenge = float(np.mean(np.abs(np.diff(np.sign(x))) > 0) * abtastrate)
    schiefe, woelbung = schiefe_woelbung(x)
    return np.array([20 * np.log10(rms), spitze, spitze / rms, nulldurchgaenge, schiefe, woelbung])


def namen_zeit(p):
    return ["Lautstärke (dB)", "Spitzenwert", "Crest-Faktor", "Nulldurchgänge/s", "Schiefe", "Wölbung"]


# ======================================================================
# Übersicht aller Vorverarbeitungen
# ======================================================================

VORVERARBEITUNGEN = {
    "mfe": {
        "name": "MFE (Mel-Filterbank)",
        "funktion": merkmale_mfe, "namen": namen_mfe, "nutzt_filter": True,
        "erklaerung": "Lautstärke in Tonhöhen-Bändern, wie unser Ohr hört: tiefe Töne fein, hohe Töne grob. "
                      "Je Band Mittelwert und Schwankung.",
    },
    "mfcc": {
        "name": "MFCC",
        "funktion": merkmale_mfcc, "namen": namen_mfcc, "nutzt_filter": True,
        "erklaerung": "Wie MFE, aber die Kurve über alle Bänder wird mit 13 Zahlen beschrieben "
                      "(Kosinus-Transformation). Wenige Zahlen, die kaum voneinander abhängen.",
    },
    "spectral": {
        "name": "Spectral (wie Edge Impulse)",
        "funktion": merkmale_spectral, "namen": namen_spectral, "nutzt_filter": False,
        "erklaerung": "Lautstärke, Schiefe und Wölbung der Wellenform, Energie in 32 Frequenzbändern "
                      "und die 3 stärksten Töne mit Frequenz und Höhe.",
    },
    "fft": {
        "name": "FFT-Spektrum roh",
        "funktion": merkmale_fft, "namen": namen_fft, "nutzt_filter": False,
        "erklaerung": "Das Frequenzspektrum in 64 gleich breiten Bändern – ohne Gehör-Skala. "
                      "Gut zum Vergleich mit MFE.",
    },
    "zeit": {
        "name": "Einfache Zeitmerkmale",
        "funktion": merkmale_zeit, "namen": namen_zeit, "nutzt_filter": False,
        "erklaerung": "Nur 6 anschauliche Zahlen aus der Wellenform: Lautstärke, Spitzenwert, Crest-Faktor, "
                      "Nulldurchgänge, Schiefe, Wölbung.",
    },
}


def fenster_merkmale(samples16, abtastrate, p):
    """Ein Fenster -> eine Zahlenreihe. p enthält 'vorverarbeitung', 'anzahl_filter' und 'abtastrate'."""
    return VORVERARBEITUNGEN[p["vorverarbeitung"]]["funktion"](samples16, abtastrate, p)


def merkmal_namen(p):
    return VORVERARBEITUNGEN[p["vorverarbeitung"]]["namen"](p)


def in_fenster_teilen(samples16, fenster, schritt):
    """Teilt eine lange Aufnahme in (überlappende) Fenster gleicher Länge."""
    return [samples16[i:i + fenster] for i in range(0, len(samples16) - fenster + 1, schritt)]
