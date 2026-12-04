// Farlight Survey — chart generation: stars, nebulae, asteroids and survey state.
// One fixed seed builds one fixed chart, so the mission is the same every load.

import { CONFIG, TARGETS, HOME, RED_GIANT } from './config.js';
import { mulberry32, randomInt } from './random.js';

// Build the whole chart from the fixed seed: background stars, nebula blobs,
// drifting asteroids and a fresh survey state for each target.
export function buildWorld() {
  const random = mulberry32(CONFIG.WORLD_SEED);
  const stars = [];
  for (let i = 0; i < 520; i++) {
    stars.push({
      x: random() * CONFIG.WORLD_WIDTH,
      y: random() * CONFIG.WORLD_HEIGHT,
      radius: 0.6 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
      layer: random() < 0.45 ? 0.25 : random() < 0.75 ? 0.5 : 1,
    });
  }
  const nebulae = [];
  const nebulaColors = ['#2a1e5e', '#123a4d', '#4d1e33', '#1e3a2a', '#3a2a12'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: random() * CONFIG.WORLD_WIDTH,
      y: random() * CONFIG.WORLD_HEIGHT,
      radius: 260 + random() * 320,
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  const asteroids = [];
  for (let i = 0; i < CONFIG.ASTEROID_COUNT; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    // Keep rocks clear of home and of every target so the start is fair.
    do {
      x = 120 + random() * (CONFIG.WORLD_WIDTH - 240);
      y = 120 + random() * (CONFIG.WORLD_HEIGHT - 240);
      tries++;
    } while (tries < 40 && nearAnyBody(x, y, 170));
    asteroids.push({
      x,
      y,
      radius: 10 + random() * 18,
      vx: (random() - 0.5) * 14,
      vy: (random() - 0.5) * 14,
      spin: (random() - 0.5) * 0.8,
      angle: random() * Math.PI * 2,
      crags: makeCrags(random),
    });
  }
  const targets = TARGETS.map((target) => ({
    ...target,
    charted: false,
    surveyed: false,
    surveyProgress: 0,
    yieldUnits: 10 + randomInt(random, 0, 8),
    craters: makeCraters(random),
  }));
  return { stars, nebulae, asteroids, targets };
}

// True when (x, y) sits within `gap` of home, the red giant or any target.
function nearAnyBody(x, y, gap) {
  if (distanceTo(x, y, HOME.x, HOME.y) < HOME.radius + gap) return true;
  if (distanceTo(x, y, RED_GIANT.x, RED_GIANT.y) < RED_GIANT.radius + gap) return true;
  return TARGETS.some((t) => distanceTo(x, y, t.x, t.y) < t.radius + gap);
}

// A rock's jagged outline: 7 to 9 radius multipliers, fixed per rock.
function makeCrags(random) {
  const crags = [];
  const count = 7 + randomInt(random, 0, 2);
  for (let i = 0; i < count; i++) crags.push(0.72 + random() * 0.5);
  return crags;
}

// A planet's surface marks: a few darker craters at fixed spots.
function makeCraters(random) {
  const craters = [];
  const count = 3 + randomInt(random, 0, 3);
  for (let i = 0; i < count; i++) {
    craters.push({
      angle: random() * Math.PI * 2,
      distance: random() * 0.55,
      radius: 0.08 + random() * 0.12,
    });
  }
  return craters;
}

export function distanceTo(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

// The nearest uncharted target to (x, y), for the log's "next best lead" hint.
export function nearestUnchartedTarget(world, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const target of world.targets) {
    if (target.charted) continue;
    const d = distanceTo(x, y, target.x, target.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = target;
    }
  }
  return best;
}

// Count how many targets are charted and how many fully surveyed.
export function countCharted(world) {
  return world.targets.filter((t) => t.charted).length;
}

export function countSurveyed(world) {
  return world.targets.filter((t) => t.surveyed).length;
}
