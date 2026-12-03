import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
const { default: app } = await import("../server.js");

test("GET /api/mandi returns labelled reference crop prices and 72h harvest advisory", async () => {
  const res = await request(app).get("/api/mandi");
  assert.equal(res.status, 200);
  assert.equal(res.body.isReferenceData, true);
  assert.ok(res.body.notice.includes("NOT live"));
  assert.equal(res.body.crops.length, 6);
  assert.ok(res.body.telemetry72h.harvestAdvice);
});

test("POST /api/ask supports crop context and SSE streaming", async () => {
  const origFetch = globalThis.fetch;
  const origKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";

  globalThis.fetch = async (url) => {
    if (String(url).includes("api.groq.com")) {
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: "Irrigate mustard lightly this evening." } }] }),
      };
    }
    throw new Error("Offline");
  };

  try {
    const res = await request(app)
      .post("/api/ask")
      .send({
        city: { name: "Jaipur" },
        forecast: { current: { temperature_2m: 12 } },
        question: "Frost advice?",
        language: "en",
        crop: "mustard",
        stream: true,
      });
    assert.equal(res.status, 200);
    assert.ok(res.headers["content-type"].includes("text/event-stream"));
    assert.ok(res.text.includes('"done":true'));
    assert.ok(res.text.includes("Irrigate mustard"));
  } finally {
    globalThis.fetch = origFetch;
    if (origKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = origKey;
  }
});
