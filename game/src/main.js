// Farlight Survey — game loop, state machine and the deterministic shot mode.
// Phases: title, playing, paused, won, lost. `?shot=N` stages a fixed frame
// of the real game for screenshots: same world, same renderer, fixed steps.

import { CONFIG } from './config.js';
import { buildWorld, countCharted, countSurveyed } from './world.js';
import { createShip, updateShip, shipSpeed } from './ship.js';
import { createInput, bindInput, trackMouse, applyNavTarget } from './input.js';
import {
  createSurveyState, fireScan, trySurvey, updateSurvey, tickSurveyTimers,
  addLogEntry, formatClock, totalResources,
} from './scan.js';
import { renderFrame, cameraFor } from './render.js';
import {
  createAudio, ensureAudioContext, playScanPing, playSurveyChime,
  playHitThud, playWarningBlip, playVictoryFanfare,
  startEngineHum, stopEngineHum, setMuted,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  world: buildWorld(),
  ship: createShip(),
  survey: createSurveyState(),
  input: createInput(),
  audio: createAudio(),
  phase: 'title',
  defeatReason: '',
  elapsed: 0,
  camera: { x: 0, y: 0 },
  flare: 0,            // 0 = calm, 1 = flare in full bloom
  flareWarning: false,
  flareTimer: CONFIG.FLARE_PERIOD_SECONDS,
  flareClock: 0,
  buttons: [
    { id: 'scan', x: CONFIG.VIEW_WIDTH - 268, y: CONFIG.VIEW_HEIGHT - 52, width: 120, height: 36 },
    { id: 'survey', x: CONFIG.VIEW_WIDTH - 136, y: CONFIG.VIEW_HEIGHT - 52, width: 120, height: 36 },
  ],
  finalScore: 0,
};

game.camera = cameraFor(game.ship, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);

const shotMode = new URLSearchParams(window.location.search).get('shot');

// One-shot actions from the keyboard and the on-screen buttons.
const handlers = {
  scan() {
    if (game.phase !== 'playing') return;
    const charted = fireScan(game.survey, game.world, game.ship, game.elapsed);
    if (charted.length > 0) playScanPing(game.audio);
  },
  survey() {
    if (game.phase !== 'playing') return;
    const target = trySurvey(game.survey, game.world, game.ship, game.elapsed);
    if (target) playScanPing(game.audio);
  },
  restart() {
    if (game.phase === 'title') return;
    resetMission();
  },
  pause() {
    if (game.phase === 'playing') game.phase = 'paused';
    else if (game.phase === 'paused') game.phase = 'playing';
  },
  mute() {
    setMuted(game.audio, !game.audio.muted);
    addLogEntry(game.survey, game.elapsed, game.audio.muted ? 'Audio muted' : 'Audio on');
  },
  anyKey() {
    if (game.phase === 'title') startMission();
  },
};

bindInput(game.input, handlers);
trackMouse(game.input, canvas, game.camera);

canvas.addEventListener('click', (event) => {
  ensureAudioContext(game.audio);
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  for (const button of game.buttons) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
      if (button.id === 'scan') handlers.scan();
      if (button.id === 'survey') handlers.survey();
      return;
    }
  }
  if (game.phase === 'title') startMission();
});

// Expose the live state for automated play-testing in a headless browser.
window.__farlight = game;

function startMission() {
  resetMission();
  game.phase = 'playing';
  addLogEntry(game.survey, 0, 'Launched from Farlight Station — chart all 9 targets');
}

