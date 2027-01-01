import * as THREE from 'three';
import { parlak } from '../grafik/yuzeyler';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { KasaAdi, NesneAdi } from './adim';

/** Görevlerde ve şehirde bulunan küçük eşyalar. Hepsi kodla kurulur; tek malzeme, renkler köşelerdedir. */
type U3 = readonly [number, number, number];
export const ALET_BICIMLERI = ['cekic', 'anahtar', 'tornavida', 'pense', 'testere', 'terazi', 'ege', 'kriko', 'mengene', 'yagdanlik'] as const;
export type AletBicimi = (typeof ALET_BICIMLERI)[number];

const DEMIR = '#aab0b4', KOYU = '#3b3f43', AHSAP = '#9a6a3c', PIRINC = '#c99a45', KIRMIZI = '#b23a2a';

export class Kurucu {
  private l: THREE.BufferGeometry[] = [];
  private ekle(g: THREE.BufferGeometry, renk: string, yer: U3, don: U3): this {
    const h = g.index ? g.toNonIndexed() : g, n = h.attributes.position.count, c = new THREE.Color(renk), r = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) r.set([c.r, c.g, c.b], i * 3);
    h.setAttribute('color', new THREE.BufferAttribute(r, 3));
    h.deleteAttribute('uv');
    this.l.push(h.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...yer), new THREE.Quaternion().setFromEuler(new THREE.Euler(...don)), new THREE.Vector3(1, 1, 1))));
    return this;
  }
  kutu(renk: string, yer: U3, boy: U3, don: U3 = [0, 0, 0]): this { return this.ekle(new THREE.BoxGeometry(...boy), renk, yer, don); }
  boru(renk: string, yer: U3, r: number, boy: number, don: U3 = [0, 0, 0], r2 = r, n = 14): this { return this.ekle(new THREE.CylinderGeometry(r2, r, boy, n), renk, yer, don); }
  halka(renk: string, yer: U3, r: number, kalin: number, don: U3 = [0, 0, 0], yay = Math.PI * 2): this { return this.ekle(new THREE.TorusGeometry(r, kalin, 8, 22, yay), renk, yer, don); }
  kure(renk: string, yer: U3, r: number, olcek: U3 = [1, 1, 1]): this { return this.ekle(new THREE.SphereGeometry(r, 14, 10).scale(...olcek), renk, yer, [0, 0, 0]); }
  bitir(): THREE.BufferGeometry { return mergeGeometries(this.l)!; }
}
const Y = Math.PI / 2;

