import { getWeatherInfo, formatDate, formatTime } from "../utils/weatherCodes.js";

function DayCard({
  date,
  maxTemp,
  minTemp,
  rain,
  rainProb,
  windMax,
  uvMax,
  weatherCode,
  isSelected,
  onClick,
}) {
  const info = getWeatherInfo(weatherCode);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`card flex flex-col gap-2 text-center min-w-[130px] transition-all cursor-pointer text-left ${
        isSelected
          ? "border-blue-500 ring-2 ring-blue-500/50 bg-blue-950/40 transform -translate-y-1 shadow-blue-900/30"
          : "hover:border-slate-600 hover:bg-slate-750"
      }`}
    >
      <div className="flex items-center justify-between">
        <p className={`text-xs font-semibold uppercase ${isSelected ? "text-blue-300" : "text-blue-400"}`}>
          {formatDate(date)}
        </p>
        <span className="text-xl" title={info.label}>{info.emoji}</span>
      </div>

      <div className="flex items-baseline justify-center gap-1.5 my-1">
        <span className="text-2xl font-bold text-white">{Math.round(maxTemp)}°</span>
        <span className="text-slate-400 text-sm">/ {Math.round(minTemp)}°</span>
      </div>

      <div className="text-xs text-slate-400 truncate">{info.label}</div>

      <div className="pt-2 border-t border-slate-700/60 space-y-1 text-left">
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">Rain:</span>
          <span className="text-blue-300 font-medium">{rain ?? 0} mm</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">Prob:</span>
          <span className="text-indigo-300">{rainProb ?? 0}%</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">Wind:</span>
          <span>{Math.round(windMax)} km/h</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-slate-400">UV:</span>
          <span className="text-yellow-400 font-medium">{uvMax ?? "—"}</span>
        </div>
      </div>
    </button>
  );
}

export default function ForecastCard({ daily, selectedDayIndex = 0, onSelectDay }) {
  if (!daily || !daily.time) return null;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold text-white">📅 Daily Outlook</h2>
        <span className="text-xs text-slate-400">Click any day for full analysis</span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
        {daily.time.map((date, i) => (
          <DayCard
            key={date}
            date={date}
            maxTemp={daily.temperature_2m_max[i]}
            minTemp={daily.temperature_2m_min[i]}
            rain={daily.precipitation_sum[i]}
            rainProb={daily.precipitation_probability_max[i]}
            windMax={daily.wind_speed_10m_max[i]}
            uvMax={daily.uv_index_max[i]}
            weatherCode={daily.weather_code?.[i]}
            isSelected={selectedDayIndex === i}
            onClick={() => onSelectDay && onSelectDay(i)}
          />
        ))}
      </div>
    </div>
  );
}
