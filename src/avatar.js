import * as THREE from 'three';
import { CONFIG } from './config.js';
import { alone } from './textures.js';

// Un visitatore costruito con forme semplici, animato via codice:
// nessun modello esterno da scaricare.
export function creaAvatar() {
  const c = CONFIG.avatar;
  const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const M = {
    cappotto: mat(c.cappotto), sciarpa: mat(c.sciarpa), pantaloni: mat(c.pantaloni),
    scarpe: mat(c.scarpe, 0.45), pelle: mat(c.pelle, 0.6), capelli: mat(c.capelli, 0.7), occhi: mat('#1c1512', 0.3),
  };
  const radice = new THREE.Group();
  const corpo = new THREE.Group();
  radice.add(corpo);

  const pezzo = (geo, m, padre, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    padre.add(o);
    return o;
  };
  const snodo = (padre, x, y, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    padre.add(g);
    return g;
  };
  const capsula = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 16);

  // Busto: cappotto a campana
  const busto = snodo(corpo, 0, 0.86);
  const profilo = [[0.215, -0.24], [0.21, -0.1], [0.178, 0.1], [0.19, 0.3], [0.195, 0.42], [0.15, 0.52], [0.07, 0.57], [0, 0.575]];
  const giacca = new THREE.LatheGeometry(new THREE.SplineCurve(profilo.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(28), 28);
  giacca.scale(1.08, 1, 0.78);
  M.cappotto.side = THREE.DoubleSide;
  pezzo(giacca, M.cappotto, busto);
  for (const y of [0.05, 0.18, 0.31]) pezzo(new THREE.SphereGeometry(0.014, 10, 8), M.scarpe, busto, 0.045, y, 0.146);
  const sciarpa = new THREE.TorusGeometry(0.088, 0.045, 12, 24);
  sciarpa.rotateX(Math.PI / 2).scale(1.1, 1, 1);
  pezzo(sciarpa, M.sciarpa, busto, 0, 0.56, 0);
  const coda = pezzo(new THREE.BoxGeometry(0.09, 0.3, 0.03), M.sciarpa, busto, -0.07, 0.4, 0.15);
  coda.rotation.x = -0.08;

  // Testa
  const testa = snodo(busto, 0, 0.6);
  pezzo(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 14), M.pelle, testa, 0, 0.02);
  const viso = new THREE.SphereGeometry(0.125, 28, 22);
  viso.scale(0.92, 1.1, 0.98);
  pezzo(viso, M.pelle, testa, 0, 0.17, 0.005);
  const chioma = new THREE.SphereGeometry(0.137, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
  chioma.scale(0.97, 1.08, 1.02);
  const ch = pezzo(chioma, M.capelli, testa, 0, 0.185, -0.012);
  ch.rotation.x = -0.42;
  pezzo(new THREE.SphereGeometry(0.058, 18, 14), M.capelli, testa, 0, 0.3, -0.09);
  for (const s of [-1, 1]) {
    pezzo(new THREE.SphereGeometry(0.013, 10, 8), M.occhi, testa, s * 0.042, 0.175, 0.118);
    pezzo(new THREE.SphereGeometry(0.024, 10, 8), M.pelle, testa, s * 0.115, 0.165, 0);
  }
  pezzo(new THREE.SphereGeometry(0.017, 10, 8), M.pelle, testa, 0, 0.148, 0.128);

  const braccia = [-1, 1].map((s) => {
    const spalla = snodo(busto, s * 0.2, 0.43);
    spalla.rotation.z = s * 0.13;
    pezzo(capsula(0.056, 0.2), M.cappotto, spalla, 0, -0.13);
    const gomito = snodo(spalla, 0, -0.27);
    pezzo(capsula(0.048, 0.18), M.cappotto, gomito, 0, -0.1);
    pezzo(new THREE.SphereGeometry(0.046, 14, 10), M.pelle, gomito, 0, -0.245);
    return { spalla, gomito };
  });

  const gambe = [-1, 1].map((s) => {
    const anca = snodo(corpo, s * 0.088, 0.84);
    pezzo(capsula(0.077, 0.27), M.pantaloni, anca, 0, -0.18);
    const ginocchio = snodo(anca, 0, -0.39);
    pezzo(capsula(0.06, 0.26), M.pantaloni, ginocchio, 0, -0.17);
    const scarpa = capsula(0.053, 0.13);
    scarpa.rotateX(Math.PI / 2).scale(1, 0.85, 1);
    pezzo(scarpa, M.scarpe, ginocchio, 0, -0.395, 0.045);
    return { anca, ginocchio };
  });

  const ombra = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: alone(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
  );
  ombra.rotation.x = -Math.PI / 2;
  ombra.position.y = 0.012;
  ombra.renderOrder = 2;
  radice.add(ombra);

  let fase = 0, intensita = 0, tempo = 0;
  return {
    radice, corpo,
    anima(dt, velocita) {
      tempo += dt;
      const corsa = Math.min(1, Math.max(0, (velocita - 2.6) / 2));
      intensita += (Math.min(1, velocita / 1.6) - intensita) * Math.min(1, dt * 9);
      fase += dt * velocita * (3.3 - corsa * 0.9);
      const k = intensita, respiro = Math.sin(tempo * 1.7) * (1 - k);
      gambe.forEach((g, i) => {
        const f = fase + i * Math.PI;
        g.anca.rotation.x = -Math.sin(f) * (0.5 + corsa * 0.25) * k;
        g.ginocchio.rotation.x = Math.max(0, Math.cos(f)) * (0.75 + corsa * 0.6) * k + 0.04;
      });
      braccia.forEach((b, i) => {
        const f = fase + i * Math.PI;
        b.spalla.rotation.x = Math.sin(f) * (0.42 + corsa * 0.35) * k;
        b.gomito.rotation.x = -(0.16 + 0.2 * k + corsa * 0.9 * k);
      });
      corpo.position.y = Math.abs(Math.sin(fase)) * 0.028 * k - 0.008 * k;
      busto.rotation.x = 0.03 * k + corsa * 0.12;
      busto.rotation.y = Math.sin(fase) * 0.07 * k;
      busto.scale.y = 1 + respiro * 0.005;
      testa.rotation.y = -Math.sin(fase) * 0.06 * k + Math.sin(tempo * 0.45) * 0.22 * (1 - k);
      testa.rotation.x = -0.04 + respiro * 0.015;
    },
  };
}
