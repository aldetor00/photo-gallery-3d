// Pianta della galleria, in metri. Un atrio e tre sale allineate:
//
//   Rossa | Verde | Azzurra
//         | Atrio |
export const T = 0.4; // spessore dei muri
export const H = 5.4; // altezza delle sale
export const PORTA = { larghezza: 2.8, altezza: 3.4 };

export const SALE = [
  {
    id: 'atrio', nome: 'Atrio', x: [-6, 6], z: [0, 10], pavimento: 'marmo',
    muro: '#cfc8ba', zoccolo: '#8d8577', damasco: false, porte: { n: 0 },
  },
  {
    id: 'verde', nome: 'Sala verde', x: [-9, 9], z: [-14, 0], pavimento: 'parquet',
    muro: '#2c5f56', zoccolo: '#e2dccf', damasco: true, porte: { s: 0, w: -7, e: -7 },
  },
  {
    id: 'rossa', nome: 'Sala rossa', x: [-21, -9], z: [-14, 0], pavimento: 'parquet',
    muro: '#8a302b', zoccolo: '#e2dccf', damasco: true, porte: { e: -7 },
  },
  {
    id: 'azzurra', nome: 'Sala azzurra', x: [9, 21], z: [-14, 0], pavimento: 'parquet',
    muro: '#33597f', zoccolo: '#e2dccf', damasco: true, porte: { w: -7 },
  },
];

const PASSO = 3.3; // distanza minima tra i centri di due quadri

// Le quattro pareti di una sala viste dall'interno. `rot` orienta un piano
// (che di base guarda verso +z) verso il centro della stanza.
export function pareti(sala) {
  const [x0, x1] = [sala.x[0] + T / 2, sala.x[1] - T / 2];
  const [z0, z1] = [sala.z[0] + T / 2, sala.z[1] - T / 2];
  const lati = {
    n: { asse: 'x', da: x0, a: x1, fisso: z0, rot: 0 },
    s: { asse: 'x', da: x0, a: x1, fisso: z1, rot: Math.PI },
    w: { asse: 'z', da: z0, a: z1, fisso: x0, rot: Math.PI / 2 },
    e: { asse: 'z', da: z0, a: z1, fisso: x1, rot: -Math.PI / 2 },
  };
  return Object.entries(lati).map(([lato, p]) => {
    const porta = sala.porte[lato];
    const m = PORTA.larghezza / 2;
    const tratti = porta === undefined
      ? [[p.da, p.a]]
      : [[p.da, porta - m], [porta + m, p.a]];
    return { lato, ...p, porta, tratti };
  });
}

export const punto = (p, lungo, y = 0) =>
  p.asse === 'x' ? [lungo, y, p.fisso] : [p.fisso, y, lungo];

// Rettangoli solidi (vista dall'alto) per le collisioni.
export const OSTACOLI = [];
const VERSO = { n: -1, s: 1, w: -1, e: 1 };
for (const sala of SALE) {
  for (const p of pareti(sala)) {
    for (const [a, b] of p.tratti) {
      const est = [p.fisso, p.fisso + VERSO[p.lato] * T].sort((m, n) => m - n);
      OSTACOLI.push(p.asse === 'x'
        ? { x0: a, x1: b, z0: est[0], z1: est[1], muro: true }
        : { x0: est[0], x1: est[1], z0: a, z1: b, muro: true });
    }
  }
}

export const ARREDI = [
  { tipo: 'panca', x: 0, z: -4.4, l: 2.6, p: 0.8 },
  { tipo: 'panca', x: 0, z: -9.6, l: 2.6, p: 0.8 },
  { tipo: 'vaso', x: -15, z: -7, l: 0.9, p: 0.9, forma: 0 },
  { tipo: 'panca', x: -15, z: -10, l: 2.2, p: 0.8 },
  { tipo: 'panca', x: -15, z: -4, l: 2.2, p: 0.8 },
  { tipo: 'vaso', x: 15, z: -7, l: 0.9, p: 0.9, forma: 1 },
  { tipo: 'panca', x: 15, z: -10, l: 2.2, p: 0.8 },
  { tipo: 'panca', x: 15, z: -4, l: 2.2, p: 0.8 },
  { tipo: 'vaso', x: -5.2, z: 0.85, l: 0.7, p: 0.7, forma: 1, scala: 0.8 },
  { tipo: 'vaso', x: 5.2, z: 0.85, l: 0.7, p: 0.7, forma: 1, scala: 0.8 },
];
for (const a of ARREDI) {
  OSTACOLI.push({ x0: a.x - a.l / 2, x1: a.x + a.l / 2, z0: a.z - a.p / 2, z1: a.z + a.p / 2 });
}

