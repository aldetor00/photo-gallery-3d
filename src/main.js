import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import '@fontsource/marcellus/400.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import './style.css';
import { CONFIG } from './config.js';
import { t } from './i18n.js';
import { H, resolveCollisions, isClearForCamera, roomAt } from './layout.js';
import { createBuilding } from './building.js';
import { createAvatar } from './avatar.js';
import { Paintings } from './paintings.js';
import { Controls } from './controls.js';
import { requestPersistence } from './storage.js';

const $ = (s) => document.querySelector(s);
const touch = matchMedia('(pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('touch', touch);
document.title = CONFIG.name;
$('h1').textContent = CONFIG.name;
document.documentElement.lang = CONFIG.language;
document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t[e.dataset.t]; });
$('#title').placeholder = t.untitled;
$('#scene').setAttribute('aria-label', t.sceneLabel);
$('#viewer').setAttribute('aria-label', t.viewerLabel);

const canvas = $('#scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('#no3d').hidden = false;
  $('#entrance').hidden = true;
  throw e;
}

// Fonts must be ready up front: they get drawn into the textures.
await Promise.allSettled([document.fonts.load('40px Marcellus'), document.fonts.load('27px "Alegreya Sans"')]);

renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// If the phone takes the graphics context back while the page is in the
// background, start over: the photos are saved.
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => location.reload());
let density = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(density);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1d1a16');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 80);
const { occluders } = createBuilding(scene);

// A single shadow-casting light that follows the avatar.
const sun = new THREE.DirectionalLight('#ffffff', 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
sun.shadow.radius = 4;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const avatar = createAvatar();
avatar.root.position.set(0, 0, 6.2);
avatar.root.rotation.y = Math.PI;
scene.add(avatar.root);

const paintings = new Paintings(scene, renderer);
const controls = new Controls(canvas, $('#stick'));
const ready = paintings.load().then(updateCount);

/* ---------- Interface ---------- */
const file = $('#file-input'), viewer = $('#viewer'), notice = $('#notice'), nearby = $('#nearby');
let target = null, current = null, inside = false, noticeTimer;

if (!CONFIG.allowEditing) document.querySelectorAll('.edit').forEach((e) => e.remove());

function notify(text, action) {
  clearTimeout(noticeTimer);
  notice.replaceChildren(document.createTextNode(text));
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => { notice.hidden = true; action.run(); };
    notice.append(b);
  }
  notice.hidden = false;
  if (!action?.keep) noticeTimer = setTimeout(() => { notice.hidden = true; }, action ? 8000 : 5000);
}

function updateCount() {
  const n = paintings.hung.length;
  $('#count').textContent = t.count(n);
}

function pickPhotos(entry = null) {
  if (!CONFIG.allowEditing) return;
  target = entry;
  file.multiple = !entry;
  file.value = '';
  file.click();
}

async function addFiles(list, entry) {
  const images = [...list].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!images.length) return notify(t.notImages);
  requestPersistence();
  let done = 0, unreadable = 0, notSaved = 0, leftOver = 0;
  for (const [i, f] of images.entries()) {
    if (images.length > 1) notify(t.hanging(i + 1, images.length));
    try {
      const r = await paintings.add(f, entry);
      done++;
      if (!r.saved) notSaved++;
    } catch (e) {
      if (e.message === 'full') { leftOver = images.length - i; break; }
      console.warn(e);
      unreadable++;
    }
  }
  updateCount();
  const sentences = [];
  if (done) sentences.push(t.hung(done));
  if (unreadable) sentences.push(t.unreadable(unreadable));
  if (leftOver) sentences.push(t.full(leftOver));
  if (notSaved) sentences.push(t.notSaved);
  notify(sentences.join(' '));
}

file.addEventListener('change', async () => {
  const entry = target;
  if (!file.files.length) return;
  await addFiles(file.files, entry);
  if (entry && current === entry && viewer.open) openViewer(entry);
});

addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  if (CONFIG.allowEditing && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
});

function enter() {
  if (inside) return;
  inside = true;
  document.body.classList.add('inside');
  controls.active = true;
  controls.yaw = 0;
  canvas.focus({ preventScroll: true });
}
$('#enter').onclick = enter;

