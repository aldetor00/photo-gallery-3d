// Keyboard, mouse and touch reduced to: movement (x, y), rotation, zoom.
const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export class Controls {
  constructor(canvas, stick) {
    this.active = false;
    this.pressed = new Set();
    this.stick = { x: 0, y: 0 };
    this.yaw = 0;
    this.pitch = 0.16;
    this.distance = 3.7;
    this.lastDrag = -9999;
    this.dragged = false;

    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, dialog')) return;
      if (KEYS[e.code]) { e.preventDefault(); this.pressed.add(e.code); }
      if (e.code.startsWith('Shift')) this.pressed.add('run');
    });
    addEventListener('keyup', (e) => {
      this.pressed.delete(e.code);
      if (e.code.startsWith('Shift')) this.pressed.delete('run');
    });
    addEventListener('blur', () => this.stop());

    // Dragging turns the view, two fingers zoom in and out.
    const fingers = new Map();
    let pinch = 0, travelled = 0;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      if (!fingers.size) { travelled = 0; this.dragged = false; }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pinch = 0;
    });
    canvas.addEventListener('pointermove', (e) => {
      const d = fingers.get(e.pointerId);
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
      if (!this.active) return;
      travelled += Math.abs(dx) + Math.abs(dy);
      if (travelled > 9) this.dragged = true;
      if (fingers.size === 2) {
        const [a, b] = fingers.values();
        const l = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.#zoom((pinch - l) * 0.012);
        pinch = l;
        return;
      }
      if (!this.dragged) return;
      const k = e.pointerType === 'touch' ? 0.0062 : 0.0046;
      this.yaw -= dx * k;
      this.pitch = Math.max(-0.45, Math.min(0.75, this.pitch + dy * k * 0.75));
      this.lastDrag = performance.now();
    });
    const release = (e) => { fingers.delete(e.pointerId); pinch = 0; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.active) this.#zoom(Math.max(-60, Math.min(60, e.deltaY)) * 0.006);
    }, { passive: false });
    // Safari would otherwise zoom the whole page
    for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault());

    // Thumbstick
    const knob = stick.firstElementChild;
    let finger = null;
    const move = (e) => {
      const r = stick.getBoundingClientRect(), radius = r.width / 2;
      let x = (e.clientX - r.left - radius) / (radius * 0.72), y = (e.clientY - r.top - radius) / (radius * 0.72);
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      knob.style.transform = `translate(${x * radius * 0.6}px, ${y * radius * 0.6}px)`;
      const dead = Math.hypot(x, y) < 0.14;
      this.stick = dead ? { x: 0, y: 0 } : { x, y: -y };
    };
    this.releaseStick = () => { finger = null; knob.style.transform = ''; this.stick = { x: 0, y: 0 }; };
    stick.addEventListener('pointerdown', (e) => { finger = e.pointerId; stick.setPointerCapture(finger); move(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === finger) move(e); });
    for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, (e) => { if (e.pointerId === finger) this.releaseStick(); });
  }

  #zoom(d) { this.distance = Math.max(1.8, Math.min(6, this.distance + d)); }

  stop() { this.pressed.clear(); this.releaseStick(); }

  // Desired direction, with length 0 to 1, and whether the visitor is running.
  movement() {
    if (!this.active) return { x: 0, y: 0, run: false };
    let { x, y } = this.stick;
    for (const t of this.pressed) if (KEYS[t]) { x += KEYS[t][0]; y += KEYS[t][1]; }
    const n = Math.hypot(x, y);
    if (n > 1) { x /= n; y /= n; }
    return { x, y, run: this.pressed.has('run') };
  }
}
