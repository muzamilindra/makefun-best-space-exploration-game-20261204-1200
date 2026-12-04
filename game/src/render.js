// Starlight Survey — all canvas drawing: sector, ship, HUD, discovery log,
// minimap and the title / pause / complete / game-over screens.
import { CFG } from './config.js';
import { dist, clamp } from './random.js';
import { formatTime } from './survey.js';

const VIEW_W = CFG.canvasW - CFG.logW; // 996
const VIEW_H = CFG.canvasH - CFG.hudH - CFG.statusH; // 406

export function viewRect(world) {
  const w = VIEW_W;
  const h = VIEW_H;
  const cx = clamp(world.ship.x - w / 2, 0, CFG.worldW - w);
  const cy = clamp(world.ship.y - h / 2, 0, CFG.worldH - h);
  return { x: cx, y: cy, w, h };
}

// Click position (canvas px) -> world coords, or null when the click was in a panel.
export function canvasToWorld(world, px, py) {
  if (px >= VIEW_W || py < CFG.hudH || py >= CFG.hudH + VIEW_H) return null;
  const v = viewRect(world);
  return { x: v.x + px, y: v.y + (py - CFG.hudH) };
}

export function draw(ctx, world, time) {
  ctx.clearRect(0, 0, CFG.canvasW, CFG.canvasH);
  drawSector(ctx, world, time);
  drawHud(ctx, world);
  drawLogPanel(ctx, world);
  drawStatus(ctx, world);
  if (world.screen === 'title') drawTitle(ctx, world);
  else if (world.screen === 'paused') drawPaused(ctx, world);
  else if (world.screen === 'complete') drawComplete(ctx, world);
  else if (world.screen === 'over') drawOver(ctx, world);
}

function drawSector(ctx, world, time) {
  const v = viewRect(world);
  const sector = world.sector;
  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, CFG.hudH, 0, CFG.hudH + VIEW_H);
  bg.addColorStop(0, '#070b1a');
  bg.addColorStop(1, '#0d1226');
  ctx.fillStyle = bg;
  ctx.fillRect(0, CFG.hudH, VIEW_W, VIEW_H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, CFG.hudH, VIEW_W, VIEW_H);
  ctx.clip();
  ctx.translate(-v.x, CFG.hudH - v.y);

  for (const n of sector.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const s of sector.stars) {
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffe9b0' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawStation(ctx, world, time);
  for (const site of sector.sites) drawSite(ctx, site, time);
  for (const p of sector.planets) drawPlanet(ctx, p, time);
  for (const a of sector.asteroids) drawAsteroid(ctx, a);
  drawShip(ctx, world, time);
  drawScanFlash(ctx, world);
  ctx.restore();
}

function drawStation(ctx, world, time) {
  const st = world.sector.station;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2);
  ctx.strokeStyle = `rgba(255,215,106,${0.25 + 0.35 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(st.x, st.y, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a2f45';
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(st.x, st.y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Docking arms.
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 5;
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(st.x + Math.cos(a) * 22, st.y + Math.sin(a) * 22);
    ctx.lineTo(st.x + Math.cos(a) * 34, st.y + Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(st.x, st.y, 6, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, st.name + '  ·  SELL / REFUEL', st.x, st.y - 56, '#ffd76a', 13);
}

function drawSite(ctx, site, time) {
  const spin = time * 0.5 + site.spin;
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(spin);
  ctx.strokeStyle = site.colour;
  ctx.globalAlpha = site.scanned ? 0.45 : 0.95;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
    ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  const tag = site.scanned ? '✓ ' : '? ';
  label(ctx, tag + site.name, site.x, site.y - 36, site.colour, 12);
}

function drawPlanet(ctx, p, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.6 + p.pulse);
  // Glow halo.
  const g = ctx.createRadialGradient(p.x, p.y, p.size * 0.4, p.x, p.y, p.size * 2.1);
  g.addColorStop(0, p.glow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.5 + 0.3 * pulse;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Body with a terminator shade.
  const body = ctx.createRadialGradient(p.x - p.size * 0.35, p.y - p.size * 0.4, p.size * 0.1, p.x, p.y, p.size);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, p.colour);
  body.addColorStop(1, '#101018');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y - p.size * 0.25, p.size * 0.75, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y + p.size * 0.3, p.size * 0.6, Math.PI + 0.4, Math.PI * 2 - 0.4);
  ctx.stroke();
  if (p.scanned) {
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7dffb0';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', p.x + p.size + 12, p.y - p.size);
  } else {
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.3 * pulse})`;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  label(ctx, p.name, p.x, p.y - p.size - 16, '#ffffff', 15);
  if (p.scanned) {
    label(ctx, `${p.resource} · ${'★'.repeat(p.richness)}`, p.x, p.y + p.size + 20, p.colour, 12);
  } else {
    label(ctx, 'uncharted — scan me', p.x, p.y + p.size + 20, '#9fb2d8', 11);
  }
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.fillStyle = `rgb(${Math.round(120 * a.shade)},${Math.round(110 * a.shade)},${Math.round(105 * a.shade)})`;
  ctx.strokeStyle = '#3a3448';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const rr = a.r * (0.78 + 0.22 * Math.sin(i * 2.7 + a.rot));
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, world, time) {
  const s = world.ship;
  const blink = world.hitCooldown > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.thrusting && !blink) {
    const len = 16 + 6 * Math.sin(time * 31);
    const fg = ctx.createLinearGradient(-10, 0, -10 - len, 0);
    fg.addColorStop(0, '#ffd76a');
    fg.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-10 - len, 0);
    ctx.lineTo(-9, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = blink ? 0.35 : 1;
  // Hull: a dart silhouette.
  ctx.fillStyle = '#e8ecf7';
  ctx.strokeStyle = '#5a6b8a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit + survey dish.
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-8, 0, 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  // Autopilot target marker.
  if (world.autopilotOn && world.ship.target) {
    const t = world.ship.target;
    ctx.strokeStyle = 'rgba(87,200,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 10 + 2 * Math.sin(time * 4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(t.x - 15, t.y);
    ctx.lineTo(t.x - 6, t.y);
    ctx.moveTo(t.x + 6, t.y);
    ctx.lineTo(t.x + 15, t.y);
    ctx.moveTo(t.x, t.y - 15);
    ctx.lineTo(t.x, t.y - 6);
    ctx.moveTo(t.x, t.y + 6);
    ctx.lineTo(t.x, t.y + 15);
    ctx.stroke();
  }
  label(ctx, 'SS LUMEN', s.x, s.y - 24, '#cfe4ff', 11);
}

