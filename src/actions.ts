import { captureContext } from "./capture";
import { TaikoVisionError } from "./errors";
import { validatePoint } from "./resolver";
import type { DescEvent, TaikoInstance } from "./taiko";
import type { Point, VisionActionOptions, VisionProvider } from "./types";

/**
 * Holds the mutable runtime state for a single plugin instance: the bound Taiko
 * instance, the descEvent emitter, and the currently active provider.
 */
export class VisionEngine {
  private provider?: VisionProvider;

  constructor(
    private readonly taiko: TaikoInstance,
    private readonly descEvent?: DescEvent,
  ) {}

  setProvider(provider: VisionProvider): VisionProvider {
    this.provider = provider;
    this.emit(`vision provider set to "${provider.name}"`);
    return provider;
  }

  getProvider(): VisionProvider | undefined {
    return this.provider;
  }

  private requireProvider(): VisionProvider {
    if (!this.provider) {
      throw new TaikoVisionError(
        "NO_PROVIDER",
        "No vision provider configured. Call vision.setProvider(...) first.",
      );
    }
    return this.provider;
  }

  /**
   * Resolve a natural language description to a validated viewport coordinate.
   * This is the shared first stage of every visual action.
   */
  async select(prompt: string): Promise<Point> {
    if (typeof prompt !== "string" || prompt.trim() === "") {
      throw new TaikoVisionError(
        "CONFIG_ERROR",
        "A non-empty prompt string is required.",
      );
    }
    const provider = this.requireProvider();
    const context = await captureContext(this.taiko);

    let raw: Point;
    try {
      raw = await provider.resolve({
        screenshotBase64: context.screenshotBase64,
        prompt,
        candidates: context.candidates,
        viewport: context.viewport,
      });
    } catch (err) {
      if (err instanceof TaikoVisionError) throw err;
      const detail = err instanceof Error ? err.message : String(err);
      throw new TaikoVisionError(
        "PROVIDER_ERROR",
        `Provider "${provider.name}" failed to resolve the target: ${detail}`,
        err,
      );
    }

    const point = validatePoint(raw, context.viewport);
    this.emit(`vision resolved "${prompt}" to (${point.x}, ${point.y})`);
    return point;
  }

  /**
   * Find an element visually and click it via Taiko's native coordinate click.
   */
  async click(prompt: string, options?: VisionActionOptions): Promise<void> {
    const point = await this.select(prompt);
    await this.taiko.click({ x: point.x, y: point.y }, options ?? {});
    this.emit(`vision clicked "${prompt}" at (${point.x}, ${point.y})`);
  }

  /**
   * Find an input visually, focus it with a click, then type the given text.
   */
  async write(text: string, prompt: string): Promise<void> {
    if (typeof text !== "string") {
      throw new TaikoVisionError(
        "CONFIG_ERROR",
        "vision.write(text, prompt) requires text to be a string.",
      );
    }
    const point = await this.select(prompt);
    await this.taiko.click({ x: point.x, y: point.y });
    await this.taiko.write(text);
    this.emit(`vision wrote into "${prompt}" at (${point.x}, ${point.y})`);
  }

  private emit(message: string): void {
    try {
      this.descEvent?.emit("success", message);
    } catch {
      // Never let REPL messaging break an action.
    }
  }
}
