// Seen-before memory: remembers, on this phone only, the payments and screenshots already checked,
// so a screenshot shown again (replay) is recognised. Storage is injectable for tests.

export interface MemoryEntry { hash: string; ref: string | null; amount: number | null; at: number }
export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const KEY = "screenproof.memory.v1";
const MAX = 500;

// Fingerprint grid. A coarse 9 x 8 grid treated 7.5% of different test screenshots as the same image
// (mostly white screens look alike); 32 x 64 keeps copies (>= 0.84) and different screens (<= 0.80) apart.
const FW = 32, FH = 64, EDGE = 4, SAME_IMAGE = 0.82, MIN_BITS = 20;

/** Image fingerprint from RGBA pixels: is each block brighter than its left neighbour? As hex. */
export function fingerprint(data: Uint8ClampedArray | number[], width: number, height: number): string {
  const sum = new Float64Array((FW + 1) * FH), n = new Float64Array((FW + 1) * FH);
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y * FH) / height) * (FW + 1);
    for (let x = 0; x < width; x++) {
      const c = row + Math.floor((x * (FW + 1)) / width), i = (y * width + x) * 4;
      sum[c] += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114; n[c]++;
    }
  }
  let hex = "", nibble = 0, k = 0;
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const a = y * (FW + 1) + x;
    nibble = (nibble << 1) | (n[a] && n[a + 1] && sum[a + 1] / n[a + 1] - sum[a] / n[a] > EDGE ? 1 : 0);
    if (++k % 4 === 0) { hex += nibble.toString(16); nibble = 0; }
  }
  return hex;
}

/** How alike two fingerprints are, 0 to 1, counting only blocks with an edge (blank areas say nothing). */
export function similarity(a: string, b: string): number {
  if (a.length !== b.length) return 0;      // saved by an older version: can't be compared
  const ones = (v: number) => { let c = 0; while (v) { c += v & 1; v >>= 1; } return c; };
  let both = 0, either = 0;
  for (let i = 0; i < a.length; i++) { const x = parseInt(a[i], 16), y = parseInt(b[i], 16); both += ones(x & y); either += ones(x | y); }
  return either < MIN_BITS ? 0 : both / either;
}

export function loadMemory(kv: KV): MemoryEntry[] {
  try { return JSON.parse(kv.getItem(KEY) || "[]"); } catch { return []; }
}

export interface SeenMatch { entry: MemoryEntry; by: "reference" | "image" }

/** Two readable reference numbers settle it: receipts from one app look alike, the number doesn't.
 *  Only when a number is missing do we compare the pictures, and never across different amounts. */
export function findSeen(entries: MemoryEntry[], now: Pick<MemoryEntry, "hash" | "ref" | "amount">): SeenMatch | null {
  const byRef = now.ref ? entries.find(e => e.ref === now.ref) : undefined;
  if (byRef) return { entry: byRef, by: "reference" };
  const byImage = entries.find(e => !(e.ref && now.ref) && !(e.amount !== null && now.amount !== null && e.amount !== now.amount) && similarity(e.hash, now.hash) >= SAME_IMAGE);
  return byImage ? { entry: byImage, by: "image" } : null;
}

export function remember(kv: KV, e: MemoryEntry) {
  const list = loadMemory(kv).filter(x => !(x.hash === e.hash && x.ref === e.ref));
  list.unshift(e);
  kv.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
}

export function clearMemory(kv: KV) { kv.removeItem(KEY); }