function drawScanFlash(ctx, world) {
  if (world.scanFlash <= 0 || !world.scanTarget) return;
  const t = world.scanTarget;
  const a = Math.min(1, world.scanFlash * 1.6);
  const r = 30 + (0.8 - world.scanFlash) * 260;
  ctx.strokeStyle = `rgba(125,255,176,${a})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(125,255,176,${a * 0.5})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(t.x, t.y, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();
}

function label(ctx, text, x, y, colour, size) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(4,6,16,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

function drawHud(ctx, world) {
  ctx.fillStyle = '#0a0e1e';
  ctx.fillRect(0, 0, CFG.canvasW, CFG.hudH);
  ctx.fillStyle = '#1c2440';
  ctx.fillRect(0, CFG.hudH - 2, CFG.canvasW, 2);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('✦ STARLIGHT SURVEY', 12, CFG.hudH / 2 + 1);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffffff';
  const cargoTxt = world.cargoKind
    ? `CARGO ${world.cargo}/${CFG.cargoMax} ${world.cargoKind.toUpperCase()}`
    : `CARGO ${world.cargo}/${CFG.cargoMax}`;
  const items = [
    [`CREDITS ${world.credits}`, '#ffd76a'],
    [cargoTxt, '#7fd4c1'],
    [`SURVEYED ${world.surveyed}/6`, '#7dffb0'],
  ];
  let x = 250;
  for (const [txt, col] of items) {
    ctx.fillStyle = col;
    ctx.fillText(txt, x, CFG.hudH / 2 + 1);
    x += ctx.measureText(txt).width + 26;
  }
  // Fuel + hull bars.
  drawBar(ctx, 830, 12, 120, 9, world.fuel / CFG.fuelMax, '#57c8ff', 'FUEL');
  drawBar(ctx, 830, 29, 120, 9, world.hull / CFG.hullMax, world.hull > 30 ? '#7dffb0' : '#ff5d5d', 'HULL');
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#cfe4ff';
  ctx.textAlign = 'right';
  ctx.fillText(`⏱ ${formatTime(world.elapsed)}`, CFG.canvasW - 14, CFG.hudH / 2 + 1);
  ctx.textAlign = 'left';
}

function drawBar(ctx, x, y, w, h, frac, colour, name) {
  ctx.fillStyle = '#1c2440';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = '#3a4668';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = 'bold 10px sans-serif';
  ctx.fillStyle = '#9fb2d8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, x + w + 7, y + h / 2);
}

function drawLogPanel(ctx, world) {
  const x0 = VIEW_W;
  ctx.fillStyle = '#0a0e1e';
  ctx.fillRect(x0, CFG.hudH, CFG.logW, VIEW_H);
  ctx.fillStyle = '#1c2440';
  ctx.fillRect(x0, CFG.hudH, 2, VIEW_H);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('DISCOVERY LOG', x0 + 14, CFG.hudH + 16);
  ctx.font = '12px sans-serif';
  const lines = world.log.slice(-9);
  let y = CFG.hudH + 40;
  for (const line of lines) {
    ctx.fillStyle = '#d7e2ff';
    ctx.fillText('› ' + line, x0 + 14, y, CFG.logW - 28);
    y += 19;
  }
  // Minimap.
  const mw = CFG.logW - 28;
  const mh = 118;
  const mx = x0 + 14;
  const my = CFG.hudH + VIEW_H - mh - 12;
  ctx.fillStyle = '#060a18';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#3a4668';
  ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
  const sx = mw / CFG.worldW;
  const sy = mh / CFG.worldH;
  ctx.fillStyle = '#ffd76a';
  const st = world.sector.station;
  ctx.fillRect(mx + st.x * sx - 2, my + st.y * sy - 2, 4, 4);
  for (const p of world.sector.planets) {
    ctx.fillStyle = p.scanned ? '#7dffb0' : p.colour;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.scanned ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.sector.sites) {
    ctx.fillStyle = s.scanned ? '#7dffb0' : '#c9b8ff';
    ctx.fillRect(mx + s.x * sx - 2, my + s.y * sy - 2, 4, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 11px sans-serif';
  ctx.fillStyle = '#9fb2d8';
  ctx.fillText('SECTOR MAP', mx, my - 9);
}

function drawStatus(ctx, world) {
  ctx.fillStyle = '#0a0e1e';
  ctx.fillRect(0, CFG.canvasH - CFG.statusH, CFG.canvasW, CFG.statusH);
  ctx.fillStyle = '#1c2440';
  ctx.fillRect(0, CFG.canvasH - CFG.statusH, CFG.canvasW, 2);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#d7e2ff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, 12, CFG.canvasH - CFG.statusH / 2 + 1);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fb2d8';
  ctx.fillText('WASD thrust · click autopilot · Space scan · E dock/collect · P pause', CFG.canvasW - 12, CFG.canvasH - CFG.statusH / 2 + 1);
  ctx.textAlign = 'left';
}

function overlay(ctx, alpha, viewOnly) {
  ctx.fillStyle = `rgba(4,6,16,${alpha})`;
  if (viewOnly) ctx.fillRect(0, CFG.hudH, VIEW_W, VIEW_H);
  else ctx.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
}

function bigTitle(ctx, text, y, size, colour) {
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(4,6,16,0.9)';
  ctx.strokeText(text, CFG.canvasW / 2, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, CFG.canvasW / 2, y);
}

function bodyLine(ctx, text, y, size, colour) {
  ctx.font = `${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, CFG.canvasW / 2, y);
}

