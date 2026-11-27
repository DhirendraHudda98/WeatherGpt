import { Router } from "express";
import fetch from "node-fetch";
import { supabase } from "../utils/supabase.js";
import { generateAlerts } from "../utils/alerts.js";

const router = Router();

// ── GET /api/search-city?city=Delhi ─────────────────────────────────────────
router.get("/search-city", async (req, res) => {
  const { city } = req.query;
  if (!city || city.trim() === "") {
    return res.status(400).json({ error: "city query parameter is required" });
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.trim())}&count=5&language=en&format=json`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Geocoding API error: ${response.status}`);
    const data = await response.json();
    res.json(data.results || []);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// ── GET /api/weather?lat=28.61&lon=77.23&days=7 ──────────────────────────────
router.get("/weather", async (req, res) => {
  const { lat, lon, days = "7" } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: "lat and lon query parameters are required" });
  }

  const forecastDays = Math.min(Math.max(parseInt(days, 10) || 7, 1), 16);

  try {
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?` +
      `latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,` +
      `precipitation,weather_code,wind_speed_10m,wind_direction_10m,` +
      `surface_pressure,is_day,uv_index` +
      `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,` +
      `precipitation,wind_speed_10m,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,` +
      `precipitation_probability_max,wind_speed_10m_max,uv_index_max,sunrise,sunset` +
      `&forecast_days=${forecastDays}` +
      `&temperature_unit=celsius&wind_speed_unit=kmh&timezone=auto`;

    const forecastRes = await fetch(forecastUrl);
    if (!forecastRes.ok) throw new Error(`Open-Meteo API error: ${forecastRes.status}`);
    const forecast = await forecastRes.json();

    // Fetch latest sensor reading from Supabase (if configured)
    let sensor = null;
    if (supabase) {
      try {
        const { data } = await supabase
          .from("sensor_readings")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        sensor = data;
      } catch (e) {
        console.warn("Could not fetch sensor reading from Supabase:", e.message);
      }
    }

    const alerts = generateAlerts({
      current: forecast.current,
      daily: forecast.daily,
      sensor,
    });

    res.json({ forecast, sensor, alerts });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// ── GET /api/alerts?lat=28.61&lon=77.23 ─────────────────────────────────────
router.get("/alerts", async (req, res) => {
  const { lat, lon } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: "lat and lon are required" });
  }

  try {
    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation` +
      `&daily=precipitation_sum` +
      `&forecast_days=7&timezone=auto`;
    const forecastRes = await fetch(forecastUrl);
    const forecast = await forecastRes.json();

    let sensor = null;
    if (supabase) {
      try {
        const { data } = await supabase
          .from("sensor_readings")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        sensor = data;
      } catch (e) {
        console.warn("Could not fetch sensor reading from Supabase:", e.message);
      }
    }

    const alerts = generateAlerts({ current: forecast.current, daily: forecast.daily, sensor });
    res.json({ alerts });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

export default router;
