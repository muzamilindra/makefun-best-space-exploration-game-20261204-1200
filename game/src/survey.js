// Starlight Survey — the survey loop: scan, collect, sell, the discovery
// log, and the win / lose checks. Every find writes one short log line.
import { CFG } from './config.js';
import { dist } from './random.js';
import { nearStation } from './ship.js';

export function createWorld(sector) {
  return {
    sector,
    ship: null, // set by main.js after createShip
    screen: 'title', // title | playing | paused | complete | over
    credits: CFG.startCredits,
    cargo: 0,
    cargoKind: null,
    fuel: CFG.startFuel,
    hull: CFG.startHull,
    elapsed: 0,
    surveyed: 0,
    scanCooldown: 0,
    hitCooldown: 0,
    scanFlash: 0,
    scanTarget: null,
    message: 'Fly to a planet — WASD to thrust, Space to scan, E to collect.',
    log: ['Survey contract accepted. Six worlds to chart.'],
    overReason: '',
    autopilotOn: false,
    autopilotGoal: 'planet', // planet | site | station
  };
}

export function addLog(world, line) {
  world.log.push(line);
  if (world.log.length > 40) world.log.shift();
}

export function nearestPlanetInRange(world, range) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.sector.planets) {
    const d = dist(world.ship.x, world.ship.y, p.x, p.y);
    if (d < range && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function nearestSiteInRange(world, range) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sector.sites) {
    const d = dist(world.ship.x, world.ship.y, s.x, s.y);
    if (d < range && d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

// Scan whatever is in range: a planet reveals resource + richness,
// a site pays a bonus. Returns 'planet' | 'site' | null.
export function tryScan(world) {
  if (world.scanCooldown > 0 || world.screen !== 'playing') return null;
  const planet = nearestPlanetInRange(world, CFG.scanRange);
  if (planet) {
    world.scanCooldown = CFG.scanCooldown;
    world.scanFlash = 0.8;
    world.scanTarget = planet;
    if (!planet.scanned) {
      planet.scanned = true;
      world.surveyed += 1;
      const stars = '★'.repeat(planet.richness) + '☆'.repeat(5 - planet.richness);
      addLog(world, `${planet.name}: ${planet.resource} ${stars}`);
      world.message = `${planet.name} surveyed — ${planet.resource}, richness ${planet.richness}/5. Press E to collect.`;
      if (world.surveyed >= world.sector.planets.length) return finishMission(world);
    } else {
      world.message = `${planet.name} already charted — ${planet.resource}.`;
    }
    return 'planet';
  }
  const site = nearestSiteInRange(world, CFG.scanRange);
  if (site) {
    world.scanCooldown = CFG.scanCooldown;
    world.scanFlash = 0.8;
    world.scanTarget = site;
    if (!site.scanned) {
      site.scanned = true;
      world.credits += site.bonus;
      addLog(world, `${site.name}: ${site.note} (+${site.bonus} cr)`);
      world.message = `${site.name} logged — anomaly bonus +${site.bonus} credits.`;
    } else {
      world.message = `${site.name} already logged.`;
    }
    return 'site';
  }
  world.message = 'Nothing in scan range — move closer to a planet or anomaly.';
  return null;
}

// E key: collect from a scanned planet, or sell cargo at the station.
export function tryInteract(world) {
  if (world.screen !== 'playing') return null;
  if (nearStation(world)) {
    if (world.cargo > 0) {
      const kind = world.cargoKind;
      const planet = world.sector.planets.find((p) => p.resource === kind);
      const price = planet ? planet.price : 5;
      const earned = world.cargo * price;
      world.credits += earned;
      addLog(world, `Sold ${world.cargo}u ${kind} at Haven (+${earned} cr)`);
      world.message = `Sold ${world.cargo}u of ${kind} for ${earned} credits. Fuel topped up.`;
      world.cargo = 0;
      world.cargoKind = null;
      return 'sell';
    }
    world.message = 'Haven Station: cargo hold empty. Fuel topped up.';
    return 'dock';
  }
  const planet = nearestPlanetInRange(world, CFG.collectRange);
  if (planet && planet.scanned && !planet.collected) {
    if (world.cargoKind && world.cargoKind !== planet.resource) {
      world.message = `Hold carries ${world.cargoKind} — sell at Haven first.`;
      return null;
    }
    const room = CFG.cargoMax - world.cargo;
    const units = Math.min(planet.richness * 8, room);
    if (units <= 0) {
      world.message = 'Cargo hold full — sell at Haven Station.';
      return null;
    }
    planet.collected = true;
    world.cargo += units;
    world.cargoKind = planet.resource;
    addLog(world, `Collected ${units}u ${planet.resource} on ${planet.name}`);
    world.message = `Collected ${units}u ${planet.resource}. Cargo ${world.cargo}/${CFG.cargoMax}.`;
    return 'collect';
  }
  if (planet && !planet.scanned) {
    world.message = `${planet.name} is uncharted — scan it first (Space).`;
    return null;
  }
  world.message = 'Nothing to collect here.';
  return null;
}

function finishMission(world) {
  world.screen = 'complete';
  addLog(world, `SURVEY COMPLETE — ${world.credits} credits banked.`);
  return 'win';
}

export function checkLose(world) {
  if (world.screen !== 'playing') return null;
  if (world.hull <= 0) {
    world.screen = 'over';
    world.overReason = 'Hull breached — the survey ship broke apart among the rocks.';
    addLog(world, 'MISSION LOST — hull breached.');
    return 'hull';
  }
  // Stranded: no fuel, barely moving, nowhere near the station.
  if (world.fuel <= 0 && Math.hypot(world.ship.vx, world.ship.vy) < 6 && !nearStation(world)) {
    world.screen = 'over';
    world.overReason = 'Out of fuel, adrift between the stars — the survey ends here.';
    addLog(world, 'MISSION LOST — out of fuel, adrift.');
    return 'fuel';
  }
  return null;
}

// Asteroid impacts: damage + a shove, with a short invulnerability window.
export function checkAsteroids(world) {
  if (world.screen !== 'playing' || world.hitCooldown > 0) return false;
  for (const a of world.sector.asteroids) {
    const d = dist(world.ship.x, world.ship.y, a.x, a.y);
    if (d < a.r + CFG.shipRadius - 2) {
      world.hull = Math.max(0, world.hull - CFG.asteroidHit);
      world.hitCooldown = CFG.hitCooldown;
      const push = 160;
      const ang = Math.atan2(world.ship.y - a.y, world.ship.x - a.x);
      world.ship.vx += Math.cos(ang) * push;
      world.ship.vy += Math.sin(ang) * push;
      addLog(world, `Hull hit! Asteroid strike — hull ${Math.round(world.hull)}%.`);
      world.message = 'Asteroid strike! Hull damaged — steer clear of the belt.';
      return true;
    }
  }
  return false;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
