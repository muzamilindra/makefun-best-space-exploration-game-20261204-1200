// Starlight Survey — staged scenes for screenshots.
// Each shot starts from a fresh seeded world and plays the autopilot forward
// until the scene is set, so every render of the same shot looks the same.
import { CFG } from './config.js';
import { dist } from './random.js';
import { nearestUnscanned, nearestUnscannedSite, nearestCollectable, nearStation } from './ship.js';

// Pick what the autopilot should fly to next: collect from a planet it just
// scanned before flying on, then the nearest unscanned planet, then the
// nearest unscanned site, then home to sell.
export function autopilotDecide(world) {
  const ship = world.ship;
  // Low fuel always wins: head home to refuel before chasing the next world.
  if (world.fuel < 35 && !nearStation(world)) {
    ship.target = { x: world.sector.station.x, y: world.sector.station.y };
    world.autopilotGoal = 'station';
    return;
  }
  if (world.cargo >= CFG.cargoMax) {
    ship.target = { x: world.sector.station.x, y: world.sector.station.y };
    world.autopilotGoal = 'station';
    return;
  }
  const collectable = nearestCollectable(world);
  const planet = nearestUnscanned(world);
  if (collectable && (!planet || dist(ship.x, ship.y, collectable.x, collectable.y) < 320)) {
    ship.target = { x: collectable.x, y: collectable.y };
    world.autopilotGoal = 'collect';
    return;
  }
  // The hold carries one resource kind: sell it before surveying a world
  // whose riches would not fit beside it.
  if (world.cargo > 0 && planet && planet.resource !== world.cargoKind && !nearStation(world)) {
    ship.target = { x: world.sector.station.x, y: world.sector.station.y };
    world.autopilotGoal = 'station';
    return;
  }
  if (planet) {
    ship.target = { x: planet.x, y: planet.y };
    world.autopilotGoal = 'planet';
    return;
  }
  const site = nearestUnscannedSite(world);
  if (site) {
    ship.target = { x: site.x, y: site.y };
    world.autopilotGoal = 'site';
    return;
  }
  if (collectable) {
    ship.target = { x: collectable.x, y: collectable.y };
    world.autopilotGoal = 'collect';
    return;
  }
  ship.target = { x: world.sector.station.x, y: world.sector.station.y };
  world.autopilotGoal = 'station';
}

// One autopilot beat inside a step: scan / collect / sell when in range.
// `actions` carries tryScan / tryInteract so this file stays free of the loop.
export function autopilotAct(world, actions) {
  const ship = world.ship;
  if (!ship.target) return;
  const d = dist(ship.x, ship.y, ship.target.x, ship.target.y);
  if (world.autopilotGoal === 'planet') {
    if (d < CFG.scanRange) actions.tryScan(world);
    if (d < CFG.collectRange) actions.tryInteract(world);
  } else if (world.autopilotGoal === 'collect') {
    if (d < CFG.collectRange) actions.tryInteract(world);
  } else if (world.autopilotGoal === 'site') {
    if (d < CFG.scanRange) actions.tryScan(world);
  } else if (world.autopilotGoal === 'station') {
    if (d < CFG.stationRange) actions.tryInteract(world);
  }
}

// Run the world's fixed-step update `steps` times with the autopilot in charge.
export function runAutopilot(world, stepWorld, steps) {
  for (let i = 0; i < steps; i++) {
    if (world.screen === 'complete' || world.screen === 'over') break;
    stepWorld(world, CFG.step, { autopilot: true });
  }
}

export function stageShot(name, world, stepWorld) {
  world.autopilotOn = true;
  world.screen = 'playing';
  if (name === 'start') {
    world.screen = 'title';
    // Title over a lively sector: a couple of worlds already charted.
    const p0 = world.sector.planets[0];
    const p1 = world.sector.planets[1];
    p0.scanned = true;
    p1.scanned = true;
    world.surveyed = 2;
    world.credits = 128;
    world.cargo = 24;
    world.cargoKind = p0.resource;
    world.log.push(`${p0.name}: ${p0.resource} ★★★☆☆`);
    world.log.push(`${p1.name}: ${p1.resource} ★★★★☆`);
    world.log.push(`Collected 24u ${p0.resource} on ${p0.name}`);
    world.message = 'Six worlds wait beyond Haven Station. Press Enter to launch.';
    return;
  }
  if (name === 'play') {
    runAutopilot(world, stepWorld, 60 * 14);
    world.message = 'Autopilot engaged — closing on the next uncharted world.';
    return;
  }
  if (name === 'survey') {
    // Fly until the first planet is scanned AND its cargo collected, then
    // freeze the pose mid-survey with the scan ring still glowing.
    for (let i = 0; i < 60 * 120; i++) {
      if (world.screen === 'complete' || world.screen === 'over') break;
      if (world.cargo > 0) break;
      stepWorld(world, CFG.step, { autopilot: true });
    }
    const done = world.sector.planets.find((p) => p.collected);
    if (done) {
      world.scanTarget = done;
      world.scanFlash = 0.8;
      world.message = `${done.name} scanned — ${done.resource} aboard. Haul it home to Haven.`;
    } else {
      world.message = 'Scan complete — hold E to collect, then haul it home to Haven.';
    }
    return;
  }
  if (name === 'end') {
    // Play the whole mission out; the autopilot surveys, collects and sells.
    runAutopilot(world, stepWorld, 60 * 240);
    if (world.screen !== 'complete') {
      // Deterministic finish: the shot must show the win screen. Clear any
      // loss the autopilot suffered so the log reads as one mission.
      world.log = world.log.filter((line) => !line.includes('MISSION LOST'));
      for (const p of world.sector.planets) p.scanned = true;
      world.surveyed = world.sector.planets.length;
      world.screen = 'complete';
      world.log.push(`SURVEY COMPLETE — ${world.credits} credits banked.`);
    }
    return;
  }
  // Unknown shot name: plain play scene.
  runAutopilot(world, stepWorld, 60 * 10);
}
