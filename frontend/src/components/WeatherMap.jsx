import React, { useEffect } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  LayersControl,
  useMap,
} from "react-leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { RefreshCw, ExternalLink, AlertCircle, MapPin } from "lucide-react";
import { useWeatherMapData } from "../hooks/useWeatherMapData.js";

// Fix default Leaflet marker icon paths under Vite bundler
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const OWM_KEY = import.meta.env.VITE_OWM_KEY || "";

const OWM_LAYERS = [
  { name: "Rain", layer: "precipitation_new", checked: true },
  { name: "Clouds", layer: "clouds_new", checked: false },
  { name: "Wind", layer: "wind_new", checked: false },
  { name: "Temperature", layer: "temp_new", checked: false },
  { name: "Pressure", layer: "pressure_new", checked: false },
];

function MapCenter({ lat, lon }) {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      map.setView([lat, lon], 10, { animate: true });
    }
  }, [lat, lon, map]);
  return null;
}

function getNo2Style(no2) {
  if (no2 === null || no2 === undefined || !Number.isFinite(Number(no2))) {
    return { color: "#64748b", label: "Unknown" };
  }
  const val = Number(no2);
  if (val < 40) return { color: "#10b981", label: "Good (<40 µg/m³)" };
  if (val <= 80) return { color: "#f97316", label: "Moderate (40–80 µg/m³)" };
  return { color: "#ef4444", label: "High (>80 µg/m³)" };
}

function formatVal(val, unit = "") {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "N/A";
  return `${Math.round(Number(val) * 10) / 10}${unit}`;
}

