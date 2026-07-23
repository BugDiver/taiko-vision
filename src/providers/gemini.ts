import { ProviderType } from "../types";
import type {
  GeminiProviderConfig,
  Point,
  ProviderInput,
  VisionProvider,
} from "../types";
import {
  SYSTEM_PROMPT,
  buildUserText,
  parsePointResponse,
  postJson,
  requireValue,
} from "./shared";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

/**
 * Adapter for Google's Gemini generateContent API. Uses raw fetch -- no
 * @google/generative-ai SDK dependency.
 */
export class GeminiProvider implements VisionProvider {
  readonly name = ProviderType.Gemini;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: GeminiProviderConfig) {
    this.apiKey = requireValue(
      config?.apiKey,
      "Gemini API key is required. Pass it via setProvider({ type: 'gemini', apiKey }).",
    );
    this.model = config.model ?? DEFAULT_MODEL;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async resolve(input: ProviderInput): Promise<Point> {
    const body = {
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: "user",
          parts: [
            { text: buildUserText(input) },
            {
              inline_data: {
                mime_type: "image/png",
                data: input.screenshotBase64,
              },
            },
          ],
        },
      ],
      generationConfig: { temperature: 0 },
    };

    const url = `${this.baseUrl}/models/${encodeURIComponent(
      this.model,
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const json = await postJson(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      this.name,
    );

    const parts = json?.candidates?.[0]?.content?.parts ?? [];
    const text: string = parts
      .map((p: { text?: string }) => p?.text ?? "")
      .join("")
      .trim();
    return parsePointResponse(text, this.name);
  }
}
