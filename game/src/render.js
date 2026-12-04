// Rendering for Stellar Drift Expedition: every pixel the game draws.
// render.js draws the deep-space sky, the planets, the ship, the scan feedback
// and the HUD — and nothing else. All coordinates come in as world units and
// are projected through the camera; the HUD is drawn in screen space.

import { WORLD_WIDTH, WORLD_HEIGHT, VIEW_WIDTH, VIEW_HEIGHT, SCAN_RANGE, DISCOVERIES_TO_UNLOCK_HOME, SHIP_RADIUS } from './config.js';
import { formatMissionTime, currentObjective, countDiscoveries } from './world.js';

/** Camera state the renderer projects through. */
export function makeCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

/** Keep the camera centred on the ship, clamped inside the chart. */
export function followShipWithCamera(camera, ship, zoom) {
  camera.zoom = zoom;
  const halfW = VIEW_WIDTH / 2 / zoom;
  const halfH = VIEW_HEIGHT / 2 / zoom;
  camera.x = Math.min(Math.max(ship.x - halfW, 0), Math.max(WORLD_WIDTH - VIEW_WIDTH / zoom, 0));
  camera.y = Math.min(Math.max(ship.y - halfH, 0), Math.max(WORLD_HEIGHT - VIEW_HEIGHT / zoom, 0));
  if (WORLD_WIDTH / zoom < VIEW_WIDTH) camera.x = (WORLD_WIDTH - VIEW_WIDTH / zoom) / 2;
  if (WORLD_HEIGHT / zoom < VIEW_HEIGHT) camera.y = (WORLD_HEIGHT - VIEW_HEIGHT / zoom) / 2;
}

function worldToScreen(camera, x, y) {
  return { x: (x - camera.x) * camera.zoom, y: (y - camera.y) * camera.zoom };
}

/** Draw one full frame: sky, worlds, ship, effects, then the HUD. */
export function drawExpeditionFrame(ctx, expedition, camera, options) {
  const { frozenTime } = options || {};
  const time = frozenTime !== undefined ? frozenTime : expedition.time;
  drawDeepSpaceBackground(ctx, expedition, camera, time);
  drawNebulae(ctx, expedition, camera);
  drawParallaxStars(ctx, expedition, camera, time);
  for (const planet of expedition.planets) drawPlanet(ctx, expedition, camera, planet, time);
  drawWaypointMarker(ctx, expedition, camera);
  drawShip(ctx, expedition, camera, time);
  drawScanFeedback(ctx, expedition, camera, time);
  drawHud(ctx, expedition, camera);
  if (expedition.discovery) drawDiscoveryModal(ctx, expedition);
  if (expedition.status === 'won') drawEndOverlay(ctx, expedition, true);
  if (expedition.status === 'stranded') drawEndOverlay(ctx, expedition, false);
  if (options && options.showHelp) drawHelpOverlay(ctx);
}

