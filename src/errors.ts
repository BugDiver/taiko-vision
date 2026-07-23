/**
 * Error codes emitted by taiko-vision. Useful for programmatic handling in
 * user scripts (e.g. retrying only on PROVIDER_ERROR).
 */
export type TaikoVisionErrorCode =
  | "NO_PROVIDER"
  | "CAPTURE_FAILED"
  | "PROVIDER_ERROR"
  | "MALFORMED_RESPONSE"
  | "INVALID_COORDINATES"
  | "OUT_OF_VIEWPORT"
  | "CONFIG_ERROR";

/**
 * The single error type thrown by the plugin. Every failure path in the
 * capture -> provider -> validate -> action pipeline surfaces a descriptive
 * TaikoVisionError so scripts fail safely instead of driving the browser with
 * bad coordinates.
 */
export class TaikoVisionError extends Error {
  readonly code: TaikoVisionErrorCode;
  readonly details?: unknown;

  constructor(code: TaikoVisionErrorCode, message: string, details?: unknown) {
    super(`[taiko-vision:${code}] ${message}`);
    this.name = "TaikoVisionError";
    this.code = code;
    this.details = details;
    // Restore prototype chain for instanceof checks after transpilation.
    Object.setPrototypeOf(this, TaikoVisionError.prototype);
  }
}
