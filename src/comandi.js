// Tastiera, mouse e tocco ridotti a: movimento (x, y), rotazione, zoom.
const TASTI = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export class Comandi {
  constructor(tela, leva) {
    this.attivi = false;
    this.premuti = new Set();
    this.leva = { x: 0, y: 0 };
    this.yaw = 0;
    this.pitch = 0.16;
    this.distanza = 3.7;
    this.ultimoTrascinamento = -9999;
    this.trascinato = false;

    addEventListener('keydown', (e) => {
      if (!this.attivi || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, dialog')) return;
      if (TASTI[e.code]) { e.preventDefault(); this.premuti.add(e.code); }
      if (e.code.startsWith('Shift')) this.premuti.add('corsa');
    });
    addEventListener('keyup', (e) => {
      this.premuti.delete(e.code);
      if (e.code.startsWith('Shift')) this.premuti.delete('corsa');
    });
    addEventListener('blur', () => this.ferma());

    // Trascinare gira la visuale, due dita avvicinano o allontanano.
    const dita = new Map();
    let pizzico = 0, percorso = 0;
    tela.addEventListener('pointerdown', (e) => {
      tela.setPointerCapture(e.pointerId);
      if (!dita.size) { percorso = 0; this.trascinato = false; }
      dita.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pizzico = 0;
    });
    tela.addEventListener('pointermove', (e) => {
      const d = dita.get(e.pointerId);
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
      if (!this.attivi) return;
      percorso += Math.abs(dx) + Math.abs(dy);
      if (percorso > 9) this.trascinato = true;
      if (dita.size === 2) {
        const [a, b] = dita.values();
        const l = Math.hypot(a.x - b.x, a.y - b.y);
        if (pizzico) this.#zoom((pizzico - l) * 0.012);
        pizzico = l;
        return;
      }
      if (!this.trascinato) return;
      const k = e.pointerType === 'touch' ? 0.0062 : 0.0046;
      this.yaw -= dx * k;
      this.pitch = Math.max(-0.45, Math.min(0.75, this.pitch + dy * k * 0.75));
      this.ultimoTrascinamento = performance.now();
    });
    const via = (e) => { dita.delete(e.pointerId); pizzico = 0; };
    tela.addEventListener('pointerup', via);
    tela.addEventListener('pointercancel', via);
    tela.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.attivi) this.#zoom(Math.max(-60, Math.min(60, e.deltaY)) * 0.006);
    }, { passive: false });
    // Safari ingrandirebbe tutta la pagina
    for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault());

    // Leva per il pollice
    const pomello = leva.firstElementChild;
    let dito = null;
    const muovi = (e) => {
      const r = leva.getBoundingClientRect(), raggio = r.width / 2;
      let x = (e.clientX - r.left - raggio) / (raggio * 0.72), y = (e.clientY - r.top - raggio) / (raggio * 0.72);
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      pomello.style.transform = `translate(${x * raggio * 0.6}px, ${y * raggio * 0.6}px)`;
      const morta = Math.hypot(x, y) < 0.14;
      this.leva = morta ? { x: 0, y: 0 } : { x, y: -y };
    };
    this.lasciaLeva = () => { dito = null; pomello.style.transform = ''; this.leva = { x: 0, y: 0 }; };
    leva.addEventListener('pointerdown', (e) => { dito = e.pointerId; leva.setPointerCapture(dito); muovi(e); });
    leva.addEventListener('pointermove', (e) => { if (e.pointerId === dito) muovi(e); });
    for (const t of ['pointerup', 'pointercancel']) leva.addEventListener(t, (e) => { if (e.pointerId === dito) this.lasciaLeva(); });
  }

  #zoom(d) { this.distanza = Math.max(1.8, Math.min(6, this.distanza + d)); }

  ferma() { this.premuti.clear(); this.lasciaLeva(); }

  // Direzione voluta, lunga da 0 a 1, e se si corre.
  movimento() {
    if (!this.attivi) return { x: 0, y: 0, corsa: false };
    let { x, y } = this.leva;
    for (const t of this.premuti) if (TASTI[t]) { x += TASTI[t][0]; y += TASTI[t][1]; }
    const n = Math.hypot(x, y);
    if (n > 1) { x /= n; y /= n; }
    return { x, y, corsa: this.premuti.has('corsa') };
  }
}
