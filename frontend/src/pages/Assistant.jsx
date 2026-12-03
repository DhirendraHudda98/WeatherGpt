import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion } from "motion/react";
import { useWeatherContext } from "../context/WeatherContext.jsx";
import { LANGUAGES, SUGGESTED_QUESTIONS_BY_LANG } from "../i18n/translations.js";
import { getSessionId } from "../utils/session.js";

export default function Assistant() {
  const {
    city,
    weatherData,
    airQualityData,
    alerts,
    isOffline,
    dataSource,
    language,
    setLanguage,
    langMeta,
    selectedCrop,
    t,
  } = useWeatherContext();

  const createWelcomeMsg = (cityName) => ({
    id: "welcome",
    role: "assistant",
    text: `Hello! I am WeatherGPT — your offline-first AI weather & agro advisory assistant powered by a local LLM (Ollama llama3.2:1b). I can advise you in 11 Indian languages. Ask me anything about ${cityName}!`,
    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  });

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("weathergpt_chat_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [createWelcomeMsg(city.name)];
  });

  useEffect(() => {
    try {
      localStorage.setItem("weathergpt_chat_history", JSON.stringify(messages.slice(-40)));
    } catch {}
  }, [messages]);

  const clearChat = () => {
    window.speechSynthesis?.cancel();
    const reset = [createWelcomeMsg(city.name)];
    setMessages(reset);
    try {
      localStorage.setItem("weathergpt_chat_history", JSON.stringify(reset));
    } catch {}
  };
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speechError, setSpeechError] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [autoSpeak, setAutoSpeak] = useState(false);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // Hydrate chat history from Supabase if localStorage only has welcome message
  useEffect(() => {
    const hasLocalHistory = messages.length > 1;
    if (hasLocalHistory) return;

    fetch("/api/chat-history?limit=10", {
      headers: { "X-Session-Id": getSessionId() },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.history?.length > 0) {
          const hydrated = [createWelcomeMsg(city.name)];
          data.history.forEach((row) => {
            const ts = row.created_at
              ? new Date(row.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "";
            hydrated.push({ id: `q-${row.id}`, role: "user", text: row.question, timestamp: ts });
            if (row.ai_answer) {
              hydrated.push({
                id: `a-${row.id}`,
                role: "assistant",
                text: row.ai_answer,
                model: row.model_used || "Cloud/Local",
                timestamp: ts,
              });
            }
          });
          setMessages(hydrated);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Multilingual Speech Synthesis (Text-to-Speech)
  const speakMessage = (id, text) => {
    if (!window.speechSynthesis) {
      setSpeechError("Speech synthesis not supported in this browser.");
      return;
    }

    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel(); // Stop any ongoing speech
    const cleanText = text.replace(/[*_#`]/g, ""); // strip markdown formatting
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = language === "en" ? 0.95 : 0.9;
    utterance.pitch = 1.0;

    // Use active language speech locale (en-IN, hi-IN, ta-IN, or-IN, bn-IN, etc.)
    const targetLang = langMeta?.speechLocale || "en-IN";
    utterance.lang = targetLang;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = targetLang.split("-")[0];
    const selectedVoice =
      voices.find((v) => v.lang === targetLang) ||
      voices.find((v) => v.lang.startsWith(langPrefix)) ||
      voices.find((v) => v.lang === "en-IN") ||
      voices[0];

    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  // Configure Web Speech API for voice input (Speech-to-Text)
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = langMeta?.speechLocale || "en-IN";

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };

      recognition.onerror = (event) => {
        console.warn("Speech recognition error:", event.error);
        setIsListening(false);
        if (event.error === "audio-capture") {
          setSpeechError(
            language === "hi"
              ? "माइक्रोफ़ोन नहीं मिला या किसी अन्य ऐप द्वारा उपयोग में है। कृपया Windows Settings → Privacy → Microphone जांचें या टाइप करें।"
              : "No working microphone detected (audio-capture). Check Windows Settings → Privacy → Microphone, ensure a mic is connected, or type your question."
          );
        } else if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setSpeechError(
            "Microphone access denied. Click the 🔒 icon in your browser address bar and allow Microphone access."
          );
        } else if (event.error === "network") {
          setSpeechError(
            "Browser voice-to-text is blocked (Brave/offline/firewall blocks Google Speech). Type your question or use Microsoft Edge."
          );
        } else if (event.error !== "no-speech") {
          setSpeechError(`Voice input error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [language]);

  const toggleVoiceInput = async () => {
    if (!recognitionRef.current) {
      setSpeechError("Speech recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      return;
    }

    setSpeechError(null);

    // Pre-verify microphone availability & trigger permission cleanly
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Release stream immediately so SpeechRecognition can capture audio exclusively
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const msg =
          err.name === "NotFoundError" || err.name === "DevicesNotFoundError"
            ? "No microphone hardware found. Please connect a mic or type your question below."
            : err.name === "NotAllowedError" || err.name === "PermissionDeniedError"
            ? "Microphone permission denied. Allow microphone access in browser settings."
            : `Microphone error (${err.name}): ${err.message}`;
        setSpeechError(msg);
        return;
      }
    }

    try {
      recognitionRef.current.lang = langMeta?.speechLocale || "en-IN";
      recognitionRef.current.start();
    } catch (e) {
      console.warn("Voice start error:", e);
      setSpeechError("Could not start voice capture. Please try again or type your question.");
    }
  };

  // Record audio clip via MediaRecorder -> /api/transcribe (works in Brave/Firefox/Chrome/Edge)
  const toggleAudioClipRecorder = async () => {
    if (isRecordingClip && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingClip(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setSpeechError("Audio recording is not supported in this browser.");
      return;
    }

    setSpeechError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64 = String(reader.result || "").split(",")[1];
            const res = await fetch("/api/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || "audio/webm",
                language,
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              setSpeechError(data.error || "Transcription failed.");
            } else if (data.text) {
              setInput(data.text);
            }
            setTranscribing(false);
          };
          reader.readAsDataURL(blob);
        } catch (err) {
          setSpeechError(`Transcription error: ${err.message}`);
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingClip(true);
    } catch (err) {
      setSpeechError(`Microphone error (${err.name}): ${err.message}`);
    }
  };

  const handleSend = async (questionText) => {
    const q = (questionText || input).trim();
    if (!q || loading) return;

    const userMessage = {
      id: Date.now().toString(),
      role: "user",
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Session-Id": getSessionId(),
        },
        body: JSON.stringify({
          city,
          forecast: weatherData,
          airQuality: airQualityData,
          alerts,
          question: q,
          language, // Pass language choice to backend
          crop: selectedCrop,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: "assistant",
            isError: true,
            text:
              data.answer ||
              data.error ||
              "Local AI service is not running. Please start Ollama with 'ollama serve' and ensure model 'llama3.2:1b' is downloaded.",
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      } else {
        const replyId = (Date.now() + 1).toString();
        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: "assistant",
            text: data.answer,
            model: data.model || "llama3.2:1b",
            isOffline: data.offline,
            dataSource: data.dataSource,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
        if (autoSpeak && data.answer) {
          speakMessage(replyId, data.answer);
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          isError: true,
          text: `Local Ollama LLM Connection Error: ${err.message}. Make sure Ollama is running at http://localhost:11434.`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = SUGGESTED_QUESTIONS_BY_LANG[language] || SUGGESTED_QUESTIONS_BY_LANG.en;

  return (
    <div className="flex flex-col h-[calc(100vh-160px)] max-h-[850px] min-h-[580px] bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
      {/* Assistant Header */}
      <div className="px-5 py-3.5 bg-slate-950/80 border-b border-slate-800/80 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl shadow-inner">
            🤖
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <span>WeatherGPT Agro Advisory</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-700/50">
                Offline-First LLM
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Context: <strong className="text-amber-300">{city.name}</strong> · Model:{" "}
              <strong className="text-slate-300">llama3.2:1b</strong> (Localhost:11434)
            </p>
          </div>
        </div>

        {/* Controls: Auto-Speak, Language Switcher & Offline Status */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Auto-Read Toggle */}
          <button
            type="button"
            onClick={() => {
              if (autoSpeak) window.speechSynthesis?.cancel();
              setAutoSpeak(!autoSpeak);
            }}
            title="Automatically read AI responses aloud in selected language"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1 ${
              autoSpeak
                ? "bg-emerald-950/80 text-emerald-300 border-emerald-500/60"
                : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-slate-200"
            }`}
          >
            <span>{autoSpeak ? "🔊" : "🔇"}</span>
            <span className="hidden sm:inline">{autoSpeak ? "Auto-Read ON" : "Auto-Read"}</span>
          </button>

          {/* Clear Chat History */}
          <button
            type="button"
            onClick={clearChat}
            title="Clear saved chat history"
            className="px-2.5 py-1.5 rounded-xl text-xs font-bold border bg-slate-900 text-slate-400 border-slate-700/80 hover:text-rose-300 hover:border-rose-500/40 transition-colors"
          >
            🗑️
          </button>

          {/* Language Selector (11 Indian Languages) */}
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Select Assistant Language"
            className="bg-slate-900 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs font-bold text-amber-300 focus:outline-none cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-slate-950 text-slate-100">
                {l.nativeName} ({l.name})
              </option>
            ))}
          </select>

          {isOffline || dataSource === "offline-cache" ? (
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-950/80 text-amber-300 border border-amber-600/60 font-semibold flex items-center gap-1.5 shadow-sm">
              <span>💾</span>
              <span className="hidden sm:inline">Offline Cache</span>
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-700/50 font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="hidden sm:inline">Live Synced</span>
            </span>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.map((m) => {
          const isUser = m.role === "user";
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"} max-w-3xl ${
                isUser ? "ml-auto" : "mr-auto"
              }`}
            >
              <div
                className={`rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm leading-relaxed shadow-lg ${
                  isUser
                    ? "bg-amber-500 text-slate-950 font-medium rounded-tr-none"
                    : m.isError
                    ? "bg-rose-950/60 border border-rose-800 text-rose-200 rounded-tl-none"
                    : "glass-card rounded-tl-none"
                }`}
              >
                {!isUser && (
                  <div className="flex items-center justify-between gap-2 mb-1.5 text-[10px] font-bold text-amber-400">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span>WeatherGPT Advisory</span>
                      {m.model && (
                        <span className="text-slate-400 font-normal">[{m.model}]</span>
                      )}
                      {m.provider && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 text-slate-200 font-semibold">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              m.provider === "online" ? "bg-emerald-400" : "bg-amber-400"
                            }`}
                            aria-hidden="true"
                          />
                          <span>
                            {m.provider === "online"
                              ? "Groq Cloud · Weather + Disaster Context"
                              : "Local Ollama · Offline Cache"}
                          </span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakMessage(m.id, m.text)}
                      title={speakingId === m.id ? "Stop voice audio" : "Listen to advisory (Text-to-Speech)"}
                      className={`px-2 py-0.5 rounded-lg text-[10px] flex items-center gap-1 transition-all ${
                        speakingId === m.id
                          ? "bg-rose-900 text-rose-200 animate-pulse font-bold"
                          : "bg-slate-700/70 hover:bg-slate-750 text-slate-200 hover:text-amber-300"
                      }`}
                    >
                      <span>{speakingId === m.id ? "⏹️ Stop" : "🔊 Listen"}</span>
                    </button>
                  </div>
                )}
                {isUser ? (
                  <div className="whitespace-pre-line">{m.text}</div>
                ) : (
                  <div className="space-y-2 leading-relaxed">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        p: ({ children }) => <p className="mb-1.5 last:mb-0">{children}</p>,
                        ul: ({ children }) => <ul className="list-disc pl-4 space-y-1">{children}</ul>,
                        ol: ({ children }) => <ol className="list-decimal pl-4 space-y-1">{children}</ol>,
                        strong: ({ children }) => <strong className="font-bold text-amber-300">{children}</strong>,
                        code: ({ children }) => (
                          <code className="px-1.5 py-0.5 rounded bg-black/30 text-sky-300 text-[11px]">{children}</code>
                        ),
                      }}
                    >
                      {m.text}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
              <span className="text-[10px] text-slate-500 mt-1 px-1">{m.timestamp}</span>
            </motion.div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-slate-400 text-xs py-2">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></div>
            <span>
              {language === "hi"
                ? "WeatherGPT स्थानीय LLM (Ollama) से मौसम और कृषि सलाह तैयार कर रहा है…"
                : "WeatherGPT is reasoning over meteorological forecast parameters via local Ollama LLM…"}
            </span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Prompts */}
      <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/60 overflow-x-auto scrollbar-thin">
        <div className="flex gap-1.5 w-max">
          <span className="text-[11px] text-slate-500 font-bold self-center mr-1">
            {language === "hi" ? "सुझाव:" : "Suggestions:"}
          </span>
          {suggestions.map((q) => (
            <button
              key={q}
              onClick={() => handleSend(q)}
              disabled={loading}
              className="text-[11px] bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-amber-300 px-3 py-1 rounded-xl border border-slate-700/60 whitespace-nowrap transition-all active:scale-95 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {speechError && (
        <div className="px-4 py-1.5 bg-rose-950/70 text-rose-300 text-xs border-t border-rose-800/50 flex justify-between">
          <span>⚠️ {speechError}</span>
          <button onClick={() => setSpeechError(null)} className="text-rose-400 font-bold">
            ✕
          </button>
        </div>
      )}

      {/* Input bar with Voice Recognition Microphone */}
      <div className="p-3 sm:p-4 bg-slate-950/90 border-t border-slate-800">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          {/* Live Speech Mic Button */}
          <button
            type="button"
            onClick={toggleVoiceInput}
            title="Live Speech-to-Text (Chrome / Edge)"
            className={`p-3 rounded-2xl transition-all shadow-md flex items-center justify-center ${
              isListening
                ? "bg-rose-600 text-white animate-pulse ring-4 ring-rose-600/40"
                : "bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-amber-300 border border-slate-700"
            }`}
          >
            <span className="text-lg">{isListening ? "🛑" : "🎙️"}</span>
          </button>

          {/* Whisper Audio Clip Recorder (Works in Brave / Firefox / Chrome / Edge) */}
          <button
            type="button"
            onClick={toggleAudioClipRecorder}
            disabled={transcribing}
            title={
              isRecordingClip
                ? "Stop recording & transcribe via Whisper"
                : "Record voice clip (Works in Brave, Firefox, Chrome & Edge)"
            }
            className={`p-3 rounded-2xl transition-all shadow-md flex items-center justify-center ${
              isRecordingClip
                ? "bg-red-600 text-white animate-pulse ring-4 ring-red-600/40"
                : "bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-emerald-300 border border-slate-700 disabled:opacity-50"
            }`}
          >
            <span className="text-lg">{transcribing ? "⏳" : isRecordingClip ? "⏹️" : "🔴"}</span>
          </button>

          <input
            type="text"
            className="flex-1 bg-slate-900 border border-slate-700 focus:border-amber-500 rounded-2xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50 transition-all"
            placeholder={
              isListening
                ? language === "hi"
                  ? "सुन रहा हूँ… अब बोलिए"
                  : "Listening… speak into your microphone now"
                : language === "hi"
                ? "सवाल पूछें — जैसे: क्या कल बारिश होगी? क्या आज कीटनाशक छिड़कें?"
                : "Ask anything — e.g. Will it rain tomorrow? Should I spray crops today?"
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold px-5 py-3 rounded-2xl text-sm transition-all shadow-md shadow-amber-950/40 flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{loading ? "…" : language === "hi" ? "पूछें" : "Send"}</span>
            <span>➔</span>
          </button>
        </form>
      </div>
    </div>
  );
}
