# Verfahren zur Anomalieerkennung
#
# Alle Verfahren lernen NUR den Normalbetrieb. Jedes Verfahren hat drei Aufgaben:
#   lernen(X)      aus den Merkmalen des Normalbetriebs lernen
#   roh(X)         für neue Fenster eine "Ungewöhnlichkeit" berechnen (groß = ungewöhnlich)
#   erklaere(x)    für ein einzelnes Fenster zeigen, WARUM es so bewertet wird
#
# Die Rohwerte haben je Verfahren ganz andere Größen. modell.py rechnet sie darum
# für alle Verfahren gleich in den Anomalie-Score um (0 = typisch, 1 = seltenstes 1 %).
#
# X sind immer "skalierte" Merkmale: jede Achse hat Mittelwert 0 und Streuung 1.

import warnings

import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from sklearn.exceptions import ConvergenceWarning
from sklearn.mixture import GaussianMixture
from sklearn.neighbors import NearestNeighbors
from sklearn.neural_network import MLPRegressor
from sklearn.svm import OneClassSVM


# ----------------------------------------------------------------------
# GMM: Gaußsches Mischmodell
# ----------------------------------------------------------------------
class GMMVerfahren:
    """Einige Glockenkurven beschreiben, wo die Normaldaten liegen.
    Ungewöhnlich = passt schlecht zu allen Glocken (geringe Wahrscheinlichkeit)."""

    def __init__(self, k):
        self.k = k

    def lernen(self, X):
        k = min(self.k, max(1, len(X) // 5))
        # "diag" = jede Glocke hat eigene Breiten je Achse; reg_covar verhindert zu schmale Glocken
        self.gmm = GaussianMixture(n_components=k, covariance_type="diag",
                                   reg_covar=1e-2, random_state=0, max_iter=200).fit(X)

    def roh(self, X):
        return -self.gmm.score_samples(X)

    def mahalanobis(self, X):
        """Abstand zu jeder Glocke in 'Glockenbreiten': Wurzel aus Summe ((x - Mitte) / Breite)^2."""
        diff = np.atleast_2d(X)[:, None, :] - self.gmm.means_[None, :, :]
        return np.sqrt((diff ** 2 / self.gmm.covariances_[None, :, :]).sum(axis=2))

    def erklaere(self, x):
        d = self.mahalanobis(x[None])[0]
        return {"art": "gmm", "abstaende": [round(float(v), 2) for v in d], "naechste": int(np.argmin(d))}


# ----------------------------------------------------------------------
# K-Means: Gruppen (Cluster) mit Mittelpunkt und Radius
# ----------------------------------------------------------------------
class KMeansVerfahren:
    """Teilt die Normaldaten in k Gruppen. Jede Gruppe hat eine Mitte und einen Radius
    (so weit sind 95 % ihrer Punkte höchstens entfernt).
    Ungewöhnlich = weit weg von der nächsten Mitte, gemessen in Radien."""

    def __init__(self, k):
        self.k = k

    def lernen(self, X):
        k = min(self.k, len(X))
        self.km = KMeans(n_clusters=k, n_init=10, random_state=0).fit(X)
        d = self.km.transform(X)                   # Abstand jedes Punktes zu jeder Mitte
        self.radius = np.array([
            max(np.percentile(d[self.km.labels_ == c, c], 95), 1e-6) if np.any(self.km.labels_ == c) else 1.0
            for c in range(k)])

    def relativ(self, X):
        """Abstand zu jeder Mitte geteilt durch den Radius der Gruppe."""
        return self.km.transform(np.atleast_2d(X)) / self.radius[None, :]

    def roh(self, X):
        return self.relativ(X).min(axis=1)

    def gruppe(self, X):
        return self.relativ(X).argmin(axis=1)

    def erklaere(self, x):
        d = self.relativ(x)[0]
        return {"art": "kmeans", "abstaende": [round(float(v), 2) for v in d], "naechste": int(np.argmin(d))}


# ----------------------------------------------------------------------
# k-NN: die k nächsten Nachbarn
# ----------------------------------------------------------------------
class KNNVerfahren:
    """Merkt sich alle Trainingsfenster. Für ein neues Fenster: Wie weit sind die k
    ähnlichsten Trainingsfenster entfernt? "Habe ich so etwas schon einmal gehört?"""

    def __init__(self, k):
        self.k = k

    def lernen(self, X):
        self.k = min(self.k, len(X) - 1)
        self.nn = NearestNeighbors(n_neighbors=self.k + 1).fit(X)

    def roh(self, X):
        d, _ = self.nn.kneighbors(np.atleast_2d(X), n_neighbors=self.k)
        return d.mean(axis=1)

    def roh_training(self, X):
        # Beim Training ist jeder Punkt sein eigener nächster Nachbar (Abstand 0): den überspringen
        d, _ = self.nn.kneighbors(X, n_neighbors=self.k + 1)
        return d[:, 1:].mean(axis=1)

    def erklaere(self, x):
        d, idx = self.nn.kneighbors(x[None], n_neighbors=self.k)
        return {"art": "knn", "distanzen": [round(float(v), 2) for v in d[0]], "nachbarn": idx[0].tolist()}


# ----------------------------------------------------------------------
# Isolation Forest: Ausreißer lassen sich schnell abtrennen
# ----------------------------------------------------------------------
class IsolationForestVerfahren:
    """Viele Zufallsbäume schneiden die Daten immer wieder an zufälligen Stellen durch.
    Ein Ausreißer liegt allein und ist schon nach wenigen Schnitten isoliert.
    Ein normaler Punkt liegt in der Menge und braucht viele Schnitte."""

    def __init__(self, k):
        self.k = k   # Anzahl der Bäume

    def lernen(self, X):
        self.iso = IsolationForest(n_estimators=self.k, random_state=0).fit(X)
        self.tiefe_training = float(np.mean(self.tiefe(X)))

    def roh(self, X):
        return -self.iso.score_samples(np.atleast_2d(X))

    def tiefe(self, X):
        """Wie viele Schnitte braucht ein Baum im Mittel, bis der Punkt allein ist?"""
        X = np.atleast_2d(X)
        tiefen = []
        for baum, achsen in zip(self.iso.estimators_, self.iso.estimators_features_):
            tiefen.append(np.asarray(baum.decision_path(X[:, achsen]).sum(axis=1)).ravel() - 1)
        return np.mean(tiefen, axis=0)

    def erklaere(self, x):
        return {"art": "iforest", "tiefe": round(float(self.tiefe(x)[0]), 2),
                "tiefe_training": round(self.tiefe_training, 2)}


# ----------------------------------------------------------------------
# One-Class-SVM: eine Grenze um die Normaldaten
# ----------------------------------------------------------------------
class OCSVMVerfahren:
    """Zieht eine (gebogene) Grenze eng um die Normaldaten. Innen = normal, außen = auffällig.
    Die Grenze wird von wenigen Trainingspunkten am Rand festgelegt, den Stützvektoren.
    Der Parameter sagt, wie viel Prozent der Trainingsdaten außerhalb liegen dürfen."""

    def __init__(self, k):
        self.k = k   # erlaubter Anteil außerhalb in Prozent

    def lernen(self, X):
        self.svm = OneClassSVM(kernel="rbf", gamma="scale", nu=self.k / 100.0).fit(X)

    def roh(self, X):
        # decision_function: positiv = innerhalb der Grenze, negativ = außerhalb
        return -self.svm.decision_function(np.atleast_2d(X))

    def erklaere(self, x):
        return {"art": "ocsvm", "grenzabstand": round(float(self.svm.decision_function(x[None])[0]), 3),
                "stuetzvektoren": int(len(self.svm.support_))}


# ----------------------------------------------------------------------
# Rekonstruktion: Autoencoder und PCA
# ----------------------------------------------------------------------
class RekonstruktionsVerfahren:
    """Gemeinsame Idee: Die Merkmale werden durch einen Engpass gepresst und wieder entpackt.
    Das Verfahren lernt nur, Normales gut wiederherzustellen.
    Ungewöhnlich = die Rekonstruktion weicht stark vom Original ab (großer Fehler)."""

    def rekonstruktion(self, X):
        raise NotImplementedError

    def roh(self, X):
        X = np.atleast_2d(X)
        return np.mean((X - self.rekonstruktion(X)) ** 2, axis=1)

    def erklaere(self, x):
        r = self.rekonstruktion(x[None])[0]
        return {"art": "rekonstruktion", "original": np.round(x, 2).tolist(),
                "rekonstruktion": np.round(r, 2).tolist()}


class AutoencoderVerfahren(RekonstruktionsVerfahren):
    """Ein kleines neuronales Netz: Eingang -> breite Schicht -> ENGPASS (k Neuronen)
    -> breite Schicht -> Ausgang. Es soll am Ausgang wieder den Eingang liefern."""

    def __init__(self, k):
        self.k = k   # Neuronen im Engpass

    def lernen(self, X):
        breit = int(min(64, max(2 * self.k, X.shape[1])))
        self.netz = MLPRegressor(hidden_layer_sizes=(breit, self.k, breit), activation="tanh",
                                 alpha=1e-3, learning_rate_init=1e-3, max_iter=500, random_state=0)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", ConvergenceWarning)
            self.netz.fit(X, X)

    def rekonstruktion(self, X):
        return self.netz.predict(np.atleast_2d(X))


class PCARekonstruktion(RekonstruktionsVerfahren):
    """Die lineare Variante: nur die k wichtigsten Richtungen (Hauptkomponenten) behalten
    und daraus das Original zurückrechnen. Was in anderen Richtungen liegt, geht verloren."""

    def __init__(self, k):
        self.k = k   # Anzahl der behaltenen Richtungen

    def lernen(self, X):
        k = max(1, min(self.k, X.shape[1] - 1, len(X) - 1))
        self.pca = PCA(n_components=k, random_state=0).fit(X)

    def rekonstruktion(self, X):
        return self.pca.inverse_transform(self.pca.transform(np.atleast_2d(X)))


# ----------------------------------------------------------------------
# Übersicht aller Verfahren
# ----------------------------------------------------------------------
VERFAHREN = {
    "gmm": {
        "name": "GMM (Glockenkurven)", "klasse": GMMVerfahren,
        "param": "Glockenkurven (Komponenten)", "standard": 3, "min": 1, "max": 20, "param_2d": None,
        "erklaerung": "Einige Glockenkurven beschreiben den Normalbetrieb. Gemessen wird, wie gut ein Geräusch "
                      "zu ihnen passt – mit dem Mahalanobis-Abstand in „Glockenbreiten“.",
    },
    "kmeans": {
        "name": "K-Means (Gruppen)", "klasse": KMeansVerfahren,
        "param": "Gruppen (Cluster)", "standard": 3, "min": 1, "max": 20, "param_2d": None,
        "erklaerung": "Der Normalbetrieb wird in Gruppen geteilt. Jede Gruppe hat eine Mitte und einen Radius. "
                      "Gemessen wird der Abstand zur nächsten Mitte in Radien – wie bei Edge Impulse.",
    },
    "knn": {
        "name": "Nächste Nachbarn (k-NN)", "klasse": KNNVerfahren,
        "param": "Nachbarn (k)", "standard": 5, "min": 1, "max": 50, "param_2d": None,
        "erklaerung": "Das Verfahren merkt sich alle Trainingsfenster. Gemessen wird der mittlere Abstand zu den "
                      "k ähnlichsten: „Habe ich so etwas schon einmal gehört?“",
    },
    "iforest": {
        "name": "Isolation Forest", "klasse": IsolationForestVerfahren,
        "param": "Bäume", "standard": 100, "min": 10, "max": 500, "param_2d": None,
        "erklaerung": "Zufallsbäume schneiden die Daten immer wieder durch. Ein Ausreißer ist schon nach wenigen "
                      "Schnitten allein. Wenige Schnitte = auffällig.",
    },
    "ocsvm": {
        "name": "One-Class-SVM (Grenze)", "klasse": OCSVMVerfahren,
        "param": "Erlaubt außerhalb (%)", "standard": 5, "min": 1, "max": 50, "param_2d": None,
        "erklaerung": "Eine gebogene Grenze wird eng um den Normalbetrieb gezogen. Innen = normal, außen = auffällig. "
                      "Festgelegt wird sie von wenigen Randpunkten, den Stützvektoren.",
    },
    "autoencoder": {
        "name": "Autoencoder (neuronales Netz)", "klasse": AutoencoderVerfahren,
        "param": "Neuronen im Engpass", "standard": 8, "min": 1, "max": 64, "param_2d": 1,
        "erklaerung": "Ein neuronales Netz presst die Merkmale durch einen Engpass und entpackt sie wieder. "
                      "Normales kann es gut wiederherstellen, Ungewöhnliches nicht. Gemessen wird der Fehler.",
    },
    "pca": {
        "name": "PCA-Rekonstruktion", "klasse": PCARekonstruktion,
        "param": "Behaltene Richtungen", "standard": 5, "min": 1, "max": 50, "param_2d": 1,
        "erklaerung": "Wie der Autoencoder, aber linear: Nur die wichtigsten Richtungen werden behalten. "
                      "Was in anderen Richtungen abweicht, fällt als Fehler auf.",
    },
}


def erzeuge(verfahren, param, fuer_2d=False):
    """Erzeugt ein Verfahren. Für das 2D-Bild brauchen Rekonstruktions-Verfahren einen
    Engpass von 1 (sonst würden sie 2 Achsen einfach perfekt kopieren)."""
    info = VERFAHREN[verfahren]
    if fuer_2d and info["param_2d"] is not None:
        param = info["param_2d"]
    return info["klasse"](int(param))
