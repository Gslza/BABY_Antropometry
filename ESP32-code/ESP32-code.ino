#include <Arduino.h>

void setup() {
  Serial.begin(115200);
  randomSeed(analogRead(0));
  
}

void loop() {
  float beratKg = random(250, 600) / 100.0;
  float panjangCm = random(450, 650) / 10.0;

  String httpRequestData = "berat_kg=" + String(beratKg, 2) +
                           "&panjang_cm=" + String(panjangCm, 1);

                           Serial.println("\n[ESP32] Membaca Sensor...");
  Serial.print("Payload Data : "); Serial.println(httpRequestData);
  Serial.print("Data Mentah  : Berat = "); Serial.print(beratKg, 2); 
  Serial.print(" kg | Panjang = "); Serial.print(panjangCm, 1); Serial.println(" cm");

  delay(3000);
}