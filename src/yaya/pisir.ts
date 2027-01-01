import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { KarakterAdi } from '../cekirdek/ayarlar';
import { sinirla, yumusakAdim } from '../cekirdek/matematik';
import { hafifModel, type SadeModel } from '../dunya/piknik';
import { aksesuarTak, tenMi, yuzMu } from '../gorev/kisiler';
import type { Varliklar } from '../grafik/varliklar';
import { dunyadaDondur, ikiKemikIK } from '../oyuncu/ik';
import { elEksenleri, silahTut, type ElEksenleri } from '../silah/tutus';
import { sadeTufek, type SilahOlcusu } from '../silah/silahModeli';
import type { YayaKlibi } from './yayalar';

/** Hareketleri önceden hesaplanıp dokuya yazılmış insan modeli: yüzlerce kopya tek çizimde oynatılır. */
export interface PismisModel {
  yakin: THREE.BufferGeometry;
  uzak: THREE.BufferGeometry;
  renk: THREE.DataTexture;
  maske: THREE.DataTexture;
  kemik: THREE.DataTexture;
  klipler: Record<YayaKlibi, { bas: number; adet: number; sure: number }>;
  /** Ayakların kaymaması için kliplerin gerçek hızı (m/sn). */
  hiz: { yuru: number; kos: number };
}

const DIKEY = new THREE.Vector3(0, 1, 0), KARE: Record<YayaKlibi, number> = { yuru: 32, kos: 24, bekle: 72, konus: 48, otur: 40, nisan: 16, nisanYuru: 32, dus: 24 };
const TUFEK: SilahOlcusu = { destek: [0, 0.02, 0.27], namlu: [0, 0.064, 0.61], uzun: true };
/** Atlasta gövde, baş ve saç dokularının yeri. */
const YER = { body: [0, 0], head: [512, 0], opacity: [0, 512] } as const, N = 1024, P = 512, M = 512;
const nefes = () => new Promise((r) => setTimeout(r, 0));

/** Kullanılmayan köşeleri atar, dokuyu atlasa taşır. */
function parcala(p: SadeModel['parcalar'], aksesuar: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const l = p.map(({ g, mal }) => {
    const yeni = new Map<number, number>(), idx: number[] = [], kaynak = g.index!;
    for (let i = 0; i < kaynak.count; i++) { const v = kaynak.getX(i); let y = yeni.get(v); if (y === undefined) yeni.set(v, (y = yeni.size)); idx.push(y); }
    const n = yeni.size, s = new THREE.BufferGeometry(), al = (ad: string, boy: number, D: Float32ArrayConstructor | Uint16ArrayConstructor) => { const a = g.attributes[ad], d = new D(n * boy); for (const [e, y] of yeni) for (let c = 0; c < boy; c++) d[y * boy + c] = a.getComponent(e, c); s.setAttribute(ad, new THREE.BufferAttribute(d, boy)); return d; };
    al('position', 3, Float32Array); al('normal', 3, Float32Array); al('skinIndex', 4, Uint16Array); al('skinWeight', 4, Float32Array);
    const uv = al('uv', 2, Float32Array), [ox, oy] = YER[mal.name.split('_').pop() as keyof typeof YER];
    for (let i = 0; i < n; i++) { uv[i * 2] = (ox + sinirla(uv[i * 2] - Math.floor(uv[i * 2] - 1e-6), 0.002, 0.998) * P) / N; uv[i * 2 + 1] = (oy + sinirla(uv[i * 2 + 1] - Math.floor(uv[i * 2 + 1] - 1e-6), 0.002, 0.998) * P) / N; }
    s.setAttribute('bolum', new THREE.BufferAttribute(new Float32Array(n), 1));
    s.setIndex(idx);
    return s;
  });
  return mergeGeometries([...l, ...aksesuar]);
}

