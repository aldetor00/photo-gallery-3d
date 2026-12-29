import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import '@fontsource/marcellus/400.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import './stile.css';
import { CONFIG } from './config.js';
import { H, risolviCollisioni, liberaPerCamera, salaIn } from './layout.js';
import { costruisciEdificio } from './edificio.js';
import { creaAvatar } from './avatar.js';
import { Quadri } from './quadri.js';
import { Comandi } from './comandi.js';
import { chiediPersistenza } from './archivio.js';

const $ = (s) => document.querySelector(s);
const tocco = matchMedia('(pointer: coarse)').matches;
const pocoMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('tocco', tocco);
document.title = CONFIG.nome;
$('h1').textContent = CONFIG.nome;

const tela = $('#scena');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('#senza3d').hidden = false;
  $('#ingresso').hidden = true;
  throw e;
}

// I caratteri servono già pronti: finiscono disegnati dentro le texture.
await Promise.allSettled([document.fonts.load('40px Marcellus'), document.fonts.load('27px "Alegreya Sans"')]);

renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Se il telefono si riprende la scheda grafica mentre la pagina è in secondo piano,
// si riparte da capo: le foto sono salvate.
tela.addEventListener('webglcontextlost', (e) => e.preventDefault());
tela.addEventListener('webglcontextrestored', () => location.reload());
let densita = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(densita);

const scena = new THREE.Scene();
scena.background = new THREE.Color('#1d1a16');
const pmrem = new THREE.PMREMGenerator(renderer);
scena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scena.environmentIntensity = 0.35;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 80);
const { occlusori } = costruisciEdificio(scena);

// Un'unica luce con ombre, che segue l'avatar.
const sole = new THREE.DirectionalLight('#ffffff', 0.9);
sole.castShadow = true;
sole.shadow.mapSize.set(1024, 1024);
Object.assign(sole.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
sole.shadow.radius = 4;
sole.shadow.normalBias = 0.02;
scena.add(sole, sole.target);

const avatar = creaAvatar();
avatar.radice.position.set(0, 0, 6.2);
avatar.radice.rotation.y = Math.PI;
scena.add(avatar.radice);

const quadri = new Quadri(scena, renderer);
const comandi = new Comandi(tela, $('#leva'));
const pronte = quadri.carica().then(aggiornaConteggio);

/* ---------- Interfaccia ---------- */
const file = $('#file'), visore = $('#visore'), avviso = $('#avviso'), vicino = $('#vicino');
let destinazione = null, aperta = null, dentro = false, timerAvviso;

if (!CONFIG.permettiModifiche) document.querySelectorAll('.modifica').forEach((e) => e.remove());

function avvisa(testo, azione) {
  clearTimeout(timerAvviso);
  avviso.replaceChildren(document.createTextNode(testo));
  if (azione) {
    const b = document.createElement('button');
    b.textContent = azione.etichetta;
    b.onclick = () => { avviso.hidden = true; azione.fai(); };
    avviso.append(b);
  }
  avviso.hidden = false;
  if (!azione?.resta) timerAvviso = setTimeout(() => { avviso.hidden = true; }, azione ? 8000 : 5000);
}

function aggiornaConteggio() {
  const n = quadri.appese.length;
  $('#conteggio').textContent = n === 0 ? 'Nessuna foto appesa' : n === 1 ? '1 foto appesa' : `${n} foto appese`;
}

function scegliFoto(voce = null) {
  if (!CONFIG.permettiModifiche) return;
  destinazione = voce;
  file.multiple = !voce;
  file.value = '';
  file.click();
}

async function aggiungiFile(lista, voce) {
  const immagini = [...lista].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!immagini.length) return avvisa('Questi file non sono immagini. Scegli foto JPG, PNG o WebP.');
  chiediPersistenza();
  let fatte = 0, illeggibili = 0, nonSalvate = 0, avanzate = 0;
  for (const [i, f] of immagini.entries()) {
    if (immagini.length > 1) avvisa(`Appendo la foto ${i + 1} di ${immagini.length}…`);
    try {
      const r = await quadri.aggiungi(f, voce);
      fatte++;
      if (!r.salvata) nonSalvate++;
    } catch (e) {
      if (e.message === 'pieno') { avanzate = immagini.length - i; break; }
      console.warn(e);
      illeggibili++;
    }
  }
  aggiornaConteggio();
  const frasi = [];
  if (fatte) frasi.push(fatte === 1 ? 'Foto appesa.' : `${fatte} foto appese.`);
  if (illeggibili) frasi.push(`${illeggibili === 1 ? 'Una foto non si apre' : `${illeggibili} foto non si aprono`} in questo browser: convertile in JPG e riprova.`);
  if (avanzate) frasi.push(`Le pareti sono piene: ${avanzate} foto non hanno trovato posto. Togline qualcuna e riprova.`);
  if (nonSalvate) frasi.push('Lo spazio del browser è finito o bloccato: ricaricando la pagina le ultime foto spariranno.');
  avvisa(frasi.join(' '));
}

