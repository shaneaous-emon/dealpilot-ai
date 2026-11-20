import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AppError } from "@/lib/errors";

export type ModelTier = "fast" | "default" | "reasoning";

export interface AiGenerateRequest<T> {
  taskKey: string;
  tier: ModelTier;
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T>;
  fallbackResult?: () => T;
}

export interface AiGenerateResponse<T> {
  provider: string;
  model: string;
  data: T;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface AiProvider {
  name: string;
  generateStructured<T>(req: AiGenerateRequest<T>): Promise<AiGenerateResponse<T>>;
}

export function resolveModelId(tier: ModelTier): string {
  const fast = process.env.AI_MODEL_FAST?.trim() || "gemini-2.5-flash-lite";
  const def = process.env.AI_MODEL_DEFAULT?.trim() || "gemini-2.5-flash";
  const reasoning = process.env.AI_MODEL_REASONING?.trim() || "gemini-2.5-pro";
  if (tier === "fast") return fast;
  if (tier === "reasoning") return reasoning;
  return def;
}

export class GeminiProvider implements AiProvider {
  public readonly name = "gemini";
  private readonly client: GoogleGenAI;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
  }

  async generateStructured<T>(req: AiGenerateRequest<T>): Promise<AiGenerateResponse<T>> {
    const model = resolveModelId(req.tier);
    const started = Date.now();

    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const resp = await this.client.models.generateContent({
          model,
          contents: req.prompt,
          config: {
            systemInstruction: req.systemInstruction,
            responseMimeType: "application/json",
            temperature: 0.3,
          },
        });

        const text = resp.text ?? "";
        const json = JSON.parse(text) as unknown;
        const parsed = req.schema.safeParse(json);
        if (!parsed.success) {
          throw new AppError("INTERNAL_ERROR", "AI response failed schema validation.");
        }

        return {
          provider: this.name,
          model,
          data: parsed.data,
          inputTokens: resp.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: resp.usageMetadata?.candidatesTokenCount ?? 0,
          latencyMs: Date.now() - started,
        };
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof AppError
      ? lastError
      : new AppError("INTERNAL_ERROR", "AI provider request failed. Please try again or edit manually.");
  }
}

export class FallbackDraftProvider implements AiProvider {
  public readonly name = "deterministic-fallback";

  async generateStructured<T>(req: AiGenerateRequest<T>): Promise<AiGenerateResponse<T>> {
    if (!req.fallbackResult) {
      throw new AppError("INTERNAL_ERROR", "GEMINI_API_KEY is not configured in .env.");
    }
    const started = Date.now();
    const data = req.schema.parse(req.fallbackResult());
    return {
      provider: this.name,
      model: "template-draft-v1 (set GEMINI_API_KEY for live Gemini)",
      data,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Date.now() - started,
    };
  }
}

export function getActiveAiProvider(): AiProvider {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (key && key.length > 10) {
    return new GeminiProvider(key);
  }
  return new FallbackDraftProvider();
}
