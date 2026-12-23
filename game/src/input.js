// Keyboard and mouse driving controls.

export function createInput(canvas, onItem, onAnyKey) {
  const keys = new Set();
  const input = {
    steer: 0,       // -1 left .. 1 right
    throttle: false,
    brake: false,
    drift: false,
    mouseSteer: 0,
    mouseHeld: false,
  };

  const steerKeys = () => {
    let s = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) s -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) s += 1;
    return s;
  };

  function refresh() {
    const ks = steerKeys();
    input.steer = ks !== 0 ? ks : input.mouseSteer;
    input.throttle = keys.has('ArrowUp') || keys.has('KeyW') || input.mouseHeld;
    input.brake = keys.has('ArrowDown') || keys.has('KeyS');
    input.drift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      onAnyKey(e.code);
      if (e.code === 'Space' || e.code === 'KeyE') onItem();
    }
    keys.add(e.code);
    refresh();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); refresh(); });
  window.addEventListener('blur', () => { keys.clear(); input.mouseHeld = false; refresh(); });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;   // 0..1
    const dead = 0.08;
    const centred = (x - 0.5) * 2;
    input.mouseSteer = Math.abs(centred) < dead ? 0
      : Math.sign(centred) * Math.min(1, (Math.abs(centred) - dead) / 0.55);
    refresh();
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    onAnyKey('Pointer');
    // The item box sits bottom-left; clicking it fires the item.
    if (x < 0.17 && y > 0.72) onItem();
    else input.mouseHeld = true;
    refresh();
  });
  window.addEventListener('pointerup', () => { input.mouseHeld = false; refresh(); });
  canvas.addEventListener('pointerleave', () => { input.mouseSteer = 0; refresh(); });

  return input;
}
