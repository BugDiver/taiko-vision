import { TaikoVisionError } from "../errors";
import { coercePoint } from "../resolver";
import type { Point, ProviderInput } from "../types";

/**
 * A strict, vendor-neutral instruction shared by every bundled adapter. It
 * forces models to emit only a JSON coordinate so parsing stays deterministic.
 */
export const SYSTEM_PROMPT =
  "You are a precise UI visual grounding engine for browser automation. " +
  "You are given a screenshot of a browser viewport, a natural language " +
  "description of a single target UI element, and a list of candidate " +
  "interactive elements with their bounding boxes (viewport CSS pixels, " +
  "origin at the top-left). Identify the single element that best matches the " +
  "description and return the pixel coordinate to click. " +
  'Respond with ONLY a compact JSON object of the form {"x": <number>, "y": <number>} ' +
  "using integer viewport pixel coordinates. Do not include any explanation, " +
  "markdown, or extra text.";

/**
 * Build the user-facing text portion of the prompt, embedding the candidate
 * list as a compact hint set.
 */
export function buildUserText(input: ProviderInput): string {
  const candidateLines = input.candidates
    .map(
      (c, i) =>
        `${i}. <${c.tag}> "${c.text}" center=(${c.x},${c.y}) box=(${c.width}x${c.height})`,
    )
    .join("\n");

  return [
    `Viewport size: ${input.viewport.width}x${input.viewport.height} pixels.`,
    `Target element description: "${input.prompt}"`,
    "",
    "Candidate interactive elements (hints, may be incomplete):",
    candidateLines || "(none detected)",
    "",
    'Return ONLY {"x": <int>, "y": <int>}.',
  ].join("\n");
}

/**
 * Parse a model's textual response into a validated-shape Point (numeric
 * coercion happens later in resolvePoint). Throws MALFORMED_RESPONSE on
 * failure so the pipeline fails safely.
 */
export function parsePointResponse(text: string, providerName: string): Point {
  const point = coercePoint(text);
  if (!point) {
    throw new TaikoVisionError(
      "MALFORMED_RESPONSE",
      `Provider "${providerName}" returned a response without parseable coordinates.`,
      text,
    );
  }
  return point;
}

/**
 * Resolve a required credential/value, throwing a descriptive config error.
 */
export function requireValue(
  value: string | undefined,
  message: string,
): string {
  if (!value || value.trim() === "") {
    throw new TaikoVisionError("CONFIG_ERROR", message);
  }
  return value;
}

/**
 * Wrap fetch with consistent error handling for provider HTTP calls.
 */
export async function postJson(
  url: string,
  init: RequestInit,
  providerName: string,
): Promise<any> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    throw new TaikoVisionError(
      "PROVIDER_ERROR",
      `Network request to ${providerName} failed.`,
      err,
    );
  }

  const bodyText = await response.text();
  if (!response.ok) {
    throw new TaikoVisionError(
      "PROVIDER_ERROR",
      `${providerName} responded with HTTP ${response.status}: ${bodyText.slice(0, 500)}`,
    );
  }

  try {
    return JSON.parse(bodyText);
  } catch (err) {
    throw new TaikoVisionError(
      "MALFORMED_RESPONSE",
      `${providerName} returned a non-JSON response body.`,
      bodyText.slice(0, 500),
    );
  }
}
