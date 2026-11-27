/*
  WeatherGPT — ESP32 Weather Station
  Hardware: ESP32 + BME280 + Tipping-bucket rain gauge
  Sends JSON to backend every SEND_INTERVAL_MS (default 10 minutes)

  Libraries required (install via Arduino Library Manager):
  - Adafruit BME280 Library
  - Adafruit Unified Sensor
  - ArduinoJson  (v6+)
  - HTTPClient   (bundled with ESP32 Arduino core)
*/

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BME280.h>

// ── User configuration ───────────────────────────────────────────────────────
const char* WIFI_SSID       = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";
const char* BACKEND_URL     = "http://192.168.1.5:3000/api/sensor"; // Change to your server IP
const char* DEVICE_ID       = "weather_station_01";

const float LATITUDE        = 28.6100f;  // Set your sensor's GPS coordinates
const float LONGITUDE       = 77.2300f;

const float MM_PER_TIP      = 0.2794f;  // Calibrate for your rain gauge bucket size
const int   RAIN_PIN        = 34;       // GPIO pin connected to rain gauge (INPUT_PULLUP)
const int   SEND_INTERVAL_S = 600;      // Interval between HTTP posts (seconds)
// ─────────────────────────────────────────────────────────────────────────────

Adafruit_BME280 bme;

volatile uint32_t rainTipCount = 0;  // Incremented by interrupt on every bucket tip

// Rain gauge interrupt — called on falling edge each time bucket tips
void IRAM_ATTR onRainTip() {
  static unsigned long lastTip = 0;
  unsigned long now = millis();
  if (now - lastTip > 50) {  // 50 ms debounce
    rainTipCount++;
    lastTip = now;
  }
}

// ── WiFi connection helper ───────────────────────────────────────────────────
void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.printf("Connecting to WiFi: %s", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\n✅ WiFi connected. IP: %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\n❌ WiFi connection failed. Will retry on next cycle.");
  }
}

// ── Send sensor data to backend ──────────────────────────────────────────────
void sendData(float temperature, float humidity, float pressure, float rainMM) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠  No WiFi — skipping HTTP send.");
    return;
  }

  // Build JSON payload
  StaticJsonDocument<256> doc;
  doc["device_id"]   = DEVICE_ID;
  doc["temperature"] = temperature;
  doc["humidity"]    = humidity;
  doc["pressure"]    = pressure;
  doc["rain_mm"]     = rainMM;
  doc["latitude"]    = LATITUDE;
  doc["longitude"]   = LONGITUDE;

  String payload;
  serializeJson(doc, payload);

  HTTPClient http;
  http.begin(BACKEND_URL);
  http.addHeader("Content-Type", "application/json");

  Serial.printf("📡 Sending: %s\n", payload.c_str());

  int httpCode = http.POST(payload);
  if (httpCode > 0) {
    Serial.printf("✅ HTTP %d  Response: %s\n", httpCode, http.getString().c_str());
  } else {
    Serial.printf("❌ HTTP error: %s\n", http.errorToString(httpCode).c_str());
  }
  http.end();
}

// ── Setup ────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n🌤  WeatherGPT ESP32 Station starting…");

  // BME280 init (default I2C address 0x76; some modules use 0x77)
  Wire.begin();
  if (!bme.begin(0x76)) {
    if (!bme.begin(0x77)) {
      Serial.println("❌ BME280 not found! Check wiring and I2C address.");
      while (true) delay(1000);
    }
  }
  Serial.println("✅ BME280 ready.");

  // Rain gauge pin with pullup, interrupt on falling edge
  pinMode(RAIN_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(RAIN_PIN), onRainTip, FALLING);
  Serial.println("✅ Rain gauge interrupt attached.");

  connectWiFi();
}

// ── Main loop ────────────────────────────────────────────────────────────────
void loop() {
  connectWiFi();  // Reconnect if WiFi dropped

  // Read BME280
  float temperature = bme.readTemperature();         // °C
  float humidity    = bme.readHumidity();            // %
  float pressure    = bme.readPressure() / 100.0F;   // hPa

  // Calculate rainfall; reset counter after reading
  noInterrupts();
  uint32_t tips = rainTipCount;
  rainTipCount  = 0;
  interrupts();
  float rainMM = tips * MM_PER_TIP;

  Serial.printf("\n📊 Temp: %.1f°C  Hum: %.1f%%  Press: %.1f hPa  Rain: %.2f mm\n",
                temperature, humidity, pressure, rainMM);

  sendData(temperature, humidity, pressure, rainMM);

  // Deep-sleep alternative: replace delay with esp_deep_sleep if power saving is needed
  Serial.printf("⏳ Next reading in %d seconds…\n", SEND_INTERVAL_S);
  delay((unsigned long)SEND_INTERVAL_S * 1000);
}
