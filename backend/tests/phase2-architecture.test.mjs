import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  readOfflineCache,
  saveCachedForecast,
  getCityCache,
  makeCityKey,
  MAX_CITIES,
} from "../utils/cache.js";
import { resolveMentionedCity } from "../utils/cityResolver.js";

test("cache.js handles concurrent atomic writes, multi-city eviction (max 20), and corruption recovery", async () => {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "wgpt-cache-"));
  const cacheFile = path.join(tmpDir, "offlineCache.json");

  // 1. Auto-creates missing file
  const initial = await readOfflineCache(cacheFile);
  assert.equal(initial.lastForecast, null);
  assert.equal(fs.existsSync(cacheFile), true);

  // 2. Concurrent writes of 25 cities -> capped at MAX_CITIES (20) without corruption
  await Promise.all(
    Array.from({ length: 25 }, (_, i) =>
      saveCachedForecast(
        {
          city: `City-${i}`,
          latitude: 10 + i * 0.5,
          longitude: 70 + i * 0.5,
          forecast: { current: { temperature_2m: 20 + i } },
        },
        { cacheFile }
      )
    )
  );

  const after = await readOfflineCache(cacheFile);
  assert.equal(Object.keys(after.cities).length, MAX_CITIES);
  const key24 = makeCityKey(10 + 24 * 0.5, 70 + 24 * 0.5);
  assert.ok(after.cities[key24]);

  // 3. TTL expiration check
  const expired = await getCityCache(10 + 24 * 0.5, 70 + 24 * 0.5, {
    ttlMs: -1,
    cacheFile,
  });
  assert.equal(expired, null);

  // 4. Corruption recovery
  await fs.promises.writeFile(cacheFile, "{ invalid json !!!", "utf-8");
  const recovered = await readOfflineCache(cacheFile);
  assert.deepEqual(recovered.cities, {});

  await fs.promises.rm(tmpDir, { recursive: true, force: true });
});

test("resolveMentionedCity handles tricky questions without false positives", async () => {
  const mockGeocoder = async (q) => {
    const map = {
      jalandhar: { name: "Jalandhar", latitude: 31.32, longitude: 75.57, admin1: "Punjab", country: "India" },
      farm: { name: "Farm", latitude: 0, longitude: 0 },
      tomorrow: { name: "Tomorrow", latitude: 0, longitude: 0 },
    };
    return map[q.toLowerCase()] || null;
  };

  const q1 = await resolveMentionedCity("weather in my farm today", "New Delhi", mockGeocoder);
  assert.equal(q1, null);

  const q2 = await resolveMentionedCity("rain for wheat in Jalandhar", "Ahmedabad", mockGeocoder);
  assert.equal(q2?.name, "Jalandhar");

  const q3 = await resolveMentionedCity("what about tomorrow", "New Delhi", mockGeocoder);
  assert.equal(q3, null);

  // Same city as dashboard -> null (no redundant re-fetch)
  const q4 = await resolveMentionedCity("rain in Jalandhar", "Jalandhar", mockGeocoder);
  assert.equal(q4, null);
});
