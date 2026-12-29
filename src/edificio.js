import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SALE, ARREDI, H, T, PORTA, pareti, punto } from './layout.js';
import * as tx from './textures.js';
import { CONFIG } from './config.js';

const matrice = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const SU = new THREE.Vector3(0, 1, 0);
const UNO = new THREE.Vector3(1, 1, 1);

export function costruisciEdificio(scena) {
  // Le geometrie con lo stesso materiale vengono fuse: pochissime draw call.
  const lotti = new Map();
  const metti = (mat, geo, pos, rotY = 0) => {
    matrice.compose(new THREE.Vector3(...pos), quat.setFromAxisAngle(SU, rotY), UNO);
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(matrice);
    if (!lotti.has(mat)) lotti.set(mat, []);
    lotti.get(mat).push(g);
  };
  const piano = (l, a, passo) => {
    const g = new THREE.PlaneGeometry(l, a);
    if (passo) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * l) / passo, (uv.getY(i) * a) / passo);
    }
    return g;
  };
  const orizzontale = (g, verso) => g.rotateX(verso === 'su' ? -Math.PI / 2 : Math.PI / 2);
  const scatola = (l, a, p) => new THREE.BoxGeometry(l, a, p);

  const M = {
    parquet: new THREE.MeshStandardMaterial({ map: tx.parquet(), roughness: 0.42, envMapIntensity: 0.5 }),
    marmo: new THREE.MeshStandardMaterial({ map: tx.marmo(), roughness: 0.22, envMapIntensity: 0.6 }),
    pietra: new THREE.MeshStandardMaterial({ color: '#c9c0b0', roughness: 0.75 }),
    stucco: new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.9 }),
    velluto: new THREE.MeshStandardMaterial({ color: '#7b2a2b', roughness: 0.95 }),
    legno: new THREE.MeshStandardMaterial({ color: '#4a2d1c', roughness: 0.5 }),
    ceramica: new THREE.MeshPhysicalMaterial({ color: '#e6e0d2', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }),
    lucernario: new THREE.MeshBasicMaterial({ color: '#f4f8fb', toneMapped: false }),
    ombra: new THREE.MeshBasicMaterial({ map: tx.sfumaturaLineare(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    macchia: new THREE.MeshBasicMaterial({ map: tx.alone(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  };

  for (const s of SALE) {
    const [x0, x1] = [s.x[0] + T / 2, s.x[1] - T / 2];
    const [z0, z1] = [s.z[0] + T / 2, s.z[1] - T / 2];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = x1 - x0, p = z1 - z0;
    const muro = new THREE.MeshStandardMaterial({
      map: s.damasco ? tx.damasco(s.muro) : tx.intonaco(s.muro), roughness: 0.92,
    });
    const zoccolo = new THREE.MeshStandardMaterial({ color: s.zoccolo, roughness: 0.65 });

    metti(M[s.pavimento], orizzontale(piano(l, p, s.pavimento === 'marmo' ? 2 : 2.6), 'su'), [cx, 0, cz]);

    // Soffitto con lucernario
    const ll = l * 0.5, lp = p * 0.5;
    metti(M.stucco, orizzontale(piano(l, p), 'giu'), [cx, H, cz]);
    metti(M.lucernario, orizzontale(piano(ll, lp), 'giu'), [cx, H - 0.02, cz]);
    for (const d of [-1, 1]) {
      metti(M.stucco, scatola(ll + 0.25, 0.26, 0.25), [cx, H - 0.12, cz + (d * lp) / 2]);
      metti(M.stucco, scatola(0.25, 0.26, lp - 0.25), [cx + (d * ll) / 2, H - 0.12, cz]);
    }
    const nx = Math.round(ll / 1.5), nz = Math.round(lp / 1.5);
    for (let i = 1; i < nx; i++) metti(M.stucco, scatola(0.06, 0.1, lp), [cx - ll / 2 + (i * ll) / nx, H - 0.06, cz]);
    for (let i = 1; i < nz; i++) metti(M.stucco, scatola(ll, 0.1, 0.06), [cx, H - 0.06, cz - lp / 2 + (i * lp) / nz]);

    for (const w of pareti(s)) {
      const lung = w.a - w.da, mezzo = (w.a + w.da) / 2;
      const dentro = (q, y, d) => { // punto staccato dal muro di d
        const r = punto(w, q, y);
        r[0] += Math.sin(w.rot) * d;
        r[2] += Math.cos(w.rot) * d;
        return r;
      };
      for (const [a, b] of w.tratti) {
        const L = b - a, m = (a + b) / 2;
        metti(muro, piano(L, H, 1.5), punto(w, m, H / 2), w.rot);
        metti(zoccolo, scatola(L, 0.28, 0.05), dentro(m, 0.14, 0.025), w.rot);
        metti(zoccolo, scatola(L, 0.05, 0.08), dentro(m, 0.3, 0.04), w.rot);
        metti(M.ombra, piano(L, 0.9), dentro(m, 0.45, 0.004), w.rot);
        // ombra a terra lungo il muro
        const g = piano(L, 1.3);
        g.rotateX(-Math.PI / 2).rotateY(Math.PI);
        metti(M.ombra, g, dentro(m, 0.004, 0.65), w.rot);
      }
      // cornicione
      metti(M.stucco, scatola(lung, 0.16, 0.26), dentro(mezzo, H - 0.08, 0.13), w.rot);
      metti(M.stucco, scatola(lung, 0.12, 0.16), dentro(mezzo, H - 0.22, 0.08), w.rot);
      metti(M.stucco, scatola(lung, 0.05, 0.07), dentro(mezzo, H - 0.42, 0.035), w.rot);
      const su = piano(lung, 1);
      su.rotateZ(Math.PI);
      metti(M.ombra, su, dentro(mezzo, H - 0.78, 0.005), w.rot);

      if (w.porta !== undefined) {
        const { larghezza: pl, altezza: pa } = PORTA;
        metti(muro, piano(pl, H - pa, 1.5), punto(w, w.porta, (H + pa) / 2), w.rot);
        // mostra in pietra (ogni sala costruisce la metà dalla sua parte)
        for (const d of [-1, 1]) {
          metti(M.pietra, scatola(0.3, pa, T / 2 + 0.08), dentro(w.porta + d * (pl / 2 + 0.05), pa / 2, 0.04 - T / 4), w.rot);
        }
        metti(M.pietra, scatola(pl + 0.4, 0.3, T / 2 + 0.08), dentro(w.porta, pa + 0.05, 0.04 - T / 4), w.rot);
        metti(M.pietra, scatola(pl + 0.7, 0.1, 0.24), dentro(w.porta, pa + 0.25, 0.12), w.rot);
        // soglia
        const so = piano(pl, T / 2 + 0.06);
        so.rotateX(-Math.PI / 2);
        metti(M.pietra, so, dentro(w.porta, 0.006, -T / 4 + 0.03), w.rot);
      }
    }
  }

  // Arredi
  const profili = [
    [[0, 0], [0.2, 0], [0.22, 0.04], [0.1, 0.1], [0.09, 0.16], [0.26, 0.34], [0.34, 0.56], [0.3, 0.78], [0.14, 0.94], [0.11, 1.06], [0.19, 1.16], [0.2, 1.18]],
    [[0, 0], [0.17, 0], [0.18, 0.05], [0.08, 0.12], [0.08, 0.2], [0.3, 0.42], [0.36, 0.6], [0.33, 0.66], [0.3, 0.68], [0.38, 0.8], [0.39, 0.82]],
  ];
  const solidi = new Set([M.velluto, M.legno, M.ceramica]);
  for (const a of ARREDI) {
    const m = orizzontale(piano(a.l + 0.9, a.p + 0.9), 'su');
    metti(M.macchia, m, [a.x, 0.006, a.z]);
    if (a.tipo === 'panca') {
      metti(M.velluto, scatola(a.l, 0.16, a.p), [a.x, 0.42, a.z]);
      metti(M.legno, scatola(a.l - 0.06, 0.08, a.p - 0.06), [a.x, 0.31, a.z]);
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        metti(M.legno, scatola(0.08, 0.28, 0.08), [a.x + i * (a.l / 2 - 0.12), 0.14, a.z + j * (a.p / 2 - 0.12)]);
      }
    } else {
      const k = a.scala ?? 1;
      metti(M.pietra, scatola(a.l, 0.1, a.p), [a.x, 0.05, a.z]);
      metti(M.pietra, scatola(a.l - 0.16, 0.86, a.p - 0.16), [a.x, 0.5, a.z]);
      metti(M.pietra, scatola(a.l - 0.04, 0.08, a.p - 0.04), [a.x, 0.96, a.z]);
      const v = new THREE.LatheGeometry(new THREE.SplineCurve(profili[a.forma].map(([x, y]) => new THREE.Vector2(x * k, y * k))).getPoints(48), 40);
      metti(M.ceramica, v, [a.x, 1.0, a.z]);
    }
  }

  const occlusori = [];
  for (const [mat, geos] of lotti) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    geos.forEach((g) => g.dispose());
    const piatto = mat.transparent;
    mesh.receiveShadow = !piatto && mat !== M.lucernario;
    mesh.castShadow = solidi.has(mat);
    mesh.matrixAutoUpdate = false;
    if (piatto) mesh.renderOrder = 1;
    else occlusori.push(mesh);
    scena.add(mesh);
  }

  // Nome inciso sopra la porta dell'atrio
  const nome = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 0.7),
    new THREE.MeshBasicMaterial({ map: tx.iscrizione(CONFIG.nome), transparent: true, depthWrite: false }),
  );
  nome.position.set(0, 4.28, T / 2 + 0.012);
  nome.renderOrder = 2;
  scena.add(nome);

  // Luci
  scena.add(new THREE.HemisphereLight('#fff8ec', '#8b7760', 1.55));
  for (const s of SALE) {
    const luce = new THREE.PointLight('#fff0d8', 34, 17, 1.7);
    luce.position.set((s.x[0] + s.x[1]) / 2, H - 1.2, (s.z[0] + s.z[1]) / 2);
    scena.add(luce);
  }
  return { occlusori };
}
