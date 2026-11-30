// A tiny seeded random source: the same seed always deals the same match, which is what
// makes the screenshot scenes reproducible frame for frame.

/** mulberry32: a fast 32-bit seeded generator, good enough for sparks and AI jitter. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [min, max) from a createRandom source. */
export function range(next, min, max) {
  return min + next() * (max - min);
}

/** A random integer in [min, max] from a createRandom source. */
export function intRange(next, min, max) {
  return Math.floor(range(next, min, max + 1));
}
