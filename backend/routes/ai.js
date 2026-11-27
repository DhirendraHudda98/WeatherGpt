import { Router } from "express";
import fetch from "node-fetch";
import { supabase } from "../utils/supabase.js";
import { generateAlerts } from "../utils/alerts.js";

const router = Router();

// ── LLM provider helpers ─────────────────────────────────────────────────────

let resolvedGroqModel = process.env.GROQ_MODEL || null;

async function getGroqModel() {
  if (resolvedGroqModel) return resolvedGroqModel;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
    });

    if (res.ok) {
      const data = await res.json();
      const ids = (data.data || []).map((m) => m.id);
      console.log("Available Groq models for your key:", ids);

      const preferred = [
        "llama-3.3-70b-versatile",
        "llama-3.1-70b-versatile",
        "llama-3.2-3b-preview",
        "llama-3.2-1b-preview",
        "llama3-70b-8192",
        "mixtral-8x7b-32768",
        "gemma2-9b-it",
      ];

      for (const p of preferred) {
        if (ids.includes(p)) {
          resolvedGroqModel = p;
          console.log(`✅ Auto-selected active Groq model: ${resolvedGroqModel}`);
          return resolvedGroqModel;
        }
      }

      // Pick any text model that is not audio/whisper or guard
      const candidate = ids.find((id) => !id.includes("whisper") && !id.includes("guard"));
      if (candidate) {
        resolvedGroqModel = candidate;
        console.log(`✅ Selected Groq model: ${resolvedGroqModel}`);
        return resolvedGroqModel;
      }
    }
  } catch (err) {
    console.warn("Could not query Groq models list:", err.message);
  }

  // Fallback default
  resolvedGroqModel = "llama-3.3-70b-versatile";
  return resolvedGroqModel;
}

async function askGroq(systemPrompt, userMessage) {
  const modelToUse = await getGroqModel();

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: modelToUse,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.4,
      max_tokens: 500,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    // If the cached model failed, reset it so next call re-checks
    resolvedGroqModel = null;
    throw new Error(`Groq API error (${response.status}): ${err}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || "No response generated.";
}

async function askGemini(systemPrompt, userMessage) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `${systemPrompt}\n\n${userMessage}` }],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 500,
      },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${err}`);
  }
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "No response generated.";
}

async function callLLM(systemPrompt, userMessage) {
  const provider = (process.env.LLM_PROVIDER || "groq").toLowerCase();

  // If user explicitly chose Gemini or only has Gemini
  if (provider === "gemini" && process.env.GEMINI_API_KEY) {
    try {
      return await askGemini(systemPrompt, userMessage);
    } catch (geminiErr) {
      console.error("Gemini failed:", geminiErr.message);
      if (process.env.GROQ_API_KEY) {
        console.log("Falling back to Groq...");
        return await askGroq(systemPrompt, userMessage);
      }
      throw geminiErr;
    }
  }

  // Default: Try Groq first
  let groqError = null;
  if (process.env.GROQ_API_KEY) {
    try {
      return await askGroq(systemPrompt, userMessage);
    } catch (err) {
      groqError = err;
      console.error("Groq call failed:", err.message);
    }
  }

  // Fallback to Gemini only if a valid AI Studio key exists (starts with AIzaSy)
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.startsWith("AIzaSy")) {
    try {
      console.log("Falling back to Gemini...");
      return await askGemini(systemPrompt, userMessage);
    } catch (geminiErr) {
      console.error("Gemini fallback also failed:", geminiErr.message);
      throw new Error(`Groq failed (${groqError?.message || "unknown"}). Gemini also failed: ${geminiErr.message}`);
    }
  }

  if (groqError) {
    throw groqError;
  }

  throw new Error("No active LLM API keys found. Please check GROQ_API_KEY in .env");
}

