import { openBrowser, goto, closeBrowser, vision } from "taiko";
import { createProvider, ProviderType } from "../../../src";
import type { Point, ProviderConfig, VisionNamespace } from "../../../src";

// Taiko exposes the plugin under the `vision` namespace at runtime (loaded via
// TAIKO_PLUGIN=vision). Augment Taiko's module types so it is fully typed here.
declare module "taiko" {
  export const vision: VisionNamespace;
}

function requireEnv(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name];
    if (value) return value;
  }
  throw new Error(
    `Missing required environment variable: ${names.join(" or ")}.`,
  );
}

// Select the provider via TAIKO_VISION_PROVIDER (default "ollama"). Cloud
// providers require an explicit apiKey; Ollama runs locally.
function providerConfigFromEnv(): ProviderConfig {
  const type = (
    process.env.TAIKO_VISION_PROVIDER ?? ProviderType.Ollama
  ).toLowerCase();
  switch (type) {
    case ProviderType.OpenAI:
      return {
        type: ProviderType.OpenAI,
        apiKey: requireEnv("OPENAI_API_KEY"),
      };
    case ProviderType.Gemini:
    case ProviderType.Google:
      return {
        type: ProviderType.Gemini,
        apiKey: requireEnv("GEMINI_API_KEY", "GOOGLE_API_KEY"),
      };
    case ProviderType.Anthropic:
      return {
        type: ProviderType.Anthropic,
        apiKey: requireEnv("ANTHROPIC_API_KEY"),
      };
    case ProviderType.Ollama:
      return { type: ProviderType.Ollama, model: process.env.OLLAMA_MODEL };
    default:
      throw new Error(
        `Unknown TAIKO_VISION_PROVIDER "${type}". ` +
          `Use one of: ${Object.values(ProviderType).join(" | ")}.`,
      );
  }
}

// Headless by default on CI (no display); interactive locally for debugging.
// Override with TAIKO_HEADLESS=true|false.
const HEADLESS = process.env.TAIKO_HEADLESS
  ? process.env.TAIKO_HEADLESS === "true"
  : !!process.env.CI;

// GitHub-hosted Ubuntu runners disable the Chromium sandbox; without these
// flags openBrowser fails with "No usable sandbox!".
const BROWSER_ARGS = process.env.CI
  ? ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
  : [];

// VLM inference on a CPU-only CI runner is slow, so allow a longer timeout.
jest.setTimeout(Number(process.env.TEST_TIMEOUT_MS) || 60000);

beforeAll(async () => {
  const config = providerConfigFromEnv();
  await openBrowser({
    headless: HEADLESS,
    observe: !HEADLESS,
    args: BROWSER_ARGS,
  });
  vision.setProvider(createProvider(config));
});

afterAll(async () => {
  try {
    await closeBrowser();
  } catch {
    // Browser may never have launched (e.g. sandbox failure in beforeAll).
  }
});

test("Should resolve a visual description to coordinates", async () => {
  await goto("https://example.com");
  const point: Point = await vision.select("the more information link");
  expect(typeof point.x).toBe("number");
  expect(typeof point.y).toBe("number");
  expect(point.x).toBeGreaterThanOrEqual(0);
  expect(point.y).toBeGreaterThanOrEqual(0);
});

test("Should click an element visually", async () => {
  await goto("https://example.com");
  await vision.click("the more information link");
});