const ALET: Record<AletBicimi, () => THREE.BufferGeometry> = {
  cekic: () => new Kurucu().boru(AHSAP, [0, 0, 0], 0.02, 0.34, [0, 0, 0], 0.016).kutu(DEMIR, [0.015, 0.17, 0], [0.13, 0.045, 0.045]).boru(DEMIR, [0.09, 0.17, 0], 0.03, 0.035, [0, 0, Y]).kutu(DEMIR, [-0.075, 0.165, 0], [0.07, 0.018, 0.04], [0, 0, 0.3]).bitir(),
  anahtar: () => new Kurucu().kutu(DEMIR, [0, 0, 0], [0.035, 0.26, 0.014]).halka(DEMIR, [0, 0.165, 0], 0.036, 0.013).halka(DEMIR, [0, -0.17, 0], 0.036, 0.014, [0, 0, -Math.PI * 0.75], Math.PI * 1.45).bitir(),
  tornavida: () => new Kurucu().boru(KIRMIZI, [0, -0.09, 0], 0.024, 0.13, [0, 0, 0], 0.02, 8).boru(DEMIR, [0, 0.08, 0], 0.008, 0.22).kutu(DEMIR, [0, 0.195, 0], [0.02, 0.025, 0.004]).bitir(),
  pense: () => new Kurucu().kutu(KIRMIZI, [-0.035, -0.09, 0], [0.022, 0.18, 0.018], [0, 0, -0.18]).kutu(KIRMIZI, [0.035, -0.09, 0], [0.022, 0.18, 0.018], [0, 0, 0.18]).boru(DEMIR, [0, 0.01, 0], 0.026, 0.026, [Y, 0, 0]).kutu(DEMIR, [-0.013, 0.07, 0], [0.022, 0.11, 0.02], [0, 0, -0.06]).kutu(DEMIR, [0.013, 0.07, 0], [0.022, 0.11, 0.02], [0, 0, 0.06]).bitir(),
  testere: () => { const k = new Kurucu().kutu(DEMIR, [0.06, 0, 0], [0.36, 0.075, 0.004]).kutu(AHSAP, [-0.17, 0, 0], [0.1, 0.12, 0.026]).kutu(KOYU, [-0.17, 0, 0], [0.05, 0.055, 0.028]); for (let i = 0; i < 16; i++) k.kutu(DEMIR, [-0.1 + i * 0.0215, -0.038, 0], [0.013, 0.013, 0.004], [0, 0, Math.PI / 4]); return k.bitir(); },
  terazi: () => new Kurucu().kutu('#d9a521', [0, 0, 0], [0.4, 0.06, 0.028]).kutu('#c8e86a', [0, 0.012, 0], [0.07, 0.03, 0.031]).boru('#c8e86a', [-0.14, 0, 0], 0.018, 0.031, [Y, 0, 0]).boru('#c8e86a', [0.14, 0, 0], 0.018, 0.031, [Y, 0, 0]).kutu(KOYU, [0, 0.012, 0], [0.004, 0.032, 0.033]).bitir(),
  ege: () => new Kurucu().kutu(KOYU, [0, 0.07, 0], [0.032, 0.24, 0.01]).boru(AHSAP, [0, -0.1, 0], 0.018, 0.12, [0, 0, 0], 0.013).boru(PIRINC, [0, -0.045, 0], 0.015, 0.02).bitir(),
  kriko: () => new Kurucu().boru(KIRMIZI, [0, -0.06, 0], 0.055, 0.16, [0, 0, 0], 0.045).kutu(KIRMIZI, [0, -0.145, 0], [0.15, 0.02, 0.13]).boru(DEMIR, [0, 0.06, 0], 0.024, 0.12).boru(KOYU, [0, 0.13, 0], 0.036, 0.022).boru(DEMIR, [0.09, -0.08, 0], 0.011, 0.14, [0, 0, 1.1]).bitir(),
  mengene: () => new Kurucu().kutu('#2f5d7c', [0, -0.08, 0], [0.14, 0.05, 0.1]).kutu('#2f5d7c', [-0.045, 0, 0], [0.045, 0.12, 0.09]).kutu('#2f5d7c', [0.06, 0, 0], [0.035, 0.12, 0.09]).boru(DEMIR, [0.12, -0.02, 0], 0.013, 0.16, [0, 0, Y]).boru(DEMIR, [0.2, -0.02, 0], 0.007, 0.14).bitir(),
  yagdanlik: () => new Kurucu().boru(PIRINC, [0, -0.06, 0], 0.06, 0.1, [0, 0, 0], 0.056, 20).boru(PIRINC, [0, 0.02, 0], 0.056, 0.06, [0, 0, 0], 0.016, 20).boru(PIRINC, [0.055, 0.105, 0], 0.012, 0.16, [0, 0, -0.75], 0.005).halka(PIRINC, [-0.075, -0.05, 0], 0.035, 0.007).bitir(),
};
const NESNE: Record<NesneAdi, () => THREE.BufferGeometry> = {
  kagit: () => { const k = new Kurucu().kutu('#efe4c8', [0, 0, 0], [0.21, 0.29, 0.004]); for (let i = 0; i < 8; i++) k.kutu('#5a4632', [-0.01 - (i % 3) * 0.012, 0.1 - i * 0.027, 0], [0.15 - (i % 3) * 0.024, 0.006, 0.006]); return k.bitir(); },
  sandik: () => new Kurucu().kutu('#7b2f22', [0, 0, 0], [0.62, 0.28, 0.32]).kutu('#8d3a2a', [0, 0.17, 0], [0.64, 0.07, 0.34]).boru(DEMIR, [0, 0.25, 0], 0.013, 0.3, [0, 0, Y]).kutu(DEMIR, [-0.14, 0.225, 0], [0.02, 0.05, 0.03]).kutu(DEMIR, [0.14, 0.225, 0], [0.02, 0.05, 0.03]).kutu(PIRINC, [-0.17, 0.1, 0.17], [0.06, 0.09, 0.012]).kutu(PIRINC, [0.17, 0.1, 0.17], [0.06, 0.09, 0.012]).kutu('#e2cf9e', [0, 0.01, 0.162], [0.2, 0.07, 0.004]).bitir(),
  canta: () => new Kurucu().kutu('#6b3d24', [0, 0, 0], [0.34, 0.22, 0.12]).kutu('#7d4a2c', [0, 0.05, 0.062], [0.33, 0.13, 0.012]).halka('#4d2a18', [0, 0.12, 0], 0.07, 0.012, [0, 0, 0], Math.PI).kutu(PIRINC, [0, -0.01, 0.07], [0.04, 0.03, 0.01]).bitir(),
  saat: () => new Kurucu().boru(PIRINC, [0, 0, 0], 0.075, 0.022, [Y, 0, 0], 0.075, 26).boru('#f3ecd9', [0, 0, 0.012], 0.063, 0.004, [Y, 0, 0], 0.063, 26).kutu(KOYU, [0, 0.018, 0.016], [0.006, 0.045, 0.003]).kutu(KOYU, [0.014, 0, 0.016], [0.034, 0.006, 0.003]).halka(PIRINC, [0, 0.095, 0], 0.017, 0.005).bitir(),
  anahtar: () => new Kurucu().halka(DEMIR, [0, 0.08, 0], 0.05, 0.006).halka(PIRINC, [-0.03, 0.02, 0], 0.022, 0.007).kutu(PIRINC, [-0.045, -0.055, 0], [0.012, 0.12, 0.007], [0, 0, -0.18]).kutu(PIRINC, [-0.043, -0.1, 0], [0.03, 0.012, 0.007], [0, 0, -0.18]).halka(DEMIR, [0.03, 0.02, 0], 0.022, 0.007).kutu(DEMIR, [0.045, -0.055, 0], [0.012, 0.12, 0.007], [0, 0, 0.18]).kutu(DEMIR, [0.063, -0.1, 0], [0.03, 0.012, 0.007], [0, 0, 0.18]).bitir(),
  kitap: () => new Kurucu().kutu('#2f5b4a', [0, 0, 0], [0.18, 0.25, 0.045]).kutu('#efe4c8', [0.008, 0, 0], [0.175, 0.236, 0.034]).kutu(PIRINC, [0, 0.05, 0.0235], [0.1, 0.02, 0.002]).kutu(PIRINC, [0, 0.015, 0.0235], [0.07, 0.012, 0.002]).bitir(),
};

