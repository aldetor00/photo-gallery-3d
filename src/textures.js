import * as THREE from 'three';

function makeCanvas(l, a, draw) {
  const c = document.createElement('canvas');
  c.width = l; c.height = a;
  draw(c.getContext('2d'), l, a);
  return c;
}

function toTexture(c, { repeat = false, colour = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Deterministic generator, so the gallery always looks the same.
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const channel = (v) => Math.max(0, Math.min(255, Math.round(v)));
function tint(hex, f) {
  const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace);
  return `rgb(${channel(c.r * 255 * f)},${channel(c.g * 255 * f)},${channel(c.b * 255 * f)})`;
}

// Wallpaper: staggered pomegranate motif, tone on tone.
export function damask(hex) {
  return toTexture(makeCanvas(512, 512, (g, l, a) => {
    g.fillStyle = hex;
    g.fillRect(0, 0, l, a);
    const motif = (cx, cy) => {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = tint(hex, 1.13);
      g.strokeStyle = tint(hex, 1.13);
      for (const s of [-1, 1]) {
        g.save();
        g.scale(s, 1);
        g.beginPath();
        g.moveTo(0, -112);
        g.bezierCurveTo(26, -78, 70, -58, 58, -8);
        g.bezierCurveTo(50, 28, 18, 40, 0, 78);
        g.lineTo(0, 52);
        g.bezierCurveTo(12, 26, 36, 14, 36, -14);
        g.bezierCurveTo(36, -44, 10, -56, 0, -82);
        g.fill();
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(4, 84);
        g.bezierCurveTo(50, 78, 92, 48, 96, 6);
        g.bezierCurveTo(98, -14, 78, -20, 74, -4);
        g.stroke();
        g.beginPath();
        g.ellipse(104, 52, 9, 24, 0.7, 0, 7);
        g.fill();
        g.restore();
      }
      g.beginPath();
      g.ellipse(0, -14, 13, 28, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(0, 104, 9, 0, 7);
      g.fill();
      g.restore();
    };
    motif(128, 128); motif(384, 384);
    for (const [x, y] of [[384, 128], [128, 384]]) {
      g.fillStyle = tint(hex, 1.08);
      for (let i = 0; i < 4; i++) {
        g.save();
        g.translate(x, y);
        g.rotate((i * Math.PI) / 2);
        g.beginPath();
        g.ellipse(0, -20, 7, 17, 0, 0, 7);
        g.fill();
        g.restore();
      }
    }
    // fabric weave
    g.globalAlpha = 0.05;
    g.fillStyle = '#000';
    for (let y = 0; y < a; y += 4) g.fillRect(0, y, l, 1);
  }), { repeat: true });
}

export function plaster(hex) {
  const r = seededRandom(7);
  return toTexture(makeCanvas(256, 256, (g, l, a) => {
    g.fillStyle = hex;
    g.fillRect(0, 0, l, a);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.03)';
      g.fillRect(r() * l, r() * a, 1 + r() * 3, 1 + r() * 3);
    }
  }), { repeat: true });
}

// Herringbone parquet: a module that repeats seamlessly.
export function parquet() {
  const r = seededRandom(21);
  const u = 32, n = 4, side = u * n * 4; // plank u × (u·n)
  return toTexture(makeCanvas(side, side, (g) => {
    const tones = ['#80563a', '#785036', '#875c3e', '#714a31', '#7d5438', '#8b6143'];
    const plank = (x, y, l, a, colour, grain) => {
      for (const ox of [-side, 0, side]) for (const oy of [-side, 0, side]) {
        const X = x + ox, Y = y + oy;
        if (X > side || Y > side || X + l < 0 || Y + a < 0) continue;
        g.fillStyle = colour;
        g.fillRect(X, Y, l, a);
        g.fillStyle = 'rgba(40,20,8,.13)';
        for (const v of grain) l > a ? g.fillRect(X, Y + v * a, l, 1) : g.fillRect(X + v * l, Y, 1, a);
        g.strokeStyle = 'rgba(30,14,6,.5)';
        g.lineWidth = 1.5;
        g.strokeRect(X, Y, l, a);
      }
    };
    const L = u * n;
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 2; j++) {
        const x = i * u + j * L * 2, y = i * u;
        const a = () => [r(), r(), r(), r()];
        plank(x % side, y, L, u, tones[(r() * 6) | 0], a());
        plank((x + L) % side, y - L + u, u, L, tones[(r() * 6) | 0], a());
      }
    }
  }), { repeat: true });
}

