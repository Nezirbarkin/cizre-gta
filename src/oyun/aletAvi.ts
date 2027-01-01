import * as THREE from 'three';
import veri from '../veri/aletler.json';
import { ustY } from '../dunya/yuzey';
import { aletModeli, type AletBicimi } from '../gorev/nesneler';

export const ALETLER = veri.liste as unknown as readonly { bicim: AletBicimi; ad: string; yer: [number, number] }[];
export const ALET_PARASI = veri.para;
/** Kaçıncı parçada ne kadar ek ödül verilir. */
export const ALET_ODULLERI: Readonly<Record<string, number>> = veri.oduller;
const GORUNME = 85, SINYAL = 24, HARITA = 60;

/** Dedenin şehre dağılmış alet takımı: yaklaşınca çınlar, üstüne yürüyünce alınır. */
export class AletAvi {
  readonly bulunan = new Set<number>();
  /** Yönetimden kapatılınca aletler görünmez ve toplanmaz; bulunanlar sende kalır. */
  acik = true;
  private modeller = new Map<number, THREE.Group>();
  private zaman = 0;
  private sinyalZ = 0;
  private hale: THREE.Mesh;

  constructor(private sahne: THREE.Object3D, private o: { alindi: (no: number) => void; cinla: (x: number, z: number) => void }) {
    this.hale = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2d48a, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
  }

  kur(l: Iterable<number>): void {
    this.bulunan.clear();
    for (const n of l) this.bulunan.add(n);
    for (const m of this.modeller.values()) m.removeFromParent();
    this.modeller.clear();
  }

  /** Küçük haritada gösterilecek kadar yakındaki aletler. */
  yakindakiler(x: number, z: number): { x: number; z: number }[] {
    return !this.acik ? [] : ALETLER.flatMap((a, i) => (!this.bulunan.has(i) && Math.hypot(a.yer[0] - x, a.yer[1] - z) < HARITA ? [{ x: a.yer[0], z: a.yer[1] }] : []));
  }

  /** Aranacak en yakın semt. Aletin tam yeri söylenmez: 40 metrelik karenin ortası verilir. */
  aramaYeri(x: number, z: number): { x: number; z: number } | null {
    let en: { x: number; z: number } | null = null, uz = Infinity;
    if (this.acik) ALETLER.forEach(({ yer: [a, b] }, i) => { const u = Math.hypot(a - x, b - z); if (!this.bulunan.has(i) && u < uz) { uz = u; en = { x: Math.round(a / 40) * 40, z: Math.round(b / 40) * 40 }; } });
    return en;
  }

  kare(dt: number, k: { x: number; y: number; z: number }, yaya: boolean): void {
    this.zaman += dt;
    this.sinyalZ -= dt;
    ALETLER.forEach((a, i) => {
      const uz = Math.hypot(a.yer[0] - k.x, a.yer[1] - k.z);
      let m = this.modeller.get(i);
      if (!this.acik || this.bulunan.has(i) || uz > GORUNME) { if (m) { m.removeFromParent(); this.modeller.delete(i); } return; }
      if (!m) {
        const y = ustY(a.yer[0], a.yer[1]), h = this.hale.clone(), alet = aletModeli(a.bicim);
        m = new THREE.Group();
        alet.scale.setScalar(1.5);
        h.position.y = 0.05;
        m.position.set(a.yer[0], y, a.yer[1]);
        m.add(alet, h);
        this.modeller.set(i, m);
        this.sahne.add(m);
      }
      const alet = m.children[0];
      alet.position.y = 0.72 + Math.sin(this.zaman * 2 + i) * 0.07;
      alet.rotation.set(0.25, this.zaman * 1.4 + i, 0);
      if (uz < SINYAL && this.sinyalZ <= 0) { this.sinyalZ = 1.1 + uz * 0.07; this.o.cinla(a.yer[0], a.yer[1]); }
      if (yaya && uz < 1.3 && Math.abs(k.y - m.position.y) < 1.6) {
        this.bulunan.add(i);
        m.removeFromParent();
        this.modeller.delete(i);
        this.o.alindi(i);
      }
    });
  }
}
