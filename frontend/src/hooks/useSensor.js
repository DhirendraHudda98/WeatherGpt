import { useState, useCallback, useEffect } from "react";

const API = "/api";

export function useSensor() {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchLatest = useCallback(async () => {
    try {
      const res = await fetch(`${API}/sensor/latest`);
      if (!res.ok) throw new Error("Failed to fetch sensor data");
      const data = await res.json();
      setLatest(data);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const fetchHistory = useCallback(async (range = "24h", deviceId = "weather_station_01") => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/sensor/history?device_id=${deviceId}&range=${range}`);
      if (!res.ok) throw new Error("Failed to fetch sensor history");
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh latest every 60 seconds
  useEffect(() => {
    fetchLatest();
    const timer = setInterval(fetchLatest, 60_000);
    return () => clearInterval(timer);
  }, [fetchLatest]);

  return { latest, history, loading, error, fetchLatest, fetchHistory };
}