export function marble() {
  const r = seededRandom(5);
  return toTexture(makeCanvas(512, 512, (g) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const light = (i + j) % 2 === 0;
      g.save();
      g.beginPath();
      g.rect(i * 256, j * 256, 256, 256);
      g.clip();
      g.fillStyle = light ? '#cdc6b8' : '#4d5b55';
      g.fillRect(i * 256, j * 256, 256, 256);
      for (let v = 0; v < 11; v++) {
        g.strokeStyle = light ? `rgba(110,100,88,${0.08 + r() * 0.16})` : `rgba(215,225,215,${0.03 + r() * 0.08})`;
        g.lineWidth = 0.6 + r() * 2.4;
        let x = i * 256 + r() * 256, y = j * 256 + r() * 256;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) { x += (r() - 0.35) * 90; y += (r() - 0.45) * 90; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(40,36,30,.35)';
      g.lineWidth = 2;
      g.strokeRect(i * 256, j * 256, 256, 256);
      g.restore();
    }
  }), { repeat: true });
}

export const linearGradient = () => toTexture(makeCanvas(8, 128, (g, l, a) => {
  const s = g.createLinearGradient(0, 0, 0, a);
  s.addColorStop(0, 'rgba(0,0,0,0)');
  s.addColorStop(0.55, 'rgba(0,0,0,.14)');
  s.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = s;
  g.fillRect(0, 0, l, a);
}));

export const halo = () => toTexture(makeCanvas(128, 128, (g) => {
  const s = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  s.addColorStop(0, 'rgba(0,0,0,.62)');
  s.addColorStop(0.5, 'rgba(0,0,0,.26)');
  s.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, 128, 128);
}));

// Soft shadow of a hanging rectangle (the frame covers its centre).
export const frameShadow = () => toTexture(makeCanvas(256, 256, (g) => {
  g.shadowColor = 'rgba(0,0,0,.95)';
  g.shadowBlur = 34;
  g.shadowOffsetX = 1000;
  g.fillRect(-1000 + 40, 40, 176, 176);
}));

// Spotlight glow on the wall.
export const wallGlow = () => toTexture(makeCanvas(256, 256, (g) => {
  const s = g.createRadialGradient(128, 105, 6, 128, 124, 122);
  s.addColorStop(0, 'rgba(255,226,170,.62)');
  s.addColorStop(0.45, 'rgba(255,214,150,.26)');
  s.addColorStop(1, 'rgba(255,205,140,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, 256, 256);
}));

export function emptyCanvas(text) {
  return toTexture(makeCanvas(384, 384, (g) => {
    g.fillStyle = '#d9ccb0';
    g.fillRect(0, 0, 384, 384);
    g.fillStyle = 'rgba(90,74,48,.10)';
    for (let i = 0; i < 384; i += 4) { g.fillRect(i, 0, 1, 384); g.fillRect(0, i, 384, 1); }
    g.fillStyle = '#6d5f45';
    g.fillRect(189, 138, 6, 72);
    g.fillRect(156, 171, 72, 6);
    g.font = '27px "Alegreya Sans", sans-serif';
    g.textAlign = 'center';
    g.fillText(text, 192, 262);
  }));
}

export function nameplate(text) {
  return toTexture(makeCanvas(512, 96, (g) => {
    g.fillStyle = '#efe9dc';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#2b2620';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let body = 44;
    do g.font = `${body}px Marcellus, serif`;
    while (g.measureText(text).width > 470 && --body > 22);
    let t = text;
    while (g.measureText(t).width > 470) t = t.slice(0, -2).trimEnd() + '…';
    g.fillText(t, 256, 50);
  }));
}

export function inscription(text) {
  return toTexture(makeCanvas(2048, 256, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let body = 170;
    do g.font = `${body}px Marcellus, serif`;
    while (g.measureText(text).width > 1960 && --body > 40);
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.fillText(text, 1024, 135);
    g.fillStyle = '#4d4438';
    g.fillText(text, 1024, 130);
  }));
}
