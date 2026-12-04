const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434/api/chat";
const OLLAMA_TAGS_URL = process.env.OLLAMA_TAGS_URL || "http://localhost:11434/api/tags";
const OFFLINE_MODEL = process.env.OFFLINE_MODEL || "llama3.2:1b";

/**
 * Checks if the local Ollama server is responding
 */
export async function checkOllamaStatus() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(OLLAMA_TAGS_URL, { signal: controller.signal });

    if (res.ok) {
      const data = await res.json();
      const models = (data.models || []).map((m) => m.name);
      const hasDefaultModel = models.some((m) => m.includes(OFFLINE_MODEL) || m.includes("llama3.2"));
      return {
        online: true,
        models,
        hasDefaultModel,
        configuredModel: OFFLINE_MODEL,
        endpoint: OLLAMA_URL,
      };
    }
  } catch (err) {
    // Ollama not reachable
  } finally {
    clearTimeout(timeout);
  }

  return {
    online: false,
    models: [],
    hasDefaultModel: false,
    configuredModel: OFFLINE_MODEL,
    endpoint: OLLAMA_URL,
    message: "Local Ollama server is not running. Start with 'ollama serve' in your terminal.",
  };
}

/**
 * Sends a chat completion prompt to local Ollama LLM
 */
export async function askOllama({ systemPrompt, userPrompt }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: OFFLINE_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        stream: false,
        options: {
          temperature: 0.3,
          num_ctx: 4096,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Ollama returned status ${response.status}: ${errText}`);
    }

    const data = await response.json();
    return {
      answer: data.message?.content?.trim() || "No response generated.",
      model: OFFLINE_MODEL,
      offline: true,
    };
  } catch (error) {
    throw new Error(
      `Local AI is offline or unreachable at ${OLLAMA_URL}. Ensure Ollama is running ('ollama serve') and model '${OFFLINE_MODEL}' is downloaded. Details: ${error.message}`
    );
  } finally {
    clearTimeout(timeout);
  }
}