/** Şapka ve bıyığı baş kemiğine bağlı geometriye çevirir. bolum: 1 kasket, 2 hasır, 2.5 hasırın kuşağı, 3 bıyık. */
function aksesuarlar(s: THREE.Object3D, iskelet: THREE.Skeleton, bas: THREE.Object3D): THREE.BufferGeometry[] {
  const no = iskelet.bones.indexOf(bas as THREE.Bone), ters = iskelet.boneInverses[no].clone().invert(), l: THREE.BufferGeometry[] = [];
  for (const [kod, v] of [[1, { sapka: 'kasket', sapkaRenk: '#ffffff' }], [2, { sapka: 'hasir', sapkaRenk: '#ffffff' }], [3, { biyik: '#ffffff' }]] as const) {
    const once = new Set(bas.children);
    aksesuarTak({ model: 'erkek', ust: '', sac: '', ...v }, bas, s);
    const grup = bas.children.find((c) => !once.has(c))!;
    grup.updateMatrix();
    for (const m of grup.children as THREE.Mesh[]) {
      m.updateMatrix();
      const g = m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(ters, new THREE.Matrix4().multiplyMatrices(grup.matrix, m.matrix))), n = g.attributes.position.count;
      const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), kusak = kod === 2 && (m.material as THREE.MeshStandardMaterial).color.getHex() !== 0xffffff;
      for (let i = 0; i < n; i++) { si[i * 4] = no; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      g.setAttribute('bolum', new THREE.BufferAttribute(new Float32Array(n).fill(kusak ? 2.5 : kod), 1));
      l.push(g);
    }
    grup.removeFromParent();
  }
  return l;
}

