import "dotenv/config";
import express from "express";
import cors from "cors";
import weatherRouter from "./routes/weather.js";
import sensorRouter from "./routes/sensor.js";
import aiRouter from "./routes/ai.js";

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: "*" })); // Tighten in production
app.use(express.json());

// ── Routes ──────────────────────────────────────────────────────────────────
app.use("/api", weatherRouter);
app.use("/api", sensorRouter);
app.use("/api", aiRouter);

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/", (_req, res) => res.json({ status: "WeatherGPT API running ✅" }));

// ── Global error handler ─────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => console.log(`🌤  WeatherGPT backend listening on http://localhost:${PORT}`));
