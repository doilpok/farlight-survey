// Farlight Survey — scanning, surveying and the discovery log.
// A scan pulse charts every target in range; a survey at close range and low
// speed harvests the target's resource and banks the score.

import { CONFIG } from './config.js';
import { distanceTo, nearestUnchartedTarget } from './world.js';
import { shipSpeed } from './ship.js';

// Fresh mission state: resources, score, clock, log and scan cooldown.
export function createSurveyState() {
  return {
    resources: { 'Helium-3': 0, 'Titanite Ore': 0, Xenospores: 0 },
    score: 0,
    timeLeft: CONFIG.MISSION_MINUTES * 60,
    log: [],
    scanCooldown: 0,
    scanPulse: null,   // {x, y, age} expanding ring, or null
    surveying: null,   // target being surveyed, or null
    lastHint: '',
  };
}

// Format the mission clock as MM:SS.
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(s / 60);
  const rest = s % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

// Format a log timestamp from elapsed mission seconds as HH:MM mission time.
export function formatMissionTime(elapsedSeconds) {
  const baseMinutes = 9 * 60 + 41; // the mission clock starts at 09:41
  const total = baseMinutes + Math.floor(elapsedSeconds / 60);
  const hours = Math.floor(total / 60) % 24;
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

// Append a line to the discovery log, newest first, capped at 9 entries.
export function addLogEntry(state, elapsedSeconds, text) {
  state.log.unshift({ time: formatMissionTime(elapsedSeconds), text });
  if (state.log.length > 9) state.log.length = 9;
}

// Fire a scan pulse. Charts every target inside range, scores each new chart
// and hints at the next best lead. Returns the newly charted targets.
export function fireScan(state, world, ship, elapsedSeconds) {
  if (state.scanCooldown > 0) return [];
  state.scanCooldown = CONFIG.SCAN_COOLDOWN_SECONDS;
  state.scanPulse = { x: ship.x, y: ship.y, age: 0 };
  const newlyCharted = [];
  for (const target of world.targets) {
    if (target.charted) continue;
    if (distanceTo(ship.x, ship.y, target.x, target.y) <= CONFIG.SCAN_RANGE) {
      target.charted = true;
      state.score += CONFIG.SCORE_CHARTED;
      newlyCharted.push(target);
      addLogEntry(state, elapsedSeconds, `Charted ${target.name}: ${target.resource} +${target.yieldUnits}`);
    }
  }
  if (newlyCharted.length === 0) {
    addLogEntry(state, elapsedSeconds, 'Scan pulse: no new bodies in range');
  } else {
    const next = nearestUnchartedTarget(world, ship.x, ship.y);
    if (next) {
      const direction = compassDirection(ship.x, ship.y, next.x, next.y);
      state.lastHint = `Next lead: ${next.name} — ${direction}`;
      addLogEntry(state, elapsedSeconds, `Lead: ${next.name} lies ${direction}`);
    } else {
      state.lastHint = 'All targets charted — survey them to finish';
    }
  }
  return newlyCharted;
}

// Start (or keep) a survey on the nearest in-range target, if the ship is
// slow enough. Returns the target being surveyed, or null.
export function trySurvey(state, world, ship, elapsedSeconds) {
  const speed = shipSpeed(ship);
  let best = null;
  let bestDistance = Infinity;
  for (const target of world.targets) {
    if (!target.charted || target.surveyed) continue;
    const d = distanceTo(ship.x, ship.y, target.x, target.y);
    if (d <= CONFIG.SURVEY_RANGE + target.radius && d < bestDistance) {
      bestDistance = d;
      best = target;
    }
  }
  if (!best) {
    if (state.surveying) state.surveying.surveyProgress = 0;
    state.surveying = null;
    return null;
  }
  if (speed > CONFIG.SURVEY_MAX_SPEED) {
    addLogEntry(state, elapsedSeconds, `Too fast to survey ${best.name} — slow below ${CONFIG.SURVEY_MAX_SPEED}`);
    state.surveying = null;
    return null;
  }
  state.surveying = best;
  return best;
}

// Advance the active survey; on completion bank the resource and the score.
export function updateSurvey(state, world, ship, elapsedSeconds, dt) {
  if (!state.surveying) return null;
  const target = state.surveying;
  if (!target.charted || target.surveyed) {
    state.surveying = null;
    return null;
  }
  if (distanceTo(ship.x, ship.y, target.x, target.y) > CONFIG.SURVEY_RANGE + target.radius) {
    target.surveyProgress = 0;
    state.surveying = null;
    return null;
  }
  if (shipSpeed(ship) > CONFIG.SURVEY_MAX_SPEED) {
    target.surveyProgress = 0;
    state.surveying = null;
    return null;
  }
  target.surveyProgress += dt / CONFIG.SURVEY_SECONDS;
  if (target.surveyProgress >= 1) {
    target.surveyed = true;
    target.surveyProgress = 0;
    state.surveying = null;
    state.resources[target.resource] += target.yieldUnits;
    state.score += CONFIG.SCORE_SURVEYED + target.yieldUnits * CONFIG.SCORE_RESOURCE;
    addLogEntry(
      state,
      elapsedSeconds,
      `Surveyed ${target.name}: ${target.resource} +${target.yieldUnits} (total ${state.resources[target.resource]})`,
    );
    return target;
  }
  return null;
}

// Tick cooldowns and the scan pulse's age.
export function tickSurveyTimers(state, dt) {
  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  if (state.scanPulse) {
    state.scanPulse.age += dt;
    if (state.scanPulse.age > 1.2) state.scanPulse = null;
  }
}

// A plain compass direction from one point to another, for log hints.
export function compassDirection(x1, y1, x2, y2) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const directions = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const index = Math.round(angle / (Math.PI / 4)) % 8;
  return directions[(index + 8) % 8];
}

// Total resource units banked, for the victory bonus line.
export function totalResources(state) {
  return state.resources['Helium-3'] + state.resources['Titanite Ore'] + state.resources.Xenospores;
}
