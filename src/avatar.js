import * as THREE from 'three';
import { CONFIG } from './config.js';
import { halo } from './textures.js';

// A visitor built from simple shapes and animated in code:
// no external model to download.
export function createAvatar() {
  const c = CONFIG.avatar;
  const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const M = {
    coat: mat(c.coat), scarf: mat(c.scarf), trousers: mat(c.trousers),
    shoes: mat(c.shoes, 0.45), skin: mat(c.skin, 0.6), hair: mat(c.hair, 0.7), eyes: mat('#1c1512', 0.3),
  };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const part = (geo, m, parent, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };
  const joint = (parent, x, y, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 16);

  // Torso: flared coat
  const torso = joint(body, 0, 0.86);
  const profile = [[0.215, -0.24], [0.21, -0.1], [0.178, 0.1], [0.19, 0.3], [0.195, 0.42], [0.15, 0.52], [0.07, 0.57], [0, 0.575]];
  const jacket = new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(28), 28);
  jacket.scale(1.08, 1, 0.78);
  M.coat.side = THREE.DoubleSide;
  part(jacket, M.coat, torso);
  for (const y of [0.05, 0.18, 0.31]) part(new THREE.SphereGeometry(0.014, 10, 8), M.shoes, torso, 0.045, y, 0.146);
  const scarf = new THREE.TorusGeometry(0.088, 0.045, 12, 24);
  scarf.rotateX(Math.PI / 2).scale(1.1, 1, 1);
  part(scarf, M.scarf, torso, 0, 0.56, 0);
  const scarfEnd = part(new THREE.BoxGeometry(0.09, 0.3, 0.03), M.scarf, torso, -0.07, 0.4, 0.15);
  scarfEnd.rotation.x = -0.08;

  // Head
  const head = joint(torso, 0, 0.6);
  part(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 14), M.skin, head, 0, 0.02);
  const face = new THREE.SphereGeometry(0.125, 28, 22);
  face.scale(0.92, 1.1, 0.98);
  part(face, M.skin, head, 0, 0.17, 0.005);
  const hairCap = new THREE.SphereGeometry(0.137, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hairCap.scale(0.97, 1.08, 1.02);
  const ch = part(hairCap, M.hair, head, 0, 0.185, -0.012);
  ch.rotation.x = -0.42;
  part(new THREE.SphereGeometry(0.058, 18, 14), M.hair, head, 0, 0.3, -0.09);
  for (const s of [-1, 1]) {
    part(new THREE.SphereGeometry(0.013, 10, 8), M.eyes, head, s * 0.042, 0.175, 0.118);
    part(new THREE.SphereGeometry(0.024, 10, 8), M.skin, head, s * 0.115, 0.165, 0);
  }
  part(new THREE.SphereGeometry(0.017, 10, 8), M.skin, head, 0, 0.148, 0.128);

  const arms = [-1, 1].map((s) => {
    const shoulder = joint(torso, s * 0.2, 0.43);
    shoulder.rotation.z = s * 0.13;
    part(capsule(0.056, 0.2), M.coat, shoulder, 0, -0.13);
    const elbow = joint(shoulder, 0, -0.27);
    part(capsule(0.048, 0.18), M.coat, elbow, 0, -0.1);
    part(new THREE.SphereGeometry(0.046, 14, 10), M.skin, elbow, 0, -0.245);
    return { shoulder, elbow };
  });

  const legs = [-1, 1].map((s) => {
    const hip = joint(body, s * 0.088, 0.84);
    part(capsule(0.077, 0.27), M.trousers, hip, 0, -0.18);
    const knee = joint(hip, 0, -0.39);
    part(capsule(0.06, 0.26), M.trousers, knee, 0, -0.17);
    const shoe = capsule(0.053, 0.13);
    shoe.rotateX(Math.PI / 2).scale(1, 0.85, 1);
    part(shoe, M.shoes, knee, 0, -0.395, 0.045);
    return { hip, knee };
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: halo(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.renderOrder = 2;
  root.add(shadow);

  let phase = 0, intensity = 0, elapsed = 0;
  return {
    root, body,
    animate(dt, speed) {
      elapsed += dt;
      const running = Math.min(1, Math.max(0, (speed - 2.6) / 2));
      intensity += (Math.min(1, speed / 1.6) - intensity) * Math.min(1, dt * 9);
      phase += dt * speed * (3.3 - running * 0.9);
      const k = intensity, breath = Math.sin(elapsed * 1.7) * (1 - k);
      legs.forEach((g, i) => {
        const f = phase + i * Math.PI;
        g.hip.rotation.x = -Math.sin(f) * (0.5 + running * 0.25) * k;
        g.knee.rotation.x = Math.max(0, Math.cos(f)) * (0.75 + running * 0.6) * k + 0.04;
      });
      arms.forEach((b, i) => {
        const f = phase + i * Math.PI;
        b.shoulder.rotation.x = Math.sin(f) * (0.42 + running * 0.35) * k;
        b.elbow.rotation.x = -(0.16 + 0.2 * k + running * 0.9 * k);
      });
      body.position.y = Math.abs(Math.sin(phase)) * 0.028 * k - 0.008 * k;
      torso.rotation.x = 0.03 * k + running * 0.12;
      torso.rotation.y = Math.sin(phase) * 0.07 * k;
      torso.scale.y = 1 + breath * 0.005;
      head.rotation.y = -Math.sin(phase) * 0.06 * k + Math.sin(elapsed * 0.45) * 0.22 * (1 - k);
      head.rotation.x = -0.04 + breath * 0.015;
    },
  };
}
