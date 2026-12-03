import { Router } from "express";
import { z } from "zod";
import {
  getDisasterSnapshot,
  filterNearbyAlerts,
  summarizeDisasters,
} from "../utils/disasters.js";
import { readOfflineCache, saveCachedDisasters } from "../utils/cache.js";
import { formatZodError } from "../utils/validators.js";
import { logger } from "../utils/logger.js";

const optionalCoordsSchema = z
  .object({
    lat: z.coerce.number().finite().min(-90, "lat must be between -90 and 90").max(90, "lat must be between -90 and 90").optional(),
    lon: z.coerce.number().finite().min(-180, "lon must be between -180 and 180").max(180, "lon must be between -180 and 180").optional(),
    refresh: z.string().optional(),
  })
  .refine(
    (d) => (d.lat === undefined && d.lon === undefined) || (d.lat !== undefined && d.lon !== undefined),
    "Both lat and lon must be provided together"
  );

const DISCLAIMER =
  "Automated awareness screening from USGS & GDACS feeds — NOT an official warning. Follow IMD (mausam.imd.gov.in), INCOIS (incois.gov.in), and NDMA (ndma.gov.in).";

export function createDisastersRouter({
  getSnapshotFn = getDisasterSnapshot,
  readCacheFn = readOfflineCache,
  saveCacheFn = saveCachedDisasters,
} = {}) {
  const router = Router();

  router.get("/disasters", async (req, res) => {
    const parsed = optionalCoordsSchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: formatZodError(parsed.error) });
    }

    const { lat, lon, refresh } = parsed.data;
    const hasCoords = lat !== undefined && lon !== undefined;
    const bypassCache = refresh === "1" || refresh === "true";

    try {
      const snapshot = await getSnapshotFn({ bypassCache });
      await saveCacheFn(snapshot);

      const nearby = hasCoords ? filterNearbyAlerts(snapshot.events, lat, lon) : [];
      return res.json({
        events: snapshot.events,
        summary: snapshot.summary,
        nearby,
        sources: snapshot.sources,
        offline: false,
        data_source: "usgs-gdacs",
        last_updated: snapshot.fetchedAt,
        disclaimer: DISCLAIMER,
      });
    } catch (err) {
      logger.warn({ err: err.message }, "Disaster feeds failed; checking offline cache");
      const cache = await readCacheFn();
      const cached = cache?.lastDisasters;
      if (cached && Array.isArray(cached.events)) {
        const nearby = hasCoords ? filterNearbyAlerts(cached.events, lat, lon) : [];
        return res.json({
          events: cached.events,
          summary: cached.summary || summarizeDisasters(cached.events),
          nearby,
          sources: cached.sources || { usgs: { ok: false }, gdacs: { ok: false } },
          offline: true,
          data_source: "offline-cache",
          last_updated: cached.fetchedAt,
          disclaimer: DISCLAIMER,
        });
      }

      return res.status(503).json({
        error: "Disaster feeds unavailable offline and no cached disaster snapshot exists. Connect to the internet once to download USGS/GDACS alerts.",
        offline: true,
        disclaimer: DISCLAIMER,
      });
    }
  });

  return router;
}

export default createDisastersRouter();
