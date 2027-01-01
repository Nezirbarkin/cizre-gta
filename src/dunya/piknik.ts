import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { KarakterAdi } from '../cekirdek/ayarlar';
import { yumusakAdim } from '../cekirdek/matematik';
import { aksesuarTak, giydir, type Gorunus } from '../gorev/kisiler';
import { sadelestir, sadelestiriciHazir } from '../grafik/sadelestir';
import type { Varliklar } from '../grafik/varliklar';
import { dunyadaDondur, ikiKemikIK } from '../oyuncu/ik';
import type { Fizik } from './fizik';
import { zeminY } from './harita';
import { PIKNIK, type Yer2 } from './parkYerlesimi';

/** Piknikçiler bu uzaklıkta görünür ve bu uzaklıkta kıpırdar. */
const GORUNME = 85, HAREKET = 38, YUKLEME = 170;
/** Kalabalıkta model üçgenlerinin kalan payı; yüz bozulmasın diye baş daha az sadeleşir. */
const GOVDE_PAYI: Record<string, number> = { erkek: 0.36, kadin: 0.26 }, BAS_PAYI = 0.68;
const DIKEY = new THREE.Vector3(0, 1, 0);

type Durus = 'mangal' | 'bank' | 'bagdas';
interface PiknikciVerisi extends Gorunus { masa: number; durus: Durus; /** Bankta açı (derece), kilimde yerel x, z ve bakış açısı */ yer: number[]; cay?: boolean }

/** Kurgusal piknikçiler; görünüşleri şimdilik oyuncu modellerinin yeniden boyanmış hâlidir. Az gösterilecekse baştan sayılır. */
const KISILER: readonly PiknikciVerisi[] = [
  { masa: 0, durus: 'mangal', yer: [], model: 'erkek', ust: '#7b3b35', alt: '#4a4a44', sac: '#1b1512', biyik: '#1b1512' },
  { masa: 0, durus: 'bagdas', yer: [-0.98, -0.12, 90], cay: true, model: 'kadin', ust: '#3d6b6a', sac: '#2a1c14' },
  { masa: 0, durus: 'bagdas', yer: [0.1, -0.78, 0], model: 'erkek', ust: '#8b8f94', alt: '#3b3f4a', sac: '#8f8a82', sapka: 'kasket', sapkaRenk: '#54504a', biyik: '#a8a299' },
  { masa: 1, durus: 'mangal', yer: [], model: 'erkek', ust: '#d6cfbd', alt: '#5d5344', sac: '#2a211b', sapka: 'kasket', sapkaRenk: '#2f3338' },
  { masa: 1, durus: 'bank', yer: [135], cay: true, model: 'erkek', ust: '#4b6a45', alt: '#2f3034', sac: '#1b1512' },
  { masa: 1, durus: 'bank', yer: [225], model: 'kadin', ust: '#a2553f', sac: '#1c1411' },
  { masa: 2, durus: 'mangal', yer: [], model: 'erkek', ust: '#35506e', alt: '#6a6255', sac: '#3a2a1e' },
  { masa: 2, durus: 'bagdas', yer: [1.12, 0.02, -90], cay: true, model: 'erkek', ust: '#b08a4a', alt: '#40382f', sac: '#1b1512', biyik: '#1b1512' },
  { masa: 0, durus: 'bank', yer: [180], cay: true, model: 'erkek', ust: '#e2ded2', alt: '#33373f', sac: '#241a15' },
  { masa: 1, durus: 'bagdas', yer: [0.1, -0.78, 0], cay: true, model: 'kadin', ust: '#6d4a78', sac: '#3b2618' },
  { masa: 1, durus: 'bagdas', yer: [-0.98, -0.12, 90], model: 'erkek', ust: '#5b7c93', alt: '#3a3632', sac: '#1b1512' },
  { masa: 2, durus: 'bagdas', yer: [-0.98, -0.12, 90], model: 'kadin', ust: '#97803a', sac: '#201611' },
  { masa: 3, durus: 'mangal', yer: [], model: 'erkek', ust: '#8d9a6a', alt: '#3d4048', sac: '#55504a', sapka: 'hasir', sapkaRenk: '#d3b277', biyik: '#6b655c' },
  { masa: 3, durus: 'bank', yer: [180], model: 'kadin', ust: '#2f5d86', sac: '#2a1c14' },
  { masa: 3, durus: 'bank', yer: [225], cay: true, model: 'erkek', ust: '#74583f', alt: '#2f3034', sac: '#1b1512' },
];

