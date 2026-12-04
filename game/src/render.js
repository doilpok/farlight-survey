// Farlight Survey — all drawing: parallax starfield, nebulae, planets, the ship,
// hazards, the HUD, the minimap and the discovery log. Everything is drawn
// procedurally on one canvas; there are no image assets.

import { CONFIG, HOME, RED_GIANT } from './config.js';
import { distanceTo } from './world.js';
import { formatClock, totalResources } from './scan.js';
import { shipSpeed } from './ship.js';

// Keep the camera centred on the ship, clamped to the chart's edges.
export function cameraFor(ship, viewWidth, viewHeight) {
  const x = Math.max(0, Math.min(CONFIG.WORLD_WIDTH - viewWidth, ship.x - viewWidth / 2));
  const y = Math.max(0, Math.min(CONFIG.WORLD_HEIGHT - viewHeight, ship.y - viewHeight / 2));
  return { x, y };
}

// Draw one frame. `game` carries world, ship, survey state, phase and flare.
// `time` is seconds since load, for twinkle and flare animation.
export function renderFrame(ctx, game, time) {
  const { world, ship, survey, phase } = game;
  const camera = game.camera;
  const viewWidth = CONFIG.VIEW_WIDTH;
  const viewHeight = CONFIG.VIEW_HEIGHT;

  drawSpaceBackground(ctx, world, camera, time, game.flare);
  drawNebulae(ctx, world, camera);
  drawRedGiant(ctx, camera, time, game.flare);
  drawHomeStation(ctx, camera, time);
  drawTargets(ctx, world, camera, time, survey);
  drawAsteroids(ctx, world, camera, time);
  drawScanPulse(ctx, survey, camera);
  if (phase === 'playing' || phase === 'won' || phase === 'lost') drawShip(ctx, ship, camera, time);
  drawNavMarker(ctx, game);
  drawHud(ctx, game, time);
  drawLogPanel(ctx, game);
  drawMinimap(ctx, game);
  if (phase === 'title') {
    drawTitleScreen(ctx, game);
    // Re-draw the ship over the dimmed overlay so the cover shows it crisp
    // beside Farlight Station.
    drawShip(ctx, ship, camera, time);
  }
  if (phase === 'paused') drawPausedOverlay(ctx);
  if (phase === 'won') drawVictoryScreen(ctx, game);
  if (phase === 'lost') drawDefeatScreen(ctx, game);
}

// Deep-space backdrop: near-black gradient plus twinkling stars in three
// parallax layers so the drift reads as motion.
function drawSpaceBackground(ctx, world, camera, time, flare) {
  const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.VIEW_HEIGHT);
  if (flare > 0) {
    gradient.addColorStop(0, '#2a0e1e');
    gradient.addColorStop(1, '#12081f');
  } else {
    gradient.addColorStop(0, '#050914');
    gradient.addColorStop(1, '#0a0618');
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
  for (const star of world.stars) {
    const sx = star.x * star.layer - camera.x * star.layer;
    const sy = star.y * star.layer - camera.y * star.layer;
    const wrappedX = ((sx % CONFIG.VIEW_WIDTH) + CONFIG.VIEW_WIDTH) % CONFIG.VIEW_WIDTH;
    const wrappedY = ((sy % CONFIG.VIEW_HEIGHT) + CONFIG.VIEW_HEIGHT) % CONFIG.VIEW_HEIGHT;
    const alpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + star.twinkle));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(wrappedX, wrappedY, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Soft coloured nebula blobs, drawn additively for a faint glow.
function drawNebulae(ctx, world, camera) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const nebula of world.nebulae) {
    const x = nebula.x - camera.x;
    const y = nebula.y - camera.y;
    if (x < -nebula.radius || x > CONFIG.VIEW_WIDTH + nebula.radius) continue;
    if (y < -nebula.radius || y > CONFIG.VIEW_HEIGHT + nebula.radius) continue;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, nebula.radius);
    gradient.addColorStop(0, nebula.color + '55');
    gradient.addColorStop(1, nebula.color + '00');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The red giant: a big burning disc with a pulsing corona and a danger ring.
