import { GoogleGenAI, ThinkingLevel, type Schema } from "@google/genai";
import {
  DEVIL_CRITIQUE_RESPONSE_SCHEMA,
  DevilCritiqueSchema,
  MASTERMIND_RESPONSE_SCHEMA,
  MastermindPlanSchema,
  WORKHORSE_RESPONSE_SCHEMA,
  WorkhorseDraftSchema,
} from "../schemas";
import { getDaysUntilEvent } from "../validator";
import {
  DEVIL_ADVOCATE_SYSTEM_PROMPT,
  MASTERMIND_SYSTEM_PROMPT,
  WORKHORSE_SYSTEM_PROMPT,
  formatUntrustedUserInput,
} from "./prompts";
import { sleep, type AgentRunner } from "./types";

/**
 * Calls the Gemini `generateContent` API with exponential backoff for transient
 * 429/5xx errors and respects `AbortSignal` cancellation.
 */
export async function callGeminiWithRetry<T>(
  ai: GoogleGenAI,
  params: {
    model: string;
    thinkingLevel: ThinkingLevel;
    systemInstruction: string;
    userPrompt: string;
    responseSchema: Schema;
    parse: (raw: unknown) => T;
  },
  signal?: AbortSignal
): Promise<T> {
  const maxRetries = 2;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    try {
      const response = await ai.models.generateContent({
        model: params.model,
        contents: params.userPrompt,
        config: {
          abortSignal: signal,
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          thinkingConfig: {
            thinkingLevel: params.thinkingLevel,
          },
        },
      });

      const text = response.text;
      if (!text) {
        throw new Error("Empty response from Gemini model");
      }
      return params.parse(JSON.parse(text));
    } catch (err: unknown) {
      lastError = err;
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes("429") ||
        msg.includes("500") ||
        msg.includes("502") ||
        msg.includes("503") ||
        msg.includes("504") ||
        msg.toLowerCase().includes("rate limit");

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await sleep(1000 * Math.pow(2, attempt), signal);
    }
  }
  throw lastError;
}

/**
 * Creates a live `AgentRunner` backed by the server-side `@google/genai` SDK.
 */
export function createGeminiAgentRunner(): AgentRunner {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  const ai = new GoogleGenAI({ apiKey });

  const modelMastermind = process.env.MODEL_MASTERMIND || "gemini-4-neon";
  const modelWorkhorse = process.env.MODEL_WORKHORSE || "gemini-4-hydrogen";
  const modelAdvocate = process.env.MODEL_ADVOCATE || "gemini-4-neon";

  return {
    async runMastermind(input, daysUntilEvent, critique, signal) {
      const userBlock = formatUntrustedUserInput(input, daysUntilEvent);
      const revisionNote = critique?.length
        ? `\n\nDevil's Advocate requested Mastermind revisions:\n${JSON.stringify(critique, null, 2)}`
        : "";
      return callGeminiWithRetry(
        ai,
        {
          model: modelMastermind,
          thinkingLevel: ThinkingLevel.HIGH,
          systemInstruction: MASTERMIND_SYSTEM_PROMPT,
          userPrompt: `${userBlock}${revisionNote}`,
          responseSchema: MASTERMIND_RESPONSE_SCHEMA,
          parse: (raw) => MastermindPlanSchema.parse(raw),
        },
        signal
      );
    },

    async runWorkhorse(input, mastermind, previousDraft, critique, signal) {
      const daysUntilEvent = getDaysUntilEvent(input.eventDate);
      const userBlock = formatUntrustedUserInput(input, daysUntilEvent);
      const revisionNote =
        previousDraft && critique?.length
          ? `\n\nPREVIOUS DRAFT:\n${JSON.stringify(previousDraft)}\n\nFIX THESE ISSUES:\n${JSON.stringify(critique, null, 2)}`
          : "";
      return callGeminiWithRetry(
        ai,
        {
          model: modelWorkhorse,
          thinkingLevel: ThinkingLevel.MEDIUM,
          systemInstruction: WORKHORSE_SYSTEM_PROMPT,
          userPrompt: `${userBlock}\n\nMASTERMIND PLAN:\n${JSON.stringify(mastermind)}${revisionNote}`,
          responseSchema: WORKHORSE_RESPONSE_SCHEMA,
          parse: (raw) => WorkhorseDraftSchema.parse(raw),
        },
        signal
      );
    },

    async runDevil(input, daysUntilEvent, draft, auditErrors, auditWarnings, signal) {
      const userBlock = formatUntrustedUserInput(input, daysUntilEvent);
      const auditReport = JSON.stringify({ auditErrors, auditWarnings }, null, 2);
      return callGeminiWithRetry(
        ai,
        {
          model: modelAdvocate,
          thinkingLevel: ThinkingLevel.HIGH,
          systemInstruction: DEVIL_ADVOCATE_SYSTEM_PROMPT,
          userPrompt: `${userBlock}\n\nDETERMINISTIC AUDIT REPORT:\n${auditReport}\n\nWORKHORSE DRAFT:\n${JSON.stringify(draft)}`,
          responseSchema: DEVIL_CRITIQUE_RESPONSE_SCHEMA,
          parse: (raw) => DevilCritiqueSchema.parse(raw),
        },
        signal
      );
    },
  };
}

