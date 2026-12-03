import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getLangMeta, t as translate } from "../i18n/translations.js";

const WeatherContext = createContext(null);

export const DEFAULT_CITY = {
  name: "New Delhi",
  latitude: 28.6139,
  longitude: 77.209,
  country: "India",
  admin1: "Delhi",
  timezone: "Asia/Kolkata",
};

export function WeatherProvider({ children }) {
  const [city, setCity] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_selected_city");
      return saved ? JSON.parse(saved) : DEFAULT_CITY;
    } catch {
      return DEFAULT_CITY;
    }
  });

  const [recentCities, setRecentCities] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_recent_cities");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [favoriteCities, setFavoriteCities] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_favorite_cities");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });



  const [units, setUnits] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_units");
      return saved ? JSON.parse(saved) : { temp: "C", wind: "kmh" };
    } catch {
      return { temp: "C", wind: "kmh" };
    }
  });

  const toggleTempUnit = useCallback(() => {
    setUnits((prev) => {
      const next = { ...prev, temp: prev.temp === "C" ? "F" : "C" };
      try {
        localStorage.setItem("weathergpt_units", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const toggleWindUnit = useCallback(() => {
    setUnits((prev) => {
      const next = { ...prev, wind: prev.wind === "kmh" ? "ms" : "kmh" };
      try {
        localStorage.setItem("weathergpt_units", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const [selectedCrop, setSelectedCropState] = useState(() => {
    try {
      return localStorage.getItem("weathergpt_selected_crop") || "wheat";
    } catch {
      return "wheat";
    }
  });

  const setSelectedCrop = useCallback((crop) => {
    setSelectedCropState(crop);
    try {
      localStorage.setItem("weathergpt_selected_crop", crop);
    } catch {}
  }, []);

  const [forecastDays, setForecastDays] = useState(7);
  const [weatherData, setWeatherData] = useState(null);
  const [airQualityData, setAirQualityData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [disasterNearby, setDisasterNearby] = useState([]);
  const [disasterEvents, setDisasterEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [dataSource, setDataSource] = useState("open-meteo");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [cacheStatus, setCacheStatus] = useState(null);

  const [language, setLanguageState] = useState(() => {
    try {
      return localStorage.getItem("weathergpt_language") || "en";
    } catch {
      return "en";
    }
  });

  const setLanguage = (code) => {
    setLanguageState(code);
    try {
      localStorage.setItem("weathergpt_language", code);
    } catch {}
  };

  const langMeta = getLangMeta(language);
  const t = useCallback((key) => translate(language, key), [language]);

  // Fetch cache & ollama status
  const fetchCacheStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/cache-status");
      if (res.ok) {
        const data = await res.json();
        setCacheStatus(data);
        if (data.lastUpdated && !lastUpdated) {
          setLastUpdated(data.lastUpdated);
        }
      }
    } catch (e) {
      console.warn("Could not check cache status:", e.message);
    }
  }, [lastUpdated]);

  // Fetch full weather forecast
  const fetchWeather = useCallback(
    async (lat = city.latitude, lon = city.longitude, days = forecastDays, cityName = city.name) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/weather?lat=${lat}&lon=${lon}&days=${days}&cityName=${encodeURIComponent(cityName)}`
        );
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Failed to load weather data");
        }

        setWeatherData(data.forecast);
        setAlerts(data.alerts || []);
        setDataSource(data.data_source || (data.offline ? "offline-cache" : "open-meteo"));
        setLastUpdated(data.last_updated || new Date().toISOString());
        setIsOffline(Boolean(data.offline));
      } catch (err) {
        console.error("fetchWeather error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [city, forecastDays]
  );

  // Fetch air quality
  const fetchAirQuality = useCallback(
    async (lat = city.latitude, lon = city.longitude, cityName = city.name) => {
      try {
        const res = await fetch(
          `/api/air-quality?lat=${lat}&lon=${lon}&cityName=${encodeURIComponent(cityName)}`
        );
        if (res.ok) {
          const data = await res.json();
          setAirQualityData(data.airQuality);
        }
      } catch (err) {
        console.warn("fetchAirQuality error:", err);
      }
    },
    [city]
  );

  // Background refresh when network reconnects
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      fetchWeather(city.latitude, city.longitude, forecastDays, city.name);
      fetchAirQuality(city.latitude, city.longitude, city.name);
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [city, forecastDays, fetchWeather, fetchAirQuality]);

  const fetchDisasters = useCallback(
    async (lat = city.latitude, lon = city.longitude) => {
      try {
        const res = await fetch(`/api/disasters?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
        if (res.ok) {
          const data = await res.json();
          setDisasterNearby(data.nearby || []);
          setDisasterEvents(data.events || []);
        }
      } catch {}
    },
    [city]
  );

  useEffect(() => {
    fetchWeather(city.latitude, city.longitude, forecastDays, city.name);
    fetchAirQuality(city.latitude, city.longitude, city.name);
    fetchDisasters(city.latitude, city.longitude);
    fetchCacheStatus();
  }, [city, forecastDays, fetchWeather, fetchAirQuality, fetchDisasters, fetchCacheStatus]);

  const selectCity = (newCity) => {
    setCity(newCity);
    try {
      localStorage.setItem("weathergpt_selected_city", JSON.stringify(newCity));
    } catch {}
    setRecentCities((prev) => {
      const filtered = prev.filter((c) => c.name.toLowerCase() !== newCity.name.toLowerCase());
      const next = [newCity, ...filtered].slice(0, 5);
      try {
        localStorage.setItem("weathergpt_recent_cities", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const toggleFavoriteCity = (targetCity) => {
    setFavoriteCities((prev) => {
      const exists = prev.some((c) => c.name.toLowerCase() === targetCity.name.toLowerCase());
      const next = exists
        ? prev.filter((c) => c.name.toLowerCase() !== targetCity.name.toLowerCase())
        : [targetCity, ...prev].slice(0, 5);
      try {
        localStorage.setItem("weathergpt_favorite_cities", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser. Please search for your city.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        let resolvedName = "Current Location";
        let resolvedAdmin1 = "Local";
        let resolvedCountry = "GPS";

        try {
          const res = await fetch(
            `/api/reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
          );
          if (res.ok) {
            const geo = await res.json();
            if (geo?.name) resolvedName = geo.name;
            if (geo?.admin1) resolvedAdmin1 = geo.admin1;
            if (geo?.country) resolvedCountry = geo.country;
          }
        } catch {}

        const locCity = {
          name: resolvedName,
          latitude: lat,
          longitude: lon,
          country: resolvedCountry,
          admin1: resolvedAdmin1,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "auto",
        };
        selectCity(locCity);
      },
      () => {
        setError("Location permission denied or unavailable. Please search your city below.");
        setLoading(false);
      },
      { timeout: 10000 }
    );
  };

  const retryWeather = () => {
    fetchWeather(city.latitude, city.longitude, forecastDays, city.name);
    fetchAirQuality(city.latitude, city.longitude, city.name);
  };

  return (
    <WeatherContext.Provider
      value={{
        city,
        selectCity,
        recentCities,
        favoriteCities,
        toggleFavoriteCity,
        forecastDays,
        setForecastDays,
        weatherData,
        airQualityData,
        alerts,
        disasterNearby,
        disasterEvents,
        fetchDisasters,
        loading,
        error,
        isOffline,
        dataSource,
        lastUpdated,
        cacheStatus,
        fetchWeather,
        fetchAirQuality,
        fetchCacheStatus,
        useMyLocation,
        retryWeather,
        language,
        setLanguage,
        langMeta,
        t,
        units,
        toggleTempUnit,
        toggleWindUnit,
        selectedCrop,
        setSelectedCrop,
      }}
    >
      {children}
    </WeatherContext.Provider>
  );
}

export function useWeatherContext() {
  const context = useContext(WeatherContext);
  if (!context) {
    throw new Error("useWeatherContext must be used within WeatherProvider");
  }
  return context;
}