file.addEventListener('change', async () => {
  const voce = destinazione;
  if (!file.files.length) return;
  await aggiungiFile(file.files, voce);
  if (voce && aperta === voce && visore.open) apri(voce);
});

addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  if (CONFIG.permettiModifiche && e.dataTransfer.files.length) aggiungiFile(e.dataTransfer.files);
});

function entra() {
  if (dentro) return;
  dentro = true;
  document.body.classList.add('dentro');
  comandi.attivi = true;
  comandi.yaw = 0;
  tela.focus({ preventScroll: true });
}
$('#entra').onclick = entra;

function apri(v) {
  if (!v?.foto) return scegliFoto(v);
  aperta = v;
  comandi.ferma();
  const nome = v.foto.titolo || 'Senza titolo';
  $('#immagine').src = v.foto.url;
  $('#immagine').alt = nome;
  const campo = $('#titolo');
  const fisso = $('#titoloFisso');
  const modificabile = CONFIG.permettiModifiche && !v.foto.pubblicata;
  fisso.textContent = nome;
  fisso.hidden = modificabile;
  if (campo) campo.value = v.foto.titolo;
  document.querySelectorAll('#visore .modifica').forEach((e) => { e.hidden = !modificabile; });
  $('#sala').textContent = quadri.nomeSala(v);
  const una = quadri.appese.length < 2;
  $('#precedente').hidden = $('#successiva').hidden = una;
  if (!visore.open) visore.showModal();
}
function salvaTitolo() {
  const campo = $('#titolo');
  if (!campo || !aperta?.foto || aperta.foto.pubblicata) return;
  quadri.rinomina(aperta, campo.value.trim()).catch(() => avvisa('Il titolo non è stato salvato: lo spazio del browser è finito o bloccato.'));
}
function scorri(passo) {
  salvaTitolo();
  const l = quadri.appese, i = l.indexOf(aperta);
  apri(l[(i + passo + l.length) % l.length]);
}
$('#precedente').onclick = () => scorri(-1);
$('#successiva').onclick = () => scorri(1);
$('#chiudi').onclick = () => visore.close();
visore.addEventListener('close', () => { salvaTitolo(); aperta = null; $('#immagine').removeAttribute('src'); tela.focus({ preventScroll: true }); });
visore.addEventListener('click', (e) => { if (e.target === visore) visore.close(); });
visore.addEventListener('keydown', (e) => {
  if (e.target.id === 'titolo') { if (e.key === 'Enter') { e.preventDefault(); visore.close(); } return; }
  if (e.key === 'ArrowLeft') scorri(-1);
  if (e.key === 'ArrowRight') scorri(1);
});
if (CONFIG.permettiModifiche) {
  $('#aggiungi').onclick = () => scegliFoto();
  $('#sostituisci').onclick = () => { salvaTitolo(); scegliFoto(aperta); };
  $('#togli').onclick = async () => {
    const v = aperta;
    salvaTitolo();
    aperta = null;
    visore.close();
    const foto = await quadri.togli(v);
    aggiornaConteggio();
    avvisa('Foto tolta dalla parete.', {
      etichetta: 'Rimettila',
      fai: async () => { if (!v.foto) { await quadri.rimetti(v, foto); aggiornaConteggio(); } },
    });
  };
}

