import { TaikoVisionError } from "./errors";
import type { Point, Viewport } from "./types";

/**
 * Attempt to coerce a raw provider result into a { x, y } Point. Accepts common
 * shapes models emit: { x, y }, [x, y], { point: { x, y } }, or a JSON string.
 * Returns undefined if no plausible coordinate pair can be extracted.
 */
export function coercePoint(raw: unknown): Point | undefined {
  let value = raw;

  if (typeof value === "string") {
    // Pull the first JSON object/array out of the string (models sometimes wrap
    // coordinates in prose or markdown code fences).
    const match = value.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (!match) return undefined;
    try {
      value = JSON.parse(match[0]);
    } catch {
      return undefined;
    }
  }

  if (Array.isArray(value) && value.length >= 2) {
    return { x: Number(value[0]), y: Number(value[1]) };
  }

  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const nested = (obj.point ?? obj.coordinates ?? obj.coordinate) as unknown;
    if (nested && typeof nested === "object") {
      return coercePoint(nested);
    }
    if ("x" in obj && "y" in obj) {
      return { x: Number(obj.x), y: Number(obj.y) };
    }
  }

  return undefined;
}

/**
 * Fail-safe validation before any CDP action runs. Guarantees the coordinate is
 * a finite number pair within the viewport; otherwise throws a descriptive
 * TaikoVisionError so the browser is never driven with bad input.
 */
export function validatePoint(
  point: Point | undefined,
  viewport: Viewport,
): Point {
  if (!point) {
    throw new TaikoVisionError(
      "MALFORMED_RESPONSE",
      "Provider did not return a usable coordinate.",
    );
  }

  const { x, y } = point;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    throw new TaikoVisionError(
      "INVALID_COORDINATES",
      `Coordinates must be finite numbers, received x=${String(x)}, y=${String(y)}.`,
      point,
    );
  }

  if (x < 0 || y < 0 || x > viewport.width || y > viewport.height) {
    throw new TaikoVisionError(
      "OUT_OF_VIEWPORT",
      `Coordinate (${x}, ${y}) is outside the viewport ${viewport.width}x${viewport.height}.`,
      point,
    );
  }

  // Snap to integers; CDP mouse events expect integral pixel positions.
  return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Convenience: coerce then validate in one call.
 */
export function resolvePoint(raw: unknown, viewport: Viewport): Point {
  return validatePoint(coercePoint(raw), viewport);
}