// ── POST /api/ask ─────────────────────────────────────────────────────────────
router.post("/ask", async (req, res) => {
  const { question, city, lat, lon } = req.body;

  if (!question || question.trim() === "") {
    return res.status(400).json({ error: "question is required" });
  }

  try {
    // 1. Fetch forecast
    let forecast = null;
    if (lat && lon) {
      const fRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
          `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,` +
          `weather_code,wind_speed_10m,wind_direction_10m,surface_pressure` +
          `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,` +
          `precipitation_probability_max,wind_speed_10m_max` +
          `&forecast_days=7&temperature_unit=celsius&wind_speed_unit=kmh&timezone=auto`
      );
      forecast = fRes.ok ? await fRes.json() : null;
    }

    // 2. Fetch latest sensor reading
    let sensor = null;
    let history = [];
    if (supabase) {
      try {
        const { data: latest } = await supabase
          .from("sensor_readings")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        sensor = latest;

        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { data: hist } = await supabase
          .from("sensor_readings")
          .select("temperature,humidity,pressure,rain_mm,created_at")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(24);
        history = hist || [];
      } catch (e) {
        console.warn("Could not fetch sensor history from Supabase for AI:", e.message);
      }
    }

    // 3. Generate alerts
    const alerts = generateAlerts({ current: forecast?.current, daily: forecast?.daily, sensor });

    // 4. Build LLM context
    const currentWeather = forecast?.current
      ? `Temperature: ${forecast.current.temperature_2m}°C, ` +
        `Feels like: ${forecast.current.apparent_temperature}°C, ` +
        `Humidity: ${forecast.current.relative_humidity_2m}%, ` +
        `Precipitation: ${forecast.current.precipitation} mm, ` +
        `Wind: ${forecast.current.wind_speed_10m} km/h, ` +
        `Pressure: ${forecast.current.surface_pressure} hPa`
      : "Not available";

    const dailySummary = forecast?.daily
      ? forecast.daily.time
          .slice(0, 7)
          .map(
            (d, i) =>
              `${d}: High ${forecast.daily.temperature_2m_max[i]}°C, ` +
              `Low ${forecast.daily.temperature_2m_min[i]}°C, ` +
              `Rain ${forecast.daily.precipitation_sum[i]} mm, ` +
              `Rain prob ${forecast.daily.precipitation_probability_max[i]}%`
          )
          .join(" | ")
      : "Not available";

    const sensorSummary = sensor
      ? `Temp: ${sensor.temperature}°C, Humidity: ${sensor.humidity}%, ` +
        `Pressure: ${sensor.pressure} hPa, Rain: ${sensor.rain_mm} mm, ` +
        `Last reading: ${new Date(sensor.created_at).toLocaleString()}`
      : "No sensor data available";

    const alertSummary = alerts.map((a) => `[${a.severity.toUpperCase()}] ${a.title}: ${a.message}`).join("; ");

    const histSummary =
      history.length > 0
        ? `Last 24h avg temp: ${(history.reduce((s, r) => s + r.temperature, 0) / history.length).toFixed(1)}°C, ` +
          `avg humidity: ${(history.reduce((s, r) => s + r.humidity, 0) / history.length).toFixed(0)}%, ` +
          `total rain: ${history.reduce((s, r) => s + (r.rain_mm || 0), 0).toFixed(1)} mm`
        : "No recent history";

    const systemPrompt = `You are WeatherGPT, a smart weather assistant for Indian farmers and general users.
You have access to live Open-Meteo forecast data, ESP32 local sensor data, and weather alerts.
Always answer in simple English or Hinglish (mix of Hindi words and English).
Be concise, practical, and safety-focused. Never invent data.
If data is unavailable, clearly say so. Limit your answer to 4-5 sentences.
Give advice about farming, irrigation, travel, safety, and disaster preparedness when relevant.`;

    const userMessage = `City: ${city || "Unknown"}
Current Weather (Open-Meteo): ${currentWeather}
7-Day Forecast: ${dailySummary}
Live ESP32 Sensor: ${sensorSummary}
Sensor History (24h): ${histSummary}
Active Alerts: ${alertSummary}
User question: ${question}`;

    const answer = await callLLM(systemPrompt, userMessage);

    // 5. Save query to Supabase
    if (supabase) {
      await supabase.from("user_queries").insert({
        city_name: city || null,
        latitude: lat ? parseFloat(lat) : null,
        longitude: lon ? parseFloat(lon) : null,
        question,
        ai_answer: answer,
      });
    }

    res.json({ answer });
  } catch (err) {
    console.error("AI endpoint error:", err.message);
    res.status(502).json({ error: err.message });
  }
});

export default router;