/** Yerel noktayı dünyaya taşır. */
const dunyada = (y: Yer2, lx: number, lz: number): [number, number] => [y.x + lx * Math.cos(y.yon) + lz * Math.sin(y.yon), y.z - lx * Math.sin(y.yon) + lz * Math.cos(y.yon)];

export interface SadeModel { sahne: THREE.Object3D; parcalar: { g: THREE.BufferGeometry; mal: THREE.MeshStandardMaterial }[]; bekle: THREE.AnimationClip }

/** Aynı malzemeli parçaları tek geometriye toplar ve üçgen sayısını azaltır: kalabalıkta kişi başı üç çizim yeter. */
export async function hafifModel(varlik: Varliklar, ad: string, govdePayi = GOVDE_PAYI[ad], basPayi = BAS_PAYI, hata = 0.02): Promise<SadeModel> {
  const g = await varlik.model(ad as KarakterAdi);
  await sadelestiriciHazir;
  const kume = new Map<THREE.MeshStandardMaterial['name'], { mal: THREE.MeshStandardMaterial; l: THREE.BufferGeometry[] }>();
  g.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const mal = m.material as THREE.MeshStandardMaterial, k = kume.get(mal.name) ?? { mal, l: [] }; k.l.push(m.geometry); kume.set(mal.name, k); });
  const parcalar = [...kume.values()].map(({ mal, l }) => {
    const y = new THREE.BufferGeometry(), n = l.reduce((t, x) => t + x.attributes.position.count, 0);
    for (const [a, boy] of [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4]] as const) {
      const d = a === 'skinIndex' ? new Uint16Array(n * boy) : new Float32Array(n * boy);
      let i = 0;
      for (const x of l) { const k = x.attributes[a]; for (let v = 0; v < k.count; v++) for (let c = 0; c < boy; c++) d[i++] = k.getComponent(v, c); }
      y.setAttribute(a, new THREE.BufferAttribute(d, boy));
    }
    const idx: number[] = [];
    let taban = 0;
    for (const x of l) { for (let i = 0; i < x.index!.count; i++) idx.push(x.index!.getX(i) + taban); taban += x.attributes.position.count; }
    y.setIndex(idx);
    return { g: sadelestir(y, mal.name.endsWith('head') ? basPayi : govdePayi, hata, true), mal };
  });
  const bekle = THREE.AnimationClip.findByName(g.animations, 'idle');
  if (!bekle) throw new Error(`Animasyon eksik: ${ad}`);
  return { sahne: g.scene, parcalar, bekle };
}

class Piknikci {
  readonly kok = new THREE.Group();
  readonly konum: THREE.Vector3;
  private kemik: Record<string, THREE.Object3D> = {};
  /** Her karede kıpırdayan kemiklerin oturmuş duruştaki hâli. */
  private taban: { k: THREE.Object3D; q: THREE.Quaternion }[] = [];
  private ileri = new THREE.Vector3();
  private sag = new THREE.Vector3();
  private el = { sol: new THREE.Vector3(), sag: new THREE.Vector3() };
  private agiz = new THREE.Vector3();
  private t: number;
  private v3 = new THREE.Vector3();
  private kutup = new THREE.Vector3();
  private q = new THREE.Quaternion();

  constructor(private v: PiknikciVerisi, private yon: number, x: number, private taban0: number, z: number, m: SadeModel, no: number) {
    this.konum = new THREE.Vector3(x, taban0, z);
    this.t = no * 3.7;
    const s = clone(m.sahne), eski: THREE.SkinnedMesh[] = [];
    s.scale.setScalar(0.01);
    s.traverse((o) => { if (o.name.startsWith('Bip01')) this.kemik[o.name.slice(6) || 'kok'] = o; if ((o as THREE.SkinnedMesh).isSkinnedMesh) eski.push(o as THREE.SkinnedMesh); });
    const ornek = eski[0], ust = ornek.parent!, yeni = m.parcalar.map(({ g, mal }) => {
      const boyali = giydir(mal, v, 256), y = new THREE.SkinnedMesh(g, boyali);
      // Köşe renkleri sade geometriye alınmadı (hepsi beyaz).
      boyali.vertexColors = false;
      y.position.copy(ornek.position); y.quaternion.copy(ornek.quaternion); y.scale.copy(ornek.scale);
      y.castShadow = y.receiveShadow = true;
      return y;
    });
    // Oturma pozu bekleme animasyonunun ilk karesinden kurulur.
    const k = new THREE.AnimationMixer(s);
    k.clipAction(m.bekle).play();
    k.update(0);
    for (const e of eski) e.removeFromParent();
    for (const y of yeni) { ust.add(y); y.bind(ornek.skeleton, ornek.bindMatrix); }
    aksesuarTak(v, this.kemik.Head, s);
    this.kok.add(s);
    this.kok.rotation.y = yon;
    this.pozKur();
    this.kok.updateMatrixWorld(true);
    // Görüş dışındayken çizilmesin; küre oturmuş duruşa göre ve payla hesaplanır.
    for (const y of yeni) { y.computeBoundingSphere(); y.boundingSphere!.radius *= 1.35; }
  }

