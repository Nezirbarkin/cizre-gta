import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import kisiler from '../veri/kisiler.json';
import type { KarakterAdi } from '../cekirdek/ayarlar';
import { aciFarki, sinirla, yumusat } from '../cekirdek/matematik';
import type { MetinAnahtari } from '../cekirdek/metin';
import type { Fizik } from '../dunya/fizik';
import { zeminY } from '../dunya/harita';
import { ISKELE } from '../dunya/yerlesim';
import type { Varliklar } from '../grafik/varliklar';

export type KisiAdi = keyof typeof kisiler;
/** Hazır modelin üstüne işlenen görünüş farkları. */
export interface Gorunus { model: string; ust: string; alt?: string; sac: string; sapka?: string; sapkaRenk?: string; biyik?: string }
interface KisiVerisi extends Gorunus { ad: string; selam: string; yer: number[]; yon: number; boy: number; /** Yalnız görevde çağrıldığında ortaya çıkar. */ gizli?: boolean }

/** Kişi bu uzaklıktan yakındayken çizilir. */
const GORUNME = 75;

/** Hikâyede konuşulan kişiler. Görünüşleri şimdilik oyuncu modellerinin yeniden boyanmış hâlidir. */
export class Kisi {
  readonly veri: KisiVerisi;
  readonly konum: THREE.Vector3;
  /** Başın ve göğsün yaklaşık yüksekliği; konuşma kamerası bakar. */
  readonly goz: number;
  private kok = new THREE.Group();
  private karistirici?: THREE.AnimationMixer;
  private bas?: THREE.Object3D;
  private boyun?: THREE.Object3D;
  private donus = 0;
  private yon: number;
  private govde: RAPIER.Collider;
  private yedek: { k: THREE.Object3D; q: THREE.Quaternion }[] = [];
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();

  constructor(readonly no: KisiAdi, fizik: Fizik, sahne: THREE.Object3D) {
    const v = (this.veri = kisiler[no] as KisiVerisi), [x, z] = v.yer, iskelede = Math.abs((x - ISKELE.x) * Math.cos(ISKELE.yon) - (z - ISKELE.z) * Math.sin(ISKELE.yon)) < 1.6 && x > ISKELE.x;
    this.konum = new THREE.Vector3(x, zeminY(x, z), z);
    if (iskelede) this.konum.y = ISKELE.y;
    this.goz = 1.62 * v.boy;
    this.kok.position.copy(this.konum);
    this.kok.rotation.y = this.yon = v.yon;
    this.kok.scale.setScalar(v.boy);
    this.kok.visible = false;
    sahne.add(this.kok);
    // Araç ve oyuncu kişinin içinden geçmesin.
    this.govde = fizik.dunya.createCollider(RAPIER.ColliderDesc.capsule(0.6, 0.28).setTranslation(x, this.konum.y + 0.9, z));
    if (v.gizli) this.sakla(true);
  }

  /** Modeli arka planda yükler. Oyuncunun modeline dokunmaz: iskelet ve malzemeler kopyalanır. */
  async yukle(varlik: Varliklar): Promise<void> {
    const v = this.veri, g = await varlik.model(v.model as KarakterAdi), s = clone(g.scene), aglar: THREE.Mesh[] = [];
    s.scale.setScalar(0.01);
    s.traverse((o) => {
      if (o.name === 'Bip01_Head') this.bas = o;
      if (o.name === 'Bip01_Neck') this.boyun = o;
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      aglar.push(m);
    });
    // Aynı malzemeli parçalar tek boyalı dokuyu paylaşır. Aralarda oyuna soluk verilir ki görüntü donmasın.
    const boyali = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    for (const m of aglar) {
      const eski = m.material as THREE.MeshStandardMaterial;
      let yeni = boyali.get(eski);
      if (!yeni) { boyali.set(eski, (yeni = giydir(eski, v))); await new Promise((r) => setTimeout(r, 0)); }
      m.material = yeni;
    }
    this.karistirici = new THREE.AnimationMixer(s);
    const klip = THREE.AnimationClip.findByName(g.animations, 'idle');
    // Kişiler aynı anda aynı hareketi yapmasın.
    if (klip) {
      const e = this.karistirici.clipAction(klip).play();
      this.karistirici.update(0);
      if (this.bas) aksesuarTak(v, this.bas, s);
      e.time = (Math.abs(this.konum.x) * 7.3) % klip.duration;
      e.timeScale = 0.9;
    }
    this.yedek = [this.boyun, this.bas].flatMap((k) => (k ? [{ k, q: k.quaternion.clone() }] : []));
    this.kok.add(s);
  }

  /** Ortada yokken ne görünür ne yol keser. */
  gizli = false;
  sakla(gizli: boolean): void { this.gizli = gizli; this.govde.setEnabled(!gizli); }

