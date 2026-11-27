import { Router } from "express";
import { supabase } from "../utils/supabase.js";

const router = Router();

// In-memory cache of latest reading (fallback when Supabase is not configured)
let latestReading = null;

// ── POST /api/sensor ─────────────────────────────────────────────────────────
// ESP32 posts its readings here every 10 minutes
router.post("/sensor", async (req, res) => {
  const { device_id, temperature, humidity, pressure, rain_mm, latitude, longitude } = req.body;

  if (temperature === undefined || humidity === undefined) {
    return res.status(400).json({ error: "temperature and humidity are required" });
  }

  const reading = {
    device_id: device_id || "weather_station_01",
    temperature: parseFloat(temperature),
    humidity: parseFloat(humidity),
    pressure: pressure !== undefined ? parseFloat(pressure) : null,
    rain_mm: rain_mm !== undefined ? parseFloat(rain_mm) : 0,
    latitude: latitude !== undefined ? parseFloat(latitude) : null,
    longitude: longitude !== undefined ? parseFloat(longitude) : null,
  };

  latestReading = { ...reading, created_at: new Date().toISOString() };

  if (supabase) {
    const { error } = await supabase.from("sensor_readings").insert(reading);
    if (error) {
      console.error("Supabase insert error:", error.message);
      return res.status(500).json({ error: error.message });
    }
  }

  res.json({ status: "saved", reading: latestReading });
});

// ── GET /api/sensor/latest ───────────────────────────────────────────────────
router.get("/sensor/latest", async (req, res) => {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("sensor_readings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn("Supabase /sensor/latest error:", error.message);
        return res.json(latestReading || null);
      }
      return res.json(data || latestReading || null);
    } catch (e) {
      console.warn("Failed to reach Supabase:", e.message);
      return res.json(latestReading || null);
    }
  }

  res.json(latestReading || null);
});

// ── GET /api/sensor/history?device_id=weather_station_01&range=24h ───────────
router.get("/sensor/history", async (req, res) => {
  const { device_id = "weather_station_01", range = "24h" } = req.query;

  const rangeMap = { "24h": 1, "7d": 7, "30d": 30 };
  const days = rangeMap[range] ?? 1;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  if (!supabase) {
    return res.json([]);
  }

  const { data, error } = await supabase
    .from("sensor_readings")
    .select("*")
    .eq("device_id", device_id)
    .gte("created_at", since)
    .order("created_at", { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data || []);
});

export default router;