  private yer(k: string): THREE.Vector3 { return new THREE.Vector3().setFromMatrixPosition(this.kemik[k].matrixWorld); }
  private don(k: string, eksen: THREE.Vector3, aci: number): void { dunyadaDondur(this.kemik[k], this.q.setFromAxisAngle(eksen, aci)); }
  /** Kişinin önünde (d), sağında (s) ve ayak bastığı yerden yukarıda (h) bir nokta. */
  private nokta(s: number, h: number, d: number): THREE.Vector3 { return new THREE.Vector3(this.konum.x, this.taban0 + h, this.konum.z).addScaledVector(this.sag, s).addScaledVector(this.ileri, d); }

  private pozKur(): void {
    const { v } = this, K = this.kemik;
    this.ileri.set(Math.sin(this.yon), 0, Math.cos(this.yon));
    this.sag.set(-this.ileri.z, 0, this.ileri.x);
    this.kok.position.copy(this.konum);
    this.kok.updateMatrixWorld(true);
    const bacak = (y: 'L_' | 'R_', h: THREE.Vector3, kutup: THREE.Vector3) => ikiKemikIK(K[y + 'Thigh'], K[y + 'Calf'], K[y + 'Foot'], h, kutup);
    if (v.durus !== 'mangal') {
      const bagdas = v.durus === 'bagdas', kalca = this.nokta(0, bagdas ? 0.13 : 0.51, 0);
      this.kok.position.add(kalca.sub(this.yer('kok')));
      this.kok.updateMatrixWorld(true);
      if (bagdas) {
        this.don('Spine', this.sag, -0.1);
        // Bacaklar önde çaprazlanır, dizler yana açılır, ayaklar yan yatar.
        for (const [y, s] of [['L_', -1], ['R_', 1]] as const) {
          bacak(y, this.nokta(-s * 0.13, 0.09, 0.3 + (s > 0 ? 0.1 : 0)), this.ileri.clone().multiplyScalar(0.35).addScaledVector(this.sag, s).addScaledVector(DIKEY, 0.28));
          this.don(y + 'Foot', this.ileri, s * -1.0);
          this.don(y + 'Foot', DIKEY, s * 0.5);
        }
      } else for (const [y, s] of [['L_', -1], ['R_', 1]] as const) bacak(y, this.nokta(s * 0.13, 0.1, 0.42 + s * 0.04), this.ileri.clone().addScaledVector(DIKEY, 0.8).addScaledVector(this.sag, s * 0.14));
    }
    this.kok.updateMatrixWorld(true);
    // Ellerin dinlendiği yer: diz üstü, tezgâh ya da mangalın kenarı.
    const diz = (y: 'L_' | 'R_') => this.yer(y + 'Calf').lerp(this.yer(y + 'Thigh'), 0.22).add(new THREE.Vector3(0, 0.105, 0));
    if (v.durus === 'mangal') { this.el.sol.copy(this.nokta(-0.2, 1.13, 0.42)); this.el.sag.copy(this.nokta(0.16, 1.28, 0.42)); } else { this.el.sol.copy(diz('L_')); this.el.sag.copy(diz('R_')); }
    this.agiz.copy(this.yer('Head')).addScaledVector(this.ileri, 0.16).addScaledVector(this.sag, 0.05).add(new THREE.Vector3(0, -0.02, 0));
    this.taban = ['Spine1', 'Neck', 'Head', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', ...['L_', 'R_'].flatMap((y) => [1, 2, 3, 4].flatMap((n) => ['', '1', '2'].map((e) => `${y}Finger${n}${e}`)))].filter((k) => K[k]).map((k) => ({ k: K[k], q: K[k].quaternion.clone() }));
    this.kipirda(0);
    this.elindeki();
  }

  /** Mangalcının yelpazesi, çay içenin bardağı sağ ele bağlanır. */
  private elindeki(): void {
    if (this.v.durus !== 'mangal' && !this.v.cay) return;
    const el = this.kemik.R_Hand, a = new THREE.Group(), p = this.yer('R_Hand').lerp(this.yer('R_Finger2'), 1.05), ek = (g: THREE.BufferGeometry, renk: number, y: number) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: renk, roughness: 0.7 })); m.position.y = y; m.castShadow = true; a.add(m); };
    if (this.v.durus === 'mangal') { ek(new THREE.BoxGeometry(0.3, 0.012, 0.24).translate(0, 0, 0.17), 0xc9a565, 0); ek(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6).rotateX(Math.PI / 2), 0x7a5634, 0); } else { ek(new THREE.CylinderGeometry(0.03, 0.022, 0.075, 12), 0x9c3d12, 0.02); ek(new THREE.CylinderGeometry(0.045, 0.04, 0.008, 14), 0xf1ede4, -0.02); }
    a.position.copy(p); a.rotation.y = this.yon;
    a.updateMatrix();
    a.applyMatrix4(el.matrixWorld.clone().invert());
    el.add(a);
  }

  /** Soluk alma, baş çevirme, yelpaze sallama ve çay içme. */
  kipirda(dt: number): void {
    const t = (this.t += dt), K = this.kemik;
    for (const { k, q } of this.taban) k.quaternion.copy(q);
    this.kok.updateMatrixWorld(true);
    this.don('Spine1', this.sag, 0.012 * Math.sin(t * 1.5) - (this.v.durus === 'mangal' ? 0.16 : 0.05));
    const bak = 0.42 * Math.sin(t * 0.37) * Math.sin(t * 0.61 + 1), eg = this.v.durus === 'mangal' ? -0.3 : -0.04;
    this.don('Neck', this.sag, eg * 0.5); this.don('Head', this.sag, eg * 0.5);
    this.don('Neck', DIKEY, bak * 0.4); this.don('Head', DIKEY, bak * 0.6);
    const kol = (y: 'L_' | 'R_', h: THREE.Vector3, s: number) => ikiKemikIK(K[y + 'UpperArm'], K[y + 'Forearm'], K[y + 'Hand'], h, this.kutup.copy(DIKEY).multiplyScalar(-1).addScaledVector(this.sag, s * 0.55).addScaledVector(this.ileri, -0.35));
    kol('L_', this.el.sol, -1);
    this.v3.copy(this.el.sag);
    if (this.v.durus === 'mangal') {
      const calis = yumusakAdim(-0.35, 0.1, Math.sin(t * 0.8));
      this.v3.addScaledVector(DIKEY, 0.055 * Math.sin(t * 11) * calis).addScaledVector(this.sag, 0.03 * Math.sin(t * 5.5) * calis);
    } else if (this.v.cay) this.v3.lerp(this.agiz, yumusakAdim(0.72, 0.97, Math.sin(t * 0.55)));
    kol('R_', this.v3, 1);
    for (const y of ['L_', 'R_']) for (const n of [1, 2, 3, 4]) for (const [e, a] of [['', 0.4], ['1', 0.5], ['2', 0.3]] as const) K[`${y}Finger${n}${e}`]?.quaternion.multiply(this.q.setFromAxisAngle(PARMAK_EKSENI, a * (y === 'R_' && (this.v.cay || this.v.durus === 'mangal') ? 1.9 : 0.6)));
  }
}
const PARMAK_EKSENI = new THREE.Vector3(0, 0, 1);