function openViewer(v) {
  if (!v?.photo) return pickPhotos(v);
  current = v;
  controls.stop();
  const name = v.photo.title || t.untitled;
  $('#picture').src = v.photo.url;
  $('#picture').alt = name;
  const field = $('#title');
  const fixed = $('#fixed-title');
  const editable = CONFIG.allowEditing && !v.photo.published;
  fixed.textContent = name;
  fixed.hidden = editable;
  if (field) field.value = v.photo.title;
  document.querySelectorAll('#viewer .edit').forEach((e) => { e.hidden = !editable; });
  $('#viewer-room').textContent = paintings.roomName(v);
  const single = paintings.hung.length < 2;
  $('#previous').hidden = $('#next').hidden = single;
  if (!viewer.open) viewer.showModal();
}
function saveTitle() {
  const field = $('#title');
  if (!field || !current?.photo || current.photo.published) return;
  paintings.rename(current, field.value.trim()).catch(() => notify(t.titleNotSaved));
}
function browse(step) {
  saveTitle();
  const l = paintings.hung, i = l.indexOf(current);
  openViewer(l[(i + step + l.length) % l.length]);
}
$('#previous').onclick = () => browse(-1);
$('#next').onclick = () => browse(1);
$('#close').onclick = () => viewer.close();
viewer.addEventListener('close', () => { saveTitle(); current = null; $('#picture').removeAttribute('src'); canvas.focus({ preventScroll: true }); });
viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('keydown', (e) => {
  if (e.target.id === 'title') { if (e.key === 'Enter') { e.preventDefault(); viewer.close(); } return; }
  if (e.key === 'ArrowLeft') browse(-1);
  if (e.key === 'ArrowRight') browse(1);
});
if (CONFIG.allowEditing) {
  $('#add-photos').onclick = () => pickPhotos();
  $('#replace').onclick = () => { saveTitle(); pickPhotos(current); };
  $('#take-down').onclick = async () => {
    const v = current;
    saveTitle();
    current = null;
    viewer.close();
    const photo = await paintings.takeDown(v);
    updateCount();
    notify(t.removed, {
      label: t.putBack,
      run: async () => { if (!v.photo) { await paintings.putBack(v, photo); updateCount(); } },
    });
  };
}

let facing = null;
nearby.onclick = () => openViewer(facing);
addEventListener('keydown', (e) => {
  if (viewer.open || !inside || e.target.closest?.('button')) return;
  if ((e.code === 'KeyE' || e.key === 'Enter') && facing) { e.preventDefault(); openViewer(facing); }
});

const raycaster = new THREE.Raycaster();
function entryUnder(e) {
  const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  raycaster.setFromCamera(p, camera);
  const [q] = raycaster.intersectObjects(paintings.clickable, false);
  if (!q) return null;
  raycaster.far = q.distance - 0.1;
  const covered = raycaster.intersectObjects(occluders, false).length > 0;
  raycaster.far = Infinity;
  return covered ? null : q.object.userData.entry;
}
canvas.addEventListener('click', (e) => {
  if (!inside || controls.dragged) return;
  const v = entryUnder(e);
  if (v) openViewer(v);
});
if (!touch) {
  canvas.addEventListener('pointermove', (e) => {
    if (inside && !e.buttons) canvas.style.cursor = entryUnder(e) ? 'pointer' : '';
  });
}

/* ---------- Loop ---------- */
function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  // Portrait screens need a wider view to see the paintings at the sides.
  camera.fov = w < h ? 74 : 58;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
addEventListener('resize', resize);
resize();

const pos = avatar.root.position;
const vel = new THREE.Vector3();
const aim = new THREE.Vector3(), dir = new THREE.Vector3(), probe = new THREE.Vector3();
let cameraDistance = 3.4, currentRoom = null, smoothYaw = 0, smoothPitch = 0.12;

