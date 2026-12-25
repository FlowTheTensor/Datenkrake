// =============================================================================
//  themen.js – die sieben Themen in der roten Leiste
// =============================================================================
const LEISTEN_TITEL = "Thema";

const SZENARIEN = {
  ueberblick: {
    name: "Überblick",
    untertitel: "Sieben Verfahren hören denselben Motor. Nicht jedes findet jeden Fehler",
  },
  knn: {
    name: "k-NN",
    untertitel: "Habe ich so etwas schon einmal gehört? Gemessen wird der Abstand zu den ähnlichsten Aufnahmen",
  },
  gmm: {
    name: "GMM",
    untertitel: "Glockenkurven beschreiben, wo der Normalbetrieb liegt. Weit weg von allen Glocken heißt auffällig",
  },
  wald: {
    name: "Isolation Forest",
    untertitel: "Zufällige Schnitte trennen die Daten. Ein Ausreißer ist schon nach wenigen Schnitten allein",
  },
  grenze: {
    name: "One-Class-SVM",
    untertitel: "Eine gebogene Grenze liegt eng um den Normalbetrieb. Draußen heißt auffällig",
  },
  auto: {
    name: "Autoencoder",
    untertitel: "Ein neuronales Netz presst das Geräusch durch einen Engpass. Unbekanntes kann es nicht wiederherstellen",
  },
  schwelle: {
    name: "Score und Schwelle",
    untertitel: "Wann wird Alarm gegeben? Schwelle und Glättung entscheiden zwischen Fehlalarm und zu spät",
  },
};

let SZ = SZENARIEN.ueberblick;
