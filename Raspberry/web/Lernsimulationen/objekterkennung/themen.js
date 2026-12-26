// =============================================================================
//  themen.js – die elf Themen in der roten Leiste
// =============================================================================
//  Ein Thema lässt sich im Link wählen, zum Beispiel index.html#yolo
// =============================================================================
const LEISTEN_TITEL = "Thema";

const SZENARIEN = {
  aufgabe: {
    name: "Was und wo?",
    untertitel: "Ein Bild, vier Fragen: benennen, zählen, einrahmen oder genau umreißen",
  },
  ueberblick: {
    name: "Überblick",
    untertitel: "Das große Ganze: wo Faltung, ReLU und Pooling im Netz sitzen und wofür man sie braucht",
  },
  faltung: {
    name: "Faltung",
    untertitel: "Ein Filterkern wandert über das Bild der Datenkrake und sucht ein Muster",
  },
  maxpooling: {
    name: "Max-Pooling",
    untertitel: "Von jedem Quadrat bleibt nur der hellste Pixel. Das Bild wird kleiner, das Wichtige bleibt",
  },
  relu: {
    name: "ReLU",
    untertitel: "Ein Kantenfilter liefert auch Minuszahlen. Die fliegen raus, bevor das Pooling kommt",
  },
  schichten: {
    name: "CNN",
    untertitel: "Ein echtes kleines Netz bei der Arbeit. Jede Schicht baut auf der vorigen auf",
  },
  lernen: {
    name: "Training",
    untertitel: "Training und Inferenz: Erst lernt das Netz aus vielen Bildern, danach wendet es das Gelernte nur noch an",
  },
  netze: {
    name: "Bekannte Netze",
    untertitel: "Vom Ziffernleser zum sparsamen MobileNet: Was war jeweils die neue Idee?",
  },
  fomo: {
    name: "FOMO",
    untertitel: "Das Bild wird zum Raster. Jedes Feld sagt, was in ihm steckt",
  },
  yolo: {
    name: "YOLO",
    untertitel: "Jedes Feld schlägt einen Rahmen vor. Doppelte Rahmen fliegen raus",
  },
  treffer: {
    name: "Wie gut?",
    untertitel: "Rahmen vergleichen, Fehlalarme zählen und prüfen, ob es an der Anlage schnell genug ist",
  },
};

let SZ = SZENARIEN.aufgabe;
