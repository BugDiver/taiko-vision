import { ProviderType } from "../types";
import type {
  OllamaProviderConfig,
  Point,
  ProviderInput,
  VisionProvider,
} from "../types";
import {
  SYSTEM_PROMPT,
  buildUserText,
  parsePointResponse,
  postJson,
} from "./shared";

const DEFAULT_MODEL = "llava";
const DEFAULT_BASE_URL = "http://127.0.0.1:11434";

/**
 * Adapter for a local (or self-hosted) Ollama server running a vision model.
 * Uses the /api/chat endpoint with base64 images. No SDK dependency.
 */
export class OllamaProvider implements VisionProvider {
  readonly name = ProviderType.Ollama;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: OllamaProviderConfig = { type: ProviderType.Ollama }) {
    this.model = config.model ?? DEFAULT_MODEL;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async resolve(input: ProviderInput): Promise<Point> {
    const body = {
      model: this.model,
      stream: false,
      options: { temperature: 0 },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: buildUserText(input),
          images: [input.screenshotBase64],
        },
      ],
    };

    const json = await postJson(
      `${this.baseUrl}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      this.name,
    );

    const text: string = json?.message?.content ?? "";
    return parsePointResponse(text, this.name);
  }
}
