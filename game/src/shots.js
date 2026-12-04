// Deterministic screenshot scenes for Stellar Drift Expedition.
// ?shot=cover|scan|discovery|finale poses the expedition in a fixed state and
// freezes time, so the same URL always renders the same frame. Every scene
// keeps the ship, planets, resource figures and the discovery log visible.

import { COVER_ZOOM, FUEL_SCAN_COST } from './config.js';
import { applyDiscovery, addLogLine, countDiscoveries } from './world.js';

export const SHOT_NAMES = ['cover', 'scan', 'discovery', 'finale'];

/** Pose the expedition for the named screenshot scene. */
export function applyShotScene(expedition, shotName) {
  if (shotName === 'cover') poseCoverScene(expedition);
  else if (shotName === 'scan') poseScanScene(expedition);
  else if (shotName === 'discovery') poseDiscoveryScene(expedition);
  else if (shotName === 'finale') poseFinaleScene(expedition);
}

/** Cover: a wide view of the chart — ship, Harbor, Vireo, Kestrel and Emberline
 *  in one frame, two finds already logged, fuel and salvage on the HUD. */
function poseCoverScene(expedition) {
  expedition.time = 186; // T+03:06
  expedition.ship.x = 1180;
  expedition.ship.y = 1700;
  expedition.ship.vx = 120;
  expedition.ship.vy = -55;
  expedition.ship.angle = -0.43;
  expedition.ship.thrusting = true;
  expedition.fuel = 78;
  expedition.cameraZoom = COVER_ZOOM;
  const vireo = expedition.planets.find((p) => p.id === 'vireo');
  const kestrel = expedition.planets.find((p) => p.id === 'kestrel');
  applyDiscovery(expedition, vireo);
  applyDiscovery(expedition, kestrel);
  expedition.discovery = null;
  expedition.status = 'flying';
  expedition.log = [
    { time: 0, text: 'Expedition launched from HARBOR. Chart the drift.' },
    { time: 41, text: 'VIREO: Water-ice cache (+40 salvage)' },
    { time: 132, text: 'KESTREL ROCK: Titanium ore vein (+55 salvage)' },
    { time: 186, text: 'Objective: scan 5 worlds, then reach AURELIA PRIME.' },
  ];
  expedition.discoveries = countDiscoveries(expedition);
}

/** Scan: the ship holds station at Thessaly Deep, the scan ring at 65%. */
function poseScanScene(expedition) {
  expedition.time = 402; // T+06:42
  const thessaly = expedition.planets.find((p) => p.id === 'thessaly');
  const vireo = expedition.planets.find((p) => p.id === 'vireo');
  const kestrel = expedition.planets.find((p) => p.id === 'kestrel');
  const emberline = expedition.planets.find((p) => p.id === 'emberline');
  applyDiscovery(expedition, vireo);
  applyDiscovery(expedition, kestrel);
  applyDiscovery(expedition, emberline);
  expedition.discovery = null;
  expedition.status = 'scanning';
  expedition.ship.x = thessaly.x - thessaly.radius - 120;
  expedition.ship.y = thessaly.y - 30;
  expedition.ship.vx = 0;
  expedition.ship.vy = 0;
  expedition.ship.angle = 0.1;
  expedition.ship.thrusting = false;
  expedition.fuel = 61 - FUEL_SCAN_COST;
  expedition.salvage = 165;
  expedition.scan = { planetId: 'thessaly', progress: 0.65 };
  expedition.log = [
    { time: 41, text: 'VIREO: Water-ice cache (+40 salvage)' },
    { time: 132, text: 'KESTREL ROCK: Titanium ore vein (+55 salvage)' },
    { time: 288, text: 'EMBERLINE: Magma-forged alloys (+70 salvage)' },
    { time: 402, text: 'Scanning THESSALY DEEP…' },
  ];
  expedition.discoveries = countDiscoveries(expedition);
}

/** Discovery: the Glassmere archive just paid out, modal open. */
function poseDiscoveryScene(expedition) {
  expedition.time = 745; // T+12:25
  const glassmere = expedition.planets.find((p) => p.id === 'glassmere');
  const vireo = expedition.planets.find((p) => p.id === 'vireo');
  const kestrel = expedition.planets.find((p) => p.id === 'kestrel');
  const emberline = expedition.planets.find((p) => p.id === 'emberline');
  const thessaly = expedition.planets.find((p) => p.id === 'thessaly');
  const marrow = expedition.planets.find((p) => p.id === 'marrow');
  applyDiscovery(expedition, vireo);
  applyDiscovery(expedition, kestrel);
  applyDiscovery(expedition, emberline);
  applyDiscovery(expedition, thessaly);
  applyDiscovery(expedition, marrow);
  applyDiscovery(expedition, glassmere);
  expedition.ship.x = glassmere.x - glassmere.radius - 150;
  expedition.ship.y = glassmere.y - 60;
  expedition.ship.vx = 0;
  expedition.ship.vy = 0;
  expedition.ship.angle = 0.3;
  expedition.ship.thrusting = false;
  // Shift the camera so the ship sits bottom-left, clear of the modal.
  expedition.cameraShift = { dx: 540, dy: 280 };
  expedition.fuel = 82;
  expedition.salvage = 470;
  expedition.log = [
    { time: 288, text: 'EMBERLINE: Magma-forged alloys (+70 salvage)' },
    { time: 402, text: 'THESSALY DEEP: Helium-3 scoops (+85 salvage)' },
    { time: 511, text: 'MARROW STATION: Fuel depot restocked (+30 salvage, +70 fuel)' },
    { time: 745, text: 'GLASSMERE: Crystal archive (+120 salvage)' },
  ];
  expedition.discoveries = countDiscoveries(expedition);
}

/** Finale: the ship closes on Aurelia Prime, 7 of 9 worlds charted. */
function poseFinaleScene(expedition) {
  expedition.time = 1084; // T+18:04
  const aurelia = expedition.planets.find((p) => p.id === 'aurelia');
  for (const planet of expedition.planets) {
    if (['vireo', 'kestrel', 'emberline', 'thessaly', 'marrow', 'glassmere', 'choir'].includes(planet.id)) {
      applyDiscovery(expedition, planet);
    }
  }
  expedition.discovery = null;
  expedition.status = 'flying';
  expedition.ship.x = aurelia.x - aurelia.radius - 260;
  expedition.ship.y = aurelia.y - 90;
  expedition.ship.vx = 150;
  expedition.ship.vy = -20;
  expedition.ship.angle = -0.13;
  expedition.ship.thrusting = true;
  expedition.fuel = 34;
  expedition.salvage = 620;
  expedition.log = [
    { time: 511, text: 'MARROW STATION: Fuel depot restocked (+30 salvage, +70 fuel)' },
    { time: 745, text: 'GLASSMERE: Crystal archive (+120 salvage)' },
    { time: 962, text: 'THE HOLLOW CHOIR: Choir signal decoded (+150 salvage)' },
    { time: 1084, text: 'AURELIA PRIME is unlocked — fly to the far home.' },
  ];
  expedition.discoveries = countDiscoveries(expedition);
}
