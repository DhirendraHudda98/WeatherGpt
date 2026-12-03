// Optional TLS relaxation for corporate/campus SSL-inspecting proxies (set ALLOW_INSECURE_TLS=true in .env)
if (process.env.ALLOW_INSECURE_TLS === "true" && process.env.NODE_TLS_REJECT_UNAUTHORIZED === undefined) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

let cachedGroqModel = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";

/**
 * Attempts to query the online cloud LLM (Groq)
 * Throws if offline, timeout, or API fails.
 */
export async function askOnlineLLM({ systemPrompt, userPrompt }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("No online GROQ_API_KEY configured in backend .env");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000); // 6s network timeout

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
      // If model not found, try to auto-discover active model once
      if (res.status === 404 || res.status === 400) {
        const discovered = await discoverGroqModel(apiKey);
        if (discovered && discovered !== cachedGroqModel) {
          cachedGroqModel = discovered;
          return askOnlineLLM({ systemPrompt, userPrompt });
        }
      }
      const errText = await res.text();
      throw new Error(`Groq online API returned HTTP ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error("Empty response from online LLM");

    return {
      answer: content,
      model: `${cachedGroqModel} (Online Cloud)`,
      offline: false,
      provider: "groq-online",
    };
  } catch (err) {
    clearTimeout(timeout);
    throw err; // Allow fallback to offline LLM
  }
}

async function discoverGroqModel(apiKey) {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      const data = await res.json();
      const list = (data.data || []).map((m) => m.id);
      const candidates = ["qwen/qwen3.8-27b", "openai/gpt-oss-20b", "openai/gpt-oss-120b"];
      for (const c of candidates) {
        if (list.includes(c)) return c;
      }
      const textCandidate = list.find((id) => !id.includes("whisper") && !id.includes("guard"));
      if (textCandidate) return textCandidate;
    }
  } catch {}
  return "qwen/qwen3.8-27b";
}