  /** Başka yere geçirir (tamirhanedeki açılış). */
  tasi(x: number, z: number, yon: number): void {
    this.konum.set(x, zeminY(x, z), z);
    this.kok.position.copy(this.konum);
    this.kok.rotation.y = this.yon = yon;
    this.govde.setTranslation({ x, y: this.konum.y + 0.9, z });
  }

  /** Yakındaki oyuncuya başını çevirir. */
  guncelle(dt: number, oyuncu: THREE.Vector3): void {
    const dx = oyuncu.x - this.konum.x, dz = oyuncu.z - this.konum.z, uz = Math.hypot(dx, dz);
    this.kok.visible = !!this.karistirici && !this.gizli && uz < GORUNME;
    if (!this.kok.visible) return;
    // Karıştırıcı değişmeyen kemiği yeniden yazmaz; bir önceki karede eklenen dönüş önce geri alınır.
    for (const y of this.yedek) y.k.quaternion.copy(y.q);
    this.karistirici!.update(dt);
    for (const y of this.yedek) y.q.copy(y.k.quaternion);
    const f = aciFarki(Math.atan2(dx, dz), this.yon), hedef = uz < 7 && Math.abs(f) < 2.1 ? sinirla(f, -1.05, 1.05) : 0;
    this.donus += (hedef - this.donus) * yumusat(4, dt);
    if (Math.abs(this.donus) < 0.004) return;
    for (const [k, oran] of [[this.boyun, 0.4], [this.bas, 0.6]] as const) {
      if (!k?.parent) continue;
      // Dünya dikey ekseninde dönüş, kemiğin üst eksen takımına çevrilir.
      k.parent.updateWorldMatrix(true, false);
      k.parent.getWorldQuaternion(this.q);
      this.q2.setFromAxisAngle(DIKEY, this.donus * oran);
      k.quaternion.premultiply(this.q2.premultiply(this.q.clone().invert()).multiply(this.q));
    }
  }
}
const DIKEY = new THREE.Vector3(0, 1, 0);

/** Kafa dokusunda göz küresi, ağız içi, dudak, burun deliği ve göz kapaklarının yeri; saç rengine boyanmaz. */
export const yuzMu = (u: number, v: number): boolean => (u < 0.36 && v < 0.4) || (u > 0.375 && u < 0.63 && v > 0.55 && v < 0.73);
export const tenMi = (r: number, g: number, b: number): boolean => r > 105 && r - b > 34 && r - g > 14;

/** Şapka ve bıyığı baş kemiğine bağlar; başla birlikte döner. Model dik ve bekleme duruşundayken çağrılır. */
export function aksesuarTak(v: Gorunus, bas: THREE.Object3D, s: THREE.Object3D): void { basaKoy(aksesuarYap(v), bas, s); }

export function aksesuarYap(v: Pick<Gorunus, 'sapka' | 'sapkaRenk' | 'biyik'>): THREE.Group {
  const a = new THREE.Group(), ekle = (g: THREE.BufferGeometry, renk: string, x: number, y: number, z: number, rx = 0) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: renk, roughness: 0.95, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; a.add(m); };
  if (v.sapka === 'kasket') {
    ekle(new THREE.SphereGeometry(0.118, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.52, 1.16), v.sapkaRenk!, 0, 0.131, 0.01, 0.04);
    ekle(new THREE.CylinderGeometry(0.098, 0.106, 0.035, 20, 1, true).scale(1, 1, 1.14), v.sapkaRenk!, 0, 0.118, 0.006, 0.04);
    ekle(new THREE.CylinderGeometry(0.1, 0.108, 0.01, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72).scale(0.98, 1, 1.05), v.sapkaRenk!, 0, 0.108, 0.064, 0.2);
  } else if (v.sapka === 'hasir') {
    ekle(new THREE.CylinderGeometry(0.086, 0.104, 0.1, 22).scale(1, 1, 1.14), v.sapkaRenk!, 0, 0.172, 0, 0.02);
    ekle(new THREE.CylinderGeometry(0.108, 0.106, 0.022, 22, 1, true).scale(1, 1, 1.13), '#5a2a22', 0, 0.134, 0, 0.02);
    ekle(new THREE.CylinderGeometry(0.205, 0.215, 0.01, 26).scale(1, 1, 1.08), v.sapkaRenk!, 0, 0.122, 0.004, 0.02);
  }
  if (v.biyik) for (const y of [-1, 1]) { ekle(new THREE.CapsuleGeometry(0.0085, 0.024, 3, 8).rotateZ(Math.PI / 2 - y * 0.24), v.biyik, y * 0.016, -0.004, 0.112); }
  return a;
}

