// Starlight Survey — the survey ship: inertia thrust, steering, docking
// checks and the autopilot that flies it toward a chosen target.
import { CFG } from './config.js';
import { angleDiff, clamp, dist } from './random.js';

export function createShip(sector) {
  return {
    x: sector.station.x + 70,
    y: sector.station.y + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    target: null, // {x, y} set by a mouse click; autopilot flies to it
    autopilot: false,
  };
}

// One fixed step of ship physics. `drive` is {thrust, turn, tx, ty}:
// thrust 0..1, turn -1..1, or an autopilot target (tx, ty).
export function stepShip(ship, drive, dt) {
  ship.thrusting = false;
  let turn = drive.turn || 0;
  let thrust = drive.thrust || 0;
  if (drive.tx !== undefined && drive.ty !== undefined) {
    const dx = drive.tx - ship.x;
    const dy = drive.ty - ship.y;
    const far = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const d = angleDiff(ship.angle, want);
    turn = clamp(d * 2.4, -1, 1);
    // Closing speed toward the target; brake (reverse thrust) when arriving
    // too hot, so the ship settles on the target instead of orbiting it.
    const closing = (ship.vx * dx + ship.vy * dy) / Math.max(1, far);
    const wantSpeed = Math.min(CFG.maxSpeed, 40 + far * 0.55);
    if (far > 30 && closing > wantSpeed) {
      thrust = -0.7;
    } else {
      // Ease off as we arrive so the ship settles instead of orbiting.
      thrust = far > 26 ? clamp(1 - Math.abs(d) / 1.6, 0.25, 1) : 0;
      if (far < 60) thrust *= far / 60;
    }
  }
  ship.angle += turn * CFG.turnRate * dt;
  if (thrust !== 0) {
    ship.vx += Math.cos(ship.angle) * CFG.thrustAccel * thrust * dt;
    ship.vy += Math.sin(ship.angle) * CFG.thrustAccel * thrust * dt;
    ship.thrusting = thrust > 0;
  }
  const dragF = Math.max(0, 1 - CFG.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CFG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CFG.maxSpeed;
    ship.vy = (ship.vy / speed) * CFG.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 24, CFG.worldW - 24);
  ship.y = clamp(ship.y + ship.vy * dt, 24, CFG.worldH - 24);
  if (ship.x <= 24 || ship.x >= CFG.worldW - 24) ship.vx *= -0.4;
  if (ship.y <= 24 || ship.y >= CFG.worldH - 24) ship.vy *= -0.4;
}

// Nearest unscanned planet, or null when the survey is done.
export function nearestUnscanned(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.sector.planets) {
    if (p.scanned) continue;
    const d = dist(world.ship.x, world.ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function nearestUnscannedSite(world) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sector.sites) {
    if (s.scanned) continue;
    const d = dist(world.ship.x, world.ship.y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

// Nearest scanned-but-uncollected planet the hold can still take
// (empty hold, or the same resource already aboard), or null.
export function nearestCollectable(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.sector.planets) {
    if (!p.scanned || p.collected) continue;
    if (world.cargoKind && world.cargoKind !== p.resource) continue;
    const d = dist(world.ship.x, world.ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function nearStation(world) {
  return dist(world.ship.x, world.ship.y, world.sector.station.x, world.sector.station.y) < CFG.stationRange;
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
