import { describe, expect, it } from "vitest";
import { decodeBits, hasBit } from "./bitset";

describe("decodeBits", () => {
  it("round-trips a base64-encoded Uint8Array", () => {
    const original = new Uint8Array([0b10101010, 0b00000001, 0xff]);
    const b64 = btoa(String.fromCharCode(...original));
    expect(Array.from(decodeBits(b64))).toEqual(Array.from(original));
  });

  it("handles an empty bitset", () => {
    expect(decodeBits("").length).toBe(0);
  });
});

describe("hasBit", () => {
  it("reads bit i at byte i>>3, position i&7 — least-significant-bit first", () => {
    // byte 0 = 0b00000101 -> bits 0 and 2 set, matching search-index.ts's
    // own packing (`bits[i >> 3] |= 1 << (i & 7)`).
    const bits = new Uint8Array([0b00000101]);
    expect(hasBit(bits, 0)).toBe(true);
    expect(hasBit(bits, 1)).toBe(false);
    expect(hasBit(bits, 2)).toBe(true);
    expect(hasBit(bits, 3)).toBe(false);
  });

  it("crosses a byte boundary correctly", () => {
    const bits = new Uint8Array([0, 0b00000001]); // bit 8, the first bit of byte 1
    expect(hasBit(bits, 7)).toBe(false);
    expect(hasBit(bits, 8)).toBe(true);
  });

  it("returns false, not a crash, for an index beyond the bitset", () => {
    const bits = new Uint8Array([0xff]);
    expect(hasBit(bits, 100)).toBe(false);
  });

  it("agrees with the exact formula search-index.ts uses to set the bit", () => {
    // Build a bitset the same way the server does, for a handful of
    // indices, and confirm hasBit reads back exactly what was set — this is
    // the formula the two ends of the wire must never disagree about.
    const n = 20;
    const setIndices = [0, 3, 7, 8, 15, 19];
    const bits = new Uint8Array((n + 7) >> 3);
    for (const i of setIndices) bits[i >> 3] |= 1 << (i & 7);

    for (let i = 0; i < n; i++) {
      expect(hasBit(bits, i), `index ${i}`).toBe(setIndices.includes(i));
    }
  });
});
