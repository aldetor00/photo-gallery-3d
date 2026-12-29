// Floor plan of the gallery, in metres. An atrium and three aligned rooms:
//
//   Red | Green  | Blue
//       | Atrium |
export const T = 0.4; // wall thickness
export const H = 5.4; // room height
export const DOOR = { width: 2.8, height: 3.4 };

export const ROOMS = [
  {
    id: 'atrium', x: [-6, 6], z: [0, 10], floor: 'marble',
    wall: '#cfc8ba', skirting: '#8d8577', damask: false, doors: { n: 0 },
  },
  {
    id: 'green', x: [-9, 9], z: [-14, 0], floor: 'parquet',
    wall: '#2c5f56', skirting: '#e2dccf', damask: true, doors: { s: 0, w: -7, e: -7 },
  },
  {
    id: 'red', x: [-21, -9], z: [-14, 0], floor: 'parquet',
    wall: '#8a302b', skirting: '#e2dccf', damask: true, doors: { e: -7 },
  },
  {
    id: 'blue', x: [9, 21], z: [-14, 0], floor: 'parquet',
    wall: '#33597f', skirting: '#e2dccf', damask: true, doors: { w: -7 },
  },
];

const SPACING = 3.3; // minimum distance between the centres of two paintings

// The four walls of a room seen from inside. `rot` turns a plane (which
// faces +z by default) towards the centre of the room.
export function walls(room) {
  const [x0, x1] = [room.x[0] + T / 2, room.x[1] - T / 2];
  const [z0, z1] = [room.z[0] + T / 2, room.z[1] - T / 2];
  const sides = {
    n: { axis: 'x', from: x0, to: x1, fixed: z0, rot: 0 },
    s: { axis: 'x', from: x0, to: x1, fixed: z1, rot: Math.PI },
    w: { axis: 'z', from: z0, to: z1, fixed: x0, rot: Math.PI / 2 },
    e: { axis: 'z', from: z0, to: z1, fixed: x1, rot: -Math.PI / 2 },
  };
  return Object.entries(sides).map(([side, p]) => {
    const door = room.doors[side];
    const m = DOOR.width / 2;
    const segments = door === undefined
      ? [[p.from, p.to]]
      : [[p.from, door - m], [door + m, p.to]];
    return { side, ...p, door, segments };
  });
}

export const point = (p, along, y = 0) =>
  p.axis === 'x' ? [along, y, p.fixed] : [p.fixed, y, along];

// Solid rectangles (seen from above) used for collisions.
export const OBSTACLES = [];
const OUTWARD = { n: -1, s: 1, w: -1, e: 1 };
for (const room of ROOMS) {
  for (const p of walls(room)) {
    for (const [a, b] of p.segments) {
      const span = [p.fixed, p.fixed + OUTWARD[p.side] * T].sort((m, n) => m - n);
      OBSTACLES.push(p.axis === 'x'
        ? { x0: a, x1: b, z0: span[0], z1: span[1], wall: true }
        : { x0: span[0], x1: span[1], z0: a, z1: b, wall: true });
    }
  }
}

export const FURNITURE = [
  { kind: 'bench', x: 0, z: -4.4, w: 2.6, d: 0.8 },
  { kind: 'bench', x: 0, z: -9.6, w: 2.6, d: 0.8 },
  { kind: 'vase', x: -15, z: -7, w: 0.9, d: 0.9, shape: 0 },
  { kind: 'bench', x: -15, z: -10, w: 2.2, d: 0.8 },
  { kind: 'bench', x: -15, z: -4, w: 2.2, d: 0.8 },
  { kind: 'vase', x: 15, z: -7, w: 0.9, d: 0.9, shape: 1 },
  { kind: 'bench', x: 15, z: -10, w: 2.2, d: 0.8 },
  { kind: 'bench', x: 15, z: -4, w: 2.2, d: 0.8 },
  { kind: 'vase', x: -5.2, z: 0.85, w: 0.7, d: 0.7, shape: 1, scale: 0.8 },
  { kind: 'vase', x: 5.2, z: 0.85, w: 0.7, d: 0.7, shape: 1, scale: 0.8 },
];
for (const a of FURNITURE) {
  OBSTACLES.push({ x0: a.x - a.w / 2, x1: a.x + a.w / 2, z0: a.z - a.d / 2, z1: a.z + a.d / 2 });
}

// Slots for the paintings, in the order they fill up: first the one facing
// the entrance, then following the visit.
export const SLOTS = [];
for (const room of ROOMS) {
  for (const p of walls(room)) {
    p.segments.forEach(([a, b], t) => {
      const n = Math.max(1, Math.floor((b - a - 0.2) / SPACING));
      for (let i = 0; i < n; i++) {
        const along = a + ((i + 0.5) * (b - a)) / n;
        SLOTS.push({
          id: `${room.id}-${p.side}${t}-${i}`, room: room.id, side: p.side,
          pos: point(p, along, 2.15), rot: p.rot,
          maxW: Math.min(2.5, (b - a) / n - 0.75), maxH: 2.1,
        });
      }
    });
  }
}
const ORDER = ['atrium-n', 'green-n', 'atrium-w', 'atrium-e', 'green-w', 'green-e', 'green-s',
  'red-n', 'red-w', 'red-s', 'red-e', 'blue-n', 'blue-e', 'blue-s', 'blue-w', 'atrium-s'];
SLOTS.sort((a, b) => ORDER.indexOf(`${a.room}-${a.side}`) - ORDER.indexOf(`${b.room}-${b.side}`));
const centre = SLOTS.findIndex((p) => p.room === 'green' && p.side === 'n' && Math.abs(p.pos[0]) < 0.1);
if (centre > 0) SLOTS.unshift(SLOTS.splice(centre, 1)[0]);

export function roomAt(x, z) {
  return ROOMS.find((s) => x >= s.x[0] && x <= s.x[1] && z >= s.z[0] && z <= s.z[1]);
}

// Pushes a circle out of every obstacle. Mutates `pos`.
export function resolveCollisions(pos, radius) {
  for (let pass = 0; pass < 3; pass++) {
    let touched = false;
    for (const o of OBSTACLES) {
      const cx = Math.max(o.x0, Math.min(pos.x, o.x1));
      const cz = Math.max(o.z0, Math.min(pos.z, o.z1));
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      touched = true;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        pos.x = cx + (dx / d) * radius;
        pos.z = cz + (dz / d) * radius;
      } else {
        // Centre inside the obstacle: leave through the nearest side.
        const exits = [
          [pos.x - o.x0, () => { pos.x = o.x0 - radius; }],
          [o.x1 - pos.x, () => { pos.x = o.x1 + radius; }],
          [pos.z - o.z0, () => { pos.z = o.z0 - radius; }],
          [o.z1 - pos.z, () => { pos.z = o.z1 + radius; }],
        ].sort((m, n) => m[0] - n[0]);
        exits[0][1]();
      }
    }
    if (!touched) break;
  }
}

// The camera can only go where there are no walls; above the doors there is
// a lintel, so it has to stay lower there.
export function isClearForCamera(x, y, z, margin = 0.22) {
  for (const o of OBSTACLES) {
    if (!o.wall) continue;
    if (x > o.x0 - margin && x < o.x1 + margin && z > o.z0 - margin && z < o.z1 + margin) return false;
  }
  const s = roomAt(x, z);
  if (!s) return false;
  const inside = x > s.x[0] + T / 2 + margin && x < s.x[1] - T / 2 - margin
    && z > s.z[0] + T / 2 + margin && z < s.z[1] - T / 2 - margin;
  return inside || y < DOOR.height - margin;
}
