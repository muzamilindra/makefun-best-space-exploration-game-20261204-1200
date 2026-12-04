// Starlight Survey — boot, fixed-step loop, screens and shot mode.
// URL: ?seed=N fixes the sector, ?shot=start|play|survey|end stages a scene
// and sets window.__shotReady after painting twice.
import { CFG } from './config.js';
import { buildSector } from './sector.js';
import { createShip, stepShip, nearStation } from './ship.js';
import {
  createWorld, addLog, tryScan, tryInteract, checkLose, checkAsteroids,
} from './survey.js';
import { draw, canvasToWorld } from './render.js';
import { createInput, driveFromKeys, consumeQueues } from './input.js';
import { sfx, unlockAudio } from './audio.js';
import { stageShot, autopilotDecide, autopilotAct } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shotName = params.get('shot');
const shotMode = shotName !== null;

const canvas = document.getElementById('game');
canvas.width = CFG.canvasW;
canvas.height = CFG.canvasH;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let world = newWorld();

function newWorld() {
  const sector = buildSector(seed);
  const w = createWorld(sector);
  w.ship = createShip(sector);
  return w;
}

// One fixed 1/60 s step of the whole game. `opts.autopilot` lets the
// autopilot fly the ship (shot staging and click-to-fly).
export function stepWorld(w, dt, opts) {
  const useAutopilot = opts && opts.autopilot;
  if (w.screen === 'playing') {
    w.elapsed += dt;
    if (w.scanCooldown > 0) w.scanCooldown -= dt;
    if (w.hitCooldown > 0) w.hitCooldown -= dt;
    if (w.scanFlash > 0) w.scanFlash -= dt;
  }
  if (w.screen !== 'playing') return;

  // Drive: autopilot target, or the held keys.
  let drive;
  if (useAutopilot || w.autopilotOn) {
    if (w.autopilotGoal !== 'manual') autopilotDecide(w);
    drive = { tx: w.ship.target.x, ty: w.ship.target.y };
  } else {
    drive = driveFromKeys(input);
  }
  const wasThrusting = w.ship.thrusting;
  stepShip(w.ship, drive, dt);
  if (w.ship.thrusting && w.fuel > 0) {
    w.fuel = Math.max(0, w.fuel - CFG.fuelBurn * dt);
    if (!wasThrusting) sfx.thrust();
  }
  // Asteroids drift.
  for (const a of w.sector.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 20 || a.x > CFG.worldW - 20) a.vx *= -1;
    if (a.y < 20 || a.y > CFG.worldH - 20) a.vy *= -1;
  }
  // Refuel and repair at the station.
  if (nearStation(w)) {
    w.fuel = Math.min(CFG.fuelMax, w.fuel + CFG.fuelRefill * dt);
    w.hull = Math.min(CFG.hullMax, w.hull + CFG.hullRepair * dt);
  }
  if (useAutopilot || w.autopilotOn) autopilotAct(w, { tryScan, tryInteract });
  if (checkAsteroids(w)) sfx.damage();
  checkLose(w);
  if (w.screen === 'complete') sfx.win();
}

const input = createInput(canvas);

function startGame() {
  unlockAudio();
  if (world.screen === 'title' || world.screen === 'complete' || world.screen === 'over') {
    world = newWorld();
    world.screen = 'playing';
    world.message = 'Launch! Fly to a planet — Space to scan, E to collect.';
    addLog(world, 'Launched from Haven Station.');
  } else if (world.screen === 'paused') {
    world.screen = 'playing';
  }
}

function handleActions() {
  const a = consumeQueues(input);
  if (a.start) {
    if (world.screen !== 'playing') startGame();
    else if (a.click) {
      // Click while playing: set an autopilot target.
      const target = canvasToWorld(world, a.click.x, a.click.y);
      if (target) {
        world.ship.target = target;
        world.autopilotOn = true;
        world.autopilotGoal = 'manual';
        world.message = 'Autopilot set — flying to the marked point. WASD takes over.';
        sfx.dock();
      }
    }
    return;
  }
  if (a.click && world.screen === 'playing') {
    const target = canvasToWorld(world, a.click.x, a.click.y);
    if (target) {
      world.ship.target = target;
      world.autopilotOn = true;
      world.autopilotGoal = 'manual';
      world.message = 'Autopilot set — flying to the marked point. WASD takes over.';
      sfx.dock();
    }
  }
  if (a.pause && (world.screen === 'playing' || world.screen === 'paused')) {
    world.screen = world.screen === 'playing' ? 'paused' : 'playing';
  }
  if (a.scan && world.screen === 'playing') {
    const result = tryScan(world);
    if (result) sfx.scan();
  }
  if (a.interact && world.screen === 'playing') {
    const result = tryInteract(world);
    if (result === 'collect') sfx.collect();
    else if (result === 'sell') sfx.sell();
    else if (result === 'dock') sfx.dock();
  }
  // Any manual thrust key cancels the click autopilot.
  const d = driveFromKeys(input);
  if ((d.thrust !== 0 || d.turn !== 0) && world.autopilotGoal === 'manual') {
    world.autopilotOn = false;
    world.ship.target = null;
  }
}

// Fixed-step loop with an accumulator; rendering interpolates nothing —
// the step is small enough that the motion reads smooth as-is.
let last = performance.now();
let acc = 0;
let paints = 0;
let shotReady = false;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) handleActions();
  if (!shotMode) {
    acc += dt;
    let n = 0;
    while (acc >= CFG.step && n < 5) {
      stepWorld(world, CFG.step, {});
      acc -= CFG.step;
      n += 1;
    }
    if (n === 5) acc = 0;
  }
  draw(ctx, world, now / 1000);
  if (statusEl) {
    statusEl.textContent =
      `Starlight Survey — ${world.surveyed} of 6 worlds charted, ${world.credits} credits, ` +
      `cargo ${world.cargo}/${CFG.cargoMax}, fuel ${Math.round(world.fuel)}%, hull ${Math.round(world.hull)}%. ${world.message}`;
  }
  paints += 1;
  if (shotMode && !shotReady && paints >= 2) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

if (shotMode) {
  // Stage the scene synchronously, then let the loop paint it twice.
  stageShot(shotName, world, stepWorld);
} else {
  world.screen = 'title';
}
requestAnimationFrame(frame);