const DUMAN_ADET = 16;
/** Yanan mangalların dumanı: hareketi ekran kartında hesaplanır. */
function dumanKur(ocaklar: readonly Yer2[], zaman: { value: number }, olcek: { value: number }): THREE.Points {
  const kon: number[] = [], bilgi: number[] = [];
  for (const o of ocaklar) for (let i = 0; i < DUMAN_ADET; i++) { const baca = i % 4 > 0, [x, z] = dunyada(o, 0, baca ? -0.1 : 0.12); kon.push(x, zeminY(x, z) + (baca ? 3.2 : 1.05), z); bilgi.push(i / DUMAN_ADET, baca ? 1 : 0.45); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(kon, 3));
  g.setAttribute('bilgi', new THREE.Float32BufferAttribute(bilgi, 2));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { zaman, olcek },
    vertexShader: 'attribute vec2 bilgi; uniform float zaman, olcek; varying float a; void main(){ float t = fract(zaman * .17 + bilgi.x), s = bilgi.x * 40.; vec3 k = position + vec3(t * t * 1.5 + sin(s + zaman) * .12 * t, t * 2.6 * bilgi.y, t * t * .5 + cos(s * 1.7 + zaman * .8) * .12 * t); a = smoothstep(0., .12, t) * (1. - t) * .34 * bilgi.y; vec4 p = modelViewMatrix * vec4(k, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min((.22 + t * 1.1) * olcek / max(.1, -p.z), 220.); }',
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .1, d) * a; if (k < .004) discard; gl_FragColor = vec4(vec3(.62, .64, .66), k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  p.frustumCulled = false;
  p.renderOrder = 3;
  return p;
}

