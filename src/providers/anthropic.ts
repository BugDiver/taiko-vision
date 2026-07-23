import { ProviderType } from "../types";
import type {
  AnthropicProviderConfig,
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

const DEFAULT_MODEL = "claude-3-5-sonnet-latest";
const DEFAULT_BASE_URL = "https://api.anthropic.com/v1";
const API_VERSION = "2023-06-01";

/**
 * Adapter for Anthropic's Messages API (Claude vision models). Uses raw fetch
 * -- no @anthropic-ai/sdk dependency.
 */
export class AnthropicProvider implements VisionProvider {
  readonly name = ProviderType.Anthropic;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: AnthropicProviderConfig) {
    this.apiKey = requireValue(
      config?.apiKey,
      "Anthropic API key is required. Pass it via setProvider({ type: 'anthropic', apiKey }).",
    );
    this.model = config.model ?? DEFAULT_MODEL;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  }

  async resolve(input: ProviderInput): Promise<Point> {
    const body = {
      model: this.model,
      max_tokens: 256,
      temperature: 0,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/png",
                data: input.screenshotBase64,
              },
            },
            { type: "text", text: buildUserText(input) },
          ],
        },
      ],
    };

    const json = await postJson(
      `${this.baseUrl}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": API_VERSION,
        },
        body: JSON.stringify(body),
      },
      this.name,
    );

    const text: string = (json?.content ?? [])
      .map((block: { type?: string; text?: string }) =>
        block?.type === "text" ? (block.text ?? "") : "",
      )
      .join("")
      .trim();
    return parsePointResponse(text, this.name);
  }
}
