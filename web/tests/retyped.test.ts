import { describe, expect, it } from "vitest";
import { findPatch, retypedFindings } from "../src/engine/retyped";

const W = 240, H = 160;
function canvas(bg: number[]) { const px = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) px.set([...bg, 255], i * 4); return px; }
function fill(px: Uint8ClampedArray, x0: number, y0: number, x1: number, y1: number, c: number[]) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.set([...c, 255], (y * W + x) * 4);
}
const text = { x: 80, y: 40, w: 60, h: 24 };

describe("retyped detail", () => {
  it("finds a slightly-off patch painted around the text, and nothing on a plain screen or a full-width header", () => {
    const px = canvas([255, 255, 255]);
    fill(px, 72, 33, 148, 71, [246, 244, 247]);           // the patch, a few steps off white
    fill(px, 84, 44, 136, 60, [0, 0, 0]);                 // the typed text
    expect(findPatch(px, W, H, text)).not.toBeNull();

    const plain = canvas([255, 255, 255]); fill(plain, 84, 44, 136, 60, [0, 0, 0]);
    expect(findPatch(plain, W, H, text)).toBeNull();

    const header = canvas([255, 255, 255]); fill(header, 0, 33, W, 71, [246, 244, 247]); fill(header, 84, 44, 136, 60, [0, 0, 0]);
    expect(findPatch(header, W, H, text)).toBeNull();      // reaches the screen's sides: a design, not a patch
  });

  it("ignores a card that holds other text as well", () => {
    const px = canvas([255, 255, 255]);
    fill(px, 72, 33, 148, 71, [246, 244, 247]); fill(px, 84, 44, 136, 60, [0, 0, 0]);
    expect(retypedFindings(px, W, H, [{ what: "amount", box: text }], []).map(f => f.id)).toEqual(["retyped.patch"]);
    expect(retypedFindings(px, W, H, [{ what: "amount", box: text }], [{ x: 76, y: 36, w: 20, h: 6 }])).toEqual([]);
  });
});
