import { VisionEngine } from "./actions";
import { TaikoVisionError } from "./errors";
import { resolveProvider } from "./providers";
import type { DescEvent, TaikoInstance } from "./taiko";
import type {
  Point,
  ProviderConfig,
  VisionActionOptions,
  VisionProvider,
} from "./types";

/**
 * The namespace under which Taiko exposes this plugin to scripts and the REPL.
 * Taiko de-prefixes the `taiko-` package name; declaring ID keeps it explicit.
 */
export const ID = "vision";

/**
 * registerHooks callback signature (a small subset of Taiko's hook system).
 */
type RegisterHooks = (hooks: Record<string, unknown>) => void;

// Module-scoped state, mirroring the taiko-storage plugin pattern: `init`
// captures the Taiko instance + descEvent, and the exported API functions
// operate against this shared engine.
let engine: VisionEngine | undefined;

function requireEngine(): VisionEngine {
  if (!engine) {
    throw new TaikoVisionError(
      "CONFIG_ERROR",
      "taiko-vision is not initialized. Load it via Taiko (TAIKO_PLUGIN=vision) " +
        "or `taiko --plugin taiko-vision`.",
    );
  }
  return engine;
}

/**
 * Taiko plugin entry point. Called by Taiko on load, passing the shared Taiko
 * instance (the plugin must NOT depend on the `taiko` package directly), the
 * CDP event handler proxy, the descEvent emitter, and the registerHooks
 * callback.
 */
export function init(
  taiko: TaikoInstance,
  _eventHandlerProxy?: unknown,
  descEvent?: DescEvent,
  registerHooks?: RegisterHooks,
): void {
  engine = new VisionEngine(taiko, descEvent);

  // No lifecycle mutation is required today, but registering keeps the plugin a
  // well-behaved participant in Taiko's hook system and future-proofs it.
  if (typeof registerHooks === "function") {
    registerHooks({});
  }
}

/**
 * Configure the active model adapter. Accepts a VisionProvider instance or a
 * preset config object like `{ type: "openai", apiKey, model }`.
 */
function setProvider(
  providerOrConfig: VisionProvider | ProviderConfig,
): VisionProvider {
  return requireEngine().setProvider(resolveProvider(providerOrConfig));
}

/**
 * Return the currently active provider, or undefined if none is set.
 */
function getProvider(): VisionProvider | undefined {
  return requireEngine().getProvider();
}

/**
 * Resolve a natural language description to a validated `{ x, y }` coordinate
 * without acting on it.
 */
function select(prompt: string): Promise<Point> {
  return requireEngine().select(prompt);
}

/**
 * Find an element visually and click it via Taiko's native coordinate click.
 */
function click(prompt: string, options?: VisionActionOptions): Promise<void> {
  return requireEngine().click(prompt, options);
}

/**
 * Find an input visually, focus it, and type the given text.
 */
function write(text: string, prompt: string): Promise<void> {
  return requireEngine().write(text, prompt);
}

// The action APIs are attached as NON-ENUMERABLE properties on the module. When
// Taiko loads a plugin it exposes the module under the `vision` namespace, but
// it ALSO copies every *enumerable* plugin export over any colliding core Taiko
// API (see taiko/lib/taiko.js). Our `click` and `write` would otherwise clobber
// Taiko's native `click`/`write`. Non-enumerable properties are skipped by that
// `for..in` copy yet remain fully accessible as `vision.click`, `vision.write`,
// etc. via direct property access.
const visionApi = { setProvider, getProvider, select, click, write };
for (const name of Object.keys(visionApi) as (keyof typeof visionApi)[]) {
  Object.defineProperty(module.exports, name, {
    value: visionApi[name],
    enumerable: false,
    writable: true,
    configurable: true,
  });
}

// Re-export the public API for direct/programmatic (TypeScript) use. Type-only
// exports are erased at runtime and do not pollute the `vision` namespace.
export { TaikoVisionError } from "./errors";
export type { TaikoVisionErrorCode } from "./errors";
export {
  AnthropicProvider,
  GeminiProvider,
  OllamaProvider,
  OpenAIProvider,
  createProvider,
  isVisionProvider,
  resolveProvider,
} from "./providers";
export { ProviderType } from "./types";
export type {
  Candidate,
  Point,
  ProviderConfig,
  ProviderInput,
  Viewport,
  VisionActionOptions,
  VisionNamespace,
  VisionProvider,
} from "./types";
