import { useState } from "react";
import { useCitySearch } from "../hooks/useWeather.js";

export default function CitySearch({ onSelectCity }) {
  const [input, setInput] = useState("");
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState(null);
  const { results, searching, searchError, searchCity, setResults } = useCitySearch();

  function handleSearch(e) {
    e.preventDefault();
    searchCity(input);
  }

  function handleSelect(place) {
    onSelectCity({
      name: place.name,
      admin1: place.admin1 || "",
      country: place.country || "",
      lat: place.latitude,
      lon: place.longitude,
      timezone: place.timezone || "auto",
    });
    setInput(`${place.name}${place.admin1 ? ", " + place.admin1 : ""}, ${place.country || ""}`);
    setResults([]);
  }

  async function handleGetLocation() {
    if (!navigator.geolocation) {
      setLocError("Geolocation is not supported by your browser");
      return;
    }
    setLocating(true);
    setLocError(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let cityName = "My Location";
        let admin1 = "";
        let country = "";

        try {
          const revRes = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          if (revRes.ok) {
            const revData = await revRes.json();
            cityName = revData.locality || revData.city || revData.principalSubdivision || "My Location";
            admin1 = revData.principalSubdivision || "";
            country = revData.countryName || "";
          }
        } catch {
          // If reverse geocoding fails, keep "My Location"
        }

        const cityObj = {
          name: cityName,
          admin1,
          country,
          lat: latitude,
          lon: longitude,
          timezone: "auto",
        };

        setInput(`${cityName}${admin1 ? ", " + admin1 : ""}`);
        onSelectCity(cityObj);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocError("Location access denied or unavailable. Please type your city name.");
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }

  return (
    <div className="relative">
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          className="input flex-1"
          placeholder="Search city — e.g. Delhi, Mumbai, Patna…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="btn-primary flex items-center gap-1.5" disabled={searching} type="submit">
          {searching ? "⏳" : "🔍"} <span>Search</span>
        </button>
        <button
          type="button"
          onClick={handleGetLocation}
          disabled={locating}
          title="Detect my current GPS location"
          className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold py-2 px-3.5 sm:px-4 rounded-xl transition-all shadow-md shadow-emerald-950/40 flex items-center gap-1.5 whitespace-nowrap active:scale-95"
        >
          <span>{locating ? "📡" : "📍"}</span>
          <span>{locating ? "Detecting…" : "Locate Me"}</span>
        </button>
      </form>

      {locError && <p className="text-amber-400 text-xs mt-2">⚠️ {locError}</p>}
      {searchError && <p className="text-red-400 text-sm mt-2">{searchError}</p>}

      {results.length > 0 && (
        <ul className="absolute z-20 left-0 right-0 mt-1.5 bg-slate-900/95 backdrop-blur-md border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden divide-y divide-slate-800">
          {results.map((place) => (
            <li key={place.id}>
              <button
                onClick={() => handleSelect(place)}
                className="w-full text-left px-4 py-3 hover:bg-amber-500/10 transition-colors flex items-center justify-between group"
              >
                <div>
                  <span className="font-bold text-white group-hover:text-amber-300 transition-colors">{place.name}</span>
                  {place.admin1 && <span className="text-slate-400 text-sm ml-2">{place.admin1}</span>}
                  <span className="text-slate-500 text-xs ml-2">{place.country}</span>
                </div>
                <span className="text-slate-500 text-xs font-mono">
                  {place.latitude?.toFixed(2)}°, {place.longitude?.toFixed(2)}°
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
