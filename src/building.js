import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOMS, FURNITURE, H, T, DOOR, walls, point } from './layout.js';
import * as tx from './textures.js';
import { CONFIG } from './config.js';

const matrix = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);

export function createBuilding(scene) {
  // Geometries sharing a material are merged, so there are very few draw calls.
  const batches = new Map();
  const place = (mat, geo, pos, rotY = 0) => {
    matrix.compose(new THREE.Vector3(...pos), quat.setFromAxisAngle(UP, rotY), ONE);
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matrix);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(g);
  };
  const plane = (l, a, tile) => {
    const g = new THREE.PlaneGeometry(l, a);
    if (tile) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * l) / tile, (uv.getY(i) * a) / tile);
    }
    return g;
  };
  const horizontal = (g, towards) => g.rotateX(towards === 'top' ? -Math.PI / 2 : Math.PI / 2);
  const box = (l, a, p) => new THREE.BoxGeometry(l, a, p);

  const M = {
    parquet: new THREE.MeshStandardMaterial({ map: tx.parquet(), roughness: 0.42, envMapIntensity: 0.5 }),
    marble: new THREE.MeshStandardMaterial({ map: tx.marble(), roughness: 0.22, envMapIntensity: 0.6 }),
    stone: new THREE.MeshStandardMaterial({ color: '#c9c0b0', roughness: 0.75 }),
    stucco: new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.9 }),
    velvet: new THREE.MeshStandardMaterial({ color: '#7b2a2b', roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: '#4a2d1c', roughness: 0.5 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#e6e0d2', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }),
    skylight: new THREE.MeshBasicMaterial({ color: '#f4f8fb', toneMapped: false }),
    shadow: new THREE.MeshBasicMaterial({ map: tx.linearGradient(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    blob: new THREE.MeshBasicMaterial({ map: tx.halo(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  };

  for (const s of ROOMS) {
    const [x0, x1] = [s.x[0] + T / 2, s.x[1] - T / 2];
    const [z0, z1] = [s.z[0] + T / 2, s.z[1] - T / 2];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = x1 - x0, p = z1 - z0;
    const wall = new THREE.MeshStandardMaterial({
      map: s.damask ? tx.damask(s.wall) : tx.plaster(s.wall), roughness: 0.92,
    });
    const skirting = new THREE.MeshStandardMaterial({ color: s.skirting, roughness: 0.65 });

    place(M[s.floor], horizontal(plane(l, p, s.floor === 'marble' ? 2 : 2.6), 'top'), [cx, 0, cz]);

    // Ceiling with skylight
    const ll = l * 0.5, lp = p * 0.5;
    place(M.stucco, horizontal(plane(l, p), 'down'), [cx, H, cz]);
    place(M.skylight, horizontal(plane(ll, lp), 'down'), [cx, H - 0.02, cz]);
    for (const d of [-1, 1]) {
      place(M.stucco, box(ll + 0.25, 0.26, 0.25), [cx, H - 0.12, cz + (d * lp) / 2]);
      place(M.stucco, box(0.25, 0.26, lp - 0.25), [cx + (d * ll) / 2, H - 0.12, cz]);
    }
    const nx = Math.round(ll / 1.5), nz = Math.round(lp / 1.5);
    for (let i = 1; i < nx; i++) place(M.stucco, box(0.06, 0.1, lp), [cx - ll / 2 + (i * ll) / nx, H - 0.06, cz]);
    for (let i = 1; i < nz; i++) place(M.stucco, box(ll, 0.1, 0.06), [cx, H - 0.06, cz - lp / 2 + (i * lp) / nz]);

    for (const w of walls(s)) {
      const length = w.to - w.from, middle = (w.to + w.from) / 2;
      const offWall = (q, y, d) => { // point at distance d from the wall
        const r = point(w, q, y);
        r[0] += Math.sin(w.rot) * d;
        r[2] += Math.cos(w.rot) * d;
        return r;
      };
      for (const [a, b] of w.segments) {
        const L = b - a, m = (a + b) / 2;
        place(wall, plane(L, H, 1.5), point(w, m, H / 2), w.rot);
        place(skirting, box(L, 0.28, 0.05), offWall(m, 0.14, 0.025), w.rot);
        place(skirting, box(L, 0.05, 0.08), offWall(m, 0.3, 0.04), w.rot);
        place(M.shadow, plane(L, 0.9), offWall(m, 0.45, 0.004), w.rot);
        // shadow on the floor along the wall
        const g = plane(L, 1.3);
        g.rotateX(-Math.PI / 2).rotateY(Math.PI);
        place(M.shadow, g, offWall(m, 0.004, 0.65), w.rot);
      }
      // frame
      place(M.stucco, box(length, 0.16, 0.26), offWall(middle, H - 0.08, 0.13), w.rot);
      place(M.stucco, box(length, 0.12, 0.16), offWall(middle, H - 0.22, 0.08), w.rot);
      place(M.stucco, box(length, 0.05, 0.07), offWall(middle, H - 0.42, 0.035), w.rot);
      const top = plane(length, 1);
      top.rotateZ(Math.PI);
      place(M.shadow, top, offWall(middle, H - 0.78, 0.005), w.rot);

      if (w.door !== undefined) {
        const { width: pl, height: pa } = DOOR;
        place(wall, plane(pl, H - pa, 1.5), point(w, w.door, (H + pa) / 2), w.rot);
        // stone casing (each room builds the half on its own side)
        for (const d of [-1, 1]) {
          place(M.stone, box(0.3, pa, T / 2 + 0.08), offWall(w.door + d * (pl / 2 + 0.05), pa / 2, 0.04 - T / 4), w.rot);
        }
        place(M.stone, box(pl + 0.4, 0.3, T / 2 + 0.08), offWall(w.door, pa + 0.05, 0.04 - T / 4), w.rot);
        place(M.stone, box(pl + 0.7, 0.1, 0.24), offWall(w.door, pa + 0.25, 0.12), w.rot);
        // threshold
        const sill = plane(pl, T / 2 + 0.06);
        sill.rotateX(-Math.PI / 2);
        place(M.stone, sill, offWall(w.door, 0.006, -T / 4 + 0.03), w.rot);
      }
    }
  }

  // Furniture
  const profiles = [
    [[0, 0], [0.2, 0], [0.22, 0.04], [0.1, 0.1], [0.09, 0.16], [0.26, 0.34], [0.34, 0.56], [0.3, 0.78], [0.14, 0.94], [0.11, 1.06], [0.19, 1.16], [0.2, 1.18]],
    [[0, 0], [0.17, 0], [0.18, 0.05], [0.08, 0.12], [0.08, 0.2], [0.3, 0.42], [0.36, 0.6], [0.33, 0.66], [0.3, 0.68], [0.38, 0.8], [0.39, 0.82]],
  ];
  const solids = new Set([M.velvet, M.wood, M.ceramic]);
  for (const a of FURNITURE) {
    const m = horizontal(plane(a.w + 0.9, a.d + 0.9), 'top');
    place(M.blob, m, [a.x, 0.006, a.z]);
    if (a.kind === 'bench') {
      place(M.velvet, box(a.w, 0.16, a.d), [a.x, 0.42, a.z]);
      place(M.wood, box(a.w - 0.06, 0.08, a.d - 0.06), [a.x, 0.31, a.z]);
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        place(M.wood, box(0.08, 0.28, 0.08), [a.x + i * (a.w / 2 - 0.12), 0.14, a.z + j * (a.d / 2 - 0.12)]);
      }
    } else {
      const k = a.scale ?? 1;
      place(M.stone, box(a.w, 0.1, a.d), [a.x, 0.05, a.z]);
      place(M.stone, box(a.w - 0.16, 0.86, a.d - 0.16), [a.x, 0.5, a.z]);
      place(M.stone, box(a.w - 0.04, 0.08, a.d - 0.04), [a.x, 0.96, a.z]);
      const v = new THREE.LatheGeometry(new THREE.SplineCurve(profiles[a.shape].map(([x, y]) => new THREE.Vector2(x * k, y * k))).getPoints(48), 40);
      place(M.ceramic, v, [a.x, 1.0, a.z]);
    }
  }

  const occluders = [];
  for (const [mat, geos] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    geos.forEach((g) => g.dispose());
    const flat = mat.transparent;
    mesh.receiveShadow = !flat && mat !== M.skylight;
    mesh.castShadow = solids.has(mat);
    mesh.matrixAutoUpdate = false;
    if (flat) mesh.renderOrder = 1;
    else occluders.push(mesh);
    scene.add(mesh);
  }

  // Name engraved above the atrium door
  const name = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 0.7),
    new THREE.MeshBasicMaterial({ map: tx.inscription(CONFIG.name), transparent: true, depthWrite: false }),
  );
  name.position.set(0, 4.28, T / 2 + 0.012);
  name.renderOrder = 2;
  scene.add(name);

  // Lights
  scene.add(new THREE.HemisphereLight('#fff8ec', '#8b7760', 1.55));
  for (const s of ROOMS) {
    const light = new THREE.PointLight('#fff0d8', 34, 17, 1.7);
    light.position.set((s.x[0] + s.x[1]) / 2, H - 1.2, (s.z[0] + s.z[1]) / 2);
    scene.add(light);
  }
  return { occluders };
}
