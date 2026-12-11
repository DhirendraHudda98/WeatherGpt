import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import weatherRouter from "./routes/weather.js";
import aiRouter from "./routes/ai.js";
import disastersRouter from "./routes/disasters.js";
import { logger, httpLogger } from "./utils/logger.js";
import { checkOllamaStatus } from "./utils/ollama.js";
import { getCacheStatus } from "./utils/cache.js";

const app = express();
const PORT = process.env.PORT || 3000;

if (process.env.VERCEL) {
  app.set("trust proxy", 1);
}

app.use(httpLogger);

// ── Security Headers & CORS Allow-List ──────────────────────────────────────
app.use(helmet());

const allowedOrigins = [
  ...(process.env.CORS_ORIGINS || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
    : []),
];

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / curl requests with no Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
  })
);

// ── Rate Limiting ───────────────────────────────────────────────────────────
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again in a minute." },
});

const aiStrictLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI or transcription requests. Please wait a minute." },
});

app.use("/api", generalLimiter);
app.use("/api/ask", aiStrictLimiter);
app.use("/api/transcribe", aiStrictLimiter);

// ── Body Parsers (1 MB global; larger limit only for /api/transcribe) ───────
app.use("/api/transcribe", express.json({ limit: "8mb" }));
app.use(express.json({ limit: "1mb" }));

// ── Routes ──────────────────────────────────────────────────────────────────
app.use("/api", weatherRouter);
app.use("/api", aiRouter);
app.use("/api", disastersRouter);

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/", (_req, res) =>
  res.json({
    status: "WeatherGPT API running",
    mode: "Offline-First AI Weather & Agro Advisory",
    endpoints: [
      "GET /api/health",
      "GET /api/search-city?city=Delhi",
      "GET /api/reverse-geocode?lat=28.61&lon=77.23",
      "GET /api/weather?lat=28.61&lon=77.23&days=7",
      "GET /api/air-quality?lat=28.61&lon=77.23",
      "GET /api/air?lat=28.61&lon=77.23",
      "GET /api/history?lat=28.61&lon=77.23",
      "GET /api/india-alerts",
      "GET /api/disasters?lat=28.61&lon=77.23",
      "GET /api/cache-status",
      "POST /api/ask",
      "POST /api/transcribe",
      "GET /api/chat-history",
      "GET /api/ai/status",
    ],
  })
);

app.get("/api/health", async (_req, res) => {
  const [ollama, cache] = await Promise.all([checkOllamaStatus(), getCacheStatus()]);
  const cacheAgeMs = cache.lastUpdated ? Math.max(0, Date.now() - new Date(cache.lastUpdated).getTime()) : null;
  res.json({
    status: "ok",
    uptime: Math.round(process.uptime()),
    version: "1.0.0",
    ollama: ollama.online,
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
    supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    cacheAgeMs,
  });
});

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Request payload too large." });
  }
  if (err?.message === "Origin not allowed by CORS") {
    return res.status(403).json({ error: "CORS origin denied." });
  }
  const isProd = process.env.NODE_ENV === "production";
  logger.error({ err: err?.message }, "Unhandled server error");
  res.status(err?.status || 500).json({
    error: isProd ? "Internal server error" : err?.message || "Internal server error",
  });
});

if (!process.env.VERCEL && process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    logger.info({ port: PORT }, "WeatherGPT Backend listening");
  });
}

export default app;