/** Üç dokuyu tek atlasta toplar. Giysi ve saç gri yazılır; renkleri her kişiye çizerken verilir (maske: üst, alt, saç). */
function atlasKur(p: SadeModel['parcalar'], erkek: boolean): { renk: THREE.DataTexture; maske: THREE.DataTexture } {
  const renk = new Uint8Array(N * N * 4), maske = new Uint8Array(M * M * 4), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
  c.width = c.height = P;
  for (const { mal } of p) {
    const tur = mal.name.split('_').pop() as keyof typeof YER, [ox, oy] = YER[tur];
    g.clearRect(0, 0, P, P);
    g.drawImage(mal.map!.image as CanvasImageSource, 0, 0, P, P);
    const d = g.getImageData(0, 0, P, P).data, bolge = new Uint8Array(P * P), top = [0, 0, 0, 0], say = [0, 0, 0, 0], isik = (i: number) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    for (let k = 0; k < P * P; k++) {
      const i = k * 4, y = isik(i), u = (k % P) / P, w = Math.floor(k / P) / P;
      let b = 0;
      if (tur === 'opacity') b = d[i + 3] > 60 ? 3 : 0;
      else if (y >= 8 && tur === 'head') b = y < 105 && !yuzMu(u, w) ? 3 : 0;
      else if (y >= 8 && !tenMi(d[i], d[i + 1], d[i + 2])) b = erkek ? (y > 82 ? 1 : y > 14 ? 2 : 0) : y > 50 && y < 150 ? 1 : 0;
      bolge[k] = b;
      top[b] += y; say[b]++;
    }
    for (let k = 0; k < P * P; k++) {
      const i = k * 4, x = ox + (k % P), y = oy + Math.floor(k / P), h = (y * N + x) * 4, b = bolge[k];
      if (b) { const q = (255 * sinirla((isik(i) * say[b]) / Math.max(1, top[b]), 0.25, 1.7)) / 1.7; renk[h] = renk[h + 1] = renk[h + 2] = q; } else if (tur === 'opacity') renk[h] = renk[h + 1] = renk[h + 2] = 150; else { renk[h] = d[i]; renk[h + 1] = d[i + 1]; renk[h + 2] = d[i + 2]; }
      renk[h + 3] = tur === 'opacity' ? d[i + 3] : 255;
      const mi = (Math.floor((y * M) / N) * M + Math.floor((x * M) / N)) * 4;
      if (b) maske[mi + b - 1] = Math.min(255, maske[mi + b - 1] + 64);
      else if (tur === 'opacity') maske[mi + 2] = Math.min(255, maske[mi + 2] + 64);
    }
  }
  const doku = (v: Uint8Array, n: number, srgb: boolean) => { const t = new THREE.DataTexture(v, n, n, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { renk: doku(renk, N, true), maske: doku(maske, M, false) };
}

/** Hareketleri kare kare oynatıp kemik konumlarını dokuya yazar. */
class Pisirici {
  readonly s: THREE.Object3D;
  readonly iskelet: THREE.Skeleton;
  readonly kemik: Record<string, THREE.Object3D> = {};
  private karistirici: THREE.AnimationMixer;
  private taban: { k: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  private q = new THREE.Quaternion();
  readonly sag = new THREE.Vector3(-1, 0, 0);
  readonly ileri = new THREE.Vector3(0, 0, 1);
  veri: Float32Array;
  readonly en: number;
  private m = new THREE.Matrix4();

  constructor(m: SadeModel, private klipler: THREE.AnimationClip[], satir: number) {
    this.s = clone(m.sahne);
    this.s.scale.setScalar(0.01);
    this.s.position.set(0, 0, 0);
    let sk: THREE.Skeleton | null = null;
    this.s.traverse((o) => { if (o.name.startsWith('Bip01')) this.kemik[o.name.slice(6) || 'kok'] = o; if ((o as THREE.SkinnedMesh).isSkinnedMesh) sk ??= (o as THREE.SkinnedMesh).skeleton; });
    this.iskelet = sk!;
    this.en = this.iskelet.bones.length * 3;
    this.veri = new Float32Array(this.en * satir * 4);
    this.karistirici = new THREE.AnimationMixer(this.s);
    this.oynat('idle', 0);
    this.s.traverse((k) => { if (k.name.startsWith('Bip01')) this.taban.push({ k, q: k.quaternion.clone(), p: k.position.clone() }); });
  }

  sure(ad: string): number { return THREE.AnimationClip.findByName(this.klipler, ad)!.duration; }
  oynat(ad: string, t: number): void {
    this.karistirici.stopAllAction();
    const e = this.karistirici.clipAction(THREE.AnimationClip.findByName(this.klipler, ad)!).play();
    e.time = t;
    this.karistirici.update(0);
    this.s.updateMatrixWorld(true);
  }
  /** Hesapla kurulan pozlardan önce ayakta duruşa döner. */
  basaAl(): void { this.karistirici.stopAllAction(); this.s.rotation.set(0, 0, 0); for (const t of this.taban) { t.k.quaternion.copy(t.q); t.k.position.copy(t.p); } this.s.position.set(0, 0, 0); this.s.updateMatrixWorld(true); }
  yer(k: string): THREE.Vector3 { return new THREE.Vector3().setFromMatrixPosition(this.kemik[k].matrixWorld); }
  don(k: string, eksen: THREE.Vector3, aci: number): void { dunyadaDondur(this.kemik[k], this.q.setFromAxisAngle(eksen, aci)); }
  uzuv(a: string, b: string, c: string, h: THREE.Vector3, kutup: THREE.Vector3): void { ikiKemikIK(this.kemik[a], this.kemik[b], this.kemik[c], h, kutup); }
  yaz(satir: number): void {
    this.s.updateMatrixWorld(true);
    this.iskelet.bones.forEach((b, i) => {
      const e = this.m.multiplyMatrices(b.matrixWorld, this.iskelet.boneInverses[i]).elements, o = (satir * this.en + i * 3) * 4;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.veri[o + r * 4 + c] = e[c * 4 + r];
    });
  }

  /** Ayağın yere bastığı karelerdeki kaymadan klibin gerçek hızını bulur. */
  hizOlc(iz: { y: number; z: number }[], sure: number): number {
    const n = iz.length, taban = Math.min(...iz.map((p) => p.y));
    const l = iz.map((p, i) => ({ y: Math.max(p.y, iz[(i + 1) % n].y), h: ((p.z - iz[(i + 1) % n].z) / sure) * n })).filter((p) => p.y < taban + 0.025 && p.h > 0).map((p) => p.h).sort((a, b) => a - b);
    return l[l.length >> 1] || 1.4;
  }
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Konuşurken el kol hareketi; t: 0..1, başa sarar. */
function konusPozu(p: Pisirici, t: number): void {
  const w = t * Math.PI * 2, sag = p.yer('R_Hand'), sol = p.yer('L_Hand');
  p.basaAl();
  p.don('Spine1', p.sag, 0.02 * Math.sin(w * 3));
  p.don('Neck', DIKEY, 0.12 * Math.sin(w * 2 + 0.5));
  p.don('Head', p.sag, 0.05 * Math.sin(w * 5) - 0.02);
  p.don('Head', DIKEY, 0.08 * Math.sin(w * 3));
  // Sağ el bel hizasında açılıp kapanır, sol el arada bir kalkar.
  const a = yumusakAdim(-0.5, 0.3, Math.sin(w * 2)), b = yumusakAdim(0.2, 0.9, Math.sin(w * 2 + 2.4)), kutup = (y: number) => V(y * 0.5, -1, -0.35);
  sag.lerp(V(-0.24 - 0.07 * Math.sin(w * 6), 1.12 + 0.06 * Math.sin(w * 4 + 1), 0.33 + 0.04 * Math.sin(w * 6)), a);
  sol.lerp(V(0.22 + 0.05 * Math.sin(w * 5), 1.08 + 0.05 * Math.sin(w * 4), 0.3), b);
  p.uzuv('R_UpperArm', 'R_Forearm', 'R_Hand', sag, kutup(-1));
  p.uzuv('L_UpperArm', 'L_Forearm', 'L_Hand', sol, kutup(1));
}

/** Bankta oturma: kalça bankta, ayaklar yerde, eller dizlerde. */
function oturPozu(p: Pisirici, t: number): void {
  const w = t * Math.PI * 2;
  p.basaAl();
  p.s.position.add(V(0, 0.515, -0.04).sub(p.yer('kok')));
  p.s.updateMatrixWorld(true);
  p.don('Spine', p.sag, 0.1);
  for (const [y, s] of [['L_', 1], ['R_', -1]] as const) p.uzuv(`${y}Thigh`, `${y}Calf`, `${y}Foot`, V(s * 0.13, 0.085, 0.44 - s * 0.03), V(s * 0.12, 0.8, 1));
  p.don('Spine1', p.sag, 0.012 * Math.sin(w * 2) - 0.05);
  p.don('Neck', DIKEY, 0.22 * Math.sin(w) * Math.cos(w * 2)); p.don('Head', DIKEY, 0.3 * Math.sin(w) * Math.cos(w * 2)); p.don('Head', p.sag, -0.06);
  p.s.updateMatrixWorld(true);
  for (const [y, s] of [['L_', 1], ['R_', -1]] as const) p.uzuv(`${y}UpperArm`, `${y}Forearm`, `${y}Hand`, p.yer(`${y}Calf`).lerp(p.yer(`${y}Thigh`), 0.24).add(V(0, 0.105, 0)), V(s * 0.55, -1, -0.35));
}

/** Tüfeği omza dayayıp nişan alma; silahın elde durduğu yeri ve dönüşü de verir. */
function nisanPozu(p: Pisirici, E: ElEksenleri, t: number): { konum: THREE.Vector3; donus: THREE.Quaternion } {
  const w = t * Math.PI * 2, konum = new THREE.Vector3(), donus = new THREE.Quaternion();
  silahTut(p.kemik, E, { olcu: TUFEK, ileri: p.ileri, egim: 0.012 * Math.sin(w), nisan: 1, agirlik: 1, tepme: 0, dolma: 0 }, konum, donus);
  return { konum, donus };
}

/** Bayılıp sırtüstü yere düşme: dizler bükülür, gövde geriye yatar, kollar iki yana açılır. */
function dusPozu(p: Pisirici, t: number): void {
  p.basaAl();
  const k = yumusakAdim(0, 0.95, t), a = k * k * (1.5 - 0.02), diz = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.5;
  p.s.rotation.x = -a;
  p.s.position.set(0, 0.13 * yumusakAdim(0.55, 1, t) - diz * 0.16 * (1 - k), -0.25 * k);
  p.s.updateMatrixWorld(true);
  const ust = V(0, Math.cos(a), -Math.sin(a)), on = V(0, Math.sin(a), Math.cos(a));
  for (const [y, s] of [['L_', 1], ['R_', -1]] as const) {
    const kalca = p.yer(`${y}Thigh`), omuz = p.yer(`${y}UpperArm`);
    p.uzuv(`${y}Thigh`, `${y}Calf`, `${y}Foot`, kalca.addScaledVector(ust, -0.82 + diz * 0.35 + (s > 0 ? 0.16 * k : 0)).addScaledVector(on, 0.05 + diz * 0.15).add(V(s * 0.1 * k, 0, 0)), on.clone().add(V(s * 0.3 * k, 0, 0)));
    p.uzuv(`${y}UpperArm`, `${y}Forearm`, `${y}Hand`, omuz.addScaledVector(ust, -0.42 + 0.3 * k).addScaledVector(on, 0.14 * (1 - k) - 0.06 * k).add(V(s * (0.14 + 0.32 * k), 0, 0)), V(s, 0, 0).addScaledVector(ust, -0.6).addScaledVector(on, -0.3));
  }
  p.don('Head', DIKEY, 0.3 * k);
}

/** Tüfeği, nişan duruşundaki yerinden sağ el kemiğine bağlar. bolum: 5. */
function tufekParcasi(p: Pisirici, y: { konum: THREE.Vector3; donus: THREE.Quaternion }): THREE.BufferGeometry {
  const el = p.kemik.R_Hand, no = p.iskelet.bones.indexOf(el as THREE.Bone), g = sadeTufek(), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  el.updateWorldMatrix(true, false);
  const m = new THREE.Matrix4().compose(y.konum, y.donus, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(p.iskelet.boneInverses[no].clone().invert().multiply(el.matrixWorld.clone().invert()).multiply(m));
  for (let i = 0; i < n; i++) { si[i * 4] = no; sw[i * 4] = 1; }
  g.deleteAttribute('color');
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setAttribute('bolum', new THREE.BufferAttribute(new Float32Array(n).fill(5), 1));
  g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}

export async function modelPisir(varlik: Varliklar, ad: KarakterAdi): Promise<PismisModel> {
  const g = await varlik.model(ad), yakin = await hafifModel(varlik, ad, ad === 'erkek' ? 0.34 : 0.42, 0.6, 0.007), uzak = await hafifModel(varlik, ad, ad === 'erkek' ? 0.12 : 0.1, 0.12, 0.06);
  await nefes();
  const satir = Object.values(KARE).reduce((a, b) => a + b, 0), p = new Pisirici(yakin, g.animations, satir), klipler = {} as PismisModel['klipler'], hiz = { yuru: 1.4, kos: 3.8 };
  p.basaAl();
  const E = elEksenleri(p.kemik), aks = [...aksesuarlar(p.s, p.iskelet, p.kemik.Head), tufekParcasi(p, nisanPozu(p, E, 0))];
  let bas = 0;
  for (const [klip, adet] of Object.entries(KARE) as [YayaKlibi, number][]) {
    const kaynak = { yuru: 'walk', kos: 'run', bekle: 'idle', konus: '', otur: '', nisan: '', nisanYuru: 'walk', dus: '' }[klip], sure = kaynak ? p.sure(kaynak) : { konus: 7.2, otur: 9, nisan: 2.6, dus: 0.8 }[klip as 'otur'], iz: { y: number; z: number }[] = [];
    for (let i = 0; i < adet; i++) {
      if (kaynak) p.oynat(kaynak, (i / adet) * sure); else if (klip === 'konus') { p.basaAl(); konusPozu(p, i / adet); } else if (klip === 'dus') dusPozu(p, i / (adet - 1)); else if (klip === 'otur') oturPozu(p, i / adet); else p.basaAl();
      if (klip === 'nisan' || klip === 'nisanYuru') nisanPozu(p, E, klip === 'nisan' ? i / adet : 0);
      p.yaz(bas + i);
      if (klip === 'yuru' || klip === 'kos') { const a = p.yer('L_Toe0'); iz.push({ y: a.y, z: a.z }); }
      if (i % 12 === 11) await nefes();
    }
    if (klip === 'yuru' || klip === 'kos') hiz[klip] = p.hizOlc(iz, sure);
    klipler[klip] = { bas, adet, sure };
    bas += adet;
  }
  const kemik = new THREE.DataTexture(p.veri, p.en, satir, THREE.RGBAFormat, THREE.FloatType);
  kemik.needsUpdate = true;
  await nefes();
  const atlas = atlasKur(yakin.parcalar, ad === 'erkek');
  await nefes();
  return { yakin: parcala(yakin.parcalar, aks), uzak: parcala(uzak.parcalar, aks), ...atlas, kemik, klipler, hiz };
}
