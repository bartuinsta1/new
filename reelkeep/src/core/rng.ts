// Seeded, serializable PRNG (mulberry32). All randomness in the game goes
// through this so a run is fully reproducible from its seed + command log.

export class Rng {
  constructor(public state: number) {
    this.state = state | 0;
  }

  /** Float in [0, 1). */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [0, n). */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick on empty list');
    return items[this.int(items.length)] as T;
  }

  /** Pick a key from a weight table. Keys with weight <= 0 are never picked. */
  weighted<K extends string>(table: Record<K, number>): K {
    const keys = (Object.keys(table) as K[]).filter((k) => table[k] > 0);
    const total = keys.reduce((s, k) => s + table[k], 0);
    if (total <= 0) throw new Error('Rng.weighted on empty table');
    let r = this.next() * total;
    for (const k of keys) {
      r -= table[k];
      if (r < 0) return k;
    }
    return keys[keys.length - 1] as K;
  }
}
