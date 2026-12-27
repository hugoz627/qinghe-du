/** 可复现随机数：mulberry32，状态是一个 32 位整数，可直接存进存档。 */
export interface RngHolder { rng: number }

export function nextFloat(h: RngHolder): number {
  h.rng = (h.rng + 0x6d2b79f5) | 0;
  let t = h.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function randInt(h: RngHolder, min: number, max: number): number {
  return min + Math.floor(nextFloat(h) * (max - min + 1));
}
export function chance(h: RngHolder, p: number): boolean { return nextFloat(h) < p; }
export function pick<T>(h: RngHolder, arr: readonly T[]): T { return arr[Math.floor(nextFloat(h) * arr.length)]; }
export function weightedPick<T>(h: RngHolder, items: readonly T[], weight: (t: T) => number): T | null {
  let total = 0;
  for (const it of items) total += Math.max(0, weight(it));
  if (total <= 0) return null;
  let r = nextFloat(h) * total;
  for (const it of items) { r -= Math.max(0, weight(it)); if (r < 0) return it; }
  return items[items.length - 1];
}
/** 不消耗状态的哈希随机（同一个 key 永远同一结果），用于价格日波动等 */
export function hash01(a: number, b: number): number {
  let t = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b)) | 0;
  t = Math.imul(t ^ (t >>> 16), 0x7feb352d);
  t = Math.imul(t ^ (t >>> 15), 0x846ca68b);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
