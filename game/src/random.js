// Seeded randomness for Stellar Drift Expedition.
// One tiny generator (mulberry32) so the sky, the nebulae and every planet's
// surface look identical on every run — screenshots included.

/** Make a deterministic random-number generator from an integer seed. */
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextSeededRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded generator. */
export function randomInRange(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one item from an array with a seeded generator. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
