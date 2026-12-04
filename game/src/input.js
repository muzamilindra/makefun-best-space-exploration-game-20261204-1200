// Starlight Survey — keyboard + mouse input.
// WASD/arrows thrust, Space scan, E interact, P pause, Enter start/restart,
// mouse click sets an autopilot target (or starts from the title screen).
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    click: null, // {x, y} in canvas pixels, consumed by main.js
    scanQueued: false,
    interactQueued: false,
    pauseQueued: false,
    startQueued: false,
    quit: false,
  };

  const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  function onKeyDown(e) {
    const k = keyName(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(k);
    if (k === ' ') input.scanQueued = true;
    if (k === 'e') input.interactQueued = true;
    if (k === 'p') input.pauseQueued = true;
    if (k === 'enter') input.startQueued = true;
  }
  function onKeyUp(e) {
    input.keys.delete(keyName(e));
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    input.startQueued = true; // a click also starts / restarts
  }
  function onBlur() {
    input.keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  window.addEventListener('blur', onBlur);

  input.destroy = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('click', onClick);
    window.removeEventListener('blur', onBlur);
  };
  return input;
}

// Turn the held keys into a drive command for the ship.
export function driveFromKeys(input) {
  const k = input.keys;
  const up = k.has('w') || k.has('arrowup');
  const down = k.has('s') || k.has('arrowdown');
  const left = k.has('a') || k.has('arrowleft');
  const right = k.has('d') || k.has('arrowright');
  let turn = 0;
  if (left) turn -= 1;
  if (right) turn += 1;
  // Thrust forward; S brakes (reverse thrust at half power).
  let thrust = 0;
  if (up) thrust = 1;
  else if (down) thrust = -0.5;
  return { thrust, turn };
}

export function consumeQueues(input) {
  const out = {
    scan: input.scanQueued,
    interact: input.interactQueued,
    pause: input.pauseQueued,
    start: input.startQueued,
    click: input.click,
  };
  input.scanQueued = false;
  input.interactQueued = false;
  input.pauseQueued = false;
  input.startQueued = false;
  input.click = null;
  return out;
}
