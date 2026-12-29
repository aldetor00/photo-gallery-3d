import * as THREE from 'three';
import published from 'virtual:photos';
import { SLOTS } from './layout.js';
import * as storage from './storage.js';
import * as tx from './textures.js';
import { CONFIG } from './config.js';
import { t as text } from './i18n.js';

const SAVED_SIDE = 2048;
const phone = matchMedia('(pointer: coarse)').matches;
const TEXTURE_SIDE = phone ? 1024 : 1600;

export function titleFromFile(name) {
  const t = name.replace(/\.[^.]+$/, '').replace(/^\d{1,3}[\s._-]+(?=\p{L})/u, '').replace(/[_-]+/g, ' ').trim();
  const automatic = /^(img|dsc|dscn|pxl|image|photo|foto|screenshot|schermata|whatsapp|dji|mvimg)?[\s\d.()]*$/i.test(t)
    || /^(whatsapp|screenshot|schermata|pxl|img|dsc)/i.test(t);
  return automatic ? '' : t[0].toUpperCase() + t.slice(1);
}

async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

function shrink(img, side) {
  const k = Math.min(1, side / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * k));
  c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const shared = {};
function materials() {
  if (shared.gold) return shared;
  shared.gold = new THREE.MeshStandardMaterial({ color: '#c79a4a', metalness: 0.92, roughness: 0.34, envMapIntensity: 1.25 });
  shared.empty = new THREE.MeshBasicMaterial({ map: tx.emptyCanvas(text.addPhoto), toneMapped: false, color: '#f0f0f0' });
  shared.shadow = new THREE.MeshBasicMaterial({ map: tx.frameShadow(), transparent: true, depthWrite: false, opacity: 0.6 });
  shared.light = new THREE.MeshBasicMaterial({ map: tx.wallGlow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
  shared.plane = new THREE.PlaneGeometry(1, 1);
  return shared;
}

function createFrame(l, a) {
  const b = 0.13;
  const rect = (C, x, y) => {
    const s = new C();
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    return s;
  };
  const band = (inner, outer, depth, bevel) => {
    const f = rect(THREE.Shape, l / 2 + outer - bevel, a / 2 + outer - bevel);
    f.holes.push(rect(THREE.Path, l / 2 + inner + bevel, a / 2 + inner + bevel));
    return new THREE.ExtrudeGeometry(f, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4 });
  };
  return [band(0.03, b, 0.035, 0.022), band(-0.012, 0.045, 0.012, 0.012)];
}

export class Paintings {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.entries = SLOTS.map((slot) => ({ slot, photo: null, group: null, picture: null }));
    this.queue = Promise.resolve();
  }

  get hung() { return this.entries.filter((v) => v.photo); }
  get free() { return this.entries.filter((v) => !v.photo); }
  get clickable() { return this.entries.filter((v) => v.picture && v.group.visible).flatMap((v) => [v.picture, ...v.frames]); }

  async load() {
    this.entries.forEach((v) => this.#hang(v));
    let local = [];
    // In read-only mode show only the published photos, as visitors will see them.
    if (CONFIG.allowEditing) {
      try { local = await storage.readAll(); } catch (e) { console.warn('Storage unavailable', e); }
    }
    const jobs = [];
    for (const f of local) {
      const v = this.entries.find((x) => x.slot.id === f.slot);
      if (v) { v.photo = { ...f, url: URL.createObjectURL(new Blob([f.data], { type: 'image/jpeg' })) }; jobs.push(v); }
    }
    for (const { name, file } of published) {
      const v = this.free[0];
      if (!v) break;
      v.photo = { title: titleFromFile(name), url: `./${file}`, published: true };
      jobs.push(v);
    }
    // One at a time, to avoid filling up the memory of phones.
    for (const v of jobs) {
      try { await this.#show(v); } catch { if (v.photo?.published) { v.photo = null; this.#hang(v); } }
    }
  }

  // Adds a file to a given slot, or to the first free one.
  add(file, entry) {
    const job = this.queue.then(() => this.#add(file, entry));
    this.queue = job.catch(() => {});
    return job;
  }

  async #add(file, entry) {
    const v = entry ?? this.free[0];
    if (!v) throw new Error('full');
    const url = URL.createObjectURL(file);
    let blob;
    try {
      const img = await loadImage(url);
      blob = await new Promise((ok) => shrink(img, SAVED_SIDE).toBlob(ok, 'image/jpeg', 0.9));
    } catch { throw new Error('format'); } finally { URL.revokeObjectURL(url); }
    if (!blob) throw new Error('format');
    const data = await blob.arrayBuffer();
    const record = { slot: v.slot.id, title: titleFromFile(file.name), data };
    let saved = true;
    try { await storage.save(record); } catch (e) { saved = false; console.warn(e); }
    v.photo = { ...record, url: URL.createObjectURL(blob) };
    await this.#show(v);
    return { entry: v, saved };
  }

  async rename(v, title) {
    if (!v.photo || v.photo.published || v.photo.title === title) return;
    v.photo.title = title;
    this.#hang(v, v.picture.material.map);
    await storage.save({ slot: v.slot.id, title, data: v.photo.data });
  }

  async takeDown(v) {
    const photo = v.photo;
    v.photo = null;
    this.#hang(v);
    await storage.remove(v.slot.id);
    return photo;
  }

  async putBack(v, photo) {
    v.photo = photo;
    await this.#show(v);
    await storage.save({ slot: v.slot.id, title: photo.title, data: photo.data });
  }

  async #show(v) {
    const photo = v.photo;
    const c = shrink(await loadImage(photo.url), TEXTURE_SIDE);
    if (v.photo !== photo) return; // changed in the meantime
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.userData = { w: c.width, h: c.height };
    // Once on the graphics card the copy in memory is no longer needed:
    // freeing it right away keeps phones from closing the page.
    this.renderer.initTexture(t);
    c.width = c.height = 1;
    this.#hang(v, t);
  }

  #hang(v, texture) {
    const m = materials();
    if (v.group) {
      this.scene.remove(v.group);
      v.group.traverse((o) => {
        if (o.geometry && o.geometry !== m.plane) o.geometry.dispose();
        if (o.userData.owned) {
          if (o.material.map !== texture) o.material.map?.dispose();
          o.material.dispose();
        }
      });
    }
    const { slot } = v;
    const ratio = texture ? texture.userData.w / texture.userData.h : 0.8;
    let l = slot.maxW, a = l / ratio;
    const maxHeight = texture ? slot.maxH : 1.5;
    if (a > maxHeight) { a = maxHeight; l = a * ratio; }

    v.frames = [];
    const g = new THREE.Group();
    g.position.set(...slot.pos);
    g.rotation.y = slot.rot;
    const slab = (mat, x, y, z, w, h) => {
      const o = new THREE.Mesh(m.plane, mat);
      o.position.set(x, y, z);
      o.scale.set(w, h, 1);
      g.add(o);
      return o;
    };
    slab(m.light, 0, 0.2, 0.008, l + 1.5, a + 1.7).renderOrder = 2;
    // in the shadow texture the solid rectangle covers 69% of the side
    slab(m.shadow, 0.03, -0.09, 0.012, (l + 0.26) / 0.69, (a + 0.26) / 0.69).renderOrder = 3;
    for (const geo of createFrame(l, a)) {
      const o = new THREE.Mesh(geo, m.gold);
      o.position.z = 0.022;
      o.userData.entry = v;
      v.frames.push(o);
      g.add(o);
    }
    let mat = m.empty;
    if (texture) mat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    v.picture = slab(mat, 0, 0, 0.03, l, a);
    v.picture.userData = { entry: v, owned: !!texture };
    if (texture) {
      const name = slab(new THREE.MeshBasicMaterial({ map: tx.nameplate(v.photo.title || text.untitled), toneMapped: false, color: '#dedede' }),
        0, -a / 2 - 0.3, 0.018, 0.64, 0.12);
      name.userData.owned = true;
    }
    g.visible = !!texture || CONFIG.allowEditing;
    g.updateMatrixWorld(true);
    v.group = g;
    v.normal = new THREE.Vector3(Math.sin(slot.rot), 0, Math.cos(slot.rot));
    this.scene.add(g);
  }

  // The painting in front of the avatar, if close enough.
  nearby(pos) {
    let chosen = null, nearest = 2.9;
    for (const v of this.entries) {
      if (!v.group?.visible) continue;
      const dx = pos.x - v.slot.pos[0], dz = pos.z - v.slot.pos[2];
      if (dx * v.normal.x + dz * v.normal.z <= 0) continue; // behind the wall
      const d = Math.hypot(dx, dz);
      if (d < nearest) { nearest = d; chosen = v; }
    }
    return chosen;
  }

  roomName(v) { return text.rooms[v.slot.room]; }
}
