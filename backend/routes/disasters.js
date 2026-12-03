import { Router } from "express";
import { DISASTER_DISCLAIMER, getDisasterSnapshot } from "../utils/disasters.js";
import { readOfflineCache, saveCachedDisasters } from "../utils/cache.js";
import { coordsQuerySchema, formatZodError } from "../utils/validators.js";
import { logger } from "../utils/logger.js";

export function createDisastersRouter({
  getSnapshotFn = getDisasterSnapshot,
  readCacheFn = readOfflineCache,
  saveCacheFn = saveCachedDisasters,
} = {}) {
  const router = Router();

  router.get("/disasters", async (req, res) => {
    const parsed = coordsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }
    const { lat, lon } = parsed.data;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : undefined;
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const city = typeof req.query.city === "string" ? req.query.city : "";

    try {
      const snapshot = await getSnapshotFn(lat, lon, { radiusKm, state, city });
      const anyLiveOk =
        snapshot.sources?.usgs?.ok ||
        snapshot.sources?.ndma?.ok ||
        snapshot.sources?.flood?.ok;

      if (!anyLiveOk) {
        throw new Error("All disaster feeds unreachable");
      }

      await saveCacheFn(snapshot);
      return res.json({
        ...snapshot,
        offline: false,
        last_updated: new Date().toISOString(),
      });
    } catch (err) {
      logger.warn({ err: err.message }, "Disaster feeds failed; checking offline cache");
      const cache = await readCacheFn();
      const cached = cache?.lastDisasters;
      if (cached) {
        return res.json({
          ...cached,
          disclaimer: cached.disclaimer || DISASTER_DISCLAIMER,
          offline: true,
          last_updated: cached.fetchedAt || null,
        });
      }

      return res.json({
        nearby: [],
        worldwide: [],
        indiaAlerts: [],
        flood: { available: false, summary: "Offline and no cached flood data.", daily: [] },
        summary: { nearbyCount: 0, worldwideQuakes: 0, indiaOfficialCount: 0, tsunamiFlags: 0 },
        sources: { usgs: { ok: false }, ndma: { ok: false }, flood: { ok: false } },
        disclaimer: DISASTER_DISCLAIMER,
        offline: true,
        last_updated: null,
      });
    }
  });

  return router;
}

export default createDisastersRouter();