// Posti per i quadri, nell'ordine in cui si riempiono: prima quello in asse
// con l'ingresso, poi seguendo la visita.
export const POSTI = [];
for (const sala of SALE) {
  for (const p of pareti(sala)) {
    p.tratti.forEach(([a, b], t) => {
      const n = Math.max(1, Math.floor((b - a - 0.2) / PASSO));
      for (let i = 0; i < n; i++) {
        const lungo = a + ((i + 0.5) * (b - a)) / n;
        POSTI.push({
          id: `${sala.id}-${p.lato}${t}-${i}`, sala: sala.id, lato: p.lato,
          pos: punto(p, lungo, 2.15), rot: p.rot,
          maxL: Math.min(2.5, (b - a) / n - 0.75), maxA: 2.1,
        });
      }
    });
  }
}
const ORDINE = ['atrio-n', 'verde-n', 'atrio-w', 'atrio-e', 'verde-w', 'verde-e', 'verde-s',
  'rossa-n', 'rossa-w', 'rossa-s', 'rossa-e', 'azzurra-n', 'azzurra-e', 'azzurra-s', 'azzurra-w', 'atrio-s'];
POSTI.sort((a, b) => ORDINE.indexOf(`${a.sala}-${a.lato}`) - ORDINE.indexOf(`${b.sala}-${b.lato}`));
const centro = POSTI.findIndex((p) => p.sala === 'verde' && p.lato === 'n' && Math.abs(p.pos[0]) < 0.1);
if (centro > 0) POSTI.unshift(POSTI.splice(centro, 1)[0]);

export function salaIn(x, z) {
  return SALE.find((s) => x >= s.x[0] && x <= s.x[1] && z >= s.z[0] && z <= s.z[1]);
}

// Sposta un cerchio fuori da tutti gli ostacoli. Modifica `pos`.
export function risolviCollisioni(pos, raggio) {
  for (let giro = 0; giro < 3; giro++) {
    let toccato = false;
    for (const o of OSTACOLI) {
      const cx = Math.max(o.x0, Math.min(pos.x, o.x1));
      const cz = Math.max(o.z0, Math.min(pos.z, o.z1));
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= raggio * raggio) continue;
      toccato = true;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * raggio;
        pos.z = cz + (dz / d) * raggio;
      } else {
        // Centro dentro l'ostacolo: esce dal lato più vicino.
        const uscite = [
          [pos.x - o.x0, () => { pos.x = o.x0 - raggio; }],
          [o.x1 - pos.x, () => { pos.x = o.x1 + raggio; }],
          [pos.z - o.z0, () => { pos.z = o.z0 - raggio; }],
          [o.z1 - pos.z, () => { pos.z = o.z1 + raggio; }],
        ].sort((m, n) => m[0] - n[0]);
        uscite[0][1]();
      }
    }
    if (!toccato) break;
  }
}

// La telecamera può passare solo dove non ci sono muri; sopra le porte c'è
// l'architrave, quindi lì deve restare più bassa.
export function liberaPerCamera(x, y, z, margine = 0.22) {
  for (const o of OSTACOLI) {
    if (!o.muro) continue;
    if (x > o.x0 - margine && x < o.x1 + margine && z > o.z0 - margine && z < o.z1 + margine) return false;
  }
  const s = salaIn(x, z);
  if (!s) return false;
  const dentro = x > s.x[0] + T / 2 + margine && x < s.x[1] - T / 2 - margine
    && z > s.z[0] + T / 2 + margine && z < s.z[1] - T / 2 - margine;
  return dentro || y < PORTA.altezza - margine;
}
