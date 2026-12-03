import "dotenv/config";
import express from "express";
import cors from "cors";
import weatherRouter from "./routes/weather.js";
import aiRouter from "./routes/ai.js";

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "10mb" }));

// ── Routes ──────────────────────────────────────────────────────────────────
app.use("/api", weatherRouter);
app.use("/api", aiRouter);

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/", (_req, res) =>
  res.json({
    status: "WeatherGPT API running ✅",
    mode: "Offline-First AI Weather & Agro Advisory",
    endpoints: [
      "GET /api/search-city?city=Delhi",
      "GET /api/weather?lat=28.61&lon=77.23&days=7",
      "GET /api/air-quality?lat=28.61&lon=77.23",
      "GET /api/cache-status",
      "POST /api/ask",
    ],
  })
);

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error("Server Error:", err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`🌤  WeatherGPT Backend running at http://localhost:${PORT}`);
  console.log(`🧠  Local LLM configured at: ${process.env.OLLAMA_URL || "http://localhost:11434/api/chat"}`);
});