function drawTitle(ctx, world) {
  overlay(ctx, 0.55, true);
  bigTitle(ctx, '✦ STARLIGHT SURVEY ✦', 130, 44, '#ffd76a');
  bodyLine(ctx, 'Chart six uncharted worlds. Scan them, haul their riches home, and don’t run dry.', 185, 17, '#d7e2ff');
  bodyLine(ctx, 'WASD / arrows to fly · click a spot to autopilot · Space to scan · E to dock & collect · sell at Haven Station', 212, 15, '#9fb2d8');
  bodyLine(ctx, 'Press ENTER or click to launch', 262, 20, '#7dffb0');
  const found = world.sector.planets.filter((p) => p.scanned).length;
  if (found > 0) bodyLine(ctx, `${found} of 6 worlds already charted in this run`, 300, 15, '#7fd4c1');
}

function drawPaused(ctx) {
  overlay(ctx, 0.72, false);
  bigTitle(ctx, 'PAUSED', 200, 40, '#ffffff');
  bodyLine(ctx, 'Press P or Enter to keep flying', 250, 17, '#d7e2ff');
}

function drawComplete(ctx, world) {
  overlay(ctx, 0.72, false);
  bigTitle(ctx, '★ SURVEY COMPLETE ★', 130, 42, '#7dffb0');
  bodyLine(ctx, `All six worlds charted in ${formatTime(world.elapsed)} — ${world.credits} credits banked.`, 185, 19, '#ffffff');
  bodyLine(ctx, `Cargo delivered: ${world.cargo} units aboard · Hull ${Math.round(world.hull)}% · Fuel ${Math.round(world.fuel)}%`, 215, 15, '#d7e2ff');
  bodyLine(ctx, 'The sector is yours, Surveyor. Press Enter to fly it again.', 262, 16, '#9fb2d8');
}

function drawOver(ctx, world) {
  overlay(ctx, 0.72, false);
  bigTitle(ctx, 'MISSION LOST', 150, 40, '#ff5d5d');
  bodyLine(ctx, world.overReason, 205, 17, '#ffffff');
  bodyLine(ctx, `${world.surveyed} of 6 worlds charted · ${world.credits} credits banked`, 235, 15, '#d7e2ff');
  bodyLine(ctx, 'Press Enter to try the sector again', 280, 16, '#9fb2d8');
}
