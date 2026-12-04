import React, { useState, useEffect } from "react";
import { useWeatherContext } from "../context/WeatherContext.jsx";

export default function OfflineStatusPage() {
  const { isOffline, lastUpdated, cacheStatus, fetchCacheStatus, city } = useWeatherContext();
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState(null);

  useEffect(() => {
    fetchCacheStatus();
  }, [fetchCacheStatus]);

  const testOfflineLLM = async () => {
    setTestingAi(true);
    setAiTestResult(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Test verification: summarize current offline advisory rules in one sentence.",
        }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      if (!res.ok) {
        setAiTestResult({ error: data?.error || `HTTP ${res.status}` });
      } else {
        setAiTestResult(data);
      }
    } catch (err) {
      setAiTestResult({ error: err.message });
    } finally {
      setTestingAi(false);
    }
  };

  const ollama = cacheStatus?.ollama;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-4 border-b border-slate-800">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
          <span>💾</span>
          <span>Offline Resilience & System Diagnostics</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Verify local offline forecast caching, Ollama local inference connectivity, and offline storage.
        </p>
      </div>

      {/* Grid of Diagnostic Health Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Network Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Internet State
              </span>
              <span className="text-xl">{isOffline ? "🔌" : "🌐"}</span>
            </div>
            <p className="text-xl font-black text-white">
              {isOffline ? "Offline Mode" : "Online Connected"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isOffline
                ? "Browser or network is disconnected. Using offline cache."
                : "Connected to internet. Live Open-Meteo updates active."}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                isOffline
                  ? "bg-amber-950 text-amber-300 border border-amber-600/50"
                  : "bg-emerald-950 text-emerald-300 border border-emerald-600/50"
              }`}
            >
              {isOffline ? "● Running from Cache" : "● Live Network Available"}
            </span>
          </div>
        </div>

        {/* 2. Forecast Cache Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Local Cache File
              </span>
              <span className="text-xl">📁</span>
            </div>
            <p className="text-xl font-black text-white">
              {cacheStatus?.hasCache ? "Cache Available" : "No Cache Found"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              City: <strong className="text-slate-200">{cacheStatus?.city || city.name}</strong>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Saved at: {lastUpdated ? new Date(lastUpdated).toLocaleString() : "Not cached yet"}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <span className="text-xs text-emerald-400 font-semibold">
              backend/offlineCache.json
            </span>
          </div>
        </div>

        {/* 3. Ollama LLM Status */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Local Ollama LLM
              </span>
              <span className="text-xl">🧠</span>
            </div>
            <p className="text-xl font-black text-white">
              {ollama?.online ? "Ollama Active" : "Ollama Offline"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Model: <strong className="text-amber-300">{ollama?.configuredModel || "llama3.2:1b"}</strong>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Port: localhost:11434
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800">
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                ollama?.online
                  ? "bg-emerald-950 text-emerald-300 border border-emerald-600/50"
                  : "bg-rose-950 text-rose-300 border border-rose-600/50"
              }`}
            >
              {ollama?.online ? "● Localhost Ready" : "● Not Detected"}
            </span>
          </div>
        </div>
      </div>

      {/* Test Local Offline LLM Inference */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span>⚡</span>
              <span>Test Local Offline Inference</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Sends an immediate sample request to the local backend and Ollama API without needing internet.
            </p>
          </div>

          <button
            type="button"
            onClick={testOfflineLLM}
            disabled={testingAi}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs sm:text-sm transition-all disabled:opacity-50"
          >
            {testingAi ? "Querying Local Model…" : "Ping Local LLM"}
          </button>
        </div>

        {aiTestResult && (
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed ${
              aiTestResult.error
                ? "bg-rose-950/40 border-rose-800 text-rose-300"
                : "bg-slate-950/80 border-emerald-700/50 text-slate-200"
            }`}
          >
            {aiTestResult.error ? (
              <div>
                <p className="font-bold text-rose-400">Connection Failed:</p>
                <p className="mt-1">{aiTestResult.error}</p>
                <p className="text-xs text-slate-400 mt-2">
                  Follow the Ollama setup instructions below to install and run the local model.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between font-bold text-emerald-400 mb-1">
                  <span>
                    {aiTestResult.offline
                      ? "✅ Local LLM Responded Successfully (Offline)"
                      : "✅ AI Responded Successfully (Online Cloud)"}
                  </span>
                  <span className="text-slate-400 font-normal">Model: {aiTestResult.model}</span>
                </div>
                <p className="text-slate-100">{aiTestResult.answer}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step-by-Step Offline Setup Guide */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span>🛠️</span>
          <span>How to Run & Verify Offline Mode</span>
        </h2>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
            <h3 className="font-bold text-amber-300 text-sm mb-1">Step 1: Install Ollama</h3>
            <p className="text-slate-400">
              Download and run the official Windows installer from{" "}
              <a
                href="https://ollama.com/download/windows"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 underline font-semibold"
              >
                https://ollama.com/download/windows
              </a>
              . After installation, verify in your terminal:
            </p>
            <pre className="bg-slate-900 p-2.5 rounded-xl mt-2 text-emerald-400 font-mono text-xs overflow-x-auto">
              ollama --version
            </pre>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
            <h3 className="font-bold text-amber-300 text-sm mb-1">
              Step 2: Pull the Compact 1.3 GB Offline Model (One-Time)
            </h3>
            <p className="text-slate-400">
              Download the <strong>llama3.2:1b</strong> lightweight model (~1.3 GB). It is permanently saved to your disk:
            </p>
            <pre className="bg-slate-900 p-2.5 rounded-xl mt-2 text-emerald-400 font-mono text-xs overflow-x-auto">
              ollama pull llama3.2:1b
            </pre>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
            <h3 className="font-bold text-amber-300 text-sm mb-1">
              Step 3: Start Ollama Server
            </h3>
            <p className="text-slate-400">
              Ollama starts automatically on Windows or you can run:
            </p>
            <pre className="bg-slate-900 p-2.5 rounded-xl mt-2 text-emerald-400 font-mono text-xs overflow-x-auto">
              ollama serve
            </pre>
          </div>

          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
            <h3 className="font-bold text-amber-300 text-sm mb-1">
              Step 4: Test Real Disconnected Offline Mode
            </h3>
            <p className="text-slate-400">
              1. Turn off your laptop's Wi-Fi or mobile hotspot.
              <br />
              2. Open WeatherGPT in your browser.
              <br />
              3. The app will immediately display the "Offline Mode — using last cached forecast" badge.
              <br />
              4. Ask any agricultural question in the AI Assistant; your local Ollama model will answer without requiring any internet connection!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
