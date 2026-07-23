import { TaikoVisionError } from "../errors";
import { ProviderType } from "../types";
import type { ProviderConfig, VisionProvider } from "../types";
import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { OllamaProvider } from "./ollama";
import { OpenAIProvider } from "./openai";

export { AnthropicProvider } from "./anthropic";
export { GeminiProvider } from "./gemini";
export { OllamaProvider } from "./ollama";
export { OpenAIProvider } from "./openai";

/**
 * Type guard: is the value already a VisionProvider instance rather than a
 * preset config object?
 */
export function isVisionProvider(value: unknown): value is VisionProvider {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as VisionProvider).resolve === "function" &&
    typeof (value as VisionProvider).name === "string"
  );
}

/**
 * Construct a bundled provider from a preset config object.
 */
export function createProvider(config: ProviderConfig): VisionProvider {
  switch (config.type) {
    case ProviderType.OpenAI:
      return new OpenAIProvider(config);
    case ProviderType.Gemini:
    case ProviderType.Google:
      return new GeminiProvider(config);
    case ProviderType.Anthropic:
      return new AnthropicProvider(config);
    case ProviderType.Ollama:
      return new OllamaProvider(config);
    default: {
      const unknownType = (config as { type?: string }).type;
      const supported = Object.values(ProviderType)
        .map((t) => `"${t}"`)
        .join(", ");
      throw new TaikoVisionError(
        "CONFIG_ERROR",
        `Unknown provider type "${String(unknownType)}". Supported: ${supported}.`,
      );
    }
  }
}

/**
 * Resolve a VisionProvider instance or a preset config into a concrete
 * provider. This is the single normalization point used by setProvider.
 */
export function resolveProvider(
  providerOrConfig: VisionProvider | ProviderConfig,
): VisionProvider {
  if (isVisionProvider(providerOrConfig)) {
    return providerOrConfig;
  }
  if (
    providerOrConfig &&
    typeof providerOrConfig === "object" &&
    "type" in providerOrConfig
  ) {
    return createProvider(providerOrConfig as ProviderConfig);
  }
  throw new TaikoVisionError(
    "CONFIG_ERROR",
    "setProvider expects a VisionProvider instance or a { type, ... } config object.",
  );
}