function drawRedGiant(ctx, camera, time, flare) {
  const x = RED_GIANT.x - camera.x;
  const y = RED_GIANT.y - camera.y;
  if (x < -320 || x > CONFIG.VIEW_WIDTH + 320) return;
  if (y < -320 || y > CONFIG.VIEW_HEIGHT + 320) return;
  const pulse = 1 + 0.04 * Math.sin(time * 1.1);
  const corona = ctx.createRadialGradient(x, y, RED_GIANT.radius * 0.6, x, y, RED_GIANT.radius * 2.1);
  corona.addColorStop(0, 'rgba(255, 120, 40, 0.5)');
  corona.addColorStop(0.5, 'rgba(255, 70, 20, 0.16)');
  corona.addColorStop(1, 'rgba(255, 70, 20, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(x, y, RED_GIANT.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(
    x - RED_GIANT.radius * 0.25, y - RED_GIANT.radius * 0.25, 10,
    x, y, RED_GIANT.radius * pulse,
  );
  body.addColorStop(0, '#ffd9a0');
  body.addColorStop(0.45, '#ff8a3c');
  body.addColorStop(1, '#c22e12');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, RED_GIANT.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 110, 50, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(x, y, RED_GIANT.radius + 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffb08a';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ASHEN STAR — DANGER', x, y - RED_GIANT.radius - 272);
}

// Home station: a ringed dock with a blinking beacon and a label.
function drawHomeStation(ctx, camera, time) {
  const x = HOME.x - camera.x;
  const y = HOME.y - camera.y;
  if (x < -80 || x > CONFIG.VIEW_WIDTH + 80) return;
  if (y < -80 || y > CONFIG.VIEW_HEIGHT + 80) return;
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, HOME.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#3f8ab5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, HOME.radius * 0.6, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + time * 0.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * HOME.radius * 0.6, y + Math.sin(angle) * HOME.radius * 0.6);
    ctx.lineTo(x + Math.cos(angle) * HOME.radius, y + Math.sin(angle) * HOME.radius);
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255, 220, 120, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bfe6ff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FARLIGHT STATION', x, y + HOME.radius + 18);
}

// Every survey target: radial-gradient body, craters or anomaly rings, a
// charted tick, a survey progress ring and its name.
function drawTargets(ctx, world, camera, time, survey) {
  for (const target of world.targets) {
    const x = target.x - camera.x;
    const y = target.y - camera.y;
    if (x < -140 || x > CONFIG.VIEW_WIDTH + 140) continue;
    if (y < -140 || y > CONFIG.VIEW_HEIGHT + 140) continue;
    if (target.kind === 'anomaly') {
      drawAnomaly(ctx, target, x, y, time);
    } else {
      drawPlanet(ctx, target, x, y, time);
    }
    // Uncharted targets show a faint "?" marker so the player can find them.
    if (!target.charted) {
      ctx.fillStyle = 'rgba(220, 235, 255, 0.75)';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y - target.radius - 14);
    }
    if (target.charted) {
      ctx.strokeStyle = '#8affc1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + target.radius + 8, y - target.radius - 2);
      ctx.lineTo(x + target.radius + 15, y - target.radius + 6);
      ctx.lineTo(x + target.radius + 26, y - target.radius - 10);
      ctx.stroke();
    }
    if (target.surveyed) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, target.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (target.surveyProgress > 0) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, target.radius + 12, -Math.PI / 2, -Math.PI / 2 + target.surveyProgress * Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = target.charted ? '#eaf4ff' : 'rgba(234, 244, 255, 0.6)';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(target.name.toUpperCase(), x, y + target.radius + 18);
    if (target.charted) {
      ctx.fillStyle = '#9fd8ff';
      ctx.font = '11px monospace';
      ctx.fillText(target.resource, x, y + target.radius + 33);
    }
  }
}

// A planet: radial gradient, darker limb, craters and a thin atmosphere rim.
function drawPlanet(ctx, target, x, y, time) {
  const gradient = ctx.createRadialGradient(
    x - target.radius * 0.35, y - target.radius * 0.35, target.radius * 0.1,
    x, y, target.radius,
  );
  gradient.addColorStop(0, target.color);
  gradient.addColorStop(0.75, target.surface);
  gradient.addColorStop(1, '#0a0a14');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, target.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (const crater of target.craters) {
    const cx = x + Math.cos(crater.angle + time * 0.02) * crater.distance * target.radius;
    const cy = y + Math.sin(crater.angle + time * 0.02) * crater.distance * target.radius;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.radius * target.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = target.color + '88';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, target.radius, 0, Math.PI * 2);
  ctx.stroke();
}