/** The deep-space backdrop: a vertical gradient, no flat black. */
function drawDeepSpaceBackground(ctx, expedition, camera, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, '#04060f');
  gradient.addColorStop(0.55, '#0a1030');
  gradient.addColorStop(1, '#120a2a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

/** Soft coloured nebula blobs, drawn in world space so they parallax with the map. */
function drawNebulae(ctx, expedition, camera) {
  for (const nebula of expedition.nebulae) {
    const screen = worldToScreen(camera, nebula.x, nebula.y);
    const radius = nebula.radius * camera.zoom;
    if (screen.x + radius < 0 || screen.x - radius > VIEW_WIDTH) continue;
    if (screen.y + radius < 0 || screen.y - radius > VIEW_HEIGHT) continue;
    const [r, g, b] = nebula.color;
    const gradient = ctx.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, radius);
    gradient.addColorStop(0, `rgba(${r},${g},${b},${nebula.alpha})`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Three star layers at different parallax depths, gently twinkling. */
function drawParallaxStars(ctx, expedition, camera, time) {
  const layers = [
    { stars: expedition.stars.far, depth: 0.25, alpha: 0.55 },
    { stars: expedition.stars.mid, depth: 0.5, alpha: 0.8 },
    { stars: expedition.stars.near, depth: 0.8, alpha: 1 },
  ];
  for (const layer of layers) {
    for (const star of layer.stars) {
      const x = (star.x * layer.depth - camera.x * layer.depth * camera.zoom) % VIEW_WIDTH;
      const y = (star.y * layer.depth - camera.y * layer.depth * camera.zoom) % VIEW_HEIGHT;
      const sx = ((x % VIEW_WIDTH) + VIEW_WIDTH) % VIEW_WIDTH;
      const sy = ((y % VIEW_HEIGHT) + VIEW_HEIGHT) % VIEW_HEIGHT;
      const twinkle = 0.7 + 0.3 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = layer.alpha * twinkle;
      ctx.fillStyle = '#e8f0ff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** One planet: atmosphere glow, shaded globe, surface marks, ring, label. */
function drawPlanet(ctx, expedition, camera, planet, time) {
  const screen = worldToScreen(camera, planet.x, planet.y);
  const radius = planet.radius * camera.zoom;
  if (screen.x + radius * 2 < 0 || screen.x - radius * 2 > VIEW_WIDTH) return;
  if (screen.y + radius * 2 < 0 || screen.y - radius * 2 > VIEW_HEIGHT) return;

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(screen.x, screen.y, radius * 0.85, screen.x, screen.y, radius * 1.45);
  halo.addColorStop(0, planet.atmosphere + '55');
  halo.addColorStop(1, planet.atmosphere + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Globe: lit from the upper left.
  const globe = ctx.createRadialGradient(
    screen.x - radius * 0.35, screen.y - radius * 0.4, radius * 0.1,
    screen.x, screen.y, radius,
  );
  globe.addColorStop(0, planet.land);
  globe.addColorStop(0.55, planet.sea);
  globe.addColorStop(1, '#0a0a18');
  ctx.fillStyle = globe;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Banded giants wear horizontal bands.
  if (planet.bands) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      const bandY = screen.y + (i - 2) * radius * 0.36;
      ctx.fillStyle = i % 2 === 0 ? planet.land + 'cc' : planet.sea + '88';
      ctx.fillRect(screen.x - radius, bandY - radius * 0.09, radius * 2, radius * 0.18);
    }
    ctx.restore();
  }

  // Craters and surface marks, seeded per planet.
  ctx.save();
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.clip();
  for (const mark of planet.marks) {
    const mx = screen.x + Math.cos(mark.angle) * mark.dist * radius;
    const my = screen.y + Math.sin(mark.angle) * mark.dist * radius;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(mx, my, mark.size * radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(mx - mark.size * radius * 0.3, my - mark.size * radius * 0.3, mark.size * radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // A thin ring, tilted, for ringed worlds.
  if (planet.ring) drawPlanetRing(ctx, screen.x, screen.y, radius, planet);

  // Discovered worlds get a gold tick; the locked homeworld gets a lock note.
  if (planet.discovered) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('✓', screen.x + radius + 8, screen.y - radius - 6);
  }

  drawPlanetLabel(ctx, expedition, camera, planet, screen, radius, time);
}

/** A tilted elliptical ring around a planet. */
function drawPlanetRing(ctx, x, y, radius, planet) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.42);
  ctx.strokeStyle = planet.atmosphere;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = Math.max(2, radius * 0.10);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.55, radius * 0.38, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(1, radius * 0.05);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.85, radius * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Name label under a planet, plus its distance or a scan hint when near. */
function drawPlanetLabel(ctx, expedition, camera, planet, screen, radius, time) {
  const ship = expedition.ship;
  const surfaceDist = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
  // While a planet is being scanned its label drops below the scan ring.
  const scanning = expedition.scan && expedition.scan.planetId === planet.id;
  const nameY = screen.y + radius + (scanning ? 52 : 22);
  const subY = screen.y + radius + (scanning ? 70 : 40);
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = planet.discovered ? '#ffd76a' : '#eaf2ff';
  ctx.fillText(planet.name, screen.x, nameY);
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#9fb4d8';
  const sub = planet.discovered
    ? '✓ charted'
    : (planet.id === 'aurelia' && !planet.discovered && countDiscoveries(expedition) < DISCOVERIES_TO_UNLOCK_HOME)
      ? `locked — scan ${DISCOVERIES_TO_UNLOCK_HOME} worlds first`
      : `${Math.round(surfaceDist)} u away`;
  ctx.fillText(sub, screen.x, subY);
  if (surfaceDist <= SCAN_RANGE && !planet.discovered && expedition.status === 'flying') {
    const pulse = 0.65 + 0.35 * Math.sin(time * 5);
    ctx.globalAlpha = pulse;
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#7dffb0';
    ctx.fillText('[E] SCAN — in range', screen.x, screen.y - radius - 14);
    ctx.globalAlpha = 1;
  }
}

/** The player's waypoint: a small pulsing diamond where they clicked. */
function drawWaypointMarker(ctx, expedition, camera) {
  if (!expedition.waypoint) return;
  const screen = worldToScreen(camera, expedition.waypoint.x, expedition.waypoint.y);
  ctx.save();
  ctx.strokeStyle = '#7fd4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(screen.x, screen.y - 10);
  ctx.lineTo(screen.x + 10, screen.y);
  ctx.lineTo(screen.x, screen.y + 10);
  ctx.lineTo(screen.x - 10, screen.y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/** The ship: a dart silhouette with a cockpit, a thrust flame and a velocity vector. */
function drawShip(ctx, expedition, camera, time) {
  const { ship } = expedition;
  const screen = worldToScreen(camera, ship.x, ship.y);
  const size = SHIP_RADIUS * camera.zoom;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(ship.angle);

  // Thrust flame, flickering while the engine burns.
  if (ship.thrusting) {
    const flicker = 0.8 + 0.25 * Math.sin(time * 31) + 0.15 * Math.sin(time * 57);
    const flameLength = size * 1.9 * flicker;
    const flame = ctx.createLinearGradient(-size * 0.8, 0, -size * 0.8 - flameLength, 0);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.4, '#ffb347');
    flame.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-size * 0.8, -size * 0.42);
    ctx.lineTo(-size * 0.8 - flameLength, 0);
    ctx.lineTo(-size * 0.8, size * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a dart with swept wings, dark steel with a bright edge.
  ctx.fillStyle = '#dfe8f5';
  ctx.strokeStyle = '#2b3a55';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size * 1.5, 0);
  ctx.lineTo(-size * 0.9, -size * 0.85);
  ctx.lineTo(-size * 0.45, 0);
  ctx.lineTo(-size * 0.9, size * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit glint.
  ctx.fillStyle = '#59d8ff';
  ctx.beginPath();
  ctx.arc(size * 0.55, 0, size * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Velocity vector: a dashed line showing where the drift is carrying the ship.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 12) {
    const scale = Math.min(90, speed * 0.45);
    ctx.save();
    ctx.strokeStyle = 'rgba(127,212,255,0.65)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(screen.x, screen.y);
    ctx.lineTo(screen.x + (ship.vx / speed) * scale, screen.y + (ship.vy / speed) * scale);
    ctx.stroke();
    ctx.restore();
  }
}

/** The scanning ring and progress arc around the planet being scanned. */
function drawScanFeedback(ctx, expedition, camera, time) {
  if (!expedition.scan) return;
  const planet = expedition.planets.find((p) => p.id === expedition.scan.planetId);
  if (!planet) return;
  const screen = worldToScreen(camera, planet.x, planet.y);
  const radius = (planet.radius + 26) * camera.zoom;
  const progress = expedition.scan.progress;

  // Expanding echo ring.
  const echo = (time * 0.9) % 1;
  ctx.save();
  ctx.globalAlpha = 0.5 * (1 - echo);
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius + echo * 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Progress arc.
  ctx.save();
  ctx.strokeStyle = 'rgba(125,255,176,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#7dffb0';
  // Top-centre, clear of the log panel and the planet's own label.
  ctx.fillText(`SCANNING ${planet.name} — ${Math.floor(progress * 100)}%`, VIEW_WIDTH / 2, 122);
}

/** The whole HUD: top bar, objective, discovery log, minimap, hints. */
function drawHud(ctx, expedition, camera) {
  drawTopBar(ctx, expedition);
  drawObjectivePanel(ctx, expedition);
  drawDiscoveryLogPanel(ctx, expedition);
  drawMinimap(ctx, expedition);
  drawControlsHint(ctx, expedition);
  if (expedition.message && expedition.time - expedition.messageTime < 3) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#ffb36b';
    ctx.fillText(expedition.message, VIEW_WIDTH / 2, VIEW_HEIGHT - 64);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4,10,24,0.72)';
  ctx.strokeStyle = 'rgba(127,180,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

/** Top bar: title, fuel gauge, salvage, discoveries, mission clock. */
function drawTopBar(ctx, expedition) {
  panel(ctx, 12, 12, VIEW_WIDTH - 24, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 19px ui-monospace, Menlo, monospace';
  ctx.fillText('STELLAR DRIFT', 26, 38);
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('EXPEDITION', 26, 58);

  // Fuel gauge.
  const fuelX = 250;
  const fuelW = 260;
  ctx.font = 'bold 14px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText('FUEL', fuelX, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(fuelX + 52, 22, fuelW, 16);
  const fuelFraction = Math.max(0, expedition.fuel / expedition.fuelMax);
  ctx.fillStyle = fuelFraction > 0.5 ? '#59d867' : fuelFraction > 0.25 ? '#ffcf4d' : '#ff5a4d';
  ctx.fillRect(fuelX + 52, 22, fuelW * fuelFraction, 16);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 16px ui-monospace, Menlo, monospace';
  ctx.fillText(`${Math.ceil(expedition.fuel)}`, fuelX + 52 + fuelW + 10, 37);

  // Salvage, discoveries, clock — big figures, easy to read at a glance.
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`SALVAGE ${expedition.salvage}`, 640, 38);
  ctx.fillStyle = '#7dffb0';
  ctx.fillText(`CHART ${countDiscoveries(expedition)}/9`, 830, 38);
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(formatMissionTime(expedition.time), 990, 38);
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('salvage', 640, 58);
  ctx.fillText('worlds found', 830, 58);
  ctx.fillText('mission clock', 990, 58);
}

/** Objective line under the top bar. */
function drawObjectivePanel(ctx, expedition) {
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`OBJECTIVE: ${currentObjective(expedition)}`, 26, 102);
}

/** Right-hand panel: the log of what was found, newest at the bottom. */
function drawDiscoveryLogPanel(ctx, expedition) {
  const w = 330;
  const h = 190;
  const x = VIEW_WIDTH - w - 12;
  const y = 84;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText('DISCOVERY LOG', x + 14, y + 24);
  ctx.strokeStyle = 'rgba(127,180,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 32);
  ctx.lineTo(x + w - 14, y + 32);
  ctx.stroke();
  ctx.font = '12px ui-monospace, Menlo, monospace';
  const lines = expedition.log.slice(-6);
  lines.forEach((entry, i) => {
    const ly = y + 54 + i * 22;
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(formatMissionTime(entry.time), x + 14, ly);
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText(wrapLogText(entry.text), x + 76, ly);
  });
}

/** Shorten a log line so it fits the panel. */
function wrapLogText(text) {
  return text.length > 34 ? `${text.slice(0, 33)}…` : text;
}

/** Bottom-right star-chart minimap: planets, ship, viewport. */
function drawMinimap(ctx, expedition) {
  const w = 220;
  const h = 132;
  const x = VIEW_WIDTH - w - 12;
  const y = VIEW_HEIGHT - h - 12;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText('STAR CHART', x + 10, y + 18);
  const scaleX = (w - 20) / WORLD_WIDTH;
  const scaleY = (h - 34) / WORLD_HEIGHT;
  const ox = x + 10;
  const oy = y + 26;
  for (const planet of expedition.planets) {
    ctx.fillStyle = planet.discovered ? '#ffd76a' : planet.atmosphere;
    ctx.beginPath();
    ctx.arc(ox + planet.x * scaleX, oy + planet.y * scaleY, planet.discovered ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship marker.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + expedition.ship.x * scaleX, oy + expedition.ship.y * scaleY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + expedition.ship.x * scaleX, oy + expedition.ship.y * scaleY, 7, 0, Math.PI * 2);
  ctx.stroke();
}

/** Controls hint along the bottom. */
function drawControlsHint(ctx, expedition) {
  ctx.textAlign = 'left';
  ctx.font = '13px ui-monospace, Menlo, monospace';
  ctx.fillStyle = 'rgba(214,228,255,0.75)';
  ctx.fillText('WASD / arrows — thrust    E — scan    Click a planet — steer & scan    R — restart    H — help', 26, VIEW_HEIGHT - 20);
}

/** The discovery modal: what was found, what it pays, what it unlocks. */
function drawDiscoveryModal(ctx, expedition) {
  const planet = expedition.discovery;
  if (!planet) return;
  ctx.fillStyle = 'rgba(2,6,18,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const w = 560;
  const h = 300;
  const x = (VIEW_WIDTH - w) / 2;
  const y = (VIEW_HEIGHT - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  ctx.fillText('✦ DISCOVERY ✦', VIEW_WIDTH / 2, y + 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px ui-monospace, Menlo, monospace';
  ctx.fillText(planet.name, VIEW_WIDTH / 2, y + 82);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '15px ui-monospace, Menlo, monospace';
  ctx.fillText(planet.subtitle, VIEW_WIDTH / 2, y + 108);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '15px ui-monospace, Menlo, monospace';
  wrapCenteredText(ctx, planet.text, VIEW_WIDTH / 2, y + 142, 500, 22);
  ctx.fillStyle = '#7dffb0';
  ctx.font = 'bold 19px ui-monospace, Menlo, monospace';
  const reward = planet.kind === 'depot'
    ? `+${planet.payout} SALVAGE · +70 FUEL`
    : `+${planet.payout} SALVAGE`;
  ctx.fillText(reward, VIEW_WIDTH / 2, y + 218);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  const extra = planet.id === 'aurelia'
    ? 'THE FAR HOME IS YOURS'
    : countDiscoveries(expedition) >= 5
      ? 'AURELIA PRIME IS UNLOCKED — FLY TO THE FAR HOME'
      : `CHART ${countDiscoveries(expedition)}/9 — KEEP EXPLORING`;
  ctx.fillText(extra, VIEW_WIDTH / 2, y + 248);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '13px ui-monospace, Menlo, monospace';
  ctx.fillText('Press E or click to continue', VIEW_WIDTH / 2, y + 278);
}

/** Word-wrap a paragraph centred on x, starting at y. */
function wrapCenteredText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line !== '') lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
}

/** Full-screen win / stranded overlay. */
function drawEndOverlay(ctx, expedition, won) {
  ctx.fillStyle = won ? 'rgba(20,30,4,0.72)' : 'rgba(30,4,10,0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ff7a6b';
  ctx.font = 'bold 44px ui-monospace, Menlo, monospace';
  ctx.fillText(won ? 'EXPEDITION COMPLETE' : 'STRANDED IN THE DRIFT', VIEW_WIDTH / 2, 300);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
  const summary = won
    ? `Chart ${countDiscoveries(expedition)}/9 · ${expedition.salvage} salvage · ${formatMissionTime(expedition.time)}`
    : `Fuel exhausted ${formatMissionTime(expedition.time)} · ${countDiscoveries(expedition)}/9 worlds charted · ${expedition.salvage} salvage`;
  ctx.fillText(summary, VIEW_WIDTH / 2, 350);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '16px ui-monospace, Menlo, monospace';
  ctx.fillText(won ? 'Aurelia Prime shines behind you. The chart is full.' : 'The drift keeps your ship. Launch again and plan the route.', VIEW_WIDTH / 2, 390);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px ui-monospace, Menlo, monospace';
  ctx.fillText('Press R to launch a new expedition', VIEW_WIDTH / 2, 440);
}

/** Help overlay, toggled with H. */
function drawHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(2,6,18,0.78)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const w = 620;
  const h = 380;
  const x = (VIEW_WIDTH - w) / 2;
  const y = (VIEW_HEIGHT - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = 'bold 22px ui-monospace, Menlo, monospace';
  ctx.fillText('HOW TO FLY', x + 30, y + 44);
  ctx.font = '15px ui-monospace, Menlo, monospace';
  const lines = [
    'WASD / arrow keys — fire thrusters. The ship drifts: thrust in',
    'short burns and coast. The dashed line is your velocity.',
    '',
    'Fly close to a planet and press E (or click it) to scan.',
    'A scan costs 2 fuel and takes a moment — then the find is',
    'logged and paid in salvage. Further worlds pay more.',
    '',
    'Fuel is the whole game: MARROW STATION refills 70 fuel.',
    'Scan 5 worlds to unlock AURELIA PRIME, then fly there.',
    'Run out of fuel far from help and the drift keeps you.',
    '',
    'Click empty space to set a waypoint and steer toward it.',
    'R restarts. H closes this help.',
  ];
  lines.forEach((line, i) => {
    ctx.fillStyle = '#dbe7ff';
    ctx.fillText(line, x + 30, y + 82 + i * 24);
  });
}
