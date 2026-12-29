import * as THREE from 'three';

function tela(l, a, disegna) {
  const c = document.createElement('canvas');
  c.width = l; c.height = a;
  disegna(c.getContext('2d'), l, a);
  return c;
}

function daTela(c, { ripeti = false, colore = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (colore) t.colorSpace = THREE.SRGBColorSpace;
  if (ripeti) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Generatore deterministico, così la galleria è sempre identica.
function casuale(seme) {
  let s = seme;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const canale = (v) => Math.max(0, Math.min(255, Math.round(v)));
function tinta(hex, f) {
  const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace);
  return `rgb(${canale(c.r * 255 * f)},${canale(c.g * 255 * f)},${canale(c.b * 255 * f)})`;
}

// Tappezzeria: motivo a melagrana sfalsato, tono su tono.
export function damasco(hex) {
  return daTela(tela(512, 512, (g, l, a) => {
    g.fillStyle = hex;
    g.fillRect(0, 0, l, a);
    const motivo = (cx, cy) => {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = tinta(hex, 1.13);
      g.strokeStyle = tinta(hex, 1.13);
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
    motivo(128, 128); motivo(384, 384);
    for (const [x, y] of [[384, 128], [128, 384]]) {
      g.fillStyle = tinta(hex, 1.08);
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
    // trama del tessuto
    g.globalAlpha = 0.05;
    g.fillStyle = '#000';
    for (let y = 0; y < a; y += 4) g.fillRect(0, y, l, 1);
  }), { ripeti: true });
}

export function intonaco(hex) {
  const r = casuale(7);
  return daTela(tela(256, 256, (g, l, a) => {
    g.fillStyle = hex;
    g.fillRect(0, 0, l, a);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.03)';
      g.fillRect(r() * l, r() * a, 1 + r() * 3, 1 + r() * 3);
    }
  }), { ripeti: true });
}

// Parquet a spina di pesce: un modulo che si ripete senza giunte.
export function parquet() {
  const r = casuale(21);
  const u = 32, n = 4, lato = u * n * 4; // listello u × (u·n)
  return daTela(tela(lato, lato, (g) => {
    const toni = ['#80563a', '#785036', '#875c3e', '#714a31', '#7d5438', '#8b6143'];
    const listello = (x, y, l, a, colore, vene) => {
      for (const ox of [-lato, 0, lato]) for (const oy of [-lato, 0, lato]) {
        const X = x + ox, Y = y + oy;
        if (X > lato || Y > lato || X + l < 0 || Y + a < 0) continue;
        g.fillStyle = colore;
        g.fillRect(X, Y, l, a);
        g.fillStyle = 'rgba(40,20,8,.13)';
        for (const v of vene) l > a ? g.fillRect(X, Y + v * a, l, 1) : g.fillRect(X + v * l, Y, 1, a);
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
        listello(x % lato, y, L, u, toni[(r() * 6) | 0], a());
        listello((x + L) % lato, y - L + u, u, L, toni[(r() * 6) | 0], a());
      }
    }
  }), { ripeti: true });
}

export function marmo() {
  const r = casuale(5);
  return daTela(tela(512, 512, (g) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const chiaro = (i + j) % 2 === 0;
      g.save();
      g.beginPath();
      g.rect(i * 256, j * 256, 256, 256);
      g.clip();
      g.fillStyle = chiaro ? '#cdc6b8' : '#4d5b55';
      g.fillRect(i * 256, j * 256, 256, 256);
      for (let v = 0; v < 11; v++) {
        g.strokeStyle = chiaro ? `rgba(110,100,88,${0.08 + r() * 0.16})` : `rgba(215,225,215,${0.03 + r() * 0.08})`;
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
  }), { ripeti: true });
}

export const sfumaturaLineare = () => daTela(tela(8, 128, (g, l, a) => {
  const s = g.createLinearGradient(0, 0, 0, a);
  s.addColorStop(0, 'rgba(0,0,0,0)');
  s.addColorStop(0.55, 'rgba(0,0,0,.14)');
  s.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = s;
  g.fillRect(0, 0, l, a);
}));

export const alone = () => daTela(tela(128, 128, (g) => {
  const s = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  s.addColorStop(0, 'rgba(0,0,0,.62)');
  s.addColorStop(0.5, 'rgba(0,0,0,.26)');
  s.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, 128, 128);
}));

// Ombra morbida di un rettangolo appeso (la cornice ne copre il centro).
export const ombraCornice = () => daTela(tela(256, 256, (g) => {
  g.shadowColor = 'rgba(0,0,0,.95)';
  g.shadowBlur = 34;
  g.shadowOffsetX = 1000;
  g.fillRect(-1000 + 40, 40, 176, 176);
}));

// Fascio di luce del faretto sulla parete.
export const luceParete = () => daTela(tela(256, 256, (g) => {
  const s = g.createRadialGradient(128, 105, 6, 128, 124, 122);
  s.addColorStop(0, 'rgba(255,226,170,.62)');
  s.addColorStop(0.45, 'rgba(255,214,150,.26)');
  s.addColorStop(1, 'rgba(255,205,140,0)');
  g.fillStyle = s;
  g.fillRect(0, 0, 256, 256);
}));

export function telaVuota() {
  return daTela(tela(384, 384, (g) => {
    g.fillStyle = '#d9ccb0';
    g.fillRect(0, 0, 384, 384);
    g.fillStyle = 'rgba(90,74,48,.10)';
    for (let i = 0; i < 384; i += 4) { g.fillRect(i, 0, 1, 384); g.fillRect(0, i, 384, 1); }
    g.fillStyle = '#6d5f45';
    g.fillRect(189, 138, 6, 72);
    g.fillRect(156, 171, 72, 6);
    g.font = '27px "Alegreya Sans", sans-serif';
    g.textAlign = 'center';
    g.fillText('Aggiungi una foto', 192, 262);
  }));
}

export function targhetta(testo) {
  return daTela(tela(512, 96, (g) => {
    g.fillStyle = '#efe9dc';
    g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#2b2620';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let corpo = 44;
    do g.font = `${corpo}px Marcellus, serif`;
    while (g.measureText(testo).width > 470 && --corpo > 22);
    let t = testo;
    while (g.measureText(t).width > 470) t = t.slice(0, -2).trimEnd() + '…';
    g.fillText(t, 256, 50);
  }));
}

export function iscrizione(testo) {
  return daTela(tela(2048, 256, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let corpo = 170;
    do g.font = `${corpo}px Marcellus, serif`;
    while (g.measureText(testo).width > 1960 && --corpo > 40);
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.fillText(testo, 1024, 135);
    g.fillStyle = '#4d4438';
    g.fillText(testo, 1024, 130);
  }));
}
