import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;

if (!supabase) {
  console.log("ℹ  Supabase credentials not configured in backend .env — continuing with local offline cache.");
} else {
  console.log("✅ Supabase client initialized with Service Role.");
}

/**
 * Log user question and AI answer to Supabase user_queries table
 */
export async function logUserQuery({
  sessionId,
  cityName,
  latitude,
  longitude,
  question,
  aiAnswer,
  modelUsed,
}) {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.from("user_queries").insert([
      {
        session_id: sessionId || null,
        city_name: cityName || "Unknown",
        latitude: latitude != null && Number.isFinite(Number(latitude)) ? Number(latitude) : null,
        longitude: longitude != null && Number.isFinite(Number(longitude)) ? Number(longitude) : null,
        question,
        ai_answer: aiAnswer,
        model_used: modelUsed || "llama3.2:1b",
      },
    ]);
    if (error) {
      console.warn("Supabase user_queries insert error:", error.message);
    }
    return data;
  } catch (err) {
    console.warn("Supabase logging skipped:", err.message);
    return null;
  }
}

/**
 * Fetch recent user queries & AI answers for a specific anonymous sessionId
 */
export async function fetchRecentQueries(limit = 25, sessionId = null) {
  if (!supabase || !sessionId) return [];
  try {
    const { data, error } = await supabase
      .from("user_queries")
      .select("id, city_name, question, ai_answer, model_used, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.warn("Supabase fetchRecentQueries error:", error.message);
      return [];
    }
    return (data || []).reverse(); // chronological order
  } catch (err) {
    console.warn("Supabase chat history fetch skipped:", err.message);
    return [];
  }
}

/**
 * Sync cached forecast metadata to Supabase cached_forecasts table
 */
export async function syncForecastToSupabase({ cityName, latitude, longitude, forecastJson, fetchedAt }) {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.from("cached_forecasts").insert([
      {
        city_name: cityName || "Unknown",
        latitude: latitude != null && Number.isFinite(Number(latitude)) ? Number(latitude) : null,
        longitude: longitude != null && Number.isFinite(Number(longitude)) ? Number(longitude) : null,
        forecast_json: forecastJson,
        fetched_at: fetchedAt || new Date().toISOString(),
      },
    ]);
    if (error) {
      console.warn("Supabase cached_forecasts insert error:", error.message);
    }
    return data;
  } catch (err) {
    console.warn("Supabase forecast cache skipped:", err.message);
    return null;
  }
}
