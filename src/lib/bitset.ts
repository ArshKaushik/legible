/**
 * The client half of the bit-packing convention `/api/search` and
 * `rowPasses` both depend on. Kept in one file so the formula exists in
 * exactly one place — `rowPasses` used to inline this math itself (5a); if
 * the packing convention ever changed, that would have been two call sites
 * to update in lockstep rather than one.
 */

/** Base64, as returned by `/api/search`'s `bits` field, decoded to raw bytes. */
export function decodeBits(base64: string): Uint8Array {
  // `atob` + a byte-by-byte copy, not `Buffer.from` — this module runs in
  // the browser, where `Buffer` does not exist without a bundler polyfill
  // Next does not provide by default.
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * O(1) bit test, no `Set` allocation: `bits[i >> 3]` finds the byte, `i & 7`
 * finds the bit within it. Matches `/api/search`'s own packing exactly
 * (`src/server/search-index.ts`) — row `i`'s bit lives at byte `i >> 3`, bit
 * `i & 7`, least-significant bit first.
 */
export function hasBit(bits: Uint8Array, i: number): boolean {
  const byte = bits[i >> 3];
  if (byte === undefined) return false; // i beyond the bitset's range
  return ((byte >> (i & 7)) & 1) === 1;
}
