import {
  coercePoint,
  validatePoint,
  resolvePoint,
} from "../../../src/resolver";
import { TaikoVisionError } from "../../../src/errors";
import type { Viewport } from "../../../src/types";

const viewport: Viewport = { width: 1280, height: 720 };

describe("coercePoint", () => {
  test("parses a plain object", () => {
    expect(coercePoint({ x: 10, y: 20 })).toEqual({ x: 10, y: 20 });
  });

  test("parses a nested point object", () => {
    expect(coercePoint({ point: { x: 5, y: 6 } })).toEqual({ x: 5, y: 6 });
  });

  test("parses a coordinate array", () => {
    expect(coercePoint([30, 40])).toEqual({ x: 30, y: 40 });
  });

  test("parses a JSON string", () => {
    expect(coercePoint('{"x": 1, "y": 2}')).toEqual({ x: 1, y: 2 });
  });

  test("extracts JSON embedded in prose / code fences", () => {
    const text = 'Sure! Here you go:\n```json\n{"x": 100, "y": 200}\n```';
    expect(coercePoint(text)).toEqual({ x: 100, y: 200 });
  });

  test("returns undefined for unparseable input", () => {
    expect(coercePoint("no coordinates here")).toBeUndefined();
    expect(coercePoint(null)).toBeUndefined();
    expect(coercePoint(42)).toBeUndefined();
  });
});

describe("validatePoint", () => {
  test("accepts and rounds an in-viewport point", () => {
    expect(validatePoint({ x: 10.6, y: 20.2 }, viewport)).toEqual({
      x: 11,
      y: 20,
    });
  });

  test("throws MALFORMED_RESPONSE when point is missing", () => {
    expect(() => validatePoint(undefined, viewport)).toThrow(TaikoVisionError);
    try {
      validatePoint(undefined, viewport);
    } catch (e) {
      expect(e).toBeInstanceOf(TaikoVisionError);
      expect((e as TaikoVisionError).code).toBe("MALFORMED_RESPONSE");
    }
  });

  test("throws INVALID_COORDINATES for non-numeric values", () => {
    expect.assertions(2);
    try {
      validatePoint({ x: NaN, y: 5 }, viewport);
    } catch (e) {
      expect(e).toBeInstanceOf(TaikoVisionError);
      expect((e as TaikoVisionError).code).toBe("INVALID_COORDINATES");
    }
  });

  test("throws OUT_OF_VIEWPORT for points outside the viewport", () => {
    expect.assertions(2);
    try {
      validatePoint({ x: 5000, y: 10 }, viewport);
    } catch (e) {
      expect((e as TaikoVisionError).code).toBe("OUT_OF_VIEWPORT");
    }
    try {
      validatePoint({ x: 10, y: -1 }, viewport);
    } catch (e) {
      expect((e as TaikoVisionError).code).toBe("OUT_OF_VIEWPORT");
    }
  });
});

describe("resolvePoint", () => {
  test("coerces then validates in one step", () => {
    expect(resolvePoint('{"x": 640, "y": 360}', viewport)).toEqual({
      x: 640,
      y: 360,
    });
  });

  test("throws on malformed model output", () => {
    expect(() => resolvePoint("the button is over there", viewport)).toThrow(
      TaikoVisionError,
    );
  });
});
