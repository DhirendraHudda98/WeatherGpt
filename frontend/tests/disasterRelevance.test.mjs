import test from "node:test";
import assert from "node:assert/strict";
import {
  getWhatToDo,
  formatRelativeAndIst,
  splitDistricts,
  filterAndSortDisasters,
} from "../src/utils/disasterRelevance.js";

test("getWhatToDo returns static actionable guidance per hazard", () => {
  assert.match(getWhatToDo({ hazardType: "rain" }), /drainage/i);
  assert.match(getWhatToDo({ hazardType: "earthquake" }), /Drop, Cover/i);
  assert.match(getWhatToDo({ hazardType: "flood" }), /higher ground/i);
});

test("splitDistricts caps visible districts at limit and counts remainder", () => {
  const res = splitDistricts("Ludhiana, Jalandhar, Amritsar, Patiala, Bathinda", null, 3);
  assert.deepEqual(res.visible, ["Ludhiana", "Jalandhar", "Amritsar"]);
  assert.equal(res.extraCount, 2);
});

test("formatRelativeAndIst returns relative age and IST string", () => {
  const now = Date.UTC(2026, 11, 3, 12, 0, 0);
  const twoHoursAgo = new Date(now - 2 * 3600 * 1000).toISOString();
  const out = formatRelativeAndIst(twoHoursAgo, now);
  assert.equal(out.relative, "2h ago");
  assert.match(out.ist, /IST$/);
});

test("filterAndSortDisasters filters by hazard/severity and sorts by relevance", () => {
  const items = [
    { id: "1", severity: "low", hazardType: "earthquake", distanceKm: 5000, time: "2026-12-03T10:00:00Z" },
    { id: "2", severity: "severe", hazardType: "earthquake", distanceKm: 120, time: "2026-12-03T09:00:00Z" },
    { id: "3", severity: "high", hazardType: "rain", distanceKm: 40, time: "2026-12-03T11:00:00Z" },
  ];
  const sorted = filterAndSortDisasters(items, { sortBy: "relevance" });
  assert.equal(sorted[0].id, "2");

  const rainOnly = filterAndSortDisasters(items, { hazardFilter: "rain" });
  assert.equal(rainOnly.length, 1);
  assert.equal(rainOnly[0].id, "3");
});
