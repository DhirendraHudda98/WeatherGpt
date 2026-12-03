import { useCallback, useEffect, useRef, useState } from "react";

const REFRESH_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Fetches live weather & air-quality telemetry from Open-Meteo (no API key)
 * using Promise.all, AbortController cleanup, and 10-minute auto-refresh.
 */
export function useWeatherMapData(lat, lon) {
  const [weather, setWeather] = useState(null);
  const [airQuality, setAirQuality] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const abortRef = useRef(null);
  const requestIdRef = useRef(0);

  const fetchData = useCallback(async () => {
    const numLat = Number(lat);
    const numLon = Number(lon);
    if (!Number.isFinite(numLat) || !Number.isFinite(numLon)) {
      setError("Invalid or missing coordinates for map.");
      setLoading(false);
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    setLoading(true);
    setError(null);

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(numLat)}` +
      `&longitude=${encodeURIComponent(numLon)}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,surface_pressure,weather_code&timezone=auto`;

    const airUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${encodeURIComponent(numLat)}` +
      `&longitude=${encodeURIComponent(numLon)}` +
      `&current=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,european_aqi&timezone=auto`;

    const safeFetchJson = async (url, label) => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`${label} HTTP ${res.status}`);
        const json = await res.json();
        return { ok: true, data: json?.current || null };
      } catch (err) {
        if (err.name === "AbortError") throw err;
        return { ok: false, error: err.message || `${label} failed` };
      }
    };

    try {
      const [weatherRes, airRes] = await Promise.all([
        safeFetchJson(weatherUrl, "Weather"),
        safeFetchJson(airUrl, "Air Quality"),
      ]);

      if (reqId !== requestIdRef.current) return;

      setWeather(weatherRes.ok ? weatherRes.data : null);
      setAirQuality(airRes.ok ? airRes.data : null);

      if (!weatherRes.ok && !airRes.ok) {
        setError("Unable to reach Open-Meteo weather or air-quality APIs. Check your connection and retry.");
      } else if (!weatherRes.ok) {
        setError(`Weather telemetry unavailable (${weatherRes.error}). Showing air quality only.`);
      } else if (!airRes.ok) {
        setError(`Air-quality telemetry unavailable (${airRes.error}). Showing weather only.`);
      } else {
        setLastUpdated(new Date());
      }

      if (weatherRes.ok || airRes.ok) {
        setLastUpdated(new Date());
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      if (reqId === requestIdRef.current) {
        setError(err.message || "Failed to load map telemetry.");
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [lat, lon]);

  useEffect(() => {
    fetchData();
    const timer = setInterval(fetchData, REFRESH_INTERVAL_MS);
    return () => {
      clearInterval(timer);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchData]);

  return { weather, airQuality, loading, error, lastUpdated, refresh: fetchData };
}
