// =============================================================================
//  themen.js – die sieben Themen in der roten Leiste
// =============================================================================
const LEISTEN_TITEL = "Thema";

const SZENARIEN = {
  abtasten: {
    name: "Abtasten",
    untertitel: "Aus Schall werden Zahlen. Wer zu selten misst, hört einen Ton, den es gar nicht gibt",
  },
  fenster: {
    name: "Fenster",
    untertitel: "Ein Geräusch ändert sich ständig. Deshalb wird es in kurze, überlappende Stücke geschnitten",
  },
  fourier: {
    name: "FFT",
    untertitel: "Welche Töne stecken im Gemisch? Ein Testton nach dem anderen gibt die Antwort",
  },
  mel: {
    name: "Mel-Bänder",
    untertitel: "Viele schmale Filter für tiefe Töne, wenige breite für hohe, so ähnlich wie im Ohr",
  },
  mfcc: {
    name: "MFCC",
    untertitel: "Die Form der Mel-Kurve in 13 Zahlen, zusammengesetzt aus Wellenmustern",
  },
  zeit: {
    name: "Zeitmerkmale",
    untertitel: "Sechs Zahlen direkt aus der Wellenform, ganz ohne FFT",
  },
  vergleich: {
    name: "Vergleichbar machen",
    untertitel: "Dezibel, Hertz und Prozent auf eine gemeinsame Skala bringen. Erst dann kann ein Verfahren damit lernen",
  },
};

let SZ = SZENARIEN.abtasten;
