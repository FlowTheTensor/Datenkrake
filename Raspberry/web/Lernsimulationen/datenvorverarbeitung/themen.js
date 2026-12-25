// =============================================================================
//  themen.js – je sieben Themen für Audio und Video in der roten Leiste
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
  pixel: {
    name: "Pixel",
    untertitel: "Für den Rechner ist ein Bild eine Tabelle aus Zahlen, drei für jeden Bildpunkt",
  },
  helligkeit: {
    name: "Helligkeit",
    untertitel: "Zu dunkel oder zu hell? Das Histogramm zeigt es, Strecken gleicht es aus",
  },
  kernel: {
    name: "Kernel",
    untertitel: "Neun Zahlen wandern über das Bild und machen es weich, scharf oder finden Kanten",
  },
  filter: {
    name: "Filter",
    untertitel: "Rauschen und Störpixel entfernen, ohne die Kanten zu verlieren",
  },
  groesse: {
    name: "Bildgröße",
    untertitel: "Das Netz will immer dieselbe Größe. Verzerren, abschneiden oder Rand auffüllen?",
  },
  varianten: {
    name: "Varianten",
    untertitel: "Aus einem Trainingsbild viele machen: drehen, zoomen, spiegeln, heller und dunkler",
  },
  eingabe: {
    name: "Eingabe ins Netz",
    untertitel: "Teilen, umsortieren, verpacken. Danach bleiben nur Zahlen, kein Bild",
  },
};

// Audio und Video lassen sich im Link wählen: index.html#audio oder index.html#video,
// ein einzelnes Thema mit index.html#video-kernel
const SPUREN = {
  audio: { name: "🔊 Audio", themen: ["abtasten", "fenster", "fourier", "mel", "mfcc", "zeit", "vergleich"] },
  video: { name: "🎥 Video", themen: ["pixel", "helligkeit", "kernel", "filter", "groesse", "varianten", "eingabe"] },
};

let SZ = SZENARIEN.abtasten;
