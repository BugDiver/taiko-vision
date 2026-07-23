/**
 * Minimal structural type for the Taiko instance handed to `init`.
 *
 * The plugin must NOT depend on the `taiko` package directly; it uses the
 * instance provided at load time. We only model the small surface we rely on.
 */
export interface TaikoClient {
  /** chrome-remote-interface style send. */
  send(method: string, params?: Record<string, unknown>): Promise<any>;
}

export interface TaikoInstance {
  /** Returns the active CDP client/session. */
  client(): TaikoClient | undefined;
  /** Native coordinate-aware click (maps to CDP Input.dispatchMouseEvent). */
  click(
    selector: { x: number; y: number },
    options?: Record<string, unknown>,
  ): Promise<void>;
  /** Types text into the currently focused element. */
  write(text: string, options?: Record<string, unknown>): Promise<void>;
  /** Optional: run JS in the page. Present in Taiko but unused here. */
  evaluate?(...args: unknown[]): Promise<unknown>;
  [key: string]: unknown;
}

/**
 * Taiko's descEvent emitter, used to surface success messages to the REPL and
 * test runners.
 */
export interface DescEvent {
  emit(event: string, ...args: unknown[]): void;
}
