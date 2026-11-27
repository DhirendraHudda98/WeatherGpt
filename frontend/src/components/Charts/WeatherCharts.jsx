import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, AreaChart, Area,
} from "recharts";

// ── Temperature line chart (synchronized with dayIndex) ─────────────────────
export function TemperatureChart({ hourly, sensor, dayIndex = 0 }) {
  if (!hourly) return null;

  const start = dayIndex * 24;
  const slice = hourly.time.slice(start, start + 24);

  const data = slice.map((time, i) => {
    const globalIdx = start + i;
    return {
      time: time.slice(11, 16),
      "Forecast °C": hourly.temperature_2m[globalIdx],
      ...(sensor && dayIndex === 0 ? { "Sensor °C": sensor.temperature } : {}),
    };
  });

  return (
    <div className="card">
      <h3 className="text-base font-semibold text-white mb-4 flex items-center justify-between">
        <span>🌡 Temperature Curve (24h)</span>
        {sensor && dayIndex === 0 && (
          <span className="text-xs text-cyan-300 font-normal">● Live ESP32 Overlay</span>
        )}
      </h3>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data}>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
          <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} unit="°C" domain={["auto", "auto"]} />
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #475569", borderRadius: 8 }} />
          <Legend />
          <Line type="monotone" dataKey="Forecast °C" stroke="#f97316" strokeWidth={2.5} dot={{ r: 2 }} activeDot={{ r: 5 }} />
          {sensor && dayIndex === 0 && (
            <Line type="monotone" dataKey="Sensor °C" stroke="#22d3ee" strokeWidth={2} strokeDasharray="4 4" dot={false} />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Rainfall bar chart (7-day daily or 16-day) ──────────────────────────────
export function RainfallChart({ daily }) {
  if (!daily) return null;

  const data = daily.time.map((date, i) => ({
    date: date.slice(5),
    "Rain mm": daily.precipitation_sum[i] ?? 0,
    "Prob %": daily.precipitation_probability_max[i] ?? 0,
  }));

  return (
    <div className="card">
      <h3 className="text-base font-semibold text-white mb-4">🌧 Rainfall Volume & Probability</h3>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data}>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis yAxisId="left" tick={{ fill: "#94a3b8", fontSize: 11 }} unit="mm" />
          <YAxis yAxisId="right" orientation="right" tick={{ fill: "#94a3b8", fontSize: 11 }} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #475569", borderRadius: 8 }} />
          <Legend />
          <Bar yAxisId="left" dataKey="Rain mm" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          <Bar yAxisId="right" dataKey="Prob %" fill="#818cf8" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Wind & Gusts timeline ───────────────────────────────────────────────────
export function WindChart({ hourly, dayIndex = 0 }) {
  if (!hourly || !hourly.wind_speed_10m) return null;

  const start = dayIndex * 24;
  const slice = hourly.time.slice(start, start + 24);

  const data = slice.map((time, i) => {
    const globalIdx = start + i;
    return {
      time: time.slice(11, 16),
      "Wind km/h": hourly.wind_speed_10m[globalIdx],
    };
  });

  return (
    <div className="card">
      <h3 className="text-base font-semibold text-white mb-4">💨 Wind Speed Progression</h3>
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="windGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4}/>
              <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
          <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} unit=" km/h" />
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #475569", borderRadius: 8 }} />
          <Area type="monotone" dataKey="Wind km/h" stroke="#38bdf8" strokeWidth={2} fillOpacity={1} fill="url(#windGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Humidity line chart ─────────────────────────────────────────────────────
export function HumidityChart({ hourly, dayIndex = 0 }) {
  if (!hourly) return null;

  const start = dayIndex * 24;
  const slice = hourly.time.slice(start, start + 24);

  const data = slice.map((time, i) => {
    const globalIdx = start + i;
    return {
      time: time.slice(11, 16),
      "Humidity %": hourly.relative_humidity_2m[globalIdx],
    };
  });

  return (
    <div className="card">
      <h3 className="text-base font-semibold text-white mb-4">💧 Relative Humidity Curve</h3>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data}>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
          <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #475569", borderRadius: 8 }} />
          <Line type="monotone" dataKey="Humidity %" stroke="#22d3ee" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Historical sensor readings chart ────────────────────────────────────────
export function SensorHistoryChart({ history, metric = "temperature" }) {
  if (!history || history.length === 0) return null;

  const labels = {
    temperature: { label: "Temp °C", color: "#f97316" },
    humidity: { label: "Humidity %", color: "#22d3ee" },
    pressure: { label: "Pressure hPa", color: "#a78bfa" },
    rain_mm: { label: "Rain mm", color: "#3b82f6" },
  };

  const { label, color } = labels[metric] ?? labels.temperature;

  const data = history.map((r) => ({
    time: new Date(r.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    [label]: r[metric],
  }));

  return (
    <div className="card">
      <h3 className="text-base font-semibold text-white mb-4">📊 Sensor History — {label}</h3>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data}>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
          <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 10 }} interval="preserveStartEnd" />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #475569", borderRadius: 8 }} />
          <Line type="monotone" dataKey={label} stroke={color} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
