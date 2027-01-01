import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type V3 = [number, number, number];
export type V2 = [number, number];
/** boya: kaporta, mat: lastik ve plastik, parlak: krom ve jant, cam: saydam, far/stop/geri: ışıklar, tepe: yanıp sönen tepe lambası. */
export const MALZEMELER = ['boya', 'mat', 'parlak', 'cam', 'far', 'stop', 'geri', 'tepe'] as const;
export type AracMalzemesi = (typeof MALZEMELER)[number];
export type AracMalzemeleri = Record<AracMalzemesi, THREE.Material>;
interface KutuAyari { donus?: V3; yuvarlak?: number }

/** Araç parçalarını biriktirir, malzemeye göre birleştirip tek seferde çizilecek hâle getirir. */
export class Montaj {
  private parcalar = new Map<AracMalzemesi, THREE.BufferGeometry[]>();
  private c = new THREE.Color();
  private c2 = new THREE.Color();
  /** Verilirse bundan sonra eklenen bütün parçalar bu matrisle taşınır. */
  taban: THREE.Matrix4 | null = null;

  /** toz: noktanın yüksekliğine göre 0..1 kir oranı (yalnızca kaporta). */
  constructor(private toz?: (p: THREE.Vector3) => number) {}

  ekle(mal: AracMalzemesi, kaynak: THREE.BufferGeometry, renk: THREE.ColorRepresentation, yer?: THREE.Matrix4): void {
    const g = kaynak.index ? kaynak.toNonIndexed() : kaynak;
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    if (yer) g.applyMatrix4(yer);
    if (this.taban) g.applyMatrix4(this.taban);
    const p = g.attributes.position, r = new Float32Array(p.count * 3), n = new THREE.Vector3();
    this.c.set(renk);
    for (let i = 0; i < p.count; i++) {
      this.c2.copy(this.c);
      if (this.toz && mal === 'boya') this.c2.lerp(TOZ, this.toz(n.fromBufferAttribute(p, i)));
      this.c2.toArray(r, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(r, 3));
    this.parcalar.set(mal, [...(this.parcalar.get(mal) ?? []), g]);
  }

  /** (u, v) → nokta işlevinden yumuşak yüzey örer. */
  izgara(mal: AracMalzemesi, renk: THREE.ColorRepresentation, n: number, m: number, f: (u: number, v: number) => V3): void {
    const kon: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) kon.push(...f(i / n, j / m));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(kon, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.ekle(mal, g, renk);
  }

  /** Düz çokgen (delikli olabilir); 2B noktalar 'f' ile uzaya taşınır. */
  levha(mal: AracMalzemesi, renk: THREE.ColorRepresentation, dis: V2[], f: (a: number, b: number) => V3, delikler: V2[][] = []): void {
    const s = new THREE.Shape(dis.map((p) => new THREE.Vector2(...p)));
    s.holes.push(...delikler.map((d) => new THREE.Path(d.map((p) => new THREE.Vector2(...p)))));
    const g = new THREE.ShapeGeometry(s).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i), p.getY(i)));
    g.computeVertexNormals();
    this.ekle(mal, g, renk);
  }

  kutu(mal: AracMalzemesi, renk: THREE.ColorRepresentation, k: V3, boy: V3, a: KutuAyari = {}): void {
    // Küçük parçalarda yuvarlak köşe görünmez; üçgen harcamamak için düz ya da tek dilimli yapılır.
    const enBuyuk = Math.max(...boy), r = enBuyuk < 0.1 ? 0 : a.yuvarlak ?? 0, dilim = r >= 0.04 && enBuyuk > 0.25 ? 2 : 1;
    this.ekle(mal, r ? new RoundedBoxGeometry(...boy, dilim, Math.min(r, ...boy.map((b) => b / 2 - 1e-4))) : new THREE.BoxGeometry(...boy), renk, yer(k, a.donus));
  }

  silindir(mal: AracMalzemesi, renk: THREE.ColorRepresentation, k: V3, r: number, boy: number, donus: V3, kenar = 16): void {
    this.ekle(mal, new THREE.CylinderGeometry(r, r, boy, kenar), renk, yer(k, donus));
  }

  cubuk(mal: AracMalzemesi, renk: THREE.ColorRepresentation, noktalar: V3[], r: number, kenar = 5): void {
    const e = new THREE.CatmullRomCurve3(noktalar.map((p) => new THREE.Vector3(...p)));
    this.ekle(mal, new THREE.TubeGeometry(e, Math.max(2, noktalar.length * 2), r, kenar), renk);
  }

  /** Şimdiye kadar eklenen malzemeler. */
  get malzemeler(): AracMalzemesi[] { return [...this.parcalar.keys()]; }

  geometri(mal: AracMalzemesi): THREE.BufferGeometry {
    const l = this.parcalar.get(mal) ?? [], g = mergeVertices(mergeGeometries(l), 1e-5);
    l.forEach((x) => x.dispose());
    this.parcalar.delete(mal);
    return g;
  }

  bitir(mal: AracMalzemeleri): THREE.Group {
    const grup = new THREE.Group();
    for (const ad of [...this.parcalar.keys()]) {
      const m = new THREE.Mesh(this.geometri(ad), mal[ad]);
      m.name = ad;
      m.castShadow = ad === 'boya';
      m.receiveShadow = ad !== 'cam';
      if (ad === 'cam') m.renderOrder = 2;
      grup.add(m);
    }
    return grup;
  }
}

const TOZ = new THREE.Color(0xa98f6b);

export function yer(k: V3, donus: V3 = [0, 0, 0]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(...k), new THREE.Quaternion().setFromEuler(new THREE.Euler(...donus)), new THREE.Vector3(1, 1, 1));
}
