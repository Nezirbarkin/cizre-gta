import * as THREE from 'three';
import { sinirla } from '../cekirdek/matematik';
import { RENKLER, RENK_SURUMU } from '../cekirdek/renkler';

export type IsaretTuru = 'gorev' | 'yaris' | 'garaj' | 'isaret' | 'is' | 'giyim' | 'silah';

/** Sekiz köşeli taş yıldızının çerçevesi; ortası boştur. */
function yildiz(dis: number, kalinlik: number): THREE.Shape {
  const nokta = (r: number) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, R = i % 2 ? r * 0.765 : r; return new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R); });
  const s = new THREE.Shape(nokta(dis));
  s.holes.push(new THREE.Path(nokta(dis - kalinlik)));
  return s;
}

let ortak: { halka: THREE.BufferGeometry; isik: THREE.BufferGeometry; elmas: THREE.BufferGeometry } | undefined;
function geometriler() {
  if (ortak) return ortak;
  const halka = new THREE.ShapeGeometry([yildiz(1, 0.13), yildiz(0.72, 0.05)]).rotateX(-Math.PI / 2);
  const isik = new THREE.CylinderGeometry(0.78, 0.78, 1, 24, 1, true).translate(0, 0.5, 0), n = isik.attributes.position, r = new Float32Array(n.count * 4);
  for (let i = 0; i < n.count; i++) r.set([1, 1, 1, n.getY(i) > 0.5 ? 0 : 0.5], i * 4);
  isik.setAttribute('color', new THREE.BufferAttribute(r, 4));
  return (ortak = { halka, isik, elmas: new THREE.OctahedronGeometry(1).scale(0.62, 1, 0.62) });
}

/** Yerde dönen sekiz köşeli yıldız ve üstünde yükselen ışık: gidilecek yeri gösterir. */
export class Isaret {
  readonly kok = new THREE.Group();
  private halka: THREE.Mesh;
  private isik: THREE.Mesh;
  private elmas: THREE.Mesh | null = null;
  private mal: THREE.MeshBasicMaterial[] = [];
  private isikMal: THREE.MeshBasicMaterial;
  private zaman = 0;
  private boyaNo = -1;

  /** tepe: verilirse o yükseklikte süzülen küçük bir elmas da çizilir (kişilerin başının üstü). */
  constructor(private tur: IsaretTuru, private yaricap: number, private tepe = 0) {
    const g = geometriler(), renk = RENKLER[tur], m = (a: THREE.MeshBasicMaterialParameters) => { const x = new THREE.MeshBasicMaterial({ color: renk, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false, ...a }); this.mal.push(x); return x; };
    this.halka = new THREE.Mesh(g.halka, m({ opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.isik = new THREE.Mesh(g.isik, (this.isikMal = m({ vertexColors: true, opacity: 0.8 })));
    this.halka.scale.setScalar(yaricap);
    this.isik.scale.set(yaricap, 3.2, yaricap);
    this.halka.renderOrder = this.isik.renderOrder = 2;
    this.kok.add(this.halka, this.isik);
    if (tepe) { this.elmas = new THREE.Mesh(g.elmas, m({ depthWrite: true, opacity: 1 })); this.elmas.scale.setScalar(0.16); this.kok.add(this.elmas); }
    this.kok.visible = false;
  }

  goster(x: number, y: number, z: number): void {
    this.kok.visible = true;
    this.kok.position.set(x, y, z);
  }

  gizle(): void {
    this.kok.visible = false;
  }

  /** Uzaktan da seçilsin diye ışık, göz uzaklaştıkça yükselir. */
  guncelle(dt: number, goz: THREE.Vector3): void {
    if (!this.kok.visible) return;
    if (this.boyaNo !== RENK_SURUMU.no) { this.boyaNo = RENK_SURUMU.no; for (const m of this.mal) m.color.set(RENKLER[this.tur]); }
    this.zaman += dt;
    const uz = Math.hypot(goz.x - this.kok.position.x, goz.z - this.kok.position.z);
    this.halka.position.y = 0.05;
    this.halka.rotation.y = this.zaman * 0.5;
    this.halka.scale.setScalar(this.yaricap * (1 + Math.sin(this.zaman * 2.6) * 0.035));
    this.isik.scale.y = 2.6 + Math.min(26, uz * 0.16);
    // İçine girince görüşü boyamasın.
    this.isikMal.opacity = 0.8 * sinirla((uz - this.yaricap - 4.5) / 8, 0.12, 1);
    if (this.elmas) { this.elmas.position.y = this.tepe + Math.sin(this.zaman * 2.2) * 0.05; this.elmas.rotation.y = this.zaman * 1.4; }
  }
}