// An anomaly: a pulsing ringed rift instead of a solid body.
function drawAnomaly(ctx, target, x, y, time) {
  const pulse = 1 + 0.12 * Math.sin(time * 2.2);
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, target.radius * pulse);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.35, target.color);
  gradient.addColorStop(1, 'rgba(10, 10, 20, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, target.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = target.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, target.radius * 1.5, target.radius * 0.5, time * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y, target.radius * 1.5, target.radius * 0.5, -time * 0.3, 0, Math.PI * 2);
  ctx.stroke();
}

// Drifting rocks: jagged grey polygons that spin slowly.
function drawAsteroids(ctx, world, camera, time) {
  ctx.fillStyle = '#8d8578';
  ctx.strokeStyle = '#5d564a';
  ctx.lineWidth = 1.5;
  for (const rock of world.asteroids) {
    const x = rock.x - camera.x;
    const y = rock.y - camera.y;
    if (x < -60 || x > CONFIG.VIEW_WIDTH + 60) continue;
    if (y < -60 || y > CONFIG.VIEW_HEIGHT + 60) continue;
    ctx.beginPath();
    for (let i = 0; i < rock.crags.length; i++) {
      const angle = rock.angle + (i / rock.crags.length) * Math.PI * 2;
      const r = rock.radius * rock.crags[i];
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// The scan pulse: an expanding cyan ring plus a fading fill.
function drawScanPulse(ctx, survey, camera) {
  if (!survey.scanPulse) return;
  const x = survey.scanPulse.x - camera.x;
  const y = survey.scanPulse.y - camera.y;
  const progress = survey.scanPulse.age / 1.2;
  const radius = 40 + progress * CONFIG.SCAN_RANGE;
  ctx.strokeStyle = `rgba(120, 220, 255, ${1 - progress})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(120, 220, 255, ${0.08 * (1 - progress)})`;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

// The survey ship: a small vector triangle with a cockpit dot, a thrust
// flame while burning, and a blink while briefly invulnerable.
function drawShip(ctx, ship, camera, time) {
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  if (ship.invulnerableSeconds > 0 && Math.floor(time * 10) % 2 === 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = 16 + Math.random() * 10;
    const gradient = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    gradient.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    gradient.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flame, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f2ff';
  ctx.strokeStyle = '#7fb8e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37b6ff';
  ctx.beginPath();
  ctx.arc(5, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A dashed line from the ship to the clicked navigation point.
function drawNavMarker(ctx, game) {
  const input = game.input;
  if (!input.navTarget) return;
  const x = input.navTarget.x - game.camera.x;
  const y = input.navTarget.y - game.camera.y;
  const sx = game.ship.x - game.camera.x;
  const sy = game.ship.y - game.camera.y;
  ctx.strokeStyle = 'rgba(140, 220, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.stroke();
}

// Top bar: fuel and hull bars top-left, resources + score + clock across the
// top centre, and the Scan / Survey buttons bottom-right.
function drawHud(ctx, game, time) {
  const { ship, survey } = game;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  ctx.fillRect(0, 0, CONFIG.VIEW_WIDTH, 44);
  ctx.fillStyle = '#dceaff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  drawBar(ctx, 14, 8, 150, 10, ship.fuel / CONFIG.SHIP_FUEL_MAX, ship.fuel <= CONFIG.FUEL_LOW_WARN ? '#ff5a4d' : '#37c6ff', 'FUEL');
  drawBar(ctx, 14, 26, 150, 10, ship.hull / CONFIG.SHIP_HULL_MAX, ship.hull <= 30 ? '#ff5a4d' : '#7ddc8a', 'HULL');
  const centre = CONFIG.VIEW_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(
    `He-3 ${survey.resources['Helium-3']}   Titanite ${survey.resources['Titanite Ore']}   Xenospores ${survey.resources.Xenospores}`,
    centre,
    17,
  );
  ctx.fillStyle = '#dceaff';
  ctx.font = '12px monospace';
  ctx.fillText(
    `SCORE ${survey.score}    CHARTED ${game.world.targets.filter((t) => t.charted).length}/9    SURVEYED ${game.world.targets.filter((t) => t.surveyed).length}/9    TIME ${formatClock(survey.timeLeft)}`,
    centre,
    35,
  );
  if (survey.timeLeft < 120) {
    ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#ff5a4d' : '#ffd76a';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`TIME ${formatClock(survey.timeLeft)}`, CONFIG.VIEW_WIDTH - 190, 17);
  }
  if (game.flare > 0) {
    ctx.fillStyle = '#ff9a5a';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(game.flareWarning ? 'SOLAR FLARE INCOMING — SHIELD YOUR EYES' : 'SOLAR FLARE — SENSORS DAZZLED', centre, 62);
  }
  drawButtons(ctx, game);
  ctx.restore();
}

function drawBar(ctx, x, y, width, height, fraction, color, label) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  ctx.fillStyle = '#dceaff';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + width + 6, y + height - 1);
}

// On-screen SCAN and SURVEY buttons (mouse players click them).
function drawButtons(ctx, game) {
  const buttons = game.buttons;
  for (const button of buttons) {
    const ready = button.id === 'scan' ? game.survey.scanCooldown <= 0 : true;
    ctx.fillStyle = ready ? 'rgba(55, 182, 255, 0.85)' : 'rgba(90, 110, 130, 0.6)';
    ctx.fillRect(button.x, button.y, button.width, button.height);
    ctx.strokeStyle = '#bfe6ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(button.x + 0.5, button.y + 0.5, button.width, button.height);
    ctx.fillStyle = '#06121f';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    const label = button.id === 'scan'
      ? (ready ? 'SCAN [E]' : `SCAN ${game.survey.scanCooldown.toFixed(1)}s`)
      : 'SURVEY [F]';
    ctx.fillText(label, button.x + button.width / 2, button.y + button.height / 2 + 5);
  }
}

// Right-hand discovery log: timestamped entries, newest first.
function drawLogPanel(ctx, game) {
  const { survey } = game;
  const panelX = CONFIG.VIEW_WIDTH - 268;
  const panelY = 56;
  const panelWidth = 256;
  const panelHeight = 26 + survey.log.length * 16 + 8;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 22, 0.68)';
  ctx.fillRect(panelX, panelY, panelWidth, Math.max(52, panelHeight));
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelWidth, Math.max(52, panelHeight));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', panelX + 10, panelY + 17);
  ctx.font = '11px monospace';
  survey.log.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(220, 234, 255, 0.75)';
    ctx.fillText(`${entry.time} — ${entry.text}`, panelX + 10, panelY + 34 + i * 16, panelWidth - 20);
  });
  if (survey.log.length === 0) {
    ctx.fillStyle = 'rgba(220, 234, 255, 0.6)';
    ctx.fillText('No discoveries yet — press E to scan.', panelX + 10, panelY + 34);
  }
  ctx.restore();
}

// Top-right minimap: the whole chart shrunk, with home, targets, the star
// and the ship as dots.
function drawMinimap(ctx, game) {
  const mapWidth = 190;
  const mapHeight = 107;
  const mapX = CONFIG.VIEW_WIDTH - mapWidth - 12;
  // Sit above the SCAN / SURVEY buttons, which occupy the bottom 52 px.
  const mapY = CONFIG.VIEW_HEIGHT - mapHeight - 12 - 52;
  const scaleX = mapWidth / CONFIG.WORLD_WIDTH;
  const scaleY = mapHeight / CONFIG.WORLD_HEIGHT;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  ctx.fillRect(mapX, mapY, mapWidth, mapHeight);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mapX + 0.5, mapY + 0.5, mapWidth, mapHeight);
  // Red giant corner glow.
  ctx.fillStyle = '#ff6a2a';
  ctx.beginPath();
  ctx.arc(mapX + RED_GIANT.x * scaleX, mapY + RED_GIANT.y * scaleY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Targets: charted ones green, surveyed ones gold, the rest dim.
  for (const target of game.world.targets) {
    ctx.fillStyle = target.surveyed ? '#ffd76a' : target.charted ? '#8affc1' : 'rgba(220, 235, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(mapX + target.x * scaleX, mapY + target.y * scaleY, target.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Home station.
  ctx.fillStyle = '#7fd4ff';
  ctx.fillRect(mapX + HOME.x * scaleX - 3, mapY + HOME.y * scaleY - 3, 6, 6);
  // The ship, always on top.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX + game.ship.x * scaleX, mapY + game.ship.y * scaleY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#37b6ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mapX + game.ship.x * scaleX, mapY + game.ship.y * scaleY, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dceaff';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CHART', mapX + 6, mapY + 12);
  ctx.restore();
}

// Title screen: game name, mission brief and controls, over the live chart.
function drawTitleScreen(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 16, 0.48)';
  ctx.fillRect(0, 0, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 54px monospace';
  ctx.fillText('FARLIGHT SURVEY', CONFIG.VIEW_WIDTH / 2, 120);
  ctx.fillStyle = '#dceaff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('A 12-minute survey run across a fixed chart of nine wonders', CONFIG.VIEW_WIDTH / 2, 152);
  ctx.font = '14px monospace';
  ctx.fillStyle = '#bfe6ff';
  const lines = [
    'Chart all 9 targets with your scan pulse, then survey each one up close.',
    'Fuel and the clock decide your route — the far targets pay the most.',
    'Mind the asteroid belt and the red giant Ashen Star. Flares dazzle sensors.',
    '',
    'WASD / Arrows — thrust & steer      Click — set a course      E — scan      F — survey',
    'R — restart      P — pause      M — mute',
    '',
    'Press ENTER or click to launch.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, CONFIG.VIEW_WIDTH / 2, 196 + i * 24);
  });
  ctx.restore();
}

function drawPausedOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 16, 0.6)';
  ctx.fillRect(0, 0, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
  ctx.fillStyle = '#dceaff';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED — press P to resume', CONFIG.VIEW_WIDTH / 2, CONFIG.VIEW_HEIGHT / 2);
  ctx.restore();
}

