// The expedition's world: the star chart, the ship, and the run's state.
// world.js owns every fact about a run — planets, fuel, salvage, the discovery
// log — and the rules that change them. It draws nothing and reads no input.

import {
  WORLD_WIDTH, WORLD_HEIGHT, WORLD_SEED, FUEL_START, FUEL_MAX,
  PLANETS, STAR_COUNT_FAR, STAR_COUNT_MID, STAR_COUNT_NEAR, NEBULA_COUNT,
  DEPOT_REFUEL, DISCOVERIES_TO_UNLOCK_HOME, SCAN_RANGE,
} from './config.js';
import { makeSeededRandom, randomInRange } from './random.js';

/** Build a fresh expedition: seeded sky, planets, ship at Harbor, empty log. */
export function createExpedition() {
  const random = makeSeededRandom(WORLD_SEED);
  const home = PLANETS[0];
  return {
    seed: WORLD_SEED,
    time: 0, // mission clock, seconds
    status: 'flying', // flying | scanning | discovery | won | stranded
    ship: {
      x: home.x + home.radius + 130, y: home.y - 40,
      vx: 0, vy: 0, angle: -0.4, thrusting: false,
    },
    fuel: FUEL_START,
    fuelMax: FUEL_MAX,
    salvage: 0,
    planets: PLANETS.map((p) => ({
      ...p,
      discovered: false,
      // Seeded surface marks, so each planet reads as a distinct place.
      marks: Array.from({ length: p.craters }, () => ({
        angle: random() * Math.PI * 2,
        dist: randomInRange(random, 0.15, 0.8),
        size: randomInRange(random, 0.06, 0.16),
      })),
      bandSeed: random(),
    })),
    stars: buildStarfield(random),
    nebulae: buildNebulae(random),
    scan: null, // { planetId, progress } while a scan is running
    discovery: null, // the planet whose discovery modal is open
    log: [
      { time: 0, text: 'Expedition launched from HARBOR. Chart the drift.' },
      { time: 0, text: 'Objective: scan 5 worlds, then reach AURELIA PRIME.' },
    ],
    waypoint: null, // { x, y } where the player clicked to steer toward
    discoveries: 0,
    message: '', // short floating notice, e.g. "Too far to scan"
    messageTime: 0,
  };
}

/** Three parallax layers of stars plus a set of soft nebula blobs. */
function buildStarfield(random) {
  const layer = (count, sizeMin, sizeMax) => Array.from({ length: count }, () => ({
    x: random() * WORLD_WIDTH,
    y: random() * WORLD_HEIGHT,
    size: randomInRange(random, sizeMin, sizeMax),
    twinkle: random() * Math.PI * 2,
  }));
  return {
    far: layer(STAR_COUNT_FAR, 0.6, 1.4),
    mid: layer(STAR_COUNT_MID, 1.0, 2.0),
    near: layer(STAR_COUNT_NEAR, 1.4, 2.6),
  };
}

function buildNebulae(random) {
  const hues = [
    [88, 60, 160], [30, 90, 160], [160, 50, 90],
    [40, 120, 110], [120, 70, 40], [60, 60, 170], [150, 90, 50],
  ];
  return Array.from({ length: NEBULA_COUNT }, (_, i) => ({
    x: random() * WORLD_WIDTH,
    y: random() * WORLD_HEIGHT,
    radius: randomInRange(random, 420, 900),
    color: hues[i % hues.length],
    alpha: randomInRange(random, 0.10, 0.2),
  }));
}

/** The planet nearest the ship, if any within scan reach; null otherwise. */
export function planetInScanRange(expedition) {
  const { ship } = expedition;
  let best = null;
  let bestDist = Infinity;
  for (const planet of expedition.planets) {
    const d = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
    if (d < bestDist) { bestDist = d; best = planet; }
  }
  if (best === null || bestDist > SCAN_RANGE) return null;
  return best;
}

/** How many worlds have been scanned so far. */
export function countDiscoveries(expedition) {
  return expedition.planets.filter((p) => p.discovered).length;
}

/** Whether Aurelia Prime will answer: enough of the chart is filled. */
export function homeworldUnlocked(expedition) {
  return countDiscoveries(expedition) >= DISCOVERIES_TO_UNLOCK_HOME;
}

/** The next objective line, shown in the HUD. */
export function currentObjective(expedition) {
  const found = countDiscoveries(expedition);
  if (expedition.status === 'won') return 'EXPEDITION COMPLETE — the chart is full.';
  if (expedition.status === 'stranded') return 'STRANDED — press R to launch again.';
  if (homeworldUnlocked(expedition)) return 'Reach AURELIA PRIME, the far home.';
  return `Scan ${DISCOVERIES_TO_UNLOCK_HOME - found} more world${DISCOVERIES_TO_UNLOCK_HOME - found === 1 ? '' : 's'} to unlock the far home.`;
}

/** Apply a finished scan: mark the world found, pay its salvage, log it. */
export function applyDiscovery(expedition, planet) {
  if (planet.discovered) return null;
  planet.discovered = true;
  expedition.discoveries = countDiscoveries(expedition);
  expedition.salvage += planet.payout;
  if (planet.kind === 'depot') {
    expedition.fuel = Math.min(expedition.fuelMax, expedition.fuel + DEPOT_REFUEL);
  }
  const entry = {
    time: expedition.time,
    text: `${planet.name}: ${planet.find} (+${planet.payout} salvage${planet.kind === 'depot' ? `, +${DEPOT_REFUEL} fuel` : ''})`,
  };
  expedition.log.push(entry);
  expedition.discovery = planet;
  expedition.status = 'discovery';
  expedition.scan = null;
  return entry;
}

/** Add a line to the discovery log, keeping it short. */
export function addLogLine(expedition, text) {
  expedition.log.push({ time: expedition.time, text });
  if (expedition.log.length > 40) expedition.log.splice(0, expedition.log.length - 40);
}

/** Format the mission clock as T+MM:SS. */
export function formatMissionTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `T+${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Distance from the ship to a planet's surface, in world units. */
export function distanceToPlanetSurface(expedition, planet) {
  return Math.hypot(planet.x - expedition.ship.x, planet.y - expedition.ship.y) - planet.radius;
}