/** Baş kemiğinin kendi eksenleri farklıdır: grup, duruş anındaki dünya yönüne göre yerleştirilir. */
export function basaKoy(a: THREE.Object3D, bas: THREE.Object3D, s: THREE.Object3D): void {
  s.updateMatrixWorld(true);
  const k = new THREE.Vector3().setFromMatrixPosition(bas.matrixWorld), dunya = new THREE.Matrix4().makeTranslation(k.x, k.y + 0.045, k.z + 0.01);
  a.applyMatrix4(bas.matrixWorld.clone().invert().multiply(dunya));
  bas.add(a);
}

/** Malzemenin kopyasını kişinin giysi ve saç rengine boyar. */
/** Kafa dokusunda ve saç kartlarında saçın rengini değiştirir. kas: kaşlar kendi renginde kalır. */
export const sacBoya = (eski: THREE.MeshStandardMaterial, renk: string, boyut: number, kas = false): THREE.MeshStandardMaterial => {
  const yeni = eski.clone();
  if (eski.name.endsWith('head')) yeni.map = boya(eski.map!, (_r, _g, _b, y, u, w) => (y < 105 && !yuzMu(u, w) && !(kas && u > 0.35 && u < 0.65 && w > 0.5 && w < 0.79) ? renk : null), boyut, (y) => sinirla((105 - y) / 40, 0, 1));
  // Saç kartları ince tellerdir; her teli kendi ışığıyla boyanır.
  else if (eski.map) yeni.map = boya(eski.map, () => renk, boyut);
  else yeni.color.set(renk).multiplyScalar(1.6);
  return yeni;
};

export function giydir(eski: THREE.MeshStandardMaterial, v: Gorunus, boyut = 512): THREE.MeshStandardMaterial {
  if (!eski.name.endsWith('body')) return sacBoya(eski, v.sac, boyut);
  const yeni = eski.clone();
  yeni.map = boya(eski.map!, (r, g, b, y) => (tenMi(r, g, b) ? null : (v.model === 'erkek' ? y > 82 : y > 50 && y < 150) ? v.ust : v.model === 'erkek' && y > 14 ? (v.alt ?? null) : null), boyut);
  return yeni;
}

/** Dokunun seçilen piksellerini, ışığını koruyarak yeni renge boyar. y: pikselin parlaklığı (0..255); u ve v: dokudaki yeri (0..1). */
export function boya(d: THREE.Texture, sec: (r: number, g: number, b: number, y: number, u: number, v: number) => string | null, boyut: number, /** Parlaklığa göre boyanın gücü; kenarlar yumuşasın diye. */ guc?: (isik: number) => number): THREE.Texture {
  const g0 = d.image as HTMLImageElement | ImageBitmap, c = document.createElement('canvas'), N = (c.width = c.height = Math.min(boyut, g0.width)), g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(g0, 0, 0, N, N);
  const v = g.getImageData(0, 0, N, N), p = v.data, secim = new Uint8Array(N * N), renk = new THREE.Color();
  // Her rengin ışığı kendi alanının ortalamasına göre korunur. Seçilen renk, pikselde sıra numarasıyla tutulur.
  const renkler: { s: string; r: number; g: number; b: number; top: number; say: number }[] = [];
  for (let k = 0, i = 0, y = 0; y < N; y++) for (let x = 0; x < N; x++, k++, i += 4) {
    const a = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2], s = a < 8 ? null : sec(p[i], p[i + 1], p[i + 2], a, x / N, y / N);
    if (!s) continue;
    let n = 0;
    while (n < renkler.length && renkler[n].s !== s) n++;
    if (n === renkler.length) { renk.setStyle(s, THREE.LinearSRGBColorSpace); renkler.push({ s, r: renk.r * 255, g: renk.g * 255, b: renk.b * 255, top: 0, say: 0 }); }
    renkler[n].top += a; renkler[n].say++;
    secim[k] = n + 1;
  }
  for (let k = 0, i = 0; k < secim.length; k++, i += 4) {
    if (!secim[k]) continue;
    const r = renkler[secim[k] - 1], isik = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2], o = sinirla((isik * r.say) / r.top, 0.25, 1.7), w = guc ? guc(isik) : 1;
    p[i] += (r.r * o - p[i]) * w; p[i + 1] += (r.g * o - p[i + 1]) * w; p[i + 2] += (r.b * o - p[i + 2]) * w;
  }
  g.putImageData(v, 0, 0);
  const y = new THREE.CanvasTexture(c);
  y.colorSpace = d.colorSpace; y.flipY = d.flipY; y.wrapS = d.wrapS; y.wrapT = d.wrapT; y.channel = d.channel; y.anisotropy = 4;
  return y;
}

export const kisiAdi = (no: KisiAdi): MetinAnahtari => kisiler[no].ad as MetinAnahtari;
