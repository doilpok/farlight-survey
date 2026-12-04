// Farlight Survey — the survey ship: thrust with inertia and drag, hull and fuel.
// The ship drifts visibly: thrust adds velocity, drag bleeds it slowly away.

import { CONFIG, RED_GIANT } from './config.js';
import { distanceTo } from './world.js';

// A fresh ship parked beside Farlight Station, nose pointing right.
export function createShip() {
  return {
    x: 260,
    y: 900,
    vx: 0,
    vy: 0,
    angle: 0,
    hull: CONFIG.SHIP_HULL_MAX,
    fuel: CONFIG.SHIP_FUEL_MAX,
    thrusting: false,
    stranded: false,
    destroyed: false,
    invulnerableSeconds: 0,
    engineGlow: 0,
  };
}

// One physics step. `controls` holds thrust/turn flags; `world` is the chart.
// Returns events the main loop turns into log lines and sounds.
export function updateShip(ship, controls, world, dt) {
  const events = [];
  if (ship.invulnerableSeconds > 0) ship.invulnerableSeconds -= dt;

  // Steering: A/D or arrow keys turn the nose.
  if (controls.left) ship.angle -= CONFIG.SHIP_TURN_RATE * dt;
  if (controls.right) ship.angle += CONFIG.SHIP_TURN_RATE * dt;

  // Thrust: W / Up (or mouse hold) pushes along the nose and burns fuel.
  const wantThrust = (controls.thrust || controls.mouseThrust) && ship.fuel > 0 && !ship.stranded;
  ship.thrusting = wantThrust;
  if (wantThrust) {
    ship.vx += Math.cos(ship.angle) * CONFIG.SHIP_THRUST * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.SHIP_THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.FUEL_BURN_PER_SECOND * dt);
    ship.engineGlow = 1;
    if (ship.fuel <= 0) {
      ship.stranded = true;
      events.push({ type: 'fuel-empty' });
    }
  } else {
    ship.engineGlow = Math.max(0, ship.engineGlow - dt * 3);
  }

  // The red giant pulls the ship and burns the hull up close. The pull is
  // deliberately weak and short-ranged: no survey target sits inside it, so
  // a slow, steady survey is never dragged off course.
  const starDistance = distanceTo(ship.x, ship.y, RED_GIANT.x, RED_GIANT.y);
  if (starDistance < CONFIG.STAR_RADIUS + CONFIG.STAR_PULL_RANGE) {
    const pull = CONFIG.STAR_PULL * (1 - (starDistance - CONFIG.STAR_RADIUS) / CONFIG.STAR_PULL_RANGE);
    const nx = (RED_GIANT.x - ship.x) / Math.max(1, starDistance);
    const ny = (RED_GIANT.y - ship.y) / Math.max(1, starDistance);
    ship.vx += nx * pull * dt;
    ship.vy += ny * pull * dt;
  }
  if (starDistance < RED_GIANT.radius + CONFIG.STAR_BURN_RANGE) {
    ship.hull = Math.max(0, ship.hull - CONFIG.STAR_BURN_DPS * dt);
    events.push({ type: 'star-burn' });
    if (ship.hull <= 0) ship.destroyed = true;
  }

  // Drag and the speed cap keep the drift readable, not runaway.
  const drag = Math.exp(-CONFIG.SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * CONFIG.SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * CONFIG.SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edge: bounce softly back inside the chart.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.WORLD_WIDTH - 20) { ship.x = CONFIG.WORLD_WIDTH - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.WORLD_HEIGHT - 20) { ship.y = CONFIG.WORLD_HEIGHT - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Asteroid hits: lose hull, bounce away, brief mercy window so one rock
  // cannot shred the ship in a single pass.
  if (ship.invulnerableSeconds <= 0) {
    for (const rock of world.asteroids) {
      const d = distanceTo(ship.x, ship.y, rock.x, rock.y);
      if (d < CONFIG.SHIP_RADIUS + rock.radius) {
        ship.hull = Math.max(0, ship.hull - CONFIG.ASTEROID_HIT_DAMAGE);
        ship.invulnerableSeconds = 1.2;
        const nx = (ship.x - rock.x) / Math.max(1, d);
        const ny = (ship.y - rock.y) / Math.max(1, d);
        ship.vx = nx * 220 * CONFIG.ASTEROID_BOUNCE + rock.vx;
        ship.vy = ny * 220 * CONFIG.ASTEROID_BOUNCE + rock.vy;
        events.push({ type: 'asteroid-hit', damage: CONFIG.ASTEROID_HIT_DAMAGE });
        if (ship.hull <= 0) ship.destroyed = true;
        break;
      }
    }
  }
  return events;
}

// Current speed, for the HUD and the survey "slow down" rule.
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
