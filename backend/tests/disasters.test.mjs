import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import {
  haversineKm,
  classifyEarthquakeSeverity,
  normalizeUsgsEvents,
  normalizeGdacsEvents,
  filterNearbyAlerts,
  summarizeDisasters,
  disasterContextForPrompt,
  getDisasterSnapshot,
  clearDisasterMemoryCache,
} from "../utils/disasters.js";
import { createDisastersRouter } from "../routes/disasters.js";

const NOW = new Date("2026-12-03T12:00:00Z").getTime();
const HOURS_AGO = (h) => NOW - h * 3600000;

test("haversineKm computes Delhi-Mumbai distance accurately (~1135-1155 km)", () => {
  const km = haversineKm(28.6139, 77.209, 19.076, 72.8777);
  assert.ok(km > 1130 && km < 1165, `Expected ~1148 km, got ${km}`);
});

test("classifyEarthquakeSeverity enforces magnitude and 48h age thresholds", () => {
  assert.equal(classifyEarthquakeSeverity(7.2, 2), "severe");
  assert.equal(classifyEarthquakeSeverity(6.3, 10), "high");
  assert.equal(classifyEarthquakeSeverity(5.4, 24), "moderate");
  assert.equal(classifyEarthquakeSeverity(4.6, 5), "low");
  assert.equal(classifyEarthquakeSeverity(7.5, 49), "low");
});

test("normalizeUsgsEvents triggers tsunami screening for shallow Andaman-Sumatra & Makran quakes, and skips deep/small/outside-zone quakes", () => {
  const geojson = {
    features: [
      // 1. Positive: M6.8 shallow in Andaman-Sumatra -> earthquake + tsunami screening (high)
      {
        id: "eq-andaman",
        properties: { mag: 6.8, place: "Andaman Islands", time: HOURS_AGO(2), tsunami: 0, url: "https://usgs.gov/1" },
        geometry: { coordinates: [93.0, 11.5, 25] },
      },
      // 2. Positive: M7.6 shallow in Makran -> earthquake (severe) + tsunami screening (severe)
      {
        id: "eq-makran",
        properties: { mag: 7.6, place: "Makran Coast", time: HOURS_AGO(1), tsunami: 0 },
        geometry: { coordinates: [62.0, 25.0, 15] },
      },
      // 3. Negative tsunami: M6.9 deep (150 km) in Andaman -> earthquake only
      {
        id: "eq-deep",
        properties: { mag: 6.9, place: "Deep Andaman", time: HOURS_AGO(3), tsunami: 0 },
        geometry: { coordinates: [94.0, 10.0, 150] },
      },
      // 4. Negative tsunami: M6.0 small in Andaman -> earthquake only
      {
        id: "eq-small",
        properties: { mag: 6.0, place: "Small Andaman", time: HOURS_AGO(3), tsunami: 0 },
        geometry: { coordinates: [94.0, 10.0, 10] },
      },
      // 5. Negative tsunami: M6.7 shallow in Delhi (outside tsunami zones, tsunami=0)
      {
        id: "eq-inland",
        properties: { mag: 6.7, place: "Near Delhi", time: HOURS_AGO(1), tsunami: 0 },
        geometry: { coordinates: [77.2, 28.6, 20] },
      },
      // 6. Outside India/Indian Ocean region -> filtered out
      {
        id: "eq-japan",
        properties: { mag: 7.2, place: "Tokyo, Japan", time: HOURS_AGO(1), tsunami: 1 },
        geometry: { coordinates: [139.7, 35.7, 20] },
      },
      // 7. Malformed feature -> ignored without throwing
      { id: "bad", properties: null, geometry: { coordinates: ["bad"] } },
    ],
  };

  const events = normalizeUsgsEvents(geojson, NOW);
  const tsunamis = events.filter((e) => e.type === "tsunami");
  const quakes = events.filter((e) => e.type === "earthquake");

  assert.equal(quakes.length, 5); // Japan filtered out, malformed skipped
  assert.equal(tsunamis.length, 2);
  assert.equal(tsunamis[0].severity, "high");
  assert.equal(tsunamis[1].severity, "severe");
  assert.ok(tsunamis[0].title.includes("Tsunami Watch (screening)"));
  assert.ok(tsunamis[0].action.includes("incois.gov.in"));
});

test("normalizeGdacsEvents skips EQ, maps TC/FL/VO/DR/WF, and tolerates garbage input", () => {
  assert.deepEqual(normalizeGdacsEvents(null, NOW), []);
  assert.deepEqual(normalizeGdacsEvents({ features: [null, { properties: { eventtype: "EQ" } }] }, NOW), []);

  const events = normalizeGdacsEvents(
    {
      features: [
        {
          properties: {
            eventtype: "EQ",
            eventid: 1,
            name: "Duplicate Quake",
            alertlevel: "Red",
            fromdate: new Date(HOURS_AGO(2)).toISOString(),
          },
          geometry: { type: "Point", coordinates: [77.2, 28.6] },
        },
        {
          properties: {
            eventtype: "TC",
            eventid: 202,
            name: "Cyclone Test",
            alertlevel: "Red",
            country: "India",
            fromdate: new Date(HOURS_AGO(4)).toISOString(),
            severitydata: { severitytext: "130 km/h" },
            url: { report: "https://gdacs.org/202" },
          },
          geometry: { type: "Point", coordinates: [85.8, 20.3] },
        },
        {
          properties: {
            eventtype: "FL",
            eventid: 303,
            name: "Assam Flood",
            alertlevel: "Orange",
            country: "India",
            fromdate: new Date(HOURS_AGO(6)).toISOString(),
          },
          geometry: { type: "Point", coordinates: [91.7, 26.1] },
        },
      ],
    },
    NOW
  );

  assert.equal(events.length, 2);
  assert.equal(events[0].type, "cyclone");
  assert.equal(events[0].severity, "severe");
  assert.equal(events[1].type, "flood");
  assert.equal(events[1].severity, "high");
});

