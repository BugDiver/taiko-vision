/**
 * Canonical identifiers for the bundled providers. Defined once here and reused
 * across configs, adapters, and the factory to avoid duplicated string
 * literals. It is a const object (not a string enum) so the ergonomic API
 * `setProvider({ type: "openai" })` still accepts plain string literals.
 */
export const ProviderType = {
  OpenAI: "openai",
  Gemini: "gemini",
  Google: "google",
  Anthropic: "anthropic",
  Ollama: "ollama",
} as const;

/** Union of all valid provider type identifiers. */
export type ProviderType = (typeof ProviderType)[keyof typeof ProviderType];

/**
 * A pixel coordinate in the browser viewport (CSS pixels, origin top-left).
 */
export interface Point {
  x: number;
  y: number;
}

/**
 * Viewport dimensions in CSS pixels.
 */
export interface Viewport {
  width: number;
  height: number;
}

/**
 * A candidate interactive element discovered in the DOM. Bounding box values
 * are viewport-relative CSS pixels, matching the screenshot coordinate space.
 */
export interface Candidate {
  x: number;
  y: number;
  width: number;
  height: number;
  tag: string;
  text: string;
}

/**
 * The standardized, vendor-agnostic payload handed to every provider. It fully
 * describes the visual targeting request so an adapter only has to translate it
 * into its vendor's wire format.
 */
export interface ProviderInput {
  /** Base64-encoded PNG viewport screenshot (no data: URL prefix). */
  screenshotBase64: string;
  /** The natural language description of the target element. */
  prompt: string;
  /** Interactive elements detected in the DOM, as hints for the model. */
  candidates: Candidate[];
  /** Viewport dimensions the screenshot was captured at. */
  viewport: Viewport;
}

/**
 * The core abstraction of taiko-vision. Any model integration -- cloud, local,
 * or custom -- is expressed as an object implementing this interface. The
 * plugin owns zero LLM SDKs; adapters are the only place vendor specifics live.
 *
 *   Provider Input: (Screenshot, Prompt, Candidates) -> Output: { x, y }
 */
export interface VisionProvider {
  /** Human-readable provider name, surfaced in logs and errors. */
  readonly name: string;
  /**
   * Resolve the user's visual intent to a single target coordinate.
   * Implementations should throw a TaikoVisionError on malformed model output.
   */
  resolve(input: ProviderInput): Promise<Point>;
}

/**
 * Preset configuration accepted by `vision.setProvider(...)` as a convenience
 * over constructing a VisionProvider by hand. The `type` selects a bundled
 * adapter; remaining fields configure it.
 */
export type ProviderConfig =
  | OpenAIProviderConfig
  | GeminiProviderConfig
  | AnthropicProviderConfig
  | OllamaProviderConfig;

export interface OpenAIProviderConfig {
  type: typeof ProviderType.OpenAI;
  /** Required. Your OpenAI API key. */
  apiKey: string;
  /** Defaults to "gpt-4o". */
  model?: string;
  /** Override the API base URL (e.g. an Azure/OpenAI-compatible gateway). */
  baseUrl?: string;
}

export interface GeminiProviderConfig {
  type: typeof ProviderType.Gemini | typeof ProviderType.Google;
  /** Required. Your Google Generative AI (Gemini) API key. */
  apiKey: string;
  /** Defaults to "gemini-3.5-flash-lite". */
  model?: string;
  baseUrl?: string;
}

export interface AnthropicProviderConfig {
  type: typeof ProviderType.Anthropic;
  /** Required. Your Anthropic API key. */
  apiKey: string;
  /** Defaults to "claude-3-5-sonnet-latest". */
  model?: string;
  baseUrl?: string;
}

export interface OllamaProviderConfig {
  type: typeof ProviderType.Ollama;
  /** Defaults to "llava". */
  model?: string;
  /** Defaults to "http://127.0.0.1:11434". */
  baseUrl?: string;
}

/**
 * Options forwarded to the underlying Taiko action.
 */
export interface VisionActionOptions {
  [key: string]: unknown;
}

/**
 * The public surface exposed to Taiko scripts under the `vision` namespace.
 */
export interface VisionNamespace {
  setProvider(
    providerOrConfig: VisionProvider | ProviderConfig,
  ): VisionProvider;
  getProvider(): VisionProvider | undefined;
  select(prompt: string): Promise<Point>;
  click(prompt: string, options?: VisionActionOptions): Promise<void>;
  write(text: string, prompt: string): Promise<void>;
}
