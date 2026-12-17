# Ein Anomaliemodell = Vorverarbeitung (merkmale.py) + Verfahren (verfahren.py)
#
# Ablauf beim Training:
# 1. Merkmale aller Fenster des Normalbetriebs berechnen.
# 2. Merkmale vergleichbar machen: jede Achse auf Mittelwert 0 und Streuung 1 (StandardScaler).
# 3. Das Verfahren lernen lassen.
# 4. Den Score für alle Verfahren gleich einstellen:
#      Score 0   = typisch wie der Normalbetrieb im Training (Median)
#      Score 1   = so ungewöhnlich wie das seltenste 1 % der Trainingsdaten
#      Score > 1 = ungewöhnlicher als fast alles, was das Modell als "normal" kennt
# 5. Für das Bild: PCA auf 2 Achsen ("Schatten" der vielen Merkmale)
#    und eine Score-Landkarte.
#
# Score-Landkarte: Dasselbe Verfahren wird zusätzlich auf den 2 Bildachsen trainiert.
# Für jeden Punkt des Bildes wird dann der Score berechnet und eingefärbt.
# So sieht man, wo das Verfahren "normal" sagt und wo "auffällig".

import time

import joblib
import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

import merkmale
import verfahren as verfahren_modul

MAX_PUNKTE = 300            # so viele Punkte je Gruppe werden höchstens gezeichnet
LANDKARTE_NX, LANDKARTE_NY = 56, 42


def normierung(roh):
    """Median und 99-%-Wert der Rohwerte: daraus wird der Score 0..1..."""
    m = float(np.median(roh))
    q = float(np.percentile(roh, 99))
    if q - m < 1e-9:
        q = m + max(abs(m), 1.0)
    return m, q


