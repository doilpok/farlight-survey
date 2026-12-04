// Farlight Survey — deterministic random numbers (mulberry32).
// The same seed always builds the same chart, so every load plays the same map.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a random function.
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

// Pick one item from an array with a random function.
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
