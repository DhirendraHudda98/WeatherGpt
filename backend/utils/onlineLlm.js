// Optional TLS relaxation for corporate/campus SSL-inspecting proxies (development only, never in production)
if (
  process.env.NODE_ENV !== "production" &&
  process.env.ALLOW_INSECURE_TLS === "true" &&
  process.env.NODE_TLS_REJECT_UNAUTHORIZED === undefined
) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

let cachedGroqModel = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";
let hasLoggedModel = false;

function logModelOnce(model) {
  if (!hasLoggedModel) {
    hasLoggedModel = true;
    console.log(`[Groq] Using cloud model: ${model}`);
  }
}

/**
 * Attempts to query the online cloud LLM (Groq)
 * Throws if offline, timeout, or API fails.
 */
export async function askOnlineLLM({ systemPrompt, userPrompt }, retried = false) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("No online GROQ_API_KEY configured in backend .env");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: cachedGroqModel,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 600,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      if ((res.status === 404 || res.status === 400) && !retried) {
        const discovered = await discoverGroqModel(apiKey);
        if (discovered && discovered !== cachedGroqModel) {
          cachedGroqModel = discovered;
          hasLoggedModel = false;
          logModelOnce(cachedGroqModel);
          return askOnlineLLM({ systemPrompt, userPrompt }, true);
        }
      }
      const errText = await res.text();
      throw new Error(`Groq online API returned HTTP ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error("Empty response from online LLM");

    logModelOnce(cachedGroqModel);

    return {
      answer: content,
      model: `${cachedGroqModel} (Online Cloud)`,
      offline: false,
      provider: "groq-online",
    };
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

async function discoverGroqModel(apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (res.ok) {
      const data = await res.json();
      const list = (data.data || []).map((m) => m.id);
      const candidates = [
        process.env.GROQ_MODEL,
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "qwen/qwen3-32b",
        "openai/gpt-oss-20b",
      ].filter(Boolean);
      for (const c of candidates) {
        if (list.includes(c)) return c;
      }
      const textCandidate = list.find((id) => !id.includes("whisper") && !id.includes("guard"));
      if (textCandidate) return textCandidate;
    }
  } catch {} finally {
    clearTimeout(timeout);
  }
  return cachedGroqModel;
}
