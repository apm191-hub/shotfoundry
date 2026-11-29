/** Small seeded random source, so the sample table is the same on every load. */

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number
  /** Uniform in [min, max). */
  range(min: number, max: number): number
  /** Uniform integer in [min, max], both ends included. */
  int(min: number, max: number): number
  /** Normal draw. */
  normal(mean?: number, sd?: number): number
  /** A shuffled copy. */
  shuffle<T>(items: readonly T[]): T[]
  /** One item, chosen in proportion to its weight. */
  weighted<T>(items: readonly { value: T; weight: number }[]): T
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createRng(seed: number): Rng {
  const uniform = mulberry32(seed)
  const rng: Rng = {
    next: uniform,
    range: (min, max) => min + (max - min) * uniform(),
    int: (min, max) => min + Math.floor(uniform() * (max - min + 1)),
    normal: (mean = 0, sd = 1) => {
      const u1 = 1 - uniform()
      const u2 = uniform()
      return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    },
    shuffle: (items) => {
      const copy = items.slice()
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(uniform() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy
    },
    weighted: (items) => {
      const total = items.reduce((sum, item) => sum + item.weight, 0)
      let mark = uniform() * total
      for (const item of items) {
        mark -= item.weight
        if (mark < 0) return item.value
      }
      return items[items.length - 1].value
    },
  }
  return rng
}

/** A fresh 32-bit seed for a newly added shot. */
export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    return crypto.getRandomValues(new Uint32Array(1))[0]
  }
  return Math.floor(Math.random() * 4294967296)
}
