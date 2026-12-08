require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

// ==============================
// Environment variables
// ==============================

const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const openRouterApiKey = process.env.OPENROUTER_API_KEY?.trim();

let ai = null;

if (geminiApiKey) {
  ai = new GoogleGenAI({
    apiKey: geminiApiKey,
  });

  console.log("Gemini API configured.");
} else {
  console.warn(
    "GEMINI_API_KEY is not configured. Gemini will be skipped."
  );
}

if (openRouterApiKey) {
  console.log("OpenRouter fallback configured.");
} else {
  console.warn(
    "OPENROUTER_API_KEY is not configured. OpenRouter fallback will be unavailable."
  );
}

const DEFAULT_GEMINI_MODELS = [
  "gemini-flash-latest",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
];

const envGeminiModels = (process.env.GEMINI_MODELS || "")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);

const GEMINI_MODELS =
  envGeminiModels.length > 0 ? envGeminiModels : DEFAULT_GEMINI_MODELS;

const OPENROUTER_FREE_MODEL = "openrouter/free";
const OPENROUTER_FALLBACK_MODELS = [
  OPENROUTER_FREE_MODEL,
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-26b-a4b-it:free",
];

const COOLDOWN_MS = {
  429: 5 * 60 * 1000,
  503: 5 * 60 * 1000,
  404: 60 * 60 * 1000,
};

// Tracks cooldown expiration timestamps for models failing with 429/503/404
const modelCooldowns = new Map();

const getErrorStatusCode = (error) => {
  const numeric = Number(error?.status ?? error?.statusCode);
  if (!Number.isNaN(numeric) && numeric > 0) {
    return numeric;
  }
  const match =
    typeof error?.message === "string"
      ? error.message.match(/\b(401|404|429|503)\b/)
      : null;
  return match ? Number(match[1]) : null;
};

const isModelOnCooldown = (modelKey, now = Date.now()) => {
  const expiresAt = modelCooldowns.get(modelKey);
  if (!expiresAt) return false;
  if (now >= expiresAt) {
    modelCooldowns.delete(modelKey);
    return false;
  }
  return true;
};

const setModelCooldown = (modelKey, error) => {
  const statusCode = getErrorStatusCode(error);
  const durationMs = COOLDOWN_MS[statusCode];
  if (durationMs) {
    modelCooldowns.set(modelKey, Date.now() + durationMs);
  }
};

const getActiveCandidates = (models, providerPrefix) => {
  const now = Date.now();
  const available = models.filter(
    (model) => !isModelOnCooldown(`${providerPrefix}:${model}`, now)
  );
  if (available.length > 0) {
    return available;
  }
  console.warn(
    `All ${providerPrefix} models are on cooldown; bypassing cooldowns to retry all.`
  );
  return models;
};