test("filterNearbyAlerts bumps local earthquake severity, enforces radius, and excludes low events", () => {
  const events = [
    {
      id: "near-m5",
      type: "earthquake",
      severity: "moderate",
      color: "yellow",
      magnitude: 5.2,
      latitude: 28.9,
      longitude: 77.2,
      ageHours: 2,
      source: "USGS",
      title: "Near Delhi M5.2",
    },
    {
      id: "far-wildfire",
      type: "wildfire",
      severity: "high",
      color: "orange",
      latitude: 13.0,
      longitude: 80.2,
      ageHours: 2,
      source: "GDACS",
      title: "Far Wildfire",
    },
    {
      id: "low-info",
      type: "earthquake",
      severity: "low",
      color: "green",
      magnitude: 4.5,
      latitude: 28.6,
      longitude: 77.2,
      ageHours: 2,
      source: "USGS",
      title: "Minor Quake",
    },
  ];

  const nearby = filterNearbyAlerts(events, 28.61, 77.21);
  assert.equal(nearby.length, 1);
  assert.equal(nearby[0].id, "near-m5");
  assert.equal(nearby[0].severity, "high"); // M>=5 within 100 km bumped to high
});

test("disasterContextForPrompt and summarizeDisasters return expected text and counts", () => {
  assert.equal(disasterContextForPrompt(null, 28.6, 77.2), "data not available");
  assert.equal(disasterContextForPrompt([], null, 77.2), "data not available");
  assert.ok(disasterContextForPrompt([], 28.6, 77.2).includes("No significant"));

  const summary = summarizeDisasters([
    { type: "earthquake", severity: "severe" },
    { type: "tsunami", severity: "high" },
  ]);
  assert.equal(summary.total, 2);
  assert.equal(summary.byType.earthquake, 1);
  assert.equal(summary.byType.tsunami, 1);
  assert.equal(summary.bySeverity.severe, 1);
});

test("GET /api/disasters handles success, bad coords (400), partial failure, and cache fallback", async () => {
  clearDisasterMemoryCache();

  // Mock fetch where USGS succeeds and GDACS fails -> partial failure allowed
  const partialSnapshotFn = async () =>
    getDisasterSnapshot({
      bypassCache: true,
      nowMs: NOW,
      fetchFn: async (url) => {
        if (url.includes("usgs")) {
          return {
            ok: true,
            json: async () => ({
              features: [
                {
                  id: "q1",
                  properties: { mag: 5.5, place: "Delhi Region", time: HOURS_AGO(1), tsunami: 0 },
                  geometry: { coordinates: [77.3, 28.6, 10] },
                },
              ],
            }),
          };
        }
        throw new Error("GDACS down");
      },
    });

  const app = express();
  app.use(
    "/api",
    createDisastersRouter({
      getSnapshotFn: partialSnapshotFn,
      readCacheFn: async () => ({
        lastDisasters: {
          events: [{ id: "cached-1", type: "flood", severity: "high", latitude: 28.6, longitude: 77.2, ageHours: 3, time: new Date(HOURS_AGO(3)).toISOString(), source: "GDACS", title: "Cached Flood" }],
          fetchedAt: new Date(HOURS_AGO(1)).toISOString(),
        },
      }),
      saveCacheFn: async () => {},
    })
  );

  const server = app.listen(0);
  const { port } = server.address();

  try {
    // 1. Bad lat/lon -> 400
    const badRes = await fetch(`http://127.0.0.1:${port}/api/disasters?lat=999&lon=77`);
    assert.equal(badRes.status, 400);

    // 2. Partial failure -> 200 with usgs ok, gdacs failed
    const okRes = await fetch(`http://127.0.0.1:${port}/api/disasters?lat=28.61&lon=77.21`);
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.sources.usgs.ok, true);
    assert.equal(okJson.sources.gdacs.ok, false);
    assert.equal(okJson.nearby.length, 1);

    // 3. Both fail -> offline cache fallback
    const appFallback = express();
    appFallback.use(
      "/api",
      createDisastersRouter({
        getSnapshotFn: async () => {
          throw new Error("Both down");
        },
        readCacheFn: async () => ({
          lastDisasters: {
            events: [{ id: "cached-1", type: "flood", severity: "high", latitude: 28.6, longitude: 77.2, ageHours: 3, time: new Date(HOURS_AGO(3)).toISOString(), source: "GDACS", title: "Cached Flood" }],
            fetchedAt: new Date(HOURS_AGO(1)).toISOString(),
          },
        }),
        saveCacheFn: async () => {},
      })
    );
    const srv2 = appFallback.listen(0);
    const port2 = srv2.address().port;
    try {
      const fbRes = await fetch(`http://127.0.0.1:${port2}/api/disasters?lat=28.61&lon=77.21`);
      assert.equal(fbRes.status, 200);
      const fbJson = await fbRes.json();
      assert.equal(fbJson.offline, true);
      assert.equal(fbJson.data_source, "offline-cache");
      assert.equal(fbJson.nearby[0].id, "cached-1");
    } finally {
      srv2.close();
    }
  } finally {
    server.close();
  }
});
