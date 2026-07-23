import { TaikoVisionError } from "./errors";
import type { TaikoInstance } from "./taiko";
import type { Candidate, Viewport } from "./types";

/**
 * The captured browser context passed to a provider.
 */
export interface CaptureResult {
  screenshotBase64: string;
  candidates: Candidate[];
  viewport: Viewport;
}

/**
 * In-page script that collects visible, interactive elements and the viewport
 * size. Runs via CDP Runtime.evaluate with returnByValue, so it must be a
 * self-contained expression that returns a JSON-serializable object.
 *
 * Coordinates are viewport-relative CSS pixels (center of each element), which
 * matches the screenshot coordinate space used by Taiko's coordinate click.
 */
const CANDIDATE_SCRIPT = `(() => {
  const SELECTOR = 'a,button,input,select,textarea,summary,[role="button"],[role="link"],[role="checkbox"],[role="tab"],[role="menuitem"],[contenteditable="true"],[onclick],[tabindex]';
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const seen = new Set();
  const candidates = [];
  const nodes = document.querySelectorAll(SELECTOR);
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue;
    // Skip fully off-screen elements.
    if (rect.bottom <= 0 || rect.right <= 0 || rect.left >= vw || rect.top >= vh) continue;
    const style = window.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity || '1') === 0) continue;
    const key = Math.round(rect.left) + ',' + Math.round(rect.top) + ',' + Math.round(rect.width) + ',' + Math.round(rect.height);
    if (seen.has(key)) continue;
    seen.add(key);
    const text = (
      el.getAttribute('aria-label') ||
      (el.value != null && el.value !== '' ? String(el.value) : '') ||
      el.getAttribute('placeholder') ||
      (el.innerText || el.textContent || '') ||
      el.getAttribute('title') ||
      el.getAttribute('name') ||
      ''
    ).trim().replace(/\\s+/g, ' ').slice(0, 120);
    candidates.push({
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      tag: el.tagName.toLowerCase(),
      text: text,
    });
    if (candidates.length >= 200) break;
  }
  return { viewport: { width: vw, height: vh }, candidates: candidates };
})()`;

function requireClient(taiko: TaikoInstance) {
  const client =
    typeof taiko.client === "function" ? taiko.client() : undefined;
  if (!client || typeof client.send !== "function") {
    throw new TaikoVisionError(
      "CAPTURE_FAILED",
      "No active CDP connection. Open a browser with openBrowser() before using vision actions.",
    );
  }
  return client;
}

/**
 * Capture the current viewport screenshot plus DOM candidate boxes via CDP.
 */
export async function captureContext(
  taiko: TaikoInstance,
): Promise<CaptureResult> {
  const client = requireClient(taiko);

  let screenshotBase64: string;
  try {
    const shot = await client.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    screenshotBase64 = shot?.data;
    if (!screenshotBase64 || typeof screenshotBase64 !== "string") {
      throw new Error("Page.captureScreenshot returned no data");
    }
  } catch (err) {
    throw new TaikoVisionError(
      "CAPTURE_FAILED",
      "Failed to capture viewport screenshot via CDP.",
      err,
    );
  }

  let viewport: Viewport;
  let candidates: Candidate[];
  try {
    const result = await client.send("Runtime.evaluate", {
      expression: CANDIDATE_SCRIPT,
      returnByValue: true,
      awaitPromise: false,
    });
    if (result?.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.text ||
          "Candidate script threw in the page context",
      );
    }
    const value = result?.result?.value as
      { viewport: Viewport; candidates: Candidate[] } | undefined;
    if (!value || !value.viewport) {
      throw new Error("Candidate script returned an unexpected shape");
    }
    viewport = value.viewport;
    candidates = Array.isArray(value.candidates) ? value.candidates : [];
  } catch (err) {
    throw new TaikoVisionError(
      "CAPTURE_FAILED",
      "Failed to gather DOM candidate elements via CDP.",
      err,
    );
  }

  return { screenshotBase64, candidates, viewport };
}