let malzeme: THREE.MeshStandardMaterial | undefined;
const onbellek = new Map<string, THREE.BufferGeometry>();
function model(no: string, kur: () => THREE.BufferGeometry): THREE.Mesh {
  let g = onbellek.get(no);
  if (!g) onbellek.set(no, (g = kur()));
  const m = new THREE.Mesh(g, (malzeme ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 })));
  m.castShadow = true;
  return m;
}
/** Bir kez kurulup saklanan başka parçalar. */
export const kurulu = (no: string, kur: () => THREE.BufferGeometry): THREE.Mesh => model(no, kur);
/** Görevdeki küçük eşya: defter sayfası, sandık, kayıp eşya. */
export const nesneModeli = (ad: NesneAdi): THREE.Mesh => model(ad, NESNE[ad]);
/** Dedenin takımındaki alet. */
export const aletModeli = (ad: AletBicimi): THREE.Mesh => model(`alet-${ad}`, ALET[ad]);

/** Aracın üstündeki yük. Ölçüler kasanın tabanının ortasına göredir. */
export function kasaModeli(ad: KasaAdi): THREE.Object3D {
  const g = new THREE.Group(), std = (geo: THREE.BufferGeometry) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 })); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  if (ad === 'cam' || ad === 'ayna') {
    // Camcı sehpası: iki eğik ayak, ortada tahta; camlar iki yanına yaslanır.
    const k = new Kurucu().kutu(AHSAP, [0, 0.06, 0], [0.5, 0.05, 1.5]);
    for (const z of [-0.66, 0, 0.66]) for (const y of [-1, 1]) k.kutu(AHSAP, [y * 0.11, 0.55, z], [0.045, 1.02, 0.06], [0, 0, y * 0.17]);
    std(k.kutu(AHSAP, [0, 1.05, 0], [0.09, 0.05, 1.5]).bitir());
    const cam = parlak(ad === 'cam' ? new THREE.MeshPhysicalMaterial({ color: '#cfe9e4', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.34, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: '#e4edf0', roughness: 0.06, metalness: 1 }));
    for (const y of ad === 'cam' ? [-1, 1] : [1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.92, 1.34), cam);
      p.position.set(y * 0.165, 0.56, 0); p.rotation.z = y * 0.17;
      g.add(p);
      if (ad === 'ayna') std(new Kurucu().kutu(PIRINC, [0.17, 0.09, 0], [0.04, 0.06, 1.46]).kutu(PIRINC, [0.085, 1.03, 0], [0.04, 0.06, 1.46]).kutu(PIRINC, [0.128, 0.56, -0.7], [0.04, 0.98, 0.06], [0, 0, 0.17]).kutu(PIRINC, [0.128, 0.56, 0.7], [0.04, 0.98, 0.06], [0, 0, 0.17]).bitir());
    }
  } else if (ad === 'cicek') {
    const k = new Kurucu(), R = ['#d7566f', '#f2efe6', '#e58fa3', '#f2efe6'];
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.03 + Math.sqrt(i) * 0.036; k.kure(R[i % 4], [Math.cos(a) * r, 0.05 + 0.05 * Math.cos(r * 8), Math.sin(a) * r * 0.8], 0.042, [1, 0.75, 1]); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.kutu('#4e7a45', [Math.cos(a) * 0.24, 0.015, Math.sin(a) * 0.2], [0.12, 0.008, 0.045], [0, -a, 0]); }
    std(k.bitir());
  } else if (ad === 'sandik') { const m = nesneModeli('sandik'); m.position.y = 0.15; g.add(m); }
  else {
    // Teslimat kutusu: motosikletin arkasında; içinde bardaklar ya da ekmekler görünür.
    const k = new Kurucu().kutu('#c04a2c', [0, 0.02, 0], [0.42, 0.03, 0.42]);
    for (const [x, z, a, b] of [[-0.205, 0, 0.014, 0.42], [0.205, 0, 0.014, 0.42], [0, -0.205, 0.42, 0.014], [0, 0.205, 0.42, 0.014]]) k.kutu('#c04a2c', [x, 0.12, z], [a, 0.2, b]);
    if (ad === 'ekmek') for (let i = 0; i < 6; i++) k.kure('#c98a45', [-0.12 + (i % 3) * 0.12, 0.19 + (i > 2 ? 0.05 : 0), i > 2 ? 0.05 : -0.05], 0.06, [0.9, 0.8, 2.6]);
    else { k.boru('#c9ced1', [0, 0.17, 0], 0.17, 0.012, [0, 0, 0], 0.18, 22); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.11, z = Math.sin(a) * 0.11; k.boru('#a5371f', [x, 0.215, z], 0.02, 0.07, [0, 0, 0], 0.026).boru('#f2efe6', [x, 0.178, z], 0.036, 0.006); } }
    std(k.bitir());
  }
  return g;
}

/** Çekme halatı: iki nokta arasına gerilir. */
export function halatModeli(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9c48c', roughness: 0.95 }));
  m.castShadow = true;
  return m;
}