class Anomaliemodell:
    def __init__(self, params):
        # params: vorverarbeitung, verfahren, verfahren_param, abtastrate,
        #         fenster_ms, schritt_ms, anzahl_filter
        self.params = dict(params)
        self.skalierer = None
        self.verfahren = None
        self.median = 0.0
        self.p99 = 1.0
        self.pca = None
        self.bild = None
        self.info = {}

    # --- Hilfswerte -------------------------------------------------------------
    @property
    def id(self):
        return f"{self.params['vorverarbeitung']}_{self.params['verfahren']}"

    @property
    def abtastrate(self):
        return int(self.params["abtastrate"])

    @property
    def fenster(self):
        """Fensterlänge in Messwerten (Samples)."""
        return int(self.abtastrate * self.params["fenster_ms"] / 1000)

    @property
    def schritt(self):
        return int(self.abtastrate * self.params["schritt_ms"] / 1000)

    @property
    def art(self):
        return self.params["verfahren"]

    # --- Merkmale ----------------------------------------------------------------
    def merkmale_aus_aufnahme(self, samples16):
        """Alle Fenster einer Aufnahme -> Matrix (Fenster x Merkmale)."""
        stuecke = merkmale.in_fenster_teilen(samples16, self.fenster, self.schritt)
        return np.array([merkmale.fenster_merkmale(s, self.abtastrate, self.params) for s in stuecke])

    # --- Training ------------------------------------------------------------------
    def trainieren(self, X):
        """X: Merkmale aller Fenster aus dem Normalbetrieb."""
        start = time.time()
        if len(X) < 10:
            raise ValueError(f"Zu wenige Daten: nur {len(X)} Fenster. Nimm mehr Normalbetrieb auf.")

        # 1. Merkmale vergleichbar machen
        self.skalierer = StandardScaler().fit(X)
        Xs = self.skalierer.transform(X)

        # 2. Verfahren lernen lassen
        self.verfahren = verfahren_modul.erzeuge(self.art, self.params["verfahren_param"])
        self.verfahren.lernen(Xs)

        # 3. Score einstellen (beim Training ohne "sich selbst" als Nachbarn, siehe k-NN)
        roh = (self.verfahren.roh_training(Xs) if hasattr(self.verfahren, "roh_training")
               else self.verfahren.roh(Xs))
        self.median, self.p99 = normierung(roh)
        dauer = time.time() - start

        # 4. Bild vorbereiten
        self._bild_vorbereiten(Xs)
        self.info = {
            "fenster_anzahl": int(len(X)),
            "merkmale_anzahl": int(X.shape[1]),
            "dauer_s": round(dauer, 2),
            "zeit": time.strftime("%d.%m.%Y %H:%M"),
        }

    # --- Bewerten -------------------------------------------------------------------
    def scores(self, X):
        """Anomalie-Scores für mehrere Fenster (nie kleiner als 0)."""
        roh = self.verfahren.roh(self.skalierer.transform(np.atleast_2d(X)))
        return np.maximum(0.0, (roh - self.median) / (self.p99 - self.median))

    def erklaere_fenster(self, samples16):
        """Ein Fenster bewerten und erklären: Score, Punkt im Bild und was das Verfahren 'sieht'."""
        x = merkmale.fenster_merkmale(samples16, self.abtastrate, self.params)
        xs = self.skalierer.transform([x])
        punkt = self.pca.transform(xs)[0]
        e = self.verfahren.erklaere(xs[0])
        if e["art"] == "knn":
            # Nachbarn als Punkte im Bild, damit man Linien zu ihnen zeichnen kann
            e["nachbarn_2d"] = np.round(self.train_2d[e.pop("nachbarn")], 3).tolist()
        if e["art"] == "iforest":
            e.update(self._schnitte_2d(punkt))
        e["score"] = float(np.maximum(0.0, (self.verfahren.roh(xs)[0] - self.median) / (self.p99 - self.median)))
        e["punkt"] = [round(float(v), 3) for v in punkt]
        return e

    # --- Bild -----------------------------------------------------------------------
    def _auswahl(self, punkte):
        """Zu viele Punkte machen das Bild unübersichtlich: gleichmäßig ausdünnen."""
        if len(punkte) > MAX_PUNKTE:
            punkte = punkte[np.linspace(0, len(punkte) - 1, MAX_PUNKTE).astype(int)]
        return np.round(punkte, 3).tolist()

    def punkte_2d(self, X):
        """Merkmale (unskaliert) -> Punkte im 2D-Bild."""
        return self._auswahl(self.pca.transform(self.skalierer.transform(np.atleast_2d(X))))

    def _bild_vorbereiten(self, Xs):
        # PCA: die 2 Richtungen mit der größten Streuung
        self.pca = PCA(n_components=2, random_state=0).fit(Xs)
        T = self.pca.transform(Xs)
        self.train_2d = T

        # Dasselbe Verfahren auf den 2 Bildachsen lernen -> Score-Landkarte
        self.verfahren_2d = verfahren_modul.erzeuge(self.art, self.params["verfahren_param"], fuer_2d=True)
        self.verfahren_2d.lernen(T)
        roh2 = (self.verfahren_2d.roh_training(T) if hasattr(self.verfahren_2d, "roh_training")
                else self.verfahren_2d.roh(T))
        m2, q2 = normierung(roh2)
        spanne = np.ptp(T, axis=0) + 1e-6
        x0, y0 = T.min(axis=0) - 0.6 * spanne
        x1, y1 = T.max(axis=0) + 0.6 * spanne
        gx, gy = np.meshgrid(np.linspace(x0, x1, LANDKARTE_NX), np.linspace(y0, y1, LANDKARTE_NY))
        gitter = np.column_stack([gx.ravel(), gy.ravel()])
        werte = np.clip((self.verfahren_2d.roh(gitter) - m2) / (q2 - m2), 0, 3)
        self.grenzen_2d = (float(x0), float(x1), float(y0), float(y1))

        self.bild = {
            "art": self.art,
            "training": self._auswahl(T),
            "erklaert": round(float(self.pca.explained_variance_ratio_.sum()) * 100, 1),
            "dimensionen": int(Xs.shape[1]),
            "gruppen": [],
            "landkarte": {"x0": float(x0), "x1": float(x1), "y0": float(y0), "y1": float(y1),
                          "nx": LANDKARTE_NX, "ny": LANDKARTE_NY,
                          "werte": np.round(werte, 2).tolist()},
            "merkmal_namen": merkmale.merkmal_namen(self.params),
        }
        v = self.verfahren
        if self.art == "gmm":
            self.bild["ellipsen"] = self._ellipsen()
            d = v.mahalanobis(Xs).min(axis=1)
            self.bild["d_median"] = round(float(np.median(d)), 2)
            self.bild["d_p99"] = round(float(np.percentile(d, 99)), 2)
        if self.art == "kmeans":
            self.bild["zentren"] = np.round(self.pca.transform(v.km.cluster_centers_), 3).tolist()
            gruppen = v.gruppe(Xs)
            idx = (np.linspace(0, len(T) - 1, MAX_PUNKTE).astype(int) if len(T) > MAX_PUNKTE
                   else np.arange(len(T)))
            self.bild["training_gruppe"] = gruppen[idx].tolist()
        if self.art == "knn":
            self.bild["k"] = int(v.k)
        if self.art == "iforest":
            self.bild["tiefe_training"] = round(v.tiefe_training, 2)
        if self.art == "ocsvm":
            # Stützvektoren: die Randpunkte, die die Grenze festlegen
            self.bild["stuetzvektoren"] = self._auswahl(self.pca.transform(v.svm.support_vectors_))

    def _ellipsen(self):
        """GMM: die Glocken als Ellipsen im 2D-Bild (Mahalanobis-Abstand 1 im Schatten)."""
        W = self.pca.components_
        g = self.verfahren.gmm
        out = []
        for k in range(g.n_components):
            mitte2 = (g.means_[k] - self.pca.mean_) @ W.T
            kov2 = (W * g.covariances_[k]) @ W.T
            werte, vektoren = np.linalg.eigh(kov2)
            out.append({
                "x": float(mitte2[0]), "y": float(mitte2[1]),
                "a": float(np.sqrt(max(werte[1], 1e-9))), "b": float(np.sqrt(max(werte[0], 1e-9))),
                "winkel": float(np.arctan2(vektoren[1, 1], vektoren[0, 1])),
                "gewicht": round(float(g.weights_[k]), 3),
            })
        return out

    def _schnitte_2d(self, punkt):
        """Isolation Forest: Ein Baum des 2D-Waldes schneidet so lange, bis der Punkt allein ist.
        Rückgabe: die Schnittlinien (im Bild) und die Anzahl der Schnitte."""
        baum = self.verfahren_2d.iso.estimators_[0]
        achsen = self.verfahren_2d.iso.estimators_features_[0]
        t = baum.tree_
        x0, x1, y0, y1 = self.grenzen_2d
        kasten = [min(x0, punkt[0]), max(x1, punkt[0]), min(y0, punkt[1]), max(y1, punkt[1])]
        linien, knoten = [], 0
        while t.children_left[knoten] != -1:
            achse = achsen[t.feature[knoten]]
            s = float(t.threshold[knoten])
            if achse == 0:
                linien.append([[s, kasten[2]], [s, kasten[3]]])
                if punkt[0] <= s:
                    kasten[1], knoten = s, t.children_left[knoten]
                else:
                    kasten[0], knoten = s, t.children_right[knoten]
            else:
                linien.append([[kasten[0], s], [kasten[1], s]])
                if punkt[1] <= s:
                    kasten[3], knoten = s, t.children_left[knoten]
                else:
                    kasten[2], knoten = s, t.children_right[knoten]
        return {"schnitte": [[[round(a, 3), round(b, 3)] for a, b in l] for l in linien],
                "kasten": [round(v, 3) for v in kasten]}

    # --- Speichern / Laden ------------------------------------------------------------
    def speichern(self, pfad):
        joblib.dump(self.__dict__, pfad)

    @classmethod
    def laden(cls, pfad):
        daten = joblib.load(pfad)
        if "verfahren" not in daten.get("params", {}):
            raise ValueError("Modell aus einer älteren Version")
        m = cls(daten["params"])
        m.__dict__.update(daten)
        return m
