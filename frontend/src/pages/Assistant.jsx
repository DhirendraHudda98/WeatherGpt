import { useState, useEffect, useRef } from "react";
import CitySearch from "../components/CitySearch.jsx";
import { useChat } from "../hooks/useChat.js";

const DEFAULT_CITY = { name: "Delhi", admin1: "Delhi", lat: 28.61, lon: 77.23 };

const SUGGESTED = [
  "Will it rain tomorrow in Delhi?",
  "Is it safe to spray pesticides today?",
  "Should I carry an umbrella today?",
  "What is the best time for irrigation this week?",
  "Is there a flood or storm risk nearby?",
  "कल बारिश होगी क्या?",
  "Fasal ko paani dene ka sahi time kya hai?",
];

export default function Assistant() {
  const [city, setCity] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_city");
      return saved ? JSON.parse(saved) : DEFAULT_CITY;
    } catch {
      return DEFAULT_CITY;
    }
  });

  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const { messages, loading, ask } = useChat();
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function handleSend(text) {
    const q = (text ?? input).trim();
    if (!q) return;
    setInput("");
    ask(q, city.name, city.lat, city.lon);
  }

  function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  // Voice Input (Web Speech Recognition)
  function toggleSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Try Chrome or Edge!");
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN"; // Supports English/Hindi accent
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => setListening(false);
      recognition.onerror = () => setListening(false);

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInput(transcript);
        }
      };

      recognition.start();
    } catch (e) {
      console.error(e);
      setListening(false);
    }
  }

  // Text to Speech (Read Aloud)
  function speakText(text, index) {
    if (!window.speechSynthesis) return;

    if (speakingIdx === index) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingIdx(null);
    utterance.onerror = () => setSpeakingIdx(null);

    setSpeakingIdx(index);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-2">
            <span>🤖 AI Agro & Weather Advisory</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Grounded by live Open-Meteo forecasts, alerts, and ESP32 telemetry. Answers in English & Hinglish.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs bg-slate-900/80 border border-amber-500/20 px-3.5 py-1.5 rounded-xl text-slate-300 self-start sm:self-auto">
          <span>📍 Answering for:</span>
          <span className="font-bold text-amber-300">{city.name}</span>
        </div>
      </div>

      <CitySearch onSelectCity={setCity} />

      {/* Suggested Questions */}
      <div>
        <p className="label mb-2">Recommended Prompts</p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED.map((q) => (
            <button
              key={q}
              onClick={() => handleSend(q)}
              className="bg-slate-800/80 hover:bg-slate-750 text-slate-300 hover:text-amber-300 border border-slate-700/80 hover:border-amber-500/40 text-xs py-1.5 px-3 rounded-xl transition-all font-medium"
              disabled={loading}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Conversation Box */}
      <div className="card min-h-[340px] max-h-[520px] overflow-y-auto space-y-4 flex flex-col p-5 bg-slate-950/60 border-amber-500/20">
        {messages.length === 0 && (
          <div className="text-center py-16 text-slate-500 flex flex-col items-center justify-center gap-2">
            <span className="text-4xl opacity-70">🌾</span>
            <p className="text-slate-400 font-medium">Ask any question above or tap the microphone to speak.</p>
            <p className="text-xs text-slate-600">The assistant evaluates forecast rain, temperature, wind, and active alerts.</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4.5 py-3.5 text-sm leading-relaxed shadow-lg ${
                msg.role === "user"
                  ? "bg-gradient-to-r from-amber-600 to-amber-700 text-white font-medium border border-amber-500/40"
                  : "bg-slate-850/90 text-slate-100 border border-amber-500/20"
              }`}
            >
              {msg.role === "assistant" && (
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-700/60 text-xs">
                  <span className="text-amber-400 font-bold tracking-wider uppercase font-heritage">
                    🌾 WeatherGPT Advisory
                  </span>
                  <button
                    onClick={() => speakText(msg.text, i)}
                    title={speakingIdx === i ? "Stop Speaking" : "Read Aloud"}
                    className="text-slate-400 hover:text-amber-300 transition-colors p-1"
                  >
                    {speakingIdx === i ? "⏹ Stop" : "🔊 Listen"}
                  </button>
                </div>
              )}
              <p className="whitespace-pre-line">{msg.text}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-800/80 border border-amber-500/30 rounded-2xl px-4 py-3 text-sm text-amber-300 flex items-center gap-2 animate-pulse">
              <span>🌾</span>
              <span>Evaluating meteorological telemetry & crafting advisory…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Form with Voice Button */}
      <div className="flex gap-2">
        <textarea
          className="input resize-none flex-1 h-14 py-3"
          placeholder="Ask about weather, spraying, irrigation, heat, travel… (Enter to send)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          disabled={loading}
        />

        <button
          type="button"
          onClick={toggleSpeechRecognition}
          title={listening ? "Listening... Click to stop" : "Speak question"}
          className={`px-4 rounded-xl border transition-all flex items-center justify-center text-lg ${
            listening
              ? "bg-red-600 text-white border-red-400 animate-pulse"
              : "bg-slate-800 text-amber-300 border-slate-700 hover:border-amber-500/50"
          }`}
        >
          {listening ? "🔴" : "🎙️"}
        </button>

        <button
          className="btn-primary self-end h-14 px-6 flex items-center gap-1.5 font-bold"
          onClick={() => handleSend()}
          disabled={loading || !input.trim()}
        >
          {loading ? "⏳" : "Send ➤"}
        </button>
      </div>
    </div>
  );
}
