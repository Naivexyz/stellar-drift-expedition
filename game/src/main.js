// Stellar Drift Expedition — main loop and game rules.
// main.js wires input to the world and the renderer: thrust and drift physics,
// scanning, discovery resolution, win and stranded conditions, and the
// ?shot= deterministic scenes used for screenshots.

import {
  VIEW_WIDTH, VIEW_HEIGHT, SHIP_THRUST, SHIP_MAX_SPEED, SHIP_DRAG,
  FUEL_THRUST_PER_SECOND, FUEL_SCAN_COST, SCAN_RANGE, SCAN_SECONDS,
  WORLD_WIDTH, WORLD_HEIGHT, DISCOVERIES_TO_UNLOCK_HOME,
} from './config.js';
import {
  createExpedition, planetInScanRange, applyDiscovery, addLogLine,
  homeworldUnlocked, countDiscoveries, distanceToPlanetSurface,
} from './world.js';
import { createInputTracker, readThrustDirection, consumeFramePresses } from './input.js';
import {
  makeCamera, followShipWithCamera, drawExpeditionFrame,
} from './render.js';
import { applyShotScene, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const isShotMode = shotName !== null && SHOT_NAMES.includes(shotName);

let expedition = createExpedition();
let camera = makeCamera();
let showHelp = false;
let lastTimestamp = 0;

// In shot mode the scene is posed once and frozen: the same URL always
// renders the same frame, which is what makes the screenshots reproducible.
if (isShotMode) {
  applyShotScene(expedition, shotName);
  followShipWithCamera(camera, expedition.ship, expedition.cameraZoom ?? 1);
  if (expedition.cameraShift) {
    camera.x += expedition.cameraShift.dx;
    camera.y += expedition.cameraShift.dy;
  }
  drawExpeditionFrame(ctx, expedition, camera, { frozenTime: 12.4, showHelp: false });
} else {
  window.requestAnimationFrame(stepGameFrame);
}

/** One frame of the live game: read input, move the ship, draw. */
function stepGameFrame(timestamp) {
  const delta = Math.min(0.05, lastTimestamp === 0 ? 0.016 : (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  updateExpedition(expedition, delta);
  followShipWithCamera(camera, expedition.ship, 1);
  drawExpeditionFrame(ctx, expedition, camera, { showHelp });
  window.requestAnimationFrame(stepGameFrame);
}

/** Advance the expedition one step: input, physics, scanning, endings. */
function updateExpedition(state, delta) {
  if (state.status === 'won' || state.status === 'stranded') {
    if (input.restartPressed) restartExpedition();
    consumeFramePresses(input);
    return;
  }
  state.time += delta;

  if (state.status === 'discovery') {
    if (input.scanPressed || input.clicked) closeDiscoveryModal(state);
    if (input.restartPressed) restartExpedition();
    consumeFramePresses(input);
    return;
  }

  if (input.helpPressed) showHelp = !showHelp;
  if (input.restartPressed) { restartExpedition(); return; }
  if (showHelp) { consumeFramePresses(input); return; }

  handleMouseClick(state);
  if (state.status === 'scanning') {
    advanceScan(state, delta);
  } else {
    applyThrustAndDrift(state, delta);
    handleScanRequest(state);
  }
  checkStranded(state);
  consumeFramePresses(input);
}

/** A click either scans a nearby planet or sets a waypoint to steer toward. */
function handleMouseClick(state) {
  if (!input.clicked) return;
  const click = input.clicked;
  const world = screenToWorld(camera, click.x, click.y);
  const planet = planetNearWorldPoint(state, world.x, world.y);
  if (planet) {
    steerShipTowardPlanet(state, planet);
    if (distanceToPlanetSurface(state, planet) <= SCAN_RANGE && !planet.discovered) {
      tryStartScan(state, planet);
    } else if (!planet.discovered) {
      setNotice(state, `Too far to scan ${planet.name} — fly closer`);
    }
    return;
  }
  state.waypoint = world;
}

/** The nearest planet within a generous click radius of a world point. */
function planetNearWorldPoint(state, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    const d = Math.hypot(planet.x - x, planet.y - y);
    if (d < planet.radius + 60 && d < bestDist) { bestDist = d; best = planet; }
  }
  return best;
}

/** Point the ship at a planet and burn toward it (mouse steering). */
function steerShipTowardPlanet(state, planet) {
  state.ship.angle = Math.atan2(planet.y - state.ship.y, planet.x - state.ship.x);
}

/** Thrust from the keys, or gentle auto-thrust toward the waypoint. */
function applyThrustAndDrift(state, delta) {
  const ship = state.ship;
  const direction = readThrustDirection(input);
  let thrustX = 0;
  let thrustY = 0;
  if (direction) {
    thrustX = direction.x;
    thrustY = direction.y;
  } else if (state.waypoint) {
    const dx = state.waypoint.x - ship.x;
    const dy = state.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) {
      state.waypoint = null;
    } else {
      thrustX = dx / dist;
      thrustY = dy / dist;
    }
  }

  ship.thrusting = false;
  if ((thrustX !== 0 || thrustY !== 0) && state.fuel > 0) {
    ship.vx += thrustX * SHIP_THRUST * delta;
    ship.vy += thrustY * SHIP_THRUST * delta;
    ship.angle = Math.atan2(thrustY, thrustX);
    ship.thrusting = true;
    state.fuel = Math.max(0, state.fuel - FUEL_THRUST_PER_SECOND * delta);
  }

  // Drag and the speed cap, then drift.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  const dragFactor = Math.max(0, 1 - SHIP_DRAG * delta);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  ship.x += ship.vx * delta;
  ship.y += ship.vy * delta;

  // The chart's edge is a soft wall: bounce back in, gently.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 20) { ship.x = WORLD_WIDTH - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 20) { ship.y = WORLD_HEIGHT - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Arriving at Aurelia Prime with the chart filled wins the expedition.
  const aurelia = state.planets.find((p) => p.id === 'aurelia');
  if (distanceToPlanetSurface(state, aurelia) <= 10 && homeworldUnlocked(state)) {
    winExpedition(state, aurelia);
  }
}

/** E starts a scan when a world is in range; otherwise it says why not. */
function handleScanRequest(state) {
  if (!input.scanPressed) return;
  const planet = planetInScanRange(state);
  if (!planet) { setNotice(state, 'No world in scan range — fly closer'); return; }
  if (planet.discovered) { setNotice(state, `${planet.name} is already charted`); return; }
  if (planet.id === 'aurelia' && !homeworldUnlocked(state)) {
    setNotice(state, `AURELIA PRIME is locked — scan ${DISCOVERIES_TO_UNLOCK_HOME - countDiscoveries(state)} more worlds first`);
    return;
  }
  tryStartScan(state, planet);
}

/** Begin a scan: pay its fuel, hold the ship still, start the progress ring. */
function tryStartScan(state, planet) {
  if (state.fuel < FUEL_SCAN_COST) {
    setNotice(state, 'Not enough fuel to scan — find MARROW STATION');
    return;
  }
  state.fuel -= FUEL_SCAN_COST;
  state.scan = { planetId: planet.id, progress: 0 };
  state.status = 'scanning';
  addLogLine(state, `Scanning ${planet.name}…`);
}

/** Advance the scan ring; a finished scan resolves into a discovery. */
function advanceScan(state, delta) {
  if (!state.scan) { state.status = 'flying'; return; }
  state.scan.progress += delta / SCAN_SECONDS;
  // The ship holds station while the scan runs.
  state.ship.vx *= Math.max(0, 1 - 2 * delta);
  state.ship.vy *= Math.max(0, 1 - 2 * delta);
  if (state.scan.progress >= 1) {
    const planet = state.planets.find((p) => p.id === state.scan.planetId);
    applyDiscovery(state, planet);
    if (planet.id === 'aurelia') winExpedition(state, planet);
  }
}

/** Close the discovery modal and fly on. */
function closeDiscoveryModal(state) {
  state.discovery = null;
  if (state.status === 'discovery') state.status = 'flying';
}

/** Reaching the far home with the chart filled ends the expedition in glory. */
function winExpedition(state, aurelia) {
  if (!aurelia.discovered) applyDiscovery(state, aurelia);
  state.status = 'won';
  state.scan = null;
  state.discovery = null;
  addLogLine(state, 'AURELIA PRIME reached — expedition complete.');
}

/** Out of fuel and barely moving, far from help: stranded. */
function checkStranded(state) {
  if (state.fuel > 0 || state.status !== 'flying') return;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (speed > 25) return;
  const nearHelp = state.planets.some((p) => distanceToPlanetSurface(state, p) <= SCAN_RANGE + 40);
  if (nearHelp) return;
  state.status = 'stranded';
  addLogLine(state, 'Fuel exhausted. The drift keeps the ship.');
}

/** Show a short notice at the bottom of the screen. */
function setNotice(state, text) {
  state.message = text;
  state.messageTime = state.time;
}

/** Start a fresh expedition (R), keeping the same seeded chart. */
function restartExpedition() {
  expedition = createExpedition();
  showHelp = false;
}

/** Convert a canvas click into world coordinates through the camera. */
function screenToWorld(cam, sx, sy) {
  return { x: cam.x + sx / cam.zoom, y: cam.y + sy / cam.zoom };
}

const input = createInputTracker(canvas);

// Keep the status line honest for screen readers.
const statusLine = document.getElementById('status');
if (statusLine) {
  statusLine.textContent = 'Stellar Drift Expedition: fly with WASD, scan planets with E, reach Aurelia Prime.';
}
