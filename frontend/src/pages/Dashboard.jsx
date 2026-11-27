import { useState, useEffect } from "react";
import CitySearch from "../components/CitySearch.jsx";
import WeatherCard from "../components/WeatherCard.jsx";
import ForecastCard from "../components/ForecastCard.jsx";
import SensorCard from "../components/SensorCard.jsx";
import AlertCard from "../components/AlertCard.jsx";
import AgroPestWidget from "../components/AgroPestWidget.jsx";
import { TemperatureChart, RainfallChart, HumidityChart } from "../components/Charts/WeatherCharts.jsx";
import { CardSkeleton, ErrorBox } from "../components/Skeleton.jsx";
import { useWeather } from "../hooks/useWeather.js";
import { useSensor } from "../hooks/useSensor.js";

const DEFAULT_CITY = { name: "Delhi", admin1: "Delhi", country: "India", lat: 28.61, lon: 77.23, timezone: "Asia/Kolkata" };

export default function Dashboard() {
  const [city, setCity] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_city");
      return saved ? JSON.parse(saved) : DEFAULT_CITY;
    } catch {
      return DEFAULT_CITY;
    }
  });

  const { weather, loading, error, fetchWeather } = useWeather();
  const { latest: sensor } = useSensor();

  useEffect(() => {
    fetchWeather(city.lat, city.lon, 7);
    try {
      localStorage.setItem("weathergpt_city", JSON.stringify(city));
    } catch {
      // ignore
    }
  }, [city, fetchWeather]);

  function handleSelectCity(selected) {
    setCity(selected);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">🌤 Weather Dashboard</h1>
        <p className="text-slate-400 mt-1">
          {city.name}{city.admin1 ? `, ${city.admin1}` : ""}{city.country ? `, ${city.country}` : ""}
          <span className="text-slate-600 ml-2 text-sm">
            {city.lat.toFixed(4)}, {city.lon.toFixed(4)}
          </span>
        </p>
      </div>

      {/* City Search Bar with GPS Location Finder */}
      <CitySearch onSelectCity={handleSelectCity} />

      {/* Loading / Error */}
      {loading && (
        <div className="grid gap-5">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      )}
      {error && <ErrorBox message={error} />}

      {/* Weather Data */}
      {weather && !loading && (
        <>
          {/* Alerts */}
          {weather.alerts?.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-white">⚠️ Active Alerts</h2>
              {weather.alerts.map((alert, i) => (
                <AlertCard key={i} alert={alert} />
              ))}
            </div>
          )}

          {/* Current conditions */}
          <WeatherCard current={weather.forecast?.current} timezone={weather.forecast?.timezone} />

          {/* Live sensor */}
          <SensorCard sensor={sensor} />

          {/* Agro Pest & Disease Bioshield Widget */}
          <AgroPestWidget weather={weather} sensor={sensor} />

          {/* Charts row */}
          <div className="grid gap-5 lg:grid-cols-2">
            <TemperatureChart hourly={weather.forecast?.hourly} sensor={sensor} dayIndex={0} />
            <RainfallChart daily={weather.forecast?.daily} />
            <HumidityChart hourly={weather.forecast?.hourly} dayIndex={0} />
          </div>

          {/* Daily forecast */}
          <ForecastCard daily={weather.forecast?.daily} selectedDayIndex={0} />
        </>
      )}
    </div>
  );
}
