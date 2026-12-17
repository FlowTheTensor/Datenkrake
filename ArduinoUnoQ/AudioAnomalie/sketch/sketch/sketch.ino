// KI-Datensammler Audio – LED-Matrix
// Python schickt über die Bridge den Zustand:
//   0 = nichts anzeigen (Modus Aufnehmen)
//   1 = Haken  (Geräusch ist normal)
//   2 = Kreuz  (Geräusch ist auffällig)

#include <Arduino_LED_Matrix.h>
#include <Arduino_RouterBridge.h>

Arduino_LED_Matrix matrix;

const int ZEILEN = 8;
const int SPALTEN = 13;

uint8_t haken[ZEILEN * SPALTEN];
uint8_t kreuz[ZEILEN * SPALTEN];
uint8_t leer[ZEILEN * SPALTEN];

// Ein Pixel einschalten (Helligkeit 7 = ganz hell)
void setzePixel(uint8_t *bild, int zeile, int spalte) {
  bild[zeile * SPALTEN + spalte] = 7;
}

// Die beiden Bilder aus Punkten zusammensetzen
void baueBilder() {
  memset(haken, 0, sizeof(haken));
  memset(kreuz, 0, sizeof(kreuz));
  memset(leer, 0, sizeof(leer));

  // Haken: kurzer Strich nach unten rechts, langer Strich nach oben rechts (2 Pixel dick)
  const int hakenPunkte[][2] = {
    {0, 10}, {0, 11},
    {1, 9},  {1, 10},
    {2, 8},  {2, 9},
    {3, 1},  {3, 2},  {3, 7}, {3, 8},
    {4, 2},  {4, 3},  {4, 6}, {4, 7},
    {5, 3},  {5, 4},  {5, 5}, {5, 6},
    {6, 4},  {6, 5},
  };
  for (auto &p : hakenPunkte) setzePixel(haken, p[0], p[1]);

  // Kreuz: zwei Diagonalen in der Mitte der Matrix
  for (int i = 0; i < ZEILEN; i++) {
    setzePixel(kreuz, i, 3 + i);
    setzePixel(kreuz, i, 10 - i);
  }
}

// Wird von Python aufgerufen
void zeigeStatus(int status) {
  if (status == 1) {
    matrix.draw(haken);
  } else if (status == 2) {
    matrix.draw(kreuz);
  } else {
    matrix.draw(leer);
  }
}

void setup() {
  baueBilder();
  matrix.begin();
  matrix.clear();

  Bridge.begin();
  Bridge.provide("zeige_status", zeigeStatus);
}

void loop() {}