function resetMission() {
  game.world = buildWorld();
  game.ship = createShip();
  game.survey = createSurveyState();
  game.phase = 'playing';
  game.defeatReason = '';
  game.elapsed = 0;
  game.flare = 0;
  game.flareWarning = false;
  game.flareTimer = CONFIG.FLARE_PERIOD_SECONDS;
  game.flareClock = 0;
  game.finalScore = 0;
  game.camera = cameraFor(game.ship, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
}

// A solar flare cycle: warning tint, then full flare, then calm again.
function updateFlare(dt) {
  game.flareTimer -= dt;
  if (game.flareTimer <= 0 && game.flare === 0 && !game.flareWarning) {
    game.flareWarning = true;
    game.flareClock = CONFIG.FLARE_WARN_SECONDS;
    addLogEntry(game.survey, game.elapsed, 'Solar flare warning — sensors will dazzle');
  }
  if (game.flareWarning) {
    game.flareClock -= dt;
    game.flare = Math.min(1, game.flare + dt / 2);
    if (game.flareClock <= 0) {
      game.flareWarning = false;
      game.flareClock = CONFIG.FLARE_DURATION_SECONDS;
    }
  } else if (game.flare > 0) {
    game.flareClock -= dt;
    if (game.flareClock <= 0) {
      game.flare = 0;
      game.flareTimer = CONFIG.FLARE_PERIOD_SECONDS;
      addLogEntry(game.survey, game.elapsed, 'Flare passed — sensors clear');
    }
  }
}

function update(dt) {
  if (game.phase !== 'playing') return;
  game.elapsed += dt;
  game.survey.timeLeft -= dt;
  updateFlare(dt);
  applyNavTarget(game.input, game.ship, dt);
  const events = updateShip(game.ship, game.input, game.world, dt);
  for (const event of events) {
    if (event.type === 'asteroid-hit') {
      playHitThud(game.audio);
      addLogEntry(game.survey, game.elapsed, `Asteroid strike — hull -${event.damage}`);
    }
    if (event.type === 'fuel-empty') {
      playWarningBlip(game.audio);
      addLogEntry(game.survey, game.elapsed, 'Fuel exhausted — drifting');
    }
    if (event.type === 'star-burn') {
      if (Math.floor(game.elapsed * 2) !== Math.floor((game.elapsed - dt) * 2)) {
        playWarningBlip(game.audio);
        addLogEntry(game.survey, game.elapsed, 'Warning: Ashen Star is burning the hull');
      }
    }
  }
  if (game.ship.thrusting) startEngineHum(game.audio);
  else stopEngineHum(game.audio);
  const finished = updateSurvey(game.survey, game.world, game.ship, game.elapsed, dt);
  if (finished) playSurveyChime(game.audio);
  tickSurveyTimers(game.survey, dt);
  game.camera = cameraFor(game.ship, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);

  // Endings: survey all nine, run out of time, hull or fuel.
  if (countSurveyed(game.world) === CONFIG.TARGET_COUNT) {
    const fuelBonus = Math.round(game.ship.fuel) * CONFIG.SCORE_FUEL_BONUS;
    const timeBonus = Math.round(game.survey.timeLeft) * CONFIG.SCORE_TIME_BONUS;
    game.finalScore = game.survey.score + fuelBonus + timeBonus;
    game.phase = 'won';
    playVictoryFanfare(game.audio);
    stopEngineHum(game.audio);
    addLogEntry(game.survey, game.elapsed, `Survey complete — final score ${game.finalScore}`);
  } else if (game.ship.destroyed) {
    game.defeatReason = 'hull';
    game.phase = 'lost';
    stopEngineHum(game.audio);
  } else if (game.ship.stranded && shipSpeed(game.ship) < 2) {
    game.defeatReason = 'fuel';
    game.phase = 'lost';
    stopEngineHum(game.audio);
  } else if (game.survey.timeLeft <= 0) {
    game.defeatReason = 'time';
    game.phase = 'lost';
    stopEngineHum(game.audio);
  }
}

let lastTimestamp = 0;
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = timestamp;
  update(dt);
  renderFrame(ctx, game, timestamp / 1000);
  requestAnimationFrame(frame);
}

