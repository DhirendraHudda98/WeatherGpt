import test from "node:test";
import assert from "node:assert/strict";
import {
  isNightInCity,
  getWeatherInfo,
  formatRelativeTime,
  formatTemp,
  formatWind,
} from "../src/utils/weatherCodes.js";
import { findBestSprayWindow, computeAgroAdvisory } from "../src/utils/agroRules.js";

test("isNightInCity returns true at 5:54 PM when sunset is 5:53 PM in Asia/Kolkata", () => {
  // 2026-12-02 17:54 IST = 12:24 UTC
  const nowUtc = new Date("2026-12-02T12:24:00.000Z");
  const isNight = isNightInCity({
    current: { is_day: 1 },
    daily: {
      sunrise: ["2026-12-02T06:57"],
      sunset: ["2026-12-02T17:53"],
    },
    timezone: "Asia/Kolkata",
    nowDate: nowUtc,
  });
  assert.equal(isNight, true);
  assert.equal(getWeatherInfo(0, isNight).emoji, "🌙");
});

test("isNightInCity returns false at 10:30 AM IST", () => {
  // 2026-12-02 10:30 IST = 05:00 UTC
  const nowUtc = new Date("2026-12-02T05:00:00.000Z");
  const isNight = isNightInCity({
    current: { is_day: 1 },
    daily: {
      sunrise: ["2026-12-02T06:57"],
      sunset: ["2026-12-02T17:53"],
    },
    timezone: "Asia/Kolkata",
    nowDate: nowUtc,
  });
  assert.equal(isNight, false);
  assert.equal(getWeatherInfo(0, isNight).emoji, "☀️");
});

test("formatRelativeTime classifies fresh (<3h), aging (3-6h), and stale (>6h)", () => {
  const now = Date.parse("2026-12-02T12:00:00.000Z");
  const f = formatRelativeTime("2026-12-02T11:48:00.000Z", now);
  assert.equal(f.tier, "fresh");
  assert.equal(f.relative, "Updated 12 min ago");

  const a = formatRelativeTime("2026-12-02T08:00:00.000Z", now);
  assert.equal(a.tier, "aging");
  assert.equal(a.relative, "Updated 4h ago");

  const s = formatRelativeTime("2026-12-02T04:00:00.000Z", now);
  assert.equal(s.tier, "stale");
  assert.equal(s.relative, "Updated 8h ago");
});

test("findBestSprayWindow selects calm dry daylight hours", () => {
  const hourly = {
    time: [
      "2026-12-02T06:00",
      "2026-12-02T07:00",
      "2026-12-02T08:00",
      "2026-12-02T09:00",
    ],
    wind_speed_10m: [6, 5, 7, 18],
    precipitation: [0, 0, 0, 0],
    precipitation_probability: [0, 5, 10, 20],
    temperature_2m: [18, 20, 22, 26],
  };
  const win = findBestSprayWindow(hourly);
  assert.equal(win.found, true);
  assert.match(win.label, /Best time: Today/);
});

test("computeAgroAdvisory skips irrigation when heavy rain expected", () => {
  const adv = computeAgroAdvisory({
    forecast: {
      daily: {
        precipitation_sum: [12, 5, 0],
        et0_fao_evapotranspiration: [3.0],
        temperature_2m_min: [15],
        temperature_2m_max: [27],
      },
      hourly: { time: [] },
    },
    cropId: "wheat",
  });
  assert.match(adv.irrigation, /Skip irrigation/);
});

test("formatTemp and formatWind convert units accurately", () => {
  assert.equal(formatTemp(0, "F"), 32);
  assert.equal(formatTemp(25, "C"), 25);
  assert.equal(formatWind(36, "ms"), "10.0");
  assert.equal(formatWind(36, "kmh"), 36);
});
