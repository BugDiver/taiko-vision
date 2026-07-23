import { ProviderType } from "../types";
import type {
  OpenAIProviderConfig,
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

const DEFAULT_MODEL = "gpt-4o";
const DEFAULT_BASE_URL = "https://api.openai.com/v1";

/**
 * Adapter for OpenAI's Chat Completions API (gpt-4o and compatible vision
 * models). Uses raw fetch -- no openai SDK dependency.
 */
export class OpenAIProvider implements VisionProvider {
  readonly name = ProviderType.OpenAI;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: OpenAIProviderConfig) {
    this.apiKey = requireValue(
      config?.apiKey,
      "OpenAI API key is required. Pass it via setProvider({ type: 'openai', apiKey }).",
    );
    this.model = config.model ?? DEFAULT_MODEL;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async resolve(input: ProviderInput): Promise<Point> {
    const body = {
      model: this.model,
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: buildUserText(input) },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${input.screenshotBase64}`,
                detail: "high",
              },
            },
          ],
        },
      ],
    };

    const json = await postJson(
      `${this.baseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
      },
      this.name,
    );

    const text: string = json?.choices?.[0]?.message?.content ?? "";
    return parsePointResponse(text, this.name);
  }
}
