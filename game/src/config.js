// Stellar Drift Expedition — constants and the star chart.
// Every number that tunes the game lives here so the balance can be read at a glance.

export const GAME_TITLE = 'STELLAR DRIFT EXPEDITION';
export const GAME_SUBTITLE = '星际漂流远征 · chart the drift, light the way home';

// Canvas the game draws into (screenshots are taken at this size).
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// The star chart itself, in world units. The ship flies across this map.
export const WORLD_WIDTH = 5200;
export const WORLD_HEIGHT = 3600;

// Ship flight model: thrust, drag and drift.
export const SHIP_THRUST = 340; // world units per second squared
export const SHIP_MAX_SPEED = 300;
export const SHIP_DRAG = 0.12; // gentle drag so a coasted ship slowly settles
export const SHIP_RADIUS = 14;

// Fuel: the resource that makes every route a decision.
export const FUEL_MAX = 100;
export const FUEL_START = 100;
export const FUEL_THRUST_PER_SECOND = 2.4; // full thrust drains this much per second
export const FUEL_SCAN_COST = 2; // one scan costs this much fuel

// Scanning: how close you must be, and how long a scan takes.
export const SCAN_RANGE = 170; // world units beyond a planet's surface
export const SCAN_SECONDS = 1.6;

// The expedition's goal.
export const DISCOVERIES_TO_UNLOCK_HOME = 5; // scans needed before Aurelia Prime answers
export const WIN_DISCOVERIES = 9; // scanning everything also wins

// Seeded randomness, so every run (and every screenshot) builds the same sky.
export const WORLD_SEED = 20261204;
export const STAR_COUNT_FAR = 260;
export const STAR_COUNT_MID = 150;
export const STAR_COUNT_NEAR = 80;
export const NEBULA_COUNT = 7;

// Each planet: where it sits, how it looks, what it hides, and what it pays.
// `payout` grows with distance from Harbor, so going further is always worth more.
export const PLANETS = [
  {
    id: 'harbor', name: 'HARBOR', subtitle: 'Home port · 母港',
    x: 560, y: 1800, radius: 64,
    sea: '#2e7f9e', land: '#3fae8c', atmosphere: '#7fd4e8',
    ring: false, bands: false, craters: 3,
    kind: 'home', find: 'Harbor beacon', payout: 0,
    text: 'Home port. Fuel is full here, and the drift charts are yours to fill.',
  },
  {
    id: 'vireo', name: 'VIREO', subtitle: 'Ocean world · 海洋星',
    x: 1150, y: 1150, radius: 52,
    sea: '#1d6fb8', land: '#4fc07a', atmosphere: '#8fd0ff',
    ring: false, bands: false, craters: 2,
    kind: 'cache', find: 'Water-ice cache', payout: 40,
    text: 'A blue marble under thin cloud. Its ice caps refine into 40 salvage and fresh reaction mass.',
  },
  {
    id: 'kestrel', name: 'KESTREL ROCK', subtitle: 'Ore asteroid · 矿石岩',
    x: 1650, y: 2450, radius: 44,
    sea: '#8a4a2b', land: '#c98a4b', atmosphere: '#e8b07a',
    ring: false, bands: false, craters: 9,
    kind: 'cache', find: 'Titanium ore vein', payout: 55,
    text: 'A pockmarked rock, heavy with metal. The vein assays at 55 salvage — worth the detour.',
  },
  {
    id: 'emberline', name: 'EMBERLINE', subtitle: 'Lava world · 熔岩星',
    x: 2150, y: 850, radius: 58,
    sea: '#c22e12', land: '#ff7a2a', atmosphere: '#ffb36b',
    ring: true, bands: false, craters: 4,
    kind: 'cache', find: 'Magma-forged alloys', payout: 70,
    text: 'Rivers of light crawl across its night side. Alloys cooled in its lava: 70 salvage.',
  },
  {
    id: 'thessaly', name: 'THESSALY DEEP', subtitle: 'Ringed giant · 环带巨行星',
    x: 2650, y: 2150, radius: 92,
    sea: '#c9a35a', land: '#a87c3f', atmosphere: '#e8cf96',
    ring: true, bands: true, craters: 0,
    kind: 'cache', find: 'Helium-3 scoops', payout: 85,
    text: 'A banded giant wearing a thin bright ring. Its upper clouds yield 85 salvage of helium-3.',
  },
  {
    id: 'marrow', name: 'MARROW STATION', subtitle: 'Fuel depot · 燃料站',
    x: 3150, y: 1450, radius: 46,
    sea: '#5a6b7d', land: '#9fb2c4', atmosphere: '#cfe0ee',
    ring: false, bands: false, craters: 5,
    kind: 'depot', find: 'Fuel depot restocked', payout: 30,
    text: 'A derelict depot, tanks still half full. Docking refills 70 fuel — the long haul is possible now.',
  },
  {
    id: 'glassmere', name: 'GLASSMERE', subtitle: 'Crystal world · 晶体检星',
    x: 3750, y: 2650, radius: 56,
    sea: '#7a5fd0', land: '#b9a5ff', atmosphere: '#d9ccff',
    ring: false, bands: false, craters: 6,
    kind: 'relic', find: 'Crystal archive', payout: 120,
    text: 'A world grown, not built: crystal spires hum with a dead language. The archive is worth 120 salvage.',
  },
  {
    id: 'choir', name: 'THE HOLLOW CHOIR', subtitle: 'Anomaly · 异象遗迹',
    x: 4250, y: 1050, radius: 50,
    sea: '#101018', land: '#3d2a6e', atmosphere: '#a78bff',
    ring: true, bands: false, craters: 2,
    kind: 'relic', find: 'Choir signal decoded', payout: 150,
    text: 'Something out here is still singing, on a loop, to no one. Decoding it pays 150 salvage.',
  },
  {
    id: 'aurelia', name: 'AURELIA PRIME', subtitle: 'The far home · 归乡星',
    x: 4830, y: 1800, radius: 78,
    sea: '#d8a020', land: '#ffe9a8', atmosphere: '#ffe27a',
    ring: true, bands: false, craters: 1,
    kind: 'homeworld', find: 'Aurelia Prime reached', payout: 200,
    text: 'The far home, gold under a white sun. Reaching it with the chart filled ends the expedition in glory.',
  },
];

// Fuel a depot gives back when its scan completes.
export const DEPOT_REFUEL = 70;

// How far the camera may zoom out for the cover shot.
export const COVER_ZOOM = 0.38;

// Keys the game listens to (also shown in the controls hint).
export const KEY_THRUST_UP = ['KeyW', 'ArrowUp'];
export const KEY_THRUST_DOWN = ['KeyS', 'ArrowDown'];
export const KEY_THRUST_LEFT = ['KeyA', 'ArrowLeft'];
export const KEY_THRUST_RIGHT = ['KeyD', 'ArrowRight'];
