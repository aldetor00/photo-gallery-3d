import * as THREE from 'three';
import elenco from 'virtual:foto';
import { POSTI, SALE } from './layout.js';
import * as archivio from './archivio.js';
import * as tx from './textures.js';
import { CONFIG } from './config.js';

const LATO_SALVATO = 2048;
const telefono = matchMedia('(pointer: coarse)').matches;
const LATO_TEXTURE = telefono ? 1024 : 1600;

export function titoloDaFile(nome) {
  const t = nome.replace(/\.[^.]+$/, '').replace(/^\d{1,3}[\s._-]+(?=\p{L})/u, '').replace(/[_-]+/g, ' ').trim();
  const automatico = /^(img|dsc|dscn|pxl|image|photo|foto|screenshot|schermata|whatsapp|dji|mvimg)?[\s\d.()a-f]*$/i.test(t)
    || /^(whatsapp|screenshot|schermata|pxl|img|dsc)/i.test(t);
  return automatico ? '' : t[0].toUpperCase() + t.slice(1);
}

async function caricaImmagine(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

function riduci(img, lato) {
  const k = Math.min(1, lato / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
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

const condivisi = {};
function materiali() {
  if (condivisi.oro) return condivisi;
  condivisi.oro = new THREE.MeshStandardMaterial({ color: '#c79a4a', metalness: 0.92, roughness: 0.34, envMapIntensity: 1.25 });
  condivisi.vuota = new THREE.MeshBasicMaterial({ map: tx.telaVuota(), toneMapped: false, color: '#f0f0f0' });
  condivisi.ombra = new THREE.MeshBasicMaterial({ map: tx.ombraCornice(), transparent: true, depthWrite: false, opacity: 0.6 });
  condivisi.luce = new THREE.MeshBasicMaterial({ map: tx.luceParete(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 });
  condivisi.piano = new THREE.PlaneGeometry(1, 1);
  return condivisi;
}

function cornice(l, a) {
  const b = 0.13;
  const rett = (C, x, y) => {
    const s = new C();
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    return s;
  };
  const fascia = (interno, esterno, spess, smusso) => {
    const f = rett(THREE.Shape, l / 2 + esterno - smusso, a / 2 + esterno - smusso);
    f.holes.push(rett(THREE.Path, l / 2 + interno + smusso, a / 2 + interno + smusso));
    return new THREE.ExtrudeGeometry(f, { depth: spess, bevelSize: smusso, bevelThickness: smusso, bevelSegments: 4 });
  };
  return [fascia(0.03, b, 0.035, 0.022), fascia(-0.012, 0.045, 0.012, 0.012)];
}

export class Quadri {
  constructor(scena, renderer) {
    this.scena = scena;
    this.renderer = renderer;
    this.voci = POSTI.map((posto) => ({ posto, foto: null, gruppo: null, tela: null }));
    this.coda = Promise.resolve();
  }

  get appese() { return this.voci.filter((v) => v.foto); }
  get libere() { return this.voci.filter((v) => !v.foto); }
  get cliccabili() { return this.voci.filter((v) => v.tela && v.gruppo.visible).flatMap((v) => [v.tela, ...v.cornici]); }

  async carica() {
    this.voci.forEach((v) => this.#appendi(v));
    let locali = [];
    // In sola lettura si vedono solo le foto pubblicate, come le vedrà chi visita.
    if (CONFIG.permettiModifiche) {
      try { locali = await archivio.leggiTutte(); } catch (e) { console.warn('Archivio non disponibile', e); }
    }
    const lavori = [];
    for (const f of locali) {
      const v = this.voci.find((x) => x.posto.id === f.posto);
      if (v) { v.foto = { ...f, url: URL.createObjectURL(new Blob([f.dati], { type: 'image/jpeg' })) }; lavori.push(v); }
    }
    for (const { nome, file } of elenco) {
      const v = this.libere[0];
      if (!v) break;
      v.foto = { titolo: titoloDaFile(nome), url: `./${file}`, pubblicata: true };
      lavori.push(v);
    }
    // Una alla volta, per non riempire la memoria dei telefoni.
    for (const v of lavori) {
      try { await this.#mostra(v); } catch { if (v.foto?.pubblicata) { v.foto = null; this.#appendi(v); } }
    }
  }

  // Aggiunge un file a un posto preciso o al primo libero.
  aggiungi(file, voce) {
    const lavoro = this.coda.then(() => this.#aggiungi(file, voce));
    this.coda = lavoro.catch(() => {});
    return lavoro;
  }

  async #aggiungi(file, voce) {
    const v = voce ?? this.libere[0];
    if (!v) throw new Error('pieno');
    const url = URL.createObjectURL(file);
    let blob;
    try {
      const img = await caricaImmagine(url);
      blob = await new Promise((ok) => riduci(img, LATO_SALVATO).toBlob(ok, 'image/jpeg', 0.9));
    } catch { throw new Error('formato'); } finally { URL.revokeObjectURL(url); }
    if (!blob) throw new Error('formato');
    const dati = await blob.arrayBuffer();
    const record = { posto: v.posto.id, titolo: titoloDaFile(file.name), dati };
    let salvata = true;
    try { await archivio.salva(record); } catch (e) { salvata = false; console.warn(e); }
    v.foto = { ...record, url: URL.createObjectURL(blob) };
    await this.#mostra(v);
    return { voce: v, salvata };
  }

  async rinomina(v, titolo) {
    if (!v.foto || v.foto.pubblicata || v.foto.titolo === titolo) return;
    v.foto.titolo = titolo;
    this.#appendi(v, v.tela.material.map);
    await archivio.salva({ posto: v.posto.id, titolo, dati: v.foto.dati });
  }

  async togli(v) {
    const foto = v.foto;
    v.foto = null;
    this.#appendi(v);
    await archivio.elimina(v.posto.id);
    return foto;
  }

  async rimetti(v, foto) {
    v.foto = foto;
    await this.#mostra(v);
    await archivio.salva({ posto: v.posto.id, titolo: foto.titolo, dati: foto.dati });
  }

  async #mostra(v) {
    const foto = v.foto;
    const c = riduci(await caricaImmagine(foto.url), LATO_TEXTURE);
    if (v.foto !== foto) return; // nel frattempo è cambiata
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.userData = { l: c.width, a: c.height };
    // Una volta sulla scheda grafica la copia in memoria non serve più:
    // liberarla subito evita che i telefoni chiudano la pagina.
    this.renderer.initTexture(t);
    c.width = c.height = 1;
    this.#appendi(v, t);
  }

  #appendi(v, texture) {
    const m = materiali();
    if (v.gruppo) {
      this.scena.remove(v.gruppo);
      v.gruppo.traverse((o) => {
        if (o.geometry && o.geometry !== m.piano) o.geometry.dispose();
        if (o.userData.proprio) {
          if (o.material.map !== texture) o.material.map?.dispose();
          o.material.dispose();
        }
      });
    }
    const { posto } = v;
    const prop = texture ? texture.userData.l / texture.userData.a : 0.8;
    let l = posto.maxL, a = l / prop;
    const altezza = texture ? posto.maxA : 1.5;
    if (a > altezza) { a = altezza; l = a * prop; }

    v.cornici = [];
    const g = new THREE.Group();
    g.position.set(...posto.pos);
    g.rotation.y = posto.rot;
    const lastra = (mat, x, y, z, w, h) => {
      const o = new THREE.Mesh(m.piano, mat);
      o.position.set(x, y, z);
      o.scale.set(w, h, 1);
      g.add(o);
      return o;
    };
    lastra(m.luce, 0, 0.2, 0.008, l + 1.5, a + 1.7).renderOrder = 2;
    // la texture dell'ombra ha il rettangolo pieno al 69% del lato
    lastra(m.ombra, 0.03, -0.09, 0.012, (l + 0.26) / 0.69, (a + 0.26) / 0.69).renderOrder = 3;
    for (const geo of cornice(l, a)) {
      const o = new THREE.Mesh(geo, m.oro);
      o.position.z = 0.022;
      o.userData.voce = v;
      v.cornici.push(o);
      g.add(o);
    }
    let mat = m.vuota;
    if (texture) mat = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    v.tela = lastra(mat, 0, 0, 0.03, l, a);
    v.tela.userData = { voce: v, proprio: !!texture };
    if (texture) {
      const nome = lastra(new THREE.MeshBasicMaterial({ map: tx.targhetta(v.foto.titolo || 'Senza titolo'), toneMapped: false, color: '#dedede' }),
        0, -a / 2 - 0.3, 0.018, 0.64, 0.12);
      nome.userData.proprio = true;
    }
    g.visible = !!texture || CONFIG.permettiModifiche;
    g.updateMatrixWorld(true);
    v.gruppo = g;
    v.normale = new THREE.Vector3(Math.sin(posto.rot), 0, Math.cos(posto.rot));
    this.scena.add(g);
  }

  // Il quadro che l'avatar ha davanti, se è abbastanza vicino.
  vicino(pos) {
    let scelto = null, minimo = 2.9;
    for (const v of this.voci) {
      if (!v.gruppo?.visible) continue;
      const dx = pos.x - v.posto.pos[0], dz = pos.z - v.posto.pos[2];
      if (dx * v.normale.x + dz * v.normale.z <= 0) continue; // dietro il muro
      const d = Math.hypot(dx, dz);
      if (d < minimo) { minimo = d; scelto = v; }
    }
    return scelto;
  }

  nomeSala(v) { return SALE.find((s) => s.id === v.posto.sala).nome; }
}
