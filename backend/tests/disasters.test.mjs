import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import {
  classifyEarthquakeAlert,
  normalizeUsgsEvents,
  normalizeNdmaAlerts,
  normalizeFloodForecast,
  disasterContextForPrompt,
  DISASTER_DISCLAIMER,
  clearDisasterMemoryCache,
} from "../utils/disasters.js";
import { createDisastersRouter } from "../routes/disasters.js";

test("classifyEarthquakeAlert enforces tsunami, magnitude, and distance rules", () => {
  assert.equal(classifyEarthquakeAlert(5.0, 900, 1).severity, "severe");
  assert.equal(classifyEarthquakeAlert(5.0, 900, 1).type, "tsunami");
  assert.equal(classifyEarthquakeAlert(6.7, 250, 0).severity, "severe");
  assert.equal(classifyEarthquakeAlert(5.8, 450, 0).severity, "high");
  assert.equal(classifyEarthquakeAlert(4.8, 700, 0).severity, "moderate");
  assert.equal(classifyEarthquakeAlert(5.2, 1500, 0).severity, "low");
});

test("normalizeUsgsEvents parses valid GeoJSON and tolerates malformed input", () => {
  assert.deepEqual(normalizeUsgsEvents(null), []);
  assert.deepEqual(normalizeUsgsEvents({ features: [null, { properties: {} }] }), []);

  const events = normalizeUsgsEvents({
    features: [
      {
        id: "eq1",
        properties: { mag: 6.2, place: "Near Andaman", time: Date.now(), tsunami: 1, url: "https://usgs.gov/eq1" },
        geometry: { coordinates: [92.7, 11.6, 15] },
      },
      {
        id: "eq2",
        properties: { mag: 3.1, place: "Tiny quake", time: Date.now(), tsunami: 0 },
        geometry: { coordinates: [77.2, 28.6, 10] },
      },
    ],
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].tsunami, 1);
  assert.equal(events[0].type, "tsunami");
  assert.equal(events[0].magnitude, 6.2);
});

test("normalizeNdmaAlerts parses SACHET alerts and never throws on malformed input", () => {
  assert.deepEqual(normalizeNdmaAlerts(undefined), []);
  assert.deepEqual(normalizeNdmaAlerts({ alerts: ["bad-entry"] }), []);

  const alerts = normalizeNdmaAlerts([
    {
      identifier: "ndma-1",
      disaster_type: "Heavy Rain",
      severity: "Orange",
      area_description: "Coastal Odisha",
      warning_message: "Heavy rainfall expected over coastal districts.",
      polygon: "20.29,85.82 20.30,85.85",
    },
  ]);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].source, "NDMA SACHET");
  assert.equal(alerts[0].severity, "high");
  assert.equal(alerts[0].latitude, 20.29);
});

test("normalizeFloodForecast computes peak discharge and tolerates missing data", () => {
  assert.equal(normalizeFloodForecast(null).available, false);
  const flood = normalizeFloodForecast({
    daily: {
      time: ["2026-12-03", "2026-12-04"],
      river_discharge: [120, 640],
    },
  });
  assert.equal(flood.available, true);
  assert.equal(flood.todayDischarge, 120);
  assert.equal(flood.maxDischarge, 640);
  assert.equal(flood.severity, "moderate");
});

test("disasterContextForPrompt summarizes nearby quakes, NDMA alerts, and flood risk", () => {
  const txt = disasterContextForPrompt(
    {
      worldwide: [
        { type: "earthquake", magnitude: 5.5, place: "Haryana", latitude: 28.7, longitude: 77.1, depthKm: 10, tsunami: 0 },
      ],
      indiaAlerts: [{ severity: "high", title: "Thunderstorm", area: "Delhi" }],
      flood: { available: true, summary: "Moderate river discharge (640 m³/s peak)." },
    },
    28.61,
    77.23
  );
  assert.match(txt, /USGS EARTHQUAKE/);
  assert.match(txt, /NDMA SACHET HIGH/);
  assert.match(txt, /Open-Meteo Flood/);
});

test("GET /api/disasters validates coords, serves live snapshot, and falls back to offline cache", async () => {
  clearDisasterMemoryCache();
  let saved = null;

  const router = createDisastersRouter({
    getSnapshotFn: async (lat, lon) => ({
      nearby: [{ id: "eq1", title: "M5.5 Quake", severity: "high", distanceKm: 50 }],
      worldwide: [],
      indiaAlerts: [],
      flood: { available: false, daily: [] },
      summary: { nearbyCount: 1 },
      sources: { usgs: { ok: true }, ndma: { ok: true }, flood: { ok: false } },
      disclaimer: DISASTER_DISCLAIMER,
    }),
    readCacheFn: async () => ({ lastDisasters: saved }),
    saveCacheFn: async (snap) => {
      saved = { ...snap, fetchedAt: "2026-12-03T12:00:00.000Z" };
    },
  });

  const app = express();
  app.use("/api", router);

  const bad = await request(app).get("/api/disasters?lat=200&lon=77");
  assert.equal(bad.status, 400);

  const ok = await request(app).get("/api/disasters?lat=28.61&lon=77.23");
  assert.equal(ok.status, 200);
  assert.equal(ok.body.offline, false);
  assert.equal(ok.body.nearby.length, 1);
  assert.equal(ok.body.disclaimer, DISASTER_DISCLAIMER);

  const offlineRouter = createDisastersRouter({
    getSnapshotFn: async () => {
      throw new Error("Network down");
    },
    readCacheFn: async () => ({ lastDisasters: saved }),
    saveCacheFn: async () => {},
  });
  const offlineApp = express();
  offlineApp.use("/api", offlineRouter);

  const offRes = await request(offlineApp).get("/api/disasters?lat=28.61&lon=77.23");
  assert.equal(offRes.status, 200);
  assert.equal(offRes.body.offline, true);
  assert.equal(offRes.body.nearby.length, 1);
});