function formatHHMM(date) {
  if (!date) return "--:--";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

/**
 * Live Weather & Air-Quality Map using React-Leaflet, OpenStreetMap,
 * Open-Meteo (weather + AQI), and optional OpenWeatherMap tile overlays.
 */
export default function WeatherMap({ city, compact = false }) {
  const lat = Number(city?.lat);
  const lon = Number(city?.lon);
  const hasValidCoords = Number.isFinite(lat) && Number.isFinite(lon);

  const { weather, airQuality, loading, error, lastUpdated, refresh } = useWeatherMapData(
    hasValidCoords ? lat : null,
    hasValidCoords ? lon : null
  );

  if (!hasValidCoords) {
    return (
      <div className="glass-card p-5 text-sm" style={{ color: "var(--muted)" }}>
        Select a valid city to view the live weather & air-quality map.
      </div>
    );
  }

  const no2Value = airQuality?.nitrogen_dioxide;
  const no2Style = getNo2Style(no2Value);
  const windyUrl = `https://www.windy.com/${lat}/${lon}?${lat},${lon},8`;
  const mapHeightClass = compact ? "h-[320px] md:h-[360px]" : "h-[360px] md:h-[500px]";

  return (
    <section className="glass-card p-4 sm:p-5 space-y-4" aria-label="Live Weather and Air Quality Map">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <MapPin className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          <h2 className="text-base sm:text-lg font-extrabold text-white">
            Live Weather &amp; Air Quality Map — {city?.name || "Selected City"}
          </h2>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            Live
          </span>
          <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
            Updated {formatHHMM(lastUpdated)}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <a
            href={windyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex items-center gap-1.5 text-xs py-1.5 px-3"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Windy map</span>
          </a>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            aria-label="Refresh live map data"
            className="btn-secondary inline-flex items-center gap-1.5 text-xs py-1.5 px-3 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* OWM Key Notice */}
      {!OWM_KEY && (
        <div
          className="text-xs px-3 py-2 rounded-xl border flex items-center gap-2"
          style={{
            background: "var(--metric-bg)",
            borderColor: "var(--border)",
            color: "var(--muted)",
          }}
        >
          <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Add OWM key to enable weather layers (Rain, Clouds, Wind, Temperature, Pressure).</span>
        </div>
      )}

      {/* Partial or Full Error Banner */}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap text-xs text-rose-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={refresh}
            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Map Container / Loading Skeleton */}
      <div className={`relative w-full ${mapHeightClass} rounded-2xl overflow-hidden border`} style={{ borderColor: "var(--border)" }}>
        {loading && !weather && !airQuality ? (
          <div className="w-full h-full animate-pulse flex items-center justify-center" style={{ background: "var(--metric-bg)" }}>
            <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
              Loading live Open-Meteo map telemetry…
            </span>
          </div>
        ) : (
          <MapContainer
            center={[lat, lon]}
            zoom={10}
            minZoom={3}
            scrollWheelZoom={false}
            className="w-full h-full z-10"
          >
            <MapCenter lat={lat} lon={lon} />

            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {OWM_KEY && (
              <LayersControl position="topright">
                {OWM_LAYERS.map((item) => (
                  <LayersControl.Overlay
                    key={item.layer}
                    name={item.name}
                    checked={item.checked}
                  >
                    <TileLayer
                      url={`https://tile.openweathermap.org/map/${item.layer}/{z}/{x}/{y}.png?appid=${OWM_KEY}`}
                      opacity={0.65}
                      attribution="&copy; OpenWeatherMap"
                    />
                  </LayersControl.Overlay>
                ))}
              </LayersControl>
            )}

            {/* Color-coded Air Quality Circle based on NO2 thresholds (40 / 80 ug/m3) */}
            <Circle
              center={[lat, lon]}
              radius={12000}
              pathOptions={{
                color: no2Style.color,
                fillColor: no2Style.color,
                fillOpacity: 0.22,
                weight: 2,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1 min-w-[175px]">
                  <p className="font-bold text-sm">
                    Air Quality — {city?.name}
                  </p>
                  <p className="font-semibold" style={{ color: no2Style.color }}>
                    NO₂ Status: {no2Style.label}
                  </p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1">
                    <span>PM2.5:</span>
                    <span className="font-semibold text-right">{formatVal(airQuality?.pm2_5, " µg/m³")}</span>
                    <span>PM10:</span>
                    <span className="font-semibold text-right">{formatVal(airQuality?.pm10, " µg/m³")}</span>
                    <span>NO₂:</span>
                    <span className="font-semibold text-right">{formatVal(airQuality?.nitrogen_dioxide, " µg/m³")}</span>
                    <span>O₃:</span>
                    <span className="font-semibold text-right">{formatVal(airQuality?.ozone, " µg/m³")}</span>
                    <span>CO:</span>
                    <span className="font-semibold text-right">{formatVal(airQuality?.carbon_monoxide, " µg/m³")}</span>
                    <span>European AQI:</span>
                    <span className="font-semibold text-right">{formatVal(airQuality?.european_aqi)}</span>
                  </div>
                </div>
              </Popup>
            </Circle>

            {/* City Weather Marker */}
            <Marker position={[lat, lon]}>
              <Popup>
                <div className="text-xs space-y-1 min-w-[170px]">
                  <p className="font-bold text-sm">
                    {city?.name}{city?.country ? `, ${city.country}` : ""}
                  </p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1">
                    <span>Temperature:</span>
                    <span className="font-semibold text-right">{formatVal(weather?.temperature_2m, " °C")}</span>
                    <span>Humidity:</span>
                    <span className="font-semibold text-right">{formatVal(weather?.relative_humidity_2m, "%")}</span>
                    <span>Precipitation:</span>
                    <span className="font-semibold text-right">{formatVal(weather?.precipitation, " mm")}</span>
                    <span>Wind Speed:</span>
                    <span className="font-semibold text-right">{formatVal(weather?.wind_speed_10m, " km/h")}</span>
                    <span>Pressure:</span>
                    <span className="font-semibold text-right">{formatVal(weather?.surface_pressure, " hPa")}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          </MapContainer>
        )}
      </div>

      {/* 4 Stat Cards Under Map */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-metric">
          <p className="text-[11px] uppercase tracking-wider font-bold" style={{ color: "var(--muted)" }}>
            Temperature
          </p>
          <p className="text-xl font-black text-amber-400 mt-0.5">
            {formatVal(weather?.temperature_2m, " °C")}
          </p>
        </div>

        <div className="glass-metric">
          <p className="text-[11px] uppercase tracking-wider font-bold" style={{ color: "var(--muted)" }}>
            Rain Now
          </p>
          <p className="text-xl font-black text-sky-400 mt-0.5">
            {formatVal(weather?.precipitation, " mm")}
          </p>
        </div>

        <div className="glass-metric">
          <p className="text-[11px] uppercase tracking-wider font-bold" style={{ color: "var(--muted)" }}>
            NO₂
          </p>
          <p className="text-xl font-black mt-0.5" style={{ color: no2Style.color }}>
            {formatVal(no2Value, " µg/m³")}
          </p>
        </div>

        <div className="glass-metric">
          <p className="text-[11px] uppercase tracking-wider font-bold" style={{ color: "var(--muted)" }}>
            European AQI
          </p>
          <p className="text-xl font-black text-emerald-400 mt-0.5">
            {formatVal(airQuality?.european_aqi)}
          </p>
        </div>
      </div>
    </section>
  );
}
