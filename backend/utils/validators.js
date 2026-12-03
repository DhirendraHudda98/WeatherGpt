import { z } from "zod";

export const SUPPORTED_LANGUAGES = [
  "en", "hi", "ta", "or", "bn", "mr", "te", "gu", "pa", "kn", "ml",
];

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
];

const latSchema = z.coerce
  .number({ invalid_type_error: "lat must be a valid number" })
  .finite("lat must be finite")
  .min(-90, "lat must be between -90 and 90")
  .max(90, "lat must be between -90 and 90");

const lonSchema = z.coerce
  .number({ invalid_type_error: "lon must be a valid number" })
  .finite("lon must be finite")
  .min(-180, "lon must be between -180 and 180")
  .max(180, "lon must be between -180 and 180");

export const coordsQuerySchema = z.object({
  lat: latSchema,
  lon: lonSchema,
  cityName: z.string().max(120).optional(),
  city: z.string().max(120).optional(),
});

export const weatherQuerySchema = coordsQuerySchema.extend({
  days: z.coerce
    .number({ invalid_type_error: "days must be a number" })
    .int("days must be an integer")
    .min(1, "days must be between 1 and 16")
    .max(16, "days must be between 1 and 16")
    .default(7),
});

export const searchCityQuerySchema = z.object({
  city: z
    .string({ required_error: "city query parameter is required" })
    .trim()
    .min(1, "city query parameter is required")
    .max(100, "city query must be at most 100 characters"),
});

export const languageSchema = z.enum(SUPPORTED_LANGUAGES, {
  errorMap: () => ({
    message: `language must be one of: ${SUPPORTED_LANGUAGES.join(", ")}`,
  }),
});

export const askBodySchema = z.object({
  question: z
    .string({ required_error: "question is required" })
    .trim()
    .min(1, "question is required")
    .max(500, "question must be at most 500 characters"),
  language: languageSchema.default("en"),
  crop: z.string().max(40).optional(),
  stream: z.boolean().optional(),
  city: z.any().optional(),
  forecast: z.any().optional(),
  airQuality: z.any().optional(),
  alerts: z.any().optional(),
});

// ~5 MB raw binary ≈ 6,990,508 base64 characters
export const MAX_AUDIO_BASE64_LEN = 7_000_000;

export const transcribeBodySchema = z.object({
  audioBase64: z
    .string({ required_error: "audioBase64 is required" })
    .min(1, "audioBase64 is required")
    .max(MAX_AUDIO_BASE64_LEN, "audioBase64 exceeds maximum allowed size (~5 MB)"),
  mimeType: z
    .string()
    .default("audio/webm")
    .refine((val) => {
      const base = val.split(";")[0].trim().toLowerCase();
      return ALLOWED_AUDIO_MIME_TYPES.includes(base);
    }, `mimeType must be one of: ${ALLOWED_AUDIO_MIME_TYPES.join(", ")}`),
  language: languageSchema.default("en"),
});

export const chatHistoryQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1, "limit must be between 1 and 50")
    .max(50, "limit must be between 1 and 50")
    .default(20),
});

export function formatZodError(error) {
  return error.issues.map((i) => i.message).join("; ");
}
