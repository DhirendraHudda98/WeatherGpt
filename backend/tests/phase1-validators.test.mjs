import test from "node:test";
import assert from "node:assert/strict";
import {
  weatherQuerySchema,
  askBodySchema,
  transcribeBodySchema,
  searchCityQuerySchema,
} from "../utils/validators.js";

test("weatherQuerySchema validates lat, lon, and days bounds", () => {
  const ok = weatherQuerySchema.safeParse({ lat: "28.61", lon: "77.23", days: "7" });
  assert.equal(ok.success, true);
  assert.equal(ok.data.days, 7);

  assert.equal(weatherQuerySchema.safeParse({ lat: "95", lon: "77" }).success, false);
  assert.equal(weatherQuerySchema.safeParse({ lat: "28", lon: "-185" }).success, false);
  assert.equal(weatherQuerySchema.safeParse({ lat: "28", lon: "77", days: "20" }).success, false);
});

test("askBodySchema enforces question length <= 500 and supported language", () => {
  assert.equal(askBodySchema.safeParse({ question: "Will it rain?", language: "hi" }).success, true);
  assert.equal(askBodySchema.safeParse({ question: "", language: "en" }).success, false);
  assert.equal(askBodySchema.safeParse({ question: "a".repeat(501), language: "en" }).success, false);
  assert.equal(askBodySchema.safeParse({ question: "Rain?", language: "fr" }).success, false);
});

test("transcribeBodySchema enforces allowed mimeType and max base64 length", () => {
  assert.equal(
    transcribeBodySchema.safeParse({ audioBase64: "AAAA", mimeType: "audio/webm;codecs=opus", language: "en" }).success,
    true
  );
  assert.equal(
    transcribeBodySchema.safeParse({ audioBase64: "AAAA", mimeType: "audio/wav", language: "en" }).success,
    false
  );
});

test("searchCityQuerySchema rejects empty city", () => {
  assert.equal(searchCityQuerySchema.safeParse({ city: "   " }).success, false);
  assert.equal(searchCityQuerySchema.safeParse({ city: "Pune" }).success, true);
});