// Victory: the full tally, with the fuel and time bonuses spelled out.
function drawVictoryScreen(ctx, game) {
  const { survey } = game;
  const fuelBonus = Math.round(game.ship.fuel) * CONFIG.SCORE_FUEL_BONUS;
  const timeBonus = Math.round(survey.timeLeft) * CONFIG.SCORE_TIME_BONUS;
  ctx.save();
  ctx.fillStyle = 'rgba(3, 12, 6, 0.72)';
  ctx.fillRect(0, 0, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8affc1';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('SURVEY COMPLETE', CONFIG.VIEW_WIDTH / 2, 120);
  ctx.fillStyle = '#dceaff';
  ctx.font = '16px monospace';
  const lines = [
    `All 9 targets charted and surveyed — the chart of Farlight is yours.`,
    ``,
    `Resources banked: ${totalResources(survey)} units   (He-3 ${survey.resources['Helium-3']}, Titanite ${survey.resources['Titanite Ore']}, Xenospores ${survey.resources.Xenospores})`,
    `Fuel bonus: +${fuelBonus}   Time bonus: +${timeBonus}`,
    ``,
    `FINAL SCORE  ${survey.score + fuelBonus + timeBonus}`,
    ``,
    'Press R to fly the chart again.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, CONFIG.VIEW_WIDTH / 2, 168 + i * 28);
  });
  ctx.restore();
}

// Defeat: say which way the run ended, and how to try again.
function drawDefeatScreen(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 3, 6, 0.72)';
  ctx.fillRect(0, 0, CONFIG.VIEW_WIDTH, CONFIG.VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a6a';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(game.defeatReason === 'time' ? 'TIME EXPIRED' : game.defeatReason === 'fuel' ? 'OUT OF FUEL' : 'SHIP LOST', CONFIG.VIEW_WIDTH / 2, 130);
  ctx.fillStyle = '#dceaff';
  ctx.font = '16px monospace';
  const reason = game.defeatReason === 'time'
    ? 'The 12-minute window closed with targets still uncharted.'
    : game.defeatReason === 'fuel'
      ? 'The tanks ran dry and Farlight Survey drifted into the dark.'
      : 'The hull gave out under the hazards of the chart.';
  ctx.fillText(reason, CONFIG.VIEW_WIDTH / 2, 176);
  ctx.fillText(`Score ${game.survey.score} — ${game.world.targets.filter((t) => t.surveyed).length} of 9 targets surveyed.`, CONFIG.VIEW_WIDTH / 2, 212);
  ctx.fillText('Press R to fly the chart again.', CONFIG.VIEW_WIDTH / 2, 248);
  ctx.restore();
}
