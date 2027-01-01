import * as THREE from 'three';
import { Parcaciklar } from '../arac/parcacik';

const IZ = 48, IZ_BOYU = 7, HIZ = 260;
interface Iz { bas: THREE.Vector3; yon: THREE.Vector3; uzun: number; t: number; acik: boolean }

/** Mermi izleri, namlu alevi ve merminin değdiği yerden kalkan toz. Kan yoktur. */
export class MermiEfekti {
  readonly grup = new THREE.Group();
  private iz: Iz[] = Array.from({ length: IZ }, () => ({ bas: new THREE.Vector3(), yon: new THREE.Vector3(), uzun: 0, t: 0, acik: false }));
  private sira = 0;
  private cizgi: THREE.LineSegments;
  private kon = new Float32Array(IZ * 6);
  private renk = new Float32Array(IZ * 6);
  private toz = new Parcaciklar(90, 0xb9a98c, { buyume: 1.1, enCok: 0.5, sonum: 1.1 });
  private duman = new Parcaciklar(80, 0x3a3836, { buyume: 1.6, enCok: 0.5, sonum: 0.5 });
  private kivilcim = new Parcaciklar(70, 0xffd79a, { buyume: 0, enCok: 1, sonum: 7 });
  private alev: { m: THREE.Sprite; t: number }[] = [];
  private v = new THREE.Vector3();

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.kon, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.renk, 3).setUsage(THREE.DynamicDrawUsage));
    this.cizgi = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.cizgi.frustumCulled = false;
    this.cizgi.visible = false;
    const doku = alevDokusu();
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: doku, color: new THREE.Color(2.6, 1.9, 1.1), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
      m.visible = false;
      this.alev.push({ m, t: 0 });
      this.grup.add(m);
    }
    this.grup.add(this.cizgi, this.toz.nokta, this.duman.nokta, this.kivilcim.nokta);
  }

  /** Namludan hedefe uçan iz ve namludaki alev. */
  at(bas: THREE.Vector3, son: THREE.Vector3, alevli = true): void {
    const i = this.iz[(this.sira = (this.sira + 1) % IZ)];
    i.bas.copy(bas);
    i.yon.copy(son).sub(bas);
    i.uzun = i.yon.length();
    i.yon.divideScalar(Math.max(i.uzun, 1e-3));
    i.t = 0;
    i.acik = i.uzun > 1.5;
    if (!alevli) return;
    const a = this.alev.reduce((x, y) => (y.t < x.t ? y : x));
    a.t = 0.05;
    a.m.position.copy(bas).addScaledVector(i.yon, 0.07);
    a.m.scale.setScalar(0.26 + Math.random() * 0.16);
    a.m.material.rotation = Math.random() * 6.28;
    a.m.visible = true;
  }

  /** Merminin değdiği yer. maden: araç gövdesi, kıvılcım çıkar. */
  degdi(p: THREE.Vector3, n: { x: number; y: number; z: number } | null, maden: boolean): void {
    const r = () => Math.random() - 0.5, N = n ?? { x: 0, y: 1, z: 0 };
    for (let i = 0; i < (maden ? 1 : 3); i++) this.toz.ekle(p.x + N.x * 0.04, p.y + N.y * 0.04, p.z + N.z * 0.04, N.x * 1.3 + r() * 0.9, N.y * 1.3 + 0.35 + r() * 0.7, N.z * 1.3 + r() * 0.9, 0.5 + Math.random() * 0.35, 0.07);
    for (let i = 0; i < (maden ? 6 : 1); i++) this.kivilcim.ekle(p.x, p.y, p.z, N.x * 2.5 + r() * 4, N.y * 2.5 + 1.2 + r() * 3, N.z * 2.5 + r() * 4, 0.12 + Math.random() * 0.14, 0.035);
  }

  /** Bozulan araçtan ya da helikopterden çıkan duman. */
  tut(x: number, y: number, z: number, boy = 0.35): void { const r = () => Math.random() - 0.5; this.duman.ekle(x + r() * 0.5, y, z + r() * 0.5, r() * 0.7, 1.2 + Math.random() * 0.6, r() * 0.7, 1.3 + Math.random() * 0.6, boy); }

  sifirla(): void {
    for (const i of this.iz) i.acik = false;
    for (const a of this.alev) { a.t = 0; a.m.visible = false; }
    this.toz.sifirla(); this.duman.sifirla(); this.kivilcim.sifirla();
  }

  guncelle(ekranBoyu: number, gorus: number, dt: number): void {
    let n = 0;
    for (const i of this.iz) {
      if (!i.acik) continue;
      const on = i.t * HIZ, arka = Math.max(0, on - IZ_BOYU);
      i.t += dt;
      if (arka >= i.uzun) { i.acik = false; continue; }
      const u = Math.min(i.uzun, on + HIZ * dt * 0.5);
      this.v.copy(i.bas).addScaledVector(i.yon, arka).toArray(this.kon, n * 6);
      this.v.copy(i.bas).addScaledVector(i.yon, u).toArray(this.kon, n * 6 + 3);
      this.renk.set([0.12, 0.09, 0.05, 1.5, 1.15, 0.62], n * 6);
      n++;
    }
    this.cizgi.visible = n > 0;
    if (n) { const g = this.cizgi.geometry; g.setDrawRange(0, n * 2); g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }
    for (const a of this.alev) if (a.t > 0 && (a.t -= dt) <= 0) a.m.visible = false;
    for (const p of [this.toz, this.duman, this.kivilcim]) p.guncelle(ekranBoyu, gorus, dt);
  }
}

/** Yıldız biçimli parlama. */
function alevDokusu(): THREE.Texture {
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = (x / (N - 1)) * 2 - 1, b = (y / (N - 1)) * 2 - 1, r = Math.hypot(a, b), k = Math.atan2(b, a), kol = 0.35 + 0.65 * Math.abs(Math.cos(k * 2.5)) ** 5, v = Math.max(0, 1 - r / kol), c = Math.min(1, v * 1.2 + Math.max(0, 1 - r * 2.6));
    d.set([255, 235, 190, Math.round(255 * c * Math.max(0, 1 - r))], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
