import { useState, useCallback } from "react";

const API = "/api"; // Vite proxies /api → http://localhost:3000

export function useWeather() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchWeather = useCallback(async (lat, lon, days = 7) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/weather?lat=${lat}&lon=${lon}&days=${days}`);
      if (!res.ok) throw new Error((await res.json()).error || "Failed to fetch weather");
      const data = await res.json();
      setWeather(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  return { weather, loading, error, fetchWeather };
}

export function useCitySearch() {
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const searchCity = useCallback(async (city) => {
    if (!city.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`${API}/search-city?city=${encodeURIComponent(city)}`);
      if (!res.ok) throw new Error((await res.json()).error || "City search failed");
      const data = await res.json();
      setResults(data);
    } catch (err) {
      setSearchError(err.message);
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  return { results, searching, searchError, searchCity, setResults };
}
