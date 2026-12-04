// Starlight Survey — builds the sector from a seed: starfield, nebulae,
// six planets, three anomaly sites, the home station and the asteroid belt.
import { CFG, PLANET_DEFS, SITE_DEFS, STATION } from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

export function buildSector(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: rng() * CFG.worldW,
      y: rng() * CFG.worldH,
      r: range(rng, 0.5, 1.9),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const nebulae = [];
  const nebCols = ['#1c2f5e', '#3a1f4d', '#123f3a', '#40251f'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * CFG.worldW,
      y: rng() * CFG.worldH,
      r: range(rng, 150, 320),
      colour: nebCols[i % nebCols.length],
    });
  }

  // Planets are spread on a loose ring so no two sit on top of each other.
  const planets = PLANET_DEFS.map((def, i) => {
    const a = (i / PLANET_DEFS.length) * Math.PI * 2 + range(rng, -0.22, 0.22);
    const rr = range(rng, 430, 820);
    const cx = CFG.worldW / 2 + Math.cos(a) * rr;
    const cy = CFG.worldH / 2 + Math.sin(a) * rr * 0.62;
    return {
      ...def,
      x: Math.max(120, Math.min(CFG.worldW - 120, cx)),
      y: Math.max(120, Math.min(CFG.worldH - 120, cy)),
      richness: rangeInt(rng, 2, 5),
      scanned: false,
      collected: false,
      pulse: range(rng, 0, Math.PI * 2),
    };
  });

  const sites = SITE_DEFS.map((def, i) => {
    const a = (i / SITE_DEFS.length) * Math.PI * 2 + 1.1 + range(rng, -0.3, 0.3);
    const rr = range(rng, 300, 560);
    return {
      ...def,
      x: Math.max(100, Math.min(CFG.worldW - 100, CFG.worldW / 2 + Math.cos(a) * rr)),
      y: Math.max(100, Math.min(CFG.worldH - 100, CFG.worldH / 2 + Math.sin(a) * rr * 0.7)),
      scanned: false,
      spin: range(rng, 0, Math.PI * 2),
    };
  });

  // A diagonal asteroid belt plus a few strays; kept clear of planets and station.
  const asteroids = [];
  const clearOf = (x, y, pad) => {
    if (Math.hypot(x - 300, y - CFG.worldH / 2) < 160 + pad) return false;
    for (const p of planets) if (Math.hypot(x - p.x, y - p.y) < p.size + 70 + pad) return false;
    for (const s of sites) if (Math.hypot(x - s.x, y - s.y) < 90 + pad) return false;
    return true;
  };
  let guard = 0;
  while (asteroids.length < 24 && guard++ < 900) {
    const t = rng();
    const x = 500 + t * 1500 + range(rng, -90, 90);
    const y = 180 + t * 950 + range(rng, -110, 110);
    if (!clearOf(x, y, 0)) continue;
    asteroids.push({
      x, y,
      r: range(rng, 8, 19),
      vx: range(rng, -7, 7),
      vy: range(rng, -5, 5),
      rot: range(rng, 0, Math.PI * 2),
      vr: range(rng, -0.4, 0.4),
      shade: range(rng, 0.55, 1),
    });
  }

  return {
    seed,
    stars,
    nebulae,
    planets,
    sites,
    asteroids,
    station: { ...STATION, x: 300, y: CFG.worldH / 2 },
  };
}
