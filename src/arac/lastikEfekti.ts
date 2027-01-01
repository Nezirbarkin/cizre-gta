import * as THREE from 'three';
import type { Yuzey } from '../dunya/yuzey';
import type { Arac } from './arac';
import { Parcaciklar } from './parcacik';

const IZ_ADET = 420, IZ_EN = 0.085;
/** Motorun tütmeye başladığı hasar. */
const DUMAN_HASARI = 58;

/** Kayan ve toprakta dönen lastiklerin kaldırdığı toz, yerde kalan lastik izi ve hasarlı motorun dumanı. */
export class LastikEfekti {
  readonly grup = new THREE.Group();
  private toz = new Parcaciklar(90, 0xcbb189, { buyume: 1.15, enCok: 0.45, sonum: 0.42 });
  private duman = new Parcaciklar(46, 0x5b5752, { buyume: 0.75, enCok: 0.42, sonum: 0.3 });
  private dumanZ = 0;
  private v = new THREE.Vector3();
  private birikim = 0;
  private izKon = new Float32Array(IZ_ADET * 12);
  private izRenk = new Float32Array(IZ_ADET * 16);
  private izSira = 0;
  private iz: THREE.Mesh;
  private son: ({ sol: THREE.Vector3; sag: THREE.Vector3; orta: THREE.Vector3; guc: number } | null)[] = [null, null, null, null];

  constructor() {
    const i = new THREE.BufferGeometry(), idx: number[] = [];
    for (let k = 0; k < IZ_ADET; k++) idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2);
    i.setAttribute('position', new THREE.BufferAttribute(this.izKon, 3).setUsage(THREE.DynamicDrawUsage));
    i.setAttribute('color', new THREE.BufferAttribute(this.izRenk, 4).setUsage(THREE.DynamicDrawUsage));
    i.setIndex(idx);
    this.iz = new THREE.Mesh(i, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.iz.frustumCulled = false;
    this.grup.add(this.iz, this.toz.nokta, this.duman.nokta);
  }

  sifirla(): void {
    this.toz.sifirla();
    this.duman.sifirla();
    this.izRenk.fill(0);
    this.son.fill(null);
    this.iz.geometry.attributes.color.needsUpdate = true;
  }

  /** dumanYeri: kaputun altında, dumanın çıktığı rastgele bir nokta. */
  guncelle(a: Arac, yuzey: (x: number, z: number) => Yuzey, dumanYeri: (h: THREE.Vector3) => THREE.Vector3, ekranBoyu: number, gorus: number, dt: number): void {
    const hiz = Math.abs(a.ileriHiz);
    this.birikim += dt * 42;
    const uret = Math.floor(this.birikim);
    this.birikim -= uret;
    a.tekerler.forEach((t, i) => {
      if (!t.temas) { this.son[i] = null; return; }
      const y = yuzey(t.nokta.x, t.nokta.z);
      this.izBirak(a, i, t.nokta, t.kayma * (y.toz > 0.9 ? 0.45 : 1));
      if (t.on) return;
      const yogun = Math.min(1, t.kayma * (0.35 + y.toz * 0.65) + (y.toz > 0.9 ? Math.max(0, hiz - 3) / 22 : 0));
      for (let k = 0; k < uret; k++) if (Math.random() < yogun) this.tozAt(t.nokta, a, yogun);
    });
    const h = a.durum.hasar;
    if (h > DUMAN_HASARI && (this.dumanZ -= dt) <= 0) {
      this.dumanZ = 0.16 - ((h - DUMAN_HASARI) / (100 - DUMAN_HASARI)) * 0.09;
      const p = dumanYeri(this.v), g = a.govde.linvel(), r = () => Math.random() - 0.5;
      this.duman.ekle(p.x, p.y, p.z, g.x * 0.55 + r() * 0.4, 1.3 + Math.random() * 0.7, g.z * 0.55 + r() * 0.4, 1.5 + Math.random(), 0.3 + Math.random() * 0.2);
    }
    this.toz.guncelle(ekranBoyu, gorus, dt);
    this.duman.guncelle(ekranBoyu, gorus, dt);
  }

  private tozAt(p: THREE.Vector3, a: Arac, guc: number): void {
    const v = a.govde.linvel(), r = () => Math.random() - 0.5;
    this.toz.ekle(p.x + r() * 0.2, p.y + 0.12, p.z + r() * 0.2, v.x * 0.22 + r() * 1.3, 0.5 + Math.random() * 0.8, v.z * 0.22 + r() * 1.3, 0.7 + Math.random() * 0.7 * (0.5 + guc), 0.35 + Math.random() * 0.25);
  }

  private izBirak(a: Arac, i: number, p: THREE.Vector3, kayma: number): void {
    const s = this.son[i];
    if (kayma < 0.12) { this.son[i] = null; return; }
    const guc = Math.min(0.62, kayma * 0.7);
    if (s && s.orta.distanceToSquared(p) < 0.03) return;
    const v = a.govde.linvel(), l = Math.hypot(v.x, v.z) || 1, nx = (-v.z / l) * IZ_EN, nz = (v.x / l) * IZ_EN;
    const yeni = { sol: new THREE.Vector3(p.x + nx, p.y + 0.023, p.z + nz), sag: new THREE.Vector3(p.x - nx, p.y + 0.023, p.z - nz), orta: p.clone(), guc };
    if (s && s.orta.distanceToSquared(p) < 4) {
      const k = this.izSira = (this.izSira + 1) % IZ_ADET;
      [s.sol, s.sag, yeni.sol, yeni.sag].forEach((q, j) => { q.toArray(this.izKon, k * 12 + j * 3); this.izRenk.set([0.035, 0.03, 0.027, j < 2 ? s.guc : guc], k * 16 + j * 4); });
      this.iz.geometry.attributes.position.needsUpdate = this.iz.geometry.attributes.color.needsUpdate = true;
    }
    this.son[i] = yeni;
  }
}
