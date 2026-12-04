import React, { useState, useRef, useEffect } from "react";
import { useWeatherContext } from "../context/WeatherContext.jsx";

export default function CitySearch() {
  const {
    selectCity,
    useMyLocation,
    city,
    recentCities,
    favoriteCities,
    toggleFavoriteCity,
    loading,
    t,
    langMeta,
  } = useWeatherContext();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [transcribing, setTranscribing] = useState(false);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const debounceRef = useRef(null);

  const runSearch = async (text) => {
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/search-city?city=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "City search failed");
      }
      setResults(data);
      setActiveIndex(-1);
      if (data.length === 0) {
        setSearchError("No matching cities found. Try another spelling.");
      }
    } catch (err) {
      setSearchError(err.message);
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  // Debounced autocomplete on typing
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(() => {
      runSearch(query);
    }, 320);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const startWhisperClipRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setSearchError("Voice input is unsupported in this browser. Please type the city name.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 200) return;

        setTranscribing(true);
        const reader = new FileReader();
        reader.onloadend = async () => {
          try {
            const base64 = String(reader.result || "").split(",")[1];
            const res = await fetch("/api/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || "audio/webm",
                language: langMeta?.code || "en",
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              setSearchError(data.error || "Voice transcription unavailable offline. Type the city name.");
            } else if (data.text) {
              const cleaned = data.text.replace(/[.,!?]+$/, "").trim();
              setQuery(cleaned);
              runSearch(cleaned);
            }
          } catch {
            setSearchError("Voice transcription failed. Please type the city name.");
          } finally {
            setTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingClip(true);
      setSearchError(null);
    } catch (err) {
      setSearchError(
        err.name === "NotAllowedError"
          ? "Microphone permission denied. Allow mic access or type your city."
          : `Microphone error (${err.name}): ${err.message}`
      );
    }
  };

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = langMeta?.speechLocale || "en-IN";

      recognition.onstart = () => {
        setIsListening(true);
        setSearchError(null);
      };
      recognition.onresult = (event) => {
        const spokenCity = (event.results?.[0]?.[0]?.transcript || "").replace(/[.,!?]+$/, "").trim();
        setQuery(spokenCity);
        setIsListening(false);
        if (spokenCity) runSearch(spokenCity);
      };
      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === "audio-capture") {
          setSearchError("No working microphone detected. Check mic settings or type the city name.");
        } else if (event.error === "not-allowed") {
          setSearchError("Microphone permission denied. Allow mic access in browser settings.");
        } else if (event.error === "network") {
          startWhisperClipRecording();
        } else if (event.error !== "no-speech") {
          setSearchError(`Voice error: ${event.error}`);
        }
      };
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }
    return () => {
      if (recognitionRef.current) recognitionRef.current.abort();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
    };
  }, [langMeta?.speechLocale]);

  const toggleVoiceSearch = async () => {
    if (isRecordingClip && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingClip(false);
      return;
    }
    if (!recognitionRef.current) {
      await startWhisperClipRecording();
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      return;
    }
    setSearchError(null);
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        setSearchError(
          err.name === "NotFoundError"
            ? "No microphone found. Please connect a mic or type the city name."
            : err.name === "NotAllowedError"
            ? "Microphone permission denied. Allow mic access or type the city name."
            : `Microphone error: ${err.message}`
        );
        return;
      }
    }
    try {
      recognitionRef.current.start();
    } catch {
      await startWhisperClipRecording();
    }
  };

  const handleSelect = (place) => {
    selectCity({
      name: place.name,
      admin1: place.admin1 || "",
      country: place.country || "",
      latitude: place.latitude,
      longitude: place.longitude,
      timezone: place.timezone || "auto",
    });
    setResults([]);
    setActiveIndex(-1);
    setQuery("");
  };

  const handleKeyDown = (e) => {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === "Escape") {
      setResults([]);
      setActiveIndex(-1);
    }
  };

  const handleLocateMe = () => {
    setLocating(true);
    useMyLocation();
    setTimeout(() => setLocating(false), 1800);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    runSearch(query);
  };

  const isFav = (c) =>
    Boolean(c?.name) && favoriteCities.some((f) => f?.name && f.name.toLowerCase() === c.name.toLowerCase());

  return (
    <div className="relative w-full max-w-4xl mx-auto">
      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <input
            id="city-search-input"
            name="citySearch"
            type="text"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-label="Search city by name"
            className="input pr-9 text-sm min-h-[44px]"
            placeholder={
              isRecordingClip || isListening
                ? "Listening… speak city name"
                : t("searchPlaceholder")
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search text"
              onClick={() => {
                setQuery("");
                setResults([]);
              }}
              className="absolute right-3 top-3 text-slate-400 hover:text-amber-300 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleVoiceSearch}
            disabled={transcribing}
            aria-label={isListening || isRecordingClip ? "Stop listening" : "Speak city name"}
            title={
              isRecordingClip
                ? "Listening... click to stop & search"
                : isListening
                ? "Listening... click to stop"
                : "Speak city name (Microphone)"
            }
            className={`min-w-[44px] min-h-[44px] px-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-1.5 border focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
              isRecordingClip || isListening
                ? "bg-rose-600 text-white border-rose-400 animate-pulse"
                : "btn-secondary"
            }`}
          >
            <span>{transcribing ? "⏳" : isRecordingClip ? "⏹️" : isListening ? "🛑" : "🎙️"}</span>
            {(isRecordingClip || isListening) && <span className="text-xs">Listening…</span>}
          </button>

          <button
            type="submit"
            disabled={searching}
            className="btn-3d-shimmer min-h-[44px] px-4 text-sm flex items-center justify-center gap-1.5 flex-1 sm:flex-none disabled:opacity-50"
          >
            <span aria-hidden="true">{searching ? "⏳" : "🔍"}</span>
            <span>{searching ? "…" : t("searchBtn")}</span>
          </button>

          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating || loading}
            aria-label="Use my current GPS location"
            className="min-h-[44px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-emerald-300 focus:outline-none disabled:opacity-60"
          >
            <span aria-hidden="true">{locating ? "⏳" : "📍"}</span>
            <span className="hidden sm:inline">{locating ? "Locating…" : t("useLocationBtn")}</span>
            <span className="sm:hidden">{locating ? "…" : "Locate"}</span>
          </button>
        </div>
      </form>

      {/* Debounced Autocomplete Dropdown */}
      {results.length > 0 && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-2 glass-card liquid-chrome rounded-2xl shadow-2xl z-50 overflow-hidden divide-y divide-white/10"
        >
          <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider flex justify-between items-center" style={{ color: "var(--muted)" }}>
            <span>Matching Locations (Use ↑/↓ & Enter)</span>
            <button type="button" onClick={() => setResults([])} className="hover:text-amber-400">
              Close
            </button>
          </div>
          {results.map((place, idx) => (
            <div
              key={`${place.id || place.name}-${place.latitude}-${place.longitude}`}
              role="option"
              aria-selected={idx === activeIndex}
              className={`px-4 py-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                idx === activeIndex ? "bg-amber-500/20" : "hover:bg-white/5"
              }`}
              onClick={() => handleSelect(place)}
            >
              <div>
                <p className="font-semibold text-sm">
                  {place.name}
                  {place.admin1 ? `, ${place.admin1}` : ""}
                  {place.country ? `, ${place.country}` : ""}
                </p>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Lat: {Number(place.latitude).toFixed(2)}°, Lon: {Number(place.longitude).toFixed(2)}°
                </p>
              </div>
              <button
                type="button"
                aria-label={`Favorite ${place.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavoriteCity({
                    name: place.name,
                    admin1: place.admin1 || "",
                    country: place.country || "",
                    latitude: place.latitude,
                    longitude: place.longitude,
                    timezone: place.timezone || "auto",
                  });
                }}
                className="text-base px-2 py-1 rounded-lg hover:bg-white/10"
                title="Star / Favorite city"
              >
                {isFav(place) ? "⭐" : "☆"}
              </button>
            </div>
          ))}
        </div>
      )}

      {searchError && (
        <div role="alert" className="mt-2 text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-xl px-3 py-2">
          ⚠️ {searchError}
        </div>
      )}

      {/* Favorite & Recent City Chips */}
      {(favoriteCities.length > 0 || recentCities.length > 0) && (
        <div className="mt-2.5 flex items-center gap-1.5 flex-wrap text-xs">
          {favoriteCities.map((fav) => (
            <button
              key={`fav-${fav.name}`}
              type="button"
              onClick={() => selectCity(fav)}
              className={`px-2.5 py-1 rounded-full border font-semibold transition-colors flex items-center gap-1 ${
                city.name === fav.name
                  ? "bg-amber-500/20 border-amber-400 text-amber-300"
                  : "bg-white/5 border-white/10 hover:border-amber-400/50"
              }`}
            >
              <span>⭐</span>
              <span>{fav.name}</span>
            </button>
          ))}
          {recentCities
            .filter((r) => !isFav(r))
            .slice(0, 4)
            .map((rec) => (
              <button
                key={`rec-${rec.name}`}
                type="button"
                onClick={() => selectCity(rec)}
                className={`px-2.5 py-1 rounded-full border transition-colors ${
                  city.name === rec.name
                    ? "bg-amber-500/15 border-amber-400/60 text-amber-300 font-semibold"
                    : "bg-white/5 border-white/10 hover:border-white/25"
                }`}
                style={{ color: city.name === rec.name ? undefined : "var(--muted)" }}
              >
                🕒 {rec.name}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
