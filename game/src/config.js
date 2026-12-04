// Starlight Survey — static tuning for the whole game.
// One place holds the numbers so the other modules read them, never invent them.
export const CFG = {
  canvasW: 1280,
  canvasH: 480,
  hudH: 46,
  statusH: 28,
  logW: 284,
  worldW: 2300,
  worldH: 1350,
  step: 1 / 60,
  shipRadius: 11,
  thrustAccel: 260,
  maxSpeed: 240,
  turnRate: 4.6,
  drag: 0.35,
  fuelMax: 100,
  fuelBurn: 5.5,
  fuelRefill: 34,
  hullMax: 100,
  cargoMax: 100,
  scanRange: 150,
  collectRange: 78,
  stationRange: 92,
  scanCooldown: 0.9,
  asteroidHit: 8,
  hitCooldown: 1.0,
  hullRepair: 14,
  startFuel: 100,
  startHull: 100,
  startCredits: 40,
};

// Six survey targets. Each has its own colour, resource and base price per cargo unit.
export const PLANET_DEFS = [
  { name: 'Auralis',   resource: 'Helium-3',      price: 6,  colour: '#f2c14e', glow: '#8a6a1d', size: 34 },
  { name: 'Brindlemark', resource: 'Titanium ore', price: 5,  colour: '#7fd4c1', glow: '#1d5a4e', size: 30 },
  { name: 'Cindral',   resource: 'Magma glass',   price: 9,  colour: '#ff7a4d', glow: '#7a2c12', size: 26 },
  { name: 'Duskfall',  resource: 'Xenocrystals',  price: 12, colour: '#b78cff', glow: '#4a2a86', size: 28 },
  { name: 'Emberline', resource: 'Platinum dust', price: 10, colour: '#ff9db1', glow: '#7a2a3d', size: 24 },
  { name: 'Frostmere', resource: 'Water ice',     price: 4,  colour: '#9fd8ff', glow: '#2a5a7a', size: 32 },
];

// Three anomaly sites: scanning one pays a flat bonus and writes a story log line.
export const SITE_DEFS = [
  { name: 'Whisper Nebula', bonus: 60, colour: '#7ef0e0', note: 'faint radio whisper — an old beacon, still counting' },
  { name: 'Derelict Ark',   bonus: 90, colour: '#ffd27e', note: 'a hollow ark-ship, crew long gone, holds intact' },
  { name: 'Singing Comet',  bonus: 75, colour: '#c9b8ff', note: 'ice that hums in a perfect fifth as it thaws' },
];

export const STATION = { name: 'Haven Station', colour: '#ffd76a' };