// --- Deterministic shot mode: stage a fixed frame for screenshots. --------
// Each ?shot=N sets the ship, the mission state and a fixed number of
// simulated steps, then renders one frame through the same code path.
function stageShot(n) {
  const chartedNames = (names) => {
    for (const target of game.world.targets) {
      if (names.includes(target.name)) target.charted = true;
    }
  };
  const surveyNames = (names) => {
    for (const target of game.world.targets) {
      if (names.includes(target.name)) {
        target.charted = true;
        target.surveyed = true;
        game.survey.resources[target.resource] += target.yieldUnits;
      }
    }
  };
  const logLines = (lines) => {
    for (const line of lines) addLogEntry(game.survey, game.elapsed, line);
  };
  game.phase = 'playing';
  if (n === '1') {
    // Cover: title screen over the live chart, ship beside home station.
    game.phase = 'title';
    game.ship.x = 280;
    game.ship.y = 880;
    game.ship.angle = -0.4;
  } else if (n === '2') {
    // Mid-flight scan: ship near Verdant Prime, pulse just fired, log growing.
    game.ship.x = 430;
    game.ship.y = 330;
    game.ship.angle = 0.5;
    game.ship.vx = 120;
    game.ship.vy = 40;
    game.ship.thrusting = true;
    game.ship.fuel = 78;
    game.survey.timeLeft = 9 * 60 + 41;
    game.elapsed = 139;
    logLines(['Launched from Farlight Station — chart all 9 targets']);
    fireScan(game.survey, game.world, game.ship, game.elapsed);
    // Let the pulse expand so the ring reads clearly in the frame.
    if (game.survey.scanPulse) game.survey.scanPulse.age = 0.55;
  } else if (n === '3') {
    // Survey in progress: parked slow beside Ember Hollow, ring filling.
    game.ship.x = 960;
    game.ship.y = 690;
    game.ship.angle = -2.4;
    game.ship.vx = 8;
    game.ship.vy = -6;
    game.ship.fuel = 61;
    game.survey.timeLeft = 7 * 60 + 12;
    game.elapsed = 288;
    chartedNames(['Verdant Prime', 'Ember Hollow']);
    game.survey.resources['Titanite Ore'] = 12;
    game.survey.score = 100 + 250 + 12 * CONFIG.SCORE_RESOURCE;
    const target = game.world.targets.find((t) => t.name === 'Ember Hollow');
    target.surveyProgress = 0.62;
    game.survey.surveying = target;
    logLines([
      'Charted Verdant Prime: Titanite Ore +12',
      'Surveyed Verdant Prime: Titanite Ore +12 (total 12)',
      'Charted Ember Hollow: Helium-3 +14',
      'Surveying Ember Hollow — hold steady',
    ]);
  } else if (n === '4') {
    // Late run, far side: most targets done, fuel low, clock pressing.
    game.ship.x = 2620;
    game.ship.y = 990;
    game.ship.angle = 2.8;
    game.ship.vx = -60;
    game.ship.vy = 20;
    game.ship.thrusting = true;
    game.ship.fuel = 19;
    game.ship.hull = 64;
    game.survey.timeLeft = 2 * 60 + 37;
    game.elapsed = 563;
    surveyNames(['Verdant Prime', 'Ember Hollow', 'Cinder Reach', "Kepler's Lantern", 'Tidepool', 'The Pale Choir', 'Hollow Signal']);
    chartedNames(['Marrow Deep']);
    game.survey.resources['Helium-3'] = 27;
    game.survey.resources['Titanite Ore'] = 26;
    game.survey.resources.Xenospores = 11;
    game.survey.score = 7 * 100 + 7 * 250 + (27 + 26 + 11) * CONFIG.SCORE_RESOURCE;
    logLines([
      'Surveyed Tidepool: Xenospores +11 (total 11)',
      'Charted Marrow Deep: Xenospores +15',
      'Lead: Glass Drift lies east',
      'Fuel low — plan the last leg home',
    ]);
  }
  game.camera = cameraFor(game.ship, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
  renderFrame(ctx, game, 12.5);
  window.__farlightShotDone = true;
}

if (shotMode) {
  stageShot(shotMode);
} else {
  requestAnimationFrame(frame);
}