let davanti = null;
vicino.onclick = () => apri(davanti);
addEventListener('keydown', (e) => {
  if (visore.open || !dentro || e.target.closest?.('button')) return;
  if ((e.code === 'KeyE' || e.key === 'Enter') && davanti) { e.preventDefault(); apri(davanti); }
});

const raggio = new THREE.Raycaster();
function voceSotto(e) {
  const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  raggio.setFromCamera(p, camera);
  const [q] = raggio.intersectObjects(quadri.cliccabili, false);
  if (!q) return null;
  raggio.far = q.distance - 0.1;
  const coperto = raggio.intersectObjects(occlusori, false).length > 0;
  raggio.far = Infinity;
  return coperto ? null : q.object.userData.voce;
}
tela.addEventListener('click', (e) => {
  if (!dentro || comandi.trascinato) return;
  const v = voceSotto(e);
  if (v) apri(v);
});
if (!tocco) {
  tela.addEventListener('pointermove', (e) => {
    if (dentro && !e.buttons) tela.style.cursor = voceSotto(e) ? 'pointer' : '';
  });
}

/* ---------- Ciclo ---------- */
function ridimensiona() {
  const l = innerWidth, a = innerHeight;
  camera.aspect = l / a;
  // In verticale serve più campo visivo per vedere i quadri ai lati.
  camera.fov = l < a ? 74 : 58;
  camera.updateProjectionMatrix();
  renderer.setSize(l, a, false);
}
addEventListener('resize', ridimensiona);
ridimensiona();

const pos = avatar.radice.position;
const vel = new THREE.Vector3();
const mira = new THREE.Vector3(), dir = new THREE.Vector3(), prova = new THREE.Vector3();
let distCamera = 3.4, salaAttuale = null, yawMorbido = 0, pitchMorbido = 0.12;

function aggiornaMovimento(dt) {
  const m = comandi.movimento();
  const n = Math.hypot(m.x, m.y);
  const v = m.corsa ? 5 : 2.9;
  const s = Math.sin(comandi.yaw), c = Math.cos(comandi.yaw);
  const tx = (-s * m.y + c * m.x) * v, tz = (-c * m.y - s * m.x) * v;
  const k = 1 - Math.exp(-dt * (n ? 9 : 13));
  vel.x += (tx - vel.x) * k;
  vel.z += (tz - vel.z) * k;
  const px = pos.x, pz = pos.z;
  // Passi piccoli: anche con pochi fotogrammi non si attraversano i muri.
  const passi = Math.max(1, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / 0.12));
  for (let i = 0; i < passi; i++) {
    pos.x += (vel.x * dt) / passi;
    pos.z += (vel.z * dt) / passi;
    risolviCollisioni(pos, 0.32);
  }
  const reale = Math.hypot(pos.x - px, pos.z - pz) / dt;
  if (n > 0.05) {
    const angolo = Math.atan2(tx, tz);
    let d = angolo - avatar.radice.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    avatar.radice.rotation.y += d * (1 - Math.exp(-dt * 11));
    // La telecamera accompagna le curve, se non la stai già girando tu.
    if (performance.now() - comandi.ultimoTrascinamento > 700) comandi.yaw -= m.x * 1.15 * dt;
  }
  avatar.anima(dt, reale);
}

