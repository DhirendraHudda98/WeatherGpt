import { useState } from "react";

export default function Esp32DigitalTwin({ sensor, onSimulateTip }) {
  const [pulse, setPulse] = useState(false);
  const isOnline = Boolean(sensor && (Date.now() - new Date(sensor.created_at || Date.now()).getTime()) < 3600000 * 24);

  const triggerTip = () => {
    setPulse(true);
    setTimeout(() => setPulse(false), 800);
    if (onSimulateTip) onSimulateTip();
  };

  return (
    <div className="card bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border-amber-500/20 shadow-2xl">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-amber-500/15">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">⚡</span>
            <h2 className="text-lg font-bold text-white tracking-wide">ESP32 Hardware Digital Twin</h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Interactive circuit diagram & live pinout telemetry reflecting your physical microcontroller
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${isOnline ? "bg-emerald-400 animate-ping" : "bg-slate-600"}`} />
          <span className="text-xs font-bold text-slate-300 uppercase">
            {isOnline ? "MCU Sync Active" : "Standby Mode"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Interactive Circuit Schematic SVG */}
        <div className="lg:col-span-7 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col items-center">
          <svg viewBox="0 0 520 280" className="w-full max-w-lg h-auto">
            {/* PCB Board Base */}
            <rect x="180" y="40" width="160" height="200" rx="12" fill="#14532d" stroke="#22c55e" strokeWidth="2" />
            <text x="260" y="65" textAnchor="middle" fill="#86efac" fontSize="11" fontWeight="bold" letterSpacing="1">ESP-WROOM-32</text>
            <rect x="200" y="80" width="120" height="70" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            <text x="260" y="120" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="bold">SOC RF SHIELD</text>

            {/* Left Header Pins */}
            {["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5", "D18", "D19"].map((p, i) => (
              <g key={p}>
                <rect x="165" y={75 + i * 15} width="15" height="8" rx="2" fill="#d97706" />
                <text x="160" y={82 + i * 15} textAnchor="end" fill="#94a3b8" fontSize="7">{p}</text>
              </g>
            ))}

            {/* Right Header Pins */}
            {["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25", "D33", "GPIO34", "GPIO21", "GPIO22"].map((p, i) => (
              <g key={p}>
                <rect x="340" y={70 + i * 14} width="15" height="7" rx="2" fill={p === "GPIO34" ? "#38bdf8" : p.startsWith("GPIO2") ? "#f59e0b" : "#64748b"} />
                <text x="360" y={76 + i * 14} textAnchor="start" fill={p === "GPIO34" ? "#38bdf8" : p.startsWith("GPIO2") ? "#fbbf24" : "#94a3b8"} fontSize="7" fontWeight={p.startsWith("GPIO") ? "bold" : "normal"}>{p}</text>
              </g>
            ))}

            {/* BME280 Sensor Module (I2C) */}
            <g transform="translate(30, 60)">
              <rect x="0" y="0" width="90" height="110" rx="8" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="1.5" />
              <text x="45" y="24" textAnchor="middle" fill="#93c5fd" fontSize="9" fontWeight="bold">BME280</text>
              <text x="45" y="38" textAnchor="middle" fill="#bfdbfe" fontSize="7">Temp / Hum / Press</text>
              
              {/* Pins on BME280 */}
              {["VIN (3V3)", "GND", "SCL (D22)", "SDA (D21)"].map((pin, idx) => (
                <g key={pin} transform={`translate(10, ${50 + idx * 14})`}>
                  <circle cx="4" cy="4" r="3" fill="#fbbf24" />
                  <text x="12" y="7" fill="#e2e8f0" fontSize="7">{pin}</text>
                </g>
              ))}
            </g>

            {/* Traces from BME280 to ESP32 */}
            <path d="M 120 102 C 140 102, 140 220, 340 220" fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3,3" />
            <path d="M 120 116 C 145 116, 145 234, 340 234" fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="3,3" />

            {/* Rain Gauge Module (Tipping Bucket) */}
            <g transform="translate(390, 160)">
              <rect x="0" y="0" width="110" height="95" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="55" y="22" textAnchor="middle" fill="#38bdf8" fontSize="9" fontWeight="bold">RAIN GAUGE</text>
              <text x="55" y="34" textAnchor="middle" fill="#94a3b8" fontSize="7">Reed Switch / GPIO34</text>

              {/* Animated Tipping Bucket */}
              <g transform={`translate(55, 65) rotate(${pulse ? 25 : 0})`} className="transition-transform duration-300">
                <polygon points="-25,-12 0,8 25,-12 0,-4" fill="#0284c7" stroke="#38bdf8" strokeWidth="1" />
                <circle cx="0" cy="0" r="3" fill="#f8fafc" />
              </g>
            </g>

            {/* Trace from Rain Gauge to GPIO 34 */}
            <path d="M 390 196 C 375 196, 370 196, 355 196" fill="none" stroke={pulse ? "#38bdf8" : "#0284c7"} strokeWidth={pulse ? "3" : "1.5"} />

            {/* Status Indicator on ESP32 */}
            <circle cx="210" cy="220" r="4" fill={isOnline ? "#22c55e" : "#ef4444"} className={isOnline ? "animate-pulse" : ""} />
            <text x="220" y="223" fill="#cbd5e1" fontSize="7">PWR/WIFI</text>
          </svg>

          <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> I2C Bus (D21 SDA / D22 SCL)</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> GPIO 34 Interrupt (Rain Pulse)</span>
          </div>
        </div>

        {/* Telemetry & Pin Diagnostics Side-panel */}
        <div className="lg:col-span-5 space-y-3">
          <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-3.5">
            <p className="text-[11px] text-amber-300 uppercase tracking-widest font-bold mb-2">Live Node Telemetry</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-800/80 p-2 rounded-lg">
                <span className="text-slate-400 block text-[10px]">BME280 Temp</span>
                <span className="text-white font-bold text-sm">{sensor?.temperature ?? 28.4}°C</span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg">
                <span className="text-slate-400 block text-[10px]">BME280 Humidity</span>
                <span className="text-white font-bold text-sm">{sensor?.humidity ?? 62.1}%</span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg">
                <span className="text-slate-400 block text-[10px]">Pressure (I2C)</span>
                <span className="text-white font-bold text-sm">{sensor?.pressure ?? 1012.3} hPa</span>
              </div>
              <div className="bg-slate-800/80 p-2 rounded-lg">
                <span className="text-slate-400 block text-[10px]">Rain Total (GPIO34)</span>
                <span className="text-sky-300 font-bold text-sm">{sensor?.rain_mm ?? 0} mm</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] text-amber-300 uppercase tracking-widest font-bold">Hardware Simulator</p>
              <span className="text-[10px] text-slate-400">0.2794 mm / tip</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed mb-3">
              Test your reed-switch interrupt trigger virtually to observe bucket oscillation and instant packet transmission.
            </p>
            <button
              onClick={triggerTip}
              className="w-full py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md shadow-sky-900/40"
            >
              <span>🌧️</span>
              <span>Simulate Rain Gauge Tip (Pulse Pin 34)</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 px-1">
            <span className="font-semibold text-amber-400">Station ID: </span>
            {sensor?.station_id || "ESP32_AGRO_01"} · <span className="font-semibold text-amber-400">Firmware: </span>v2.4-BME280-INT
          </div>
        </div>
      </div>
    </div>
  );
}
