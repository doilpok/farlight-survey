// Farlight Survey — keyboard and mouse input.
// WASD / arrows fly, E scans, F surveys, R restarts, P pauses, M mutes.
// Clicking a point sets a navigation heading; holding the mouse thrusts.

export function createInput() {
  return {
    thrust: false,      // W or Up
    left: false,        // A or Left
    right: false,       // D or Right
    down: false,        // S or Down (brake)
    mouseThrust: false, // mouse held down
    mouseX: 0,
    mouseY: 0,
    mouseWorldX: 0,
    mouseWorldY: 0,
    navTarget: null,    // {x, y} world point to steer toward, or null
    pressedKeys: new Set(),
  };
}

const KEY_ACTIONS = {
  KeyW: 'thrust',
  ArrowUp: 'thrust',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyS: 'down',
  ArrowDown: 'down',
};

// Wire listeners on the window. `handlers` gets one-shot actions:
//   scan, survey, restart, pause, mute, anyKey (title screen / dismiss).
export function bindInput(input, handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.pressedKeys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      input[action] = true;
      event.preventDefault();
    }
    if (event.code === 'KeyE') handlers.scan();
    if (event.code === 'KeyF') handlers.survey();
    if (event.code === 'KeyR') handlers.restart();
    if (event.code === 'KeyP') handlers.pause();
    if (event.code === 'KeyM') handlers.mute();
    if (event.code === 'Enter' || event.code === 'Space') handlers.anyKey();
  });
  window.addEventListener('keyup', (event) => {
    input.pressedKeys.delete(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) input[action] = false;
  });
  window.addEventListener('blur', () => {
    input.thrust = false;
    input.left = false;
    input.right = false;
    input.down = false;
    input.mouseThrust = false;
  });
  return input;
}

// Mouse position in canvas pixels, updated every move.
export function trackMouse(input, canvas, camera) {
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseWorldX = input.mouseX + camera.x;
    input.mouseWorldY = input.mouseY + camera.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouseThrust = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseWorldX = input.mouseX + camera.x;
    input.mouseWorldY = input.mouseY + camera.y;
    input.navTarget = { x: input.mouseWorldX, y: input.mouseWorldY };
  });
  window.addEventListener('mouseup', () => {
    input.mouseThrust = false;
  });
}

// Steer the ship toward the clicked point: turn the nose to it and thrust
// while far away; clear the target once close.
export function applyNavTarget(input, ship, dt) {
  if (!input.navTarget) return;
  const dx = input.navTarget.x - ship.x;
  const dy = input.navTarget.y - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 30) {
    input.navTarget = null;
    return;
  }
  const wanted = Math.atan2(dy, dx);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = 4.4 * dt;
  if (Math.abs(diff) < turn) {
    ship.angle = wanted;
  } else {
    ship.angle += Math.sign(diff) * turn;
  }
  if (Math.abs(diff) < 0.6 && ship.fuel > 0) {
    input.mouseThrust = true;
  } else {
    input.mouseThrust = false;
  }
}