function aggiornaCamera(dt, t) {
  const segui = 1 - Math.exp(-dt * 16);
  yawMorbido += (comandi.yaw - yawMorbido) * segui;
  pitchMorbido += (comandi.pitch - pitchMorbido) * segui;
  let yaw = yawMorbido, pitch = pitchMorbido, voluta = comandi.distanza;
  if (!dentro) {
    yaw = pocoMovimento ? 0 : Math.sin(t * 0.22) * 0.13;
    pitch = -0.04; voluta = 3.2;
  }
  mira.set(pos.x, 1.62, pos.z);
  dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  let libera = 0.25;
  for (let d = 0.25; d <= voluta; d += 0.07) {
    prova.copy(mira).addScaledVector(dir, d);
    if (prova.y > H - 0.5 || prova.y < 0.25 || !liberaPerCamera(prova.x, prova.y, prova.z)) break;
    libera = d;
  }
  // Si avvicina subito agli ostacoli, si allontana con calma.
  distCamera = libera < distCamera ? libera : distCamera + (libera - distCamera) * (1 - Math.exp(-dt * 5));
  camera.position.copy(mira).addScaledVector(dir, distCamera);
  camera.rotation.set(-pitch, yaw, 0, 'YXZ');
  avatar.corpo.visible = distCamera > 0.75;
}

function aggiornaInterfaccia() {
  const s = salaIn(pos.x, pos.z);
  if (s && s !== salaAttuale) { salaAttuale = s; $('#nomeSala').textContent = s.nome; }
  const v = dentro && !visore.open ? quadri.vicino(pos) : null;
  if (v !== davanti || (v && vicino.dataset.t !== (v.foto?.titolo ?? '+'))) {
    davanti = v;
    vicino.hidden = !v;
    if (v) {
      vicino.dataset.t = v.foto?.titolo ?? '+';
      vicino.textContent = v.foto ? `Guarda ${v.foto.titolo ? `“${v.foto.titolo}”` : 'la foto'}` : 'Aggiungi qui una foto';
    }
  }
}

// Se il dispositivo fatica a lungo si riduce la risoluzione, e si riprova ad
// alzarla un paio di volte quando torna fluido.
const densitaMax = densita, densitaMin = Math.min(1, densita);
let fotogrammi = 0, inizio = performance.now(), lente = 0, fluide = 0, recuperi = 2;
function regolaQualita(ora) {
  fotogrammi++;
  if (ora - inizio < 2000) return;
  const fps = (fotogrammi * 1000) / (ora - inizio);
  fotogrammi = 0; inizio = ora;
  lente = fps < 38 ? lente + 1 : 0;
  fluide = fps > 54 ? fluide + 1 : 0;
  let nuova = densita;
  if (lente >= 2) { nuova = Math.max(densitaMin, densita * 0.8); lente = 0; }
  else if (fluide >= 5 && densita < densitaMax && recuperi > 0) { nuova = Math.min(densitaMax, densita * 1.25); fluide = 0; recuperi--; }
  if (nuova !== densita) { densita = nuova; renderer.setPixelRatio(densita); ridimensiona(); }
}
document.addEventListener('visibilitychange', () => { fotogrammi = 0; inizio = performance.now(); });

let prima = performance.now();
function passo(dt, ora) {
  aggiornaMovimento(dt);
  aggiornaCamera(dt, ora / 1000);
  aggiornaInterfaccia();
  sole.position.set(pos.x + 1.6, 7, pos.z + 1.2);
  sole.target.position.copy(pos);
}
renderer.setAnimationLoop((ora) => {
  const dt = Math.min(0.06, Math.max(0.001, (ora - prima) / 1000));
  prima = ora;
  passo(dt, ora);
  // Con una foto a tutto schermo la scena dietro può riposare.
  if (!visore.open) renderer.render(scena, camera);
  regolaQualita(ora);
});

document.body.classList.add('pronta');
if (import.meta.env.DEV) window.galleria = { quadri, comandi, pos, camera, renderer, scena, entra, apri, passo, pronte };