const stripCodeFences = (rawText) => {
  if (!rawText || typeof rawText !== "string") {
    return "";
  }
  return rawText
    .trim()
    .replace(/^```(?:[a-zA-Z0-9_-]+)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
};

const formatErrorSummary = (error) => {
  if (!error) return "Unknown error";
  const statusPart = error.status || error.code;
  const messagePart = typeof error.message === "string"
    ? error.message.replace(/\s+/g, " ").trim().slice(0, 140)
    : "";

  if (statusPart && messagePart) {
    return `${statusPart} (${messagePart})`;
  }
  return String(statusPart || messagePart || "Unknown error");
};

// ==============================
// OpenRouter fallback
// ==============================

const generateWithOpenRouter = async (prompt) => {
  if (!openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  let lastError = null;
  const modelsToTry = getActiveCandidates(OPENROUTER_FALLBACK_MODELS, "openrouter");

  for (const modelId of modelsToTry) {
    const cooldownKey = `openrouter:${modelId}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, 30000);

    try {
      console.log(`Attempting request with OpenRouter model: ${modelId}`);

      const response = await fetch(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          method: "POST",

          headers: {
            Authorization: `Bearer ${openRouterApiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": process.env.CLIENT_URL || "http://localhost:5173",
            "X-Title": "Squash Bugs",
            "X-OpenRouter-Title": "Squash Bugs",
          },

          body: JSON.stringify({
            model: modelId,

            messages: [
              {
                role: "user",
                content: prompt,
              },
            ],

            temperature: 0.2,
            max_tokens: 600,
          }),

          signal: controller.signal,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMessage =
          data?.error?.message ||
          `OpenRouter request failed with status ${response.status}`;

        const error = new Error(errorMessage);
        error.status = response.status;

        throw error;
      }

      const text = data?.choices?.[0]?.message?.content?.trim();

      if (!text) {
        throw new Error(`OpenRouter model ${modelId} returned an empty response`);
      }

      modelCooldowns.delete(cooldownKey);
      console.log(
        `AI response generated using OpenRouter (${data.model || modelId})`
      );

      return text;
    } catch (error) {
      const normalizedError =
        error.name === "AbortError"
          ? new Error(`OpenRouter model ${modelId} timed out`)
          : error;

      lastError = normalizedError;
      setModelCooldown(cooldownKey, normalizedError);

      console.warn(
        `OpenRouter model ${modelId} failed: ${formatErrorSummary(normalizedError)}`
      );

      if (getErrorStatusCode(normalizedError) === 401) {
        console.warn("OpenRouter authentication failed. Stopping fallback attempts.");
        break;
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError || new Error("All OpenRouter free models failed");
};

// ==============================
// Gemini → OpenRouter fallback
// ==============================

const generateWithFallback = async (prompt) => {
  let lastGeminiError = null;

  // First try Gemini free-tier models in priority order (skipping cooled-down models)
  if (ai) {
    const modelsToTry = getActiveCandidates(GEMINI_MODELS, "gemini");

    for (const modelName of modelsToTry) {
      const cooldownKey = `gemini:${modelName}`;
      try {
        console.log(`Attempting request with Gemini model: ${modelName}`);

        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
        });

        const text = response.text?.trim();

        if (!text) {
          throw new Error(
            `Gemini model ${modelName} returned an empty response`
          );
        }

        modelCooldowns.delete(cooldownKey);
        console.log(`AI response generated using Gemini (${modelName})`);

        return text;
      } catch (error) {
        lastGeminiError = error;
        setModelCooldown(cooldownKey, error);

        console.warn(
          `Gemini model ${modelName} failed: ${formatErrorSummary(error)}`
        );

        /*
         * A 401 invalid API key error affects all Gemini models,
         * so stop trying Gemini and move directly to OpenRouter.
         */
        if (getErrorStatusCode(error) === 401) {
          console.warn(
            "Gemini authentication failed. Moving to OpenRouter."
          );

          break;
        }
      }
    }
  } else {
    console.warn(
      "Gemini is not configured. Moving directly to OpenRouter."
    );
  }

  // If every Gemini attempt failed, try OpenRouter free fallback chain
  try {
    console.warn(
      "Gemini is unavailable. Switching to OpenRouter fallback."
    );

    return await generateWithOpenRouter(prompt);
  } catch (openRouterError) {
    console.error(
      "OpenRouter fallback failed:",
      formatErrorSummary(openRouterError)
    );

    const finalError = new Error(
      "All configured AI providers failed."
    );

    finalError.geminiError =
      lastGeminiError?.message || null;

    finalError.openRouterError =
      openRouterError?.message || null;

    throw finalError;
  }
};

// ==============================
// Generate bug tags
// ==============================

const analyzeBugAndGenerateTags = async (
  title,
  description
) => {
  try {
    if (!ai && !openRouterApiKey) {
      console.warn(
        "No AI provider is configured. Returning empty tags."
      );

      return [];
    }

    const prompt = `
You are an expert software engineer triage assistant.

Analyze the following bug report and provide 1 to 3 short,
one-word tags that categorize it.

Examples:
Frontend, Backend, Database, Auth, UI, API, Security, CSS,
Performance, Network, Validation, Deployment

Return ONLY a comma-separated list of tags.
Do not provide explanations.
Do not include bullets or Markdown.

Title: ${title}
Description: ${description}
    `.trim();

    const text = await generateWithFallback(prompt);
    const cleanedText = stripCodeFences(text);

    const tags = cleanedText
      .split(/[,\n]+/)
      .map((tag) =>
        tag
          .trim()
          .replace(/[^a-zA-Z0-9-]/g, "")
      )
      .filter((tag) => tag.length > 0)
      .slice(0, 3);

    return tags;
  } catch (error) {
    console.error(
      "AI Tagging Error:",
      error.message || error
    );

    // Bug creation should continue even when AI fails
    return [];
  }
};



const suggestBugFix = async (title, description) => {
  try {
    if (!ai && !openRouterApiKey) {
      return "No AI provider is currently configured.";
    }

    const prompt = `
You are a helpful senior software engineer mentoring a junior developer.

Review this bug report:

Title: ${title}
Description: ${description}

Provide a short and easy-to-read response.

1. Begin with a one or two sentence explanation of the likely cause.
2. Provide two or three specific checks or fixes as a bulleted list.
3. If the report is too vague, ask the developer to provide relevant error logs, affected code, expected behavior, and actual behavior.
4. Do not invent files, errors, or technical details that are not present in the report.
    `.trim();

    return await generateWithFallback(prompt);
  } catch (error) {
    console.error(
      "AI Debugging Error:",
      error.message || error
    );

    return "Sorry, the AI debugging services are temporarily unavailable. Please try again later.";
  }
};

// ==============================
// Duplicate bug hunter
// ==============================

const parseDuplicateMatches = (rawText) => {
  const cleaned = stripCodeFences(rawText);
  if (!cleaned) {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const startIndex = cleaned.indexOf("[");
    const endIndex = cleaned.lastIndexOf("]");
    if (startIndex === -1 || endIndex <= startIndex) {
      return [];
    }

    try {
      parsed = JSON.parse(cleaned.slice(startIndex, endIndex + 1));
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        item.id.trim().length > 0
    )
    .slice(0, 3)
    .map((item) => ({
      id: item.id.trim(),
      similarity:
        String(item.similarity || "").toLowerCase() === "high"
          ? "High"
          : "Medium",
      reason:
        typeof item.reason === "string" && item.reason.trim()
          ? item.reason.trim()
          : "Potential overlap with an existing open bug.",
    }));
};

const findDuplicateBugs = async (title, description, existingBugs = []) => {
  try {
    if (!Array.isArray(existingBugs) || existingBugs.length === 0) {
      return [];
    }

    if (!ai && !openRouterApiKey) {
      console.warn(
        "No AI provider is configured. Returning empty duplicate results."
      );
      return [];
    }

    const formattedBugs = existingBugs
      .map((bug) => {
        const descPreview = String(bug.description || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 350);
        return `- ID: ${bug._id} | Status: ${bug.status} | Priority: ${bug.priority} | Title: ${bug.title} | Description: ${descPreview}`;
      })
      .join("\n");

    const prompt = `
You are an expert bug triage assistant detecting duplicate or closely related software bug reports.

Compare the NEW BUG below against the EXISTING OPEN BUGS list and identify up to 3 genuinely similar or duplicate bugs.
Only include bugs that share the same underlying issue, symptom, or affected workflow. If none are similar, return [].

Respond with VALID JSON ONLY (no markdown, no code fences, no extra commentary) in this exact format:
[{"id": "<bug_id>", "similarity": "High" | "Medium", "reason": "<short 1-sentence reason why it may be a duplicate>"}]

NEW BUG:
Title: ${title || "(No title provided)"}
Description: ${description || "(No description provided)"}

EXISTING OPEN BUGS:
${formattedBugs}
    `.trim();

    const text = await generateWithFallback(prompt);
    return parseDuplicateMatches(text);
  } catch (error) {
    console.error(
      "AI Duplicate Detection Error:",
      error.message || error
    );
    return [];
  }
};

// ==============================
// TL;DR bug summarizer
// ==============================

const summarizeBug = async (title, description) => {
  try {
    if (!ai && !openRouterApiKey) {
      return "No AI provider is currently configured.";
    }

    const prompt = `
You are an experienced software engineer writing a crisp TL;DR summary for a bug ticket.

Bug Title: ${title || "(No title provided)"}
Bug Description: ${description}

Write a clear, plain-text 1-2 sentence TL;DR summary explaining the core bug and its user or system impact.
Rules:
- Plain text only.
- Do NOT use markdown, bullet lists, headings, or ** asterisks.
- Do NOT invent details that are not present in the bug report.
    `.trim();

    const text = await generateWithFallback(prompt);
    return text.replace(/\*\*/g, "").trim();
  } catch (error) {
    console.error(
      "AI Summarization Error:",
      error.message || error
    );
    return "Sorry, the AI summarization service is temporarily unavailable. Please try again later.";
  }
};

module.exports = {
  analyzeBugAndGenerateTags,
  suggestBugFix,
  findDuplicateBugs,
  summarizeBug,
};