/** Banehane'de mangal yapan, çardakta ve kilimde oturan insanlar. Yaklaşınca yüklenir. */
export class Piknikciler {
  readonly grup = new THREE.Group();
  private kisiler: Piknikci[] = [];
  private masalar = PIKNIK.filter((p) => p.dolu);
  private orta: THREE.Vector3;
  private adet = KISILER.length;
  private yukleniyor = false;
  private duman: THREE.Points;
  private zaman = { value: 0 };
  private olcek = { value: 600 };

  constructor(fizik: Fizik, private varlik: Varliklar) {
    const n = this.masalar.length;
    this.orta = new THREE.Vector3(this.masalar.reduce((t, p) => t + p.x, 0) / n, 0, this.masalar.reduce((t, p) => t + p.z, 0) / n);
    this.duman = dumanKur(this.masalar.map((p) => p.mangal), this.zaman, this.olcek);
    this.grup.add(this.duman);
    for (const v of KISILER) { const y = this.yerBul(v), yari = v.durus === 'mangal' ? 0.6 : 0.22; fizik.dunya.createCollider(RAPIER.ColliderDesc.capsule(yari, 0.26).setTranslation(y.x, y.y + yari + 0.28 + (v.durus === 'bank' ? 0.4 : 0), y.z)); }
  }

  /** Kişinin yeri ve baktığı yön. */
  private yerBul(v: PiknikciVerisi): { x: number; y: number; z: number; yon: number } {
    const p = this.masalar[v.masa];
    const [o, lx, lz, aci, h] = v.durus === 'mangal' ? [p.mangal, 0.05, 0.92, Math.PI, 0] as const
      : v.durus === 'bank' ? ((a) => [p, Math.sin(a) * 1.86, Math.cos(a) * 1.86, a + Math.PI, 0.1] as const)((v.yer[0] * Math.PI) / 180)
        : [p.kilim!, v.yer[0], v.yer[1], (v.yer[2] * Math.PI) / 180, 0.065] as const;
    const [x, z] = dunyada(o, lx, lz);
    return { x, z, y: zeminY(x, z) + h, yon: o.yon + aci };
  }

  /** Kalite ayarına göre gösterilecek kişi sayısı. */
  sayiAyarla(n: number): void { this.adet = n; }

  private async yukle(): Promise<void> {
    this.yukleniyor = true;
    try {
      const m: Record<string, SadeModel> = {};
      for (const ad of ['erkek', 'kadin']) m[ad] = await hafifModel(this.varlik, ad);
      for (const [i, v] of KISILER.entries()) {
        // Her kareye bir kişi: oyun takılmasın.
        await new Promise((r) => setTimeout(r, 30));
        const y = this.yerBul(v), k = new Piknikci(v, y.yon, y.x, y.y, y.z, m[v.model], i);
        this.kisiler.push(k);
        this.grup.add(k.kok);
      }
    } catch (h) { console.error('Piknikçiler yüklenemedi', h); }
  }

  guncelle(dt: number, goz: THREE.Vector3, ekranBoyu: number, gorus: number): void {
    const uz = Math.hypot(goz.x - this.orta.x, goz.z - this.orta.z);
    this.duman.visible = uz < 190;
    if (!this.yukleniyor && uz < YUKLEME) void this.yukle();
    if (uz > GORUNME + 60) { for (const k of this.kisiler) k.kok.visible = false; return; }
    this.zaman.value += dt;
    this.olcek.value = ekranBoyu / (2 * Math.tan((gorus * Math.PI) / 360));
    this.kisiler.forEach((k, i) => {
      const d = k.konum.distanceTo(goz);
      k.kok.visible = i < this.adet && d < GORUNME;
      if (k.kok.visible && d < HAREKET) k.kipirda(dt);
    });
  }
}
