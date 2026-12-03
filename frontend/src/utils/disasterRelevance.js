export const SEVERITY_WEIGHT = { severe: 4, high: 3, moderate: 2, low: 1 };

export const SEVERITY_META = {
  severe: {
    label: "Severe",
    borderLeft: "border-l-4 border-l-red-500",
    badge: "bg-red-900 text-red-100 border-red-400/70",
  },
  high: {
    label: "High",
    borderLeft: "border-l-4 border-l-orange-500",
    badge: "bg-orange-950 text-orange-100 border-orange-400/70",
  },
  moderate: {
    label: "Moderate",
    borderLeft: "border-l-4 border-l-amber-400",
    badge: "bg-amber-950 text-amber-100 border-amber-400/70",
  },
  low: {
    label: "Low",
    borderLeft: "border-l-4 border-l-emerald-500",
    badge: "bg-emerald-950 text-emerald-100 border-emerald-400/60",
  },
};

export const HAZARD_WHAT_TO_DO = {
  rain: "Delay outdoor spraying, clear field drainage channels, and avoid waterlogged roads.",
  fire: "Keep dry fodder and fuel away from field edges; report smoke or fire spread immediately.",
  avalanche: "Avoid steep slopes and snowbound passes; follow district mountain advisories.",
  earthquake: "Drop, Cover, and Hold On; stay clear of glass and check structures for cracks.",
  tsunami: "If on the coast and strong shaking occurs, move to higher ground and follow INCOIS.",
  flood: "Move livestock, seeds, and pumps to higher ground; avoid crossing flooded causeways.",
  cyclone: "Secure loose roofing and farm gear, harvest mature crops early, and stay indoors.",
  heat: "Avoid midday field labor (12–4 PM), hydrate livestock, and schedule evening irrigation.",
  other: "Stay alert to local district advisories and keep emergency contacts handy.",
};

export function inferHazardType(item) {
  if (item?.hazardType) return item.hazardType;
  const s = `${item?.title || ""} ${item?.type || ""}`.toLowerCase();
  if (s.includes("tsunami")) return "tsunami";
  if (s.includes("earthquake") || s.includes("quake")) return "earthquake";
  if (s.includes("flood")) return "flood";
  if (s.includes("fire")) return "fire";
  if (s.includes("avalanche") || s.includes("landslide")) return "avalanche";
  if (s.includes("cyclone")) return "cyclone";
  if (s.includes("heat")) return "heat";
  if (s.includes("rain") || s.includes("thunder")) return "rain";
  return "other";
}

export function getWhatToDo(item) {
  const hz = inferHazardType(item);
  return HAZARD_WHAT_TO_DO[hz] || HAZARD_WHAT_TO_DO.other;
}

export function formatRelativeAndIst(iso, nowMs = Date.now()) {
  if (!iso) return { relative: "Unknown time", ist: "Time unavailable" };
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return { relative: String(iso), ist: String(iso) };

  const mins = Math.max(0, Math.floor((nowMs - ts) / 60000));
  let relative = "just now";
  if (mins >= 1 && mins < 60) relative = `${mins}m ago`;
  else if (mins >= 60 && mins < 1440) relative = `${Math.floor(mins / 60)}h ago`;
  else if (mins >= 1440) relative = `${Math.floor(mins / 1440)}d ago`;

  const ist = new Date(ts).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }) + " IST";

  return { relative, ist };
}

export function splitDistricts(area, districts, limit = 3) {
  const list =
    Array.isArray(districts) && districts.length > 0
      ? districts
      : String(area || "")
          .split(/[,;|]+/)
          .map((s) => s.trim())
          .filter(Boolean);

  if (list.length <= limit) {
    return { visible: list, hidden: [], extraCount: 0 };
  }
  return {
    visible: list.slice(0, limit),
    hidden: list.slice(limit),
    extraCount: list.length - limit,
  };
}

export function filterAndSortDisasters(
  items = [],
  { hazardFilter = "all", severityFilter = "all", sortBy = "relevance" } = {}
) {
  const filtered = (items || []).filter((item) => {
    if (severityFilter !== "all" && item.severity !== severityFilter) return false;
    if (hazardFilter !== "all" && inferHazardType(item) !== hazardFilter) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === "distance") {
      const da = a.distanceKm ?? Infinity;
      const db = b.distanceKm ?? Infinity;
      if (da !== db) return da - db;
    } else if (sortBy === "severity") {
      const sa = SEVERITY_WEIGHT[a.severity] || 0;
      const sb = SEVERITY_WEIGHT[b.severity] || 0;
      if (sb !== sa) return sb - sa;
    } else if (sortBy === "newest") {
      return new Date(b.time || 0) - new Date(a.time || 0);
    } else {
      // Default "relevance": Severe and local first, then (severity weight * proximity), then distance, then recency
      const aSevereLocal = a.severity === "severe" && (a.affectsUserArea || (a.distanceKm != null && a.distanceKm <= 300)) ? 1 : 0;
      const bSevereLocal = b.severity === "severe" && (b.affectsUserArea || (b.distanceKm != null && b.distanceKm <= 300)) ? 1 : 0;
      if (bSevereLocal !== aSevereLocal) return bSevereLocal - aSevereLocal;
      const ra = a.relevanceScore ?? (SEVERITY_WEIGHT[a.severity] || 1) * 1000 / ((a.distanceKm ?? 2000) + 50);
      const rb = b.relevanceScore ?? (SEVERITY_WEIGHT[b.severity] || 1) * 1000 / ((b.distanceKm ?? 2000) + 50);
      if (rb !== ra) return rb - ra;
    }
    const da = a.distanceKm ?? Infinity;
    const db = b.distanceKm ?? Infinity;
    if (da !== db) return da - db;
    return new Date(b.time || 0) - new Date(a.time || 0);
  });
}
