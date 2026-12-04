import React from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";

const CHART_TOOLTIP_STYLE = {
  background: "var(--tooltip-bg)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--text)",
};

// ── 1. 24-hour Temperature Line Chart ───────────────────────────────────────
export function HourlyTemperatureChart({ hourly, dayIndex = 0 }) {
  if (!hourly?.time || !hourly?.temperature_2m) return null;

  const start = dayIndex * 24;
  const slice = hourly.time.slice(start, start + 24);

  const data = slice.map((time, i) => {
    const idx = start + i;
    return {
      time: time.slice(11, 16),
      "Temperature (°C)": hourly.temperature_2m[idx],
    };
  });

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
          <span>🌡️</span>
          <span>24-Hour Temperature Curve</span>
        </h3>
        <span className="text-xs text-amber-400/90 font-medium">Hourly progression</span>
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
          <XAxis dataKey="time" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
          <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="°C" domain={["auto", "auto"]} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Line
            type="monotone"
            dataKey="Temperature (°C)"
            stroke="#f59e0b"
            strokeWidth={2.5}
            dot={{ r: 2 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── 2. 24-hour Humidity Line Chart ──────────────────────────────────────────
export function HourlyHumidityChart({ hourly, dayIndex = 0 }) {
  if (!hourly?.time || !hourly?.relative_humidity_2m) return null;

  const start = dayIndex * 24;
  const slice = hourly.time.slice(start, start + 24);

  const data = slice.map((time, i) => {
    const idx = start + i;
    return {
      time: time.slice(11, 16),
      "Humidity (%)": hourly.relative_humidity_2m[idx],
    };
  });

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
          <span>💧</span>
          <span>24-Hour Relative Humidity</span>
        </h3>
        <span className="text-xs text-sky-400 font-medium">Hourly progression</span>
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="humidityGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
          <XAxis dataKey="time" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
          <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Area
            type="monotone"
            dataKey="Humidity (%)"
            stroke="#0ea5e9"
            strokeWidth={2.5}
            fill="url(#humidityGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── 3. 24-hour Rainfall Chart ───────────────────────────────────────────────
export function HourlyRainfallChart({ hourly, dayIndex = 0 }) {
  if (!hourly?.time || !hourly?.precipitation) return null;

  const start = dayIndex * 24;
  const slice = hourly.time.slice(start, start + 24);

  const data = slice.map((time, i) => {
    const idx = start + i;
    return {
      time: time.slice(11, 16),
      "Rain (mm)": hourly.precipitation[idx] ?? 0,
      "Probability (%)": hourly.precipitation_probability ? hourly.precipitation_probability[idx] : 0,
    };
  });

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
          <span>🌧️</span>
          <span>24-Hour Precipitation & Probability</span>
        </h3>
        <span className="text-xs text-blue-400 font-medium">Hourly breakdown</span>
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
          <XAxis dataKey="time" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
          <YAxis yAxisId="left" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="mm" />
          <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Bar yAxisId="left" dataKey="Rain (mm)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          <Bar yAxisId="right" dataKey="Probability (%)" fill="#a855f7" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── 4. 7-Day / Daily Rainfall Bar Chart ──────────────────────────────────────
export function WeeklyRainfallChart({ daily }) {
  if (!daily?.time || !daily?.precipitation_sum) return null;

  const data = daily.time.map((dateStr, i) => {
    const d = new Date(dateStr);
    const dayLabel = d.toLocaleDateString([], { weekday: "short", day: "numeric" });
    return {
      date: dayLabel,
      "Expected Rain (mm)": daily.precipitation_sum[i] ?? 0,
      "Max Probability (%)": daily.precipitation_probability_max?.[i] ?? 0,
    };
  });

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
          <span>🌦️</span>
          <span>Daily Rainfall Sum & Probability</span>
        </h3>
        <span className="text-xs text-emerald-400 font-medium">Daily Outlook</span>
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
          <XAxis dataKey="date" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
          <YAxis yAxisId="left" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="mm" />
          <YAxis yAxisId="right" orientation="right" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Bar yAxisId="left" dataKey="Expected Rain (mm)" fill="#2563eb" radius={[5, 5, 0, 0]} />
          <Bar yAxisId="right" dataKey="Max Probability (%)" fill="#06b6d4" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── 5. 7-Day Maximum and Minimum Temperature Chart ──────────────────────────
export function WeeklyTempMinMaxChart({ daily }) {
  if (!daily?.time || !daily?.temperature_2m_max || !daily?.temperature_2m_min) return null;

  const data = daily.time.map((dateStr, i) => {
    const d = new Date(typeof dateStr === "string" && !dateStr.includes("T") ? `${dateStr}T00:00:00` : dateStr);
    const dayLabel = Number.isNaN(d.getTime()) ? String(dateStr) : d.toLocaleDateString([], { weekday: "short", day: "numeric" });
    return {
      date: dayLabel,
      "Max Temp (°C)": daily.temperature_2m_max?.[i] ?? null,
      "Min Temp (°C)": daily.temperature_2m_min?.[i] ?? null,
    };
  });

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
          <span>📈</span>
          <span>7-Day Max / Min Temperature Trend</span>
        </h3>
        <span className="text-xs text-amber-400 font-medium">Daily Range</span>
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
          <XAxis dataKey="date" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
          <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} unit="°C" domain={["auto", "auto"]} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Line
            type="monotone"
            dataKey="Max Temp (°C)"
            stroke="#ef4444"
            strokeWidth={2.5}
            dot={{ r: 3 }}
            activeDot={{ r: 6 }}
          />
          <Line
            type="monotone"
            dataKey="Min Temp (°C)"
            stroke="#38bdf8"
            strokeWidth={2.5}
            dot={{ r: 3 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── 6. Air Quality Pollutants Chart ─────────────────────────────────────────
export function AirQualityChart({ hourly }) {
  if (!hourly?.time || !hourly?.pm2_5) return null;

  // Take next 24 hours of air quality
  const slice = hourly.time.slice(0, 24);
  const data = slice.map((time, i) => ({
    time: time.slice(11, 16),
    "PM2.5 (µg/m³)": hourly.pm2_5[i] ?? 0,
    "PM10 (µg/m³)": hourly.pm10 ? hourly.pm10[i] : 0,
    "US AQI": hourly.us_aqi ? hourly.us_aqi[i] : 0,
  }));

  return (
    <div className="glass-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-2">
          <span>🍃</span>
          <span>24-Hour Air Quality & Pollutants</span>
        </h3>
        <span className="text-xs text-emerald-400 font-medium">PM2.5 & PM10</span>
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" opacity={0.5} />
          <XAxis dataKey="time" tick={{ fill: "var(--chart-tick)", fontSize: 11 }} />
          <YAxis tick={{ fill: "var(--chart-tick)", fontSize: 11 }} domain={["auto", "auto"]} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Line type="monotone" dataKey="PM2.5 (µg/m³)" stroke="#f43f5e" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="PM10 (µg/m³)" stroke="#f59e0b" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="US AQI" stroke="#8b5cf6" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