function updateMovement(dt) {
  const m = controls.movement();
  const n = Math.hypot(m.x, m.y);
  const v = m.run ? 5 : 2.9;
  const s = Math.sin(controls.yaw), c = Math.cos(controls.yaw);
  const vx = (-s * m.y + c * m.x) * v, vz = (-c * m.y - s * m.x) * v;
  const k = 1 - Math.exp(-dt * (n ? 9 : 13));
  vel.x += (vx - vel.x) * k;
  vel.z += (vz - vel.z) * k;
  const px = pos.x, pz = pos.z;
  // Small steps: walls can't be crossed even at low frame rates.
  const steps = Math.max(1, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / 0.12));
  for (let i = 0; i < steps; i++) {
    pos.x += (vel.x * dt) / steps;
    pos.z += (vel.z * dt) / steps;
    resolveCollisions(pos, 0.32);
  }
  const actual = Math.hypot(pos.x - px, pos.z - pz) / dt;
  if (n > 0.05) {
    const angle = Math.atan2(vx, vz);
    let d = angle - avatar.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    avatar.root.rotation.y += d * (1 - Math.exp(-dt * 11));
    // The camera follows turns, unless the visitor is already turning it.
    if (performance.now() - controls.lastDrag > 700) controls.yaw -= m.x * 1.15 * dt;
  }
  avatar.animate(dt, actual);
}

function updateCamera(dt, time) {
  const follow = 1 - Math.exp(-dt * 16);
  smoothYaw += (controls.yaw - smoothYaw) * follow;
  smoothPitch += (controls.pitch - smoothPitch) * follow;
  let yaw = smoothYaw, pitch = smoothPitch, wanted = controls.distance;
  if (!inside) {
    yaw = reducedMotion ? 0 : Math.sin(time * 0.22) * 0.13;
    pitch = -0.04; wanted = 3.2;
  }
  aim.set(pos.x, 1.62, pos.z);
  dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  let clear = 0.25;
  for (let d = 0.25; d <= wanted; d += 0.07) {
    probe.copy(aim).addScaledVector(dir, d);
    if (probe.y > H - 0.5 || probe.y < 0.25 || !isClearForCamera(probe.x, probe.y, probe.z)) break;
    clear = d;
  }
  // Moves in quickly near obstacles, moves out gently.
  cameraDistance = clear < cameraDistance ? clear : cameraDistance + (clear - cameraDistance) * (1 - Math.exp(-dt * 5));
  camera.position.copy(aim).addScaledVector(dir, cameraDistance);
  camera.rotation.set(-pitch, yaw, 0, 'YXZ');
  avatar.body.visible = cameraDistance > 0.75;
}

function updateInterface() {
  const s = roomAt(pos.x, pos.z);
  if (s && s !== currentRoom) { currentRoom = s; $('#room-name').textContent = t.rooms[s.id]; }
  const v = inside && !viewer.open ? paintings.nearby(pos) : null;
  if (v !== facing || (v && nearby.dataset.title !== (v.photo?.title ?? '+'))) {
    facing = v;
    nearby.hidden = !v;
    if (v) {
      nearby.dataset.title = v.photo?.title ?? '+';
      nearby.textContent = v.photo ? t.look(v.photo.title) : t.addHere;
    }
  }
}

// If the device struggles for a while, lower the resolution, then try to
// raise it again a couple of times once it runs smoothly.
const maxDensity = density, minDensity = Math.min(1, density);
let frames = 0, start = performance.now(), slow = 0, smooth = 0, recoveries = 2;
function tuneQuality(now) {
  frames++;
  if (now - start < 2000) return;
  const fps = (frames * 1000) / (now - start);
  frames = 0; start = now;
  slow = fps < 38 ? slow + 1 : 0;
  smooth = fps > 54 ? smooth + 1 : 0;
  let next = density;
  if (slow >= 2) { next = Math.max(minDensity, density * 0.8); slow = 0; }
  else if (smooth >= 5 && density < maxDensity && recoveries > 0) { next = Math.min(maxDensity, density * 1.25); smooth = 0; recoveries--; }
  if (next !== density) { density = next; renderer.setPixelRatio(density); resize(); }
}
document.addEventListener('visibilitychange', () => { frames = 0; start = performance.now(); });

let last = performance.now();
function advance(dt, now) {
  updateMovement(dt);
  updateCamera(dt, now / 1000);
  updateInterface();
  sun.position.set(pos.x + 1.6, 7, pos.z + 1.2);
  sun.target.position.copy(pos);
}
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.06, Math.max(0.001, (now - last) / 1000));
  last = now;
  advance(dt, now);
  // With a photo open full screen, the scene behind it can rest.
  if (!viewer.open) renderer.render(scene, camera);
  tuneQuality(now);
});

document.body.classList.add('ready');
if (import.meta.env.DEV) window.gallery = { paintings, controls, pos, camera, renderer, scene, enter, openViewer, advance, ready };
