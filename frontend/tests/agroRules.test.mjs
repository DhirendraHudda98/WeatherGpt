import test from "node:test";
import assert from "node:assert/strict";
import { AGRO_THRESHOLDS, findBestSprayWindow, computeAgroAdvisory } from "../src/utils/agroRules.js";

test("findBestSprayWindow rejects high wind (>= 10 km/h) and high temp (>= 35C)", () => {
  const windyHourly = {
    time: ["2026-12-03T07:00", "2026-12-03T08:00"],
    wind_speed_10m: [AGRO_THRESHOLDS.SPRAY_MAX_WIND_KMH, 12],
    precipitation: [0, 0],
    precipitation_probability: [0, 0],
    temperature_2m: [25, 25],
  };
  assert.equal(findBestSprayWindow(windyHourly).found, false);

  const hotHourly = {
    time: ["2026-12-03T13:00"],
    wind_speed_10m: [5],
    precipitation: [0],
    precipitation_probability: [0],
    temperature_2m: [AGRO_THRESHOLDS.SPRAY_MAX_TEMP_C],
  };
  assert.equal(findBestSprayWindow(hotHourly).found, false);
});

test("computeAgroAdvisory triggers high ET0 irrigation and mustard frost note", () => {
  const adv = computeAgroAdvisory({
    cropId: "mustard",
    forecast: {
      daily: {
        precipitation_sum: [0, 0, 0],
        et0_fao_evapotranspiration: [AGRO_THRESHOLDS.IRRIGATION_HIGH_ET0_MM],
        temperature_2m_min: [3],
        temperature_2m_max: [24],
      },
      hourly: {
        time: ["2026-12-03T08:00"],
        wind_speed_10m: [5],
        precipitation: [0],
        precipitation_probability: [10],
        temperature_2m: [20],
      },
    },
  });

  assert.ok(adv.irrigation.includes("High evaporation"));
  assert.ok(adv.harvest.includes("Dry for the next 3 days"));
  assert.ok(adv.cropNote.includes("Frost risk"));
});
