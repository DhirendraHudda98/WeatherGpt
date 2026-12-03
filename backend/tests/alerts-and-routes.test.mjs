import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import request from "supertest";
import { generateAlerts } from "../utils/alerts.js";

process.env.NODE_ENV = "test";
const tmpCacheFile = path.join(os.tmpdir(), `weathergpt-test-cache-${process.pid}.json`);
process.env.CACHE_FILE_PATH = tmpCacheFile;
test.after(() => {
  try {
    if (fs.existsSync(tmpCacheFile)) fs.unlinkSync(tmpCacheFile);
  } catch {}
});
const { default: app } = await import("../server.js");

test("generateAlerts covers every meteorological & AQI threshold boundary", () => {
  // 1. Green fallback when all values are normal
  const normal = generateAlerts({
    current: { temperature_2m: 25, relative_humidity_2m: 50, wind_speed_10m: 8, uv_index: 3, weather_code: 0 },
    daily: { temperature_2m_max: [28], temperature_2m_min: [16], precipitation_sum: [0, 0, 0], et0_fao_evapotranspiration: [3] },
  });
  assert.equal(normal.length, 1);
  assert.equal(normal[0].id, "all-clear");
  assert.equal(normal[0].severity, "low");

  // 2. Thunderstorm + Extreme Heat + Severe Rain + Severe Wind + High UV + Severe AQI
  const severeCombo = generateAlerts({
    current: { temperature_2m: 42, relative_humidity_2m: 86, precipitation: 16, wind_speed_10m: 60, uv_index: 8, weather_code: 95 },
    daily: { temperature_2m_max: [43], temperature_2m_min: [28], precipitation_sum: [30, 5, 0], et0_fao_evapotranspiration: [6.5] },
    airQuality: { current: { us_aqi: 210, pm2_5: 130 } },
  });
  const ids = new Set(severeCombo.map((a) => a.id));
  assert.ok(ids.has("thunderstorm-lightning"));
  assert.ok(ids.has("extreme-heat"));
  assert.ok(ids.has("severe-rain"));
  assert.ok(ids.has("severe-wind"));
  assert.ok(ids.has("high-uv"));
  assert.ok(ids.has("severe-aqi"));
  assert.ok(ids.has("humidity-fungal"));
  assert.ok(ids.has("dry-spell-et0"));

  // 3. Frost + Dense Fog + Moderate Rain + Moderate Humidity + Moderate UV + High AQI
  const modCombo = generateAlerts({
    current: { temperature_2m: 4, relative_humidity_2m: 80, precipitation: 0, wind_speed_10m: 40, uv_index: 6, weather_code: 45 },
    daily: { temperature_2m_max: [18], temperature_2m_min: [4], precipitation_sum: [0, 20, 26] },
    airQuality: { current: { us_aqi: 160 } },
  });
  const ids2 = new Set(modCombo.map((a) => a.id));
  assert.ok(ids2.has("frost-cold-wave"));
  assert.ok(ids2.has("dense-fog"));
  assert.ok(ids2.has("heavy-rain"));
  assert.ok(ids2.has("strong-wind"));
  assert.ok(ids2.has("moderate-humidity"));
  assert.ok(ids2.has("moderate-uv"));
  assert.ok(ids2.has("high-aqi"));
});

test("GET /api/health returns service diagnostics and rate-limit headers", async () => {
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "ok");
  assert.equal(typeof res.body.uptime, "number");
  assert.equal(typeof res.body.groqConfigured, "boolean");
  assert.equal(typeof res.body.supabaseConfigured, "boolean");
  assert.ok(res.headers["ratelimit-limit"]);
});

test("GET /api/weather validates params and serves mocked Open-Meteo response", async () => {
  const bad = await request(app).get("/api/weather?lat=120&lon=77");
  assert.equal(bad.status, 400);

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("api.open-meteo.com")) {
      return {
        ok: true,
        json: async () => ({
          current: { temperature_2m: 26, relative_humidity_2m: 55, wind_speed_10m: 8, weather_code: 0 },
          daily: { temperature_2m_max: [30], temperature_2m_min: [18], precipitation_sum: [0] },
          hourly: { time: ["2026-12-03T10:00"], temperature_2m: [26], precipitation: [0] },
          timezone: "Asia/Kolkata",
        }),
      };
    }
    throw new Error("Unexpected URL");
  };

  try {
    const ok = await request(app).get("/api/weather?lat=28.61&lon=77.23&days=3&cityName=Delhi");
    assert.equal(ok.status, 200);
    assert.equal(ok.body.offline, false);
    assert.equal(ok.body.data_source, "open-meteo");
    assert.equal(ok.body.forecast.current.temperature_2m, 26);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("POST /api/ask tests online Groq path, Ollama fallback, and 503 when both fail", async () => {
  const origFetch = globalThis.fetch;
  const origGroqKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";

  try {
    // 1. Online Groq succeeds
    globalThis.fetch = async (url) => {
      if (String(url).includes("api.groq.com")) {
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: "Safe to spray before 10 AM." } }] }),
        };
      }
      throw new Error("Offline");
    };

    const r1 = await request(app)
      .post("/api/ask")
      .send({ city: { name: "Delhi" }, forecast: { current: { temperature_2m: 25 } }, question: "Safe to spray?", language: "en" });
    assert.equal(r1.status, 200);
    assert.equal(r1.body.provider, "online");
    assert.equal(r1.body.offline, false);

    // 2. Groq fails -> Ollama fallback succeeds
    globalThis.fetch = async (url) => {
      if (String(url).includes("api.groq.com")) {
        throw new Error("Groq unreachable");
      }
      if (String(url).includes("11434/api/chat")) {
        return {
          ok: true,
          json: async () => ({ message: { content: "Offline advice: calm wind today." } }),
        };
      }
      throw new Error("Offline");
    };

    const r2 = await request(app)
      .post("/api/ask")
      .send({ city: { name: "Delhi" }, forecast: { current: { temperature_2m: 25 } }, question: "Safe to spray?", language: "en" });
    assert.equal(r2.status, 200);
    assert.equal(r2.body.provider, "offline-fallback");
    assert.equal(r2.body.offline, true);

    // 3. Both fail -> 503
    globalThis.fetch = async () => {
      throw new Error("All down");
    };
    const r3 = await request(app)
      .post("/api/ask")
      .send({ city: { name: "Delhi" }, forecast: { current: { temperature_2m: 25 } }, question: "Safe to spray?", language: "en" });
    assert.equal(r3.status, 503);
  } finally {
    globalThis.fetch = origFetch;
    if (origGroqKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = origGroqKey;
  }
});
