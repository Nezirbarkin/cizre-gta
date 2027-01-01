import * as THREE from 'three';
import { sinirla, yumusat } from '../cekirdek/matematik';
import { CEVRE } from '../cevre/ortak';
import { parlak } from '../grafik/yuzeyler';
import type { Arac } from './arac';
import { aracNoktalari, aracUret, type AracNoktalari } from './aracUret';
import type { AracMalzemeleri, Montaj } from './montaj';
import { tekerUret, type JantAdi } from './tekerModeli';

const TOZ = new THREE.Color(0xa98f6b);
/** Bir köşenin en çok ne kadar içeri göçebileceği (metre). */
const EN_DERIN = 0.2;

interface Ezilen { geo: THREE.BufferGeometry; ilk: Float32Array; ilkNormal: Float32Array }

/** Oyuncunun aracının görünen gövdesi: kaporta, açılan kapılar, dönen tekerler, ışıklar, direksiyon ve göçükler. */
export class AracModeli {
  readonly kok = new THREE.Group();
  readonly simit = new THREE.Group();
  private icerik = new THREE.Group();
  private kapi: Record<'sol' | 'sag', THREE.Group> | null = null;
  /** Aynı modeli paylaşan tekerler ve fizikteki sıraları. */
  private tekerler: { ag: THREE.InstancedMesh[]; no: number[] }[] = [];
  private golge = altGolge();
  private mal: AracMalzemeleri;
  private boya: THREE.MeshPhysicalMaterial;
  private stop: THREE.MeshStandardMaterial;
  private geri: THREE.MeshStandardMaterial;
  private far: THREE.MeshStandardMaterial;
  private N!: AracNoktalari;
  private kurulu = '';
  private boyaGeo: THREE.BufferGeometry[] = [];
  private ezilen: Ezilen[] = [];
  /** Farlar yanıyor mu? */
  farlar = false;
  renk = '#6e0f0d';
  jant: JantAdi = 'sac';
  private farGuc = 0;
  private m = new THREE.Matrix4();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private bir = new THREE.Vector3(1, 1, 1);

  constructor(private arac: Arac) {
    const duz = (a: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...a });
    this.boya = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.6, specularIntensity: 0.5 });
    this.stop = duz({ color: 0x8c120c, roughness: 0.22, emissive: 0xff1408, emissiveIntensity: 0.05 });
    this.geri = duz({ color: 0xd8d8d2, roughness: 0.22, emissive: 0xfff4dc, emissiveIntensity: 0 });
    this.far = duz({ color: 0xe9eef0, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.5, emissive: 0xfff0cf, emissiveIntensity: 0 });
    this.mal = {
      boya: this.boya,
      mat: duz({ vertexColors: true, roughness: 0.82 }),
      parlak: parlak(duz({ vertexColors: true, roughness: 0.24, metalness: 0.85 })),
      cam: parlak(duz({ color: 0x1c2a28, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.3, envMapIntensity: 1.6, depthWrite: false })),
      far: this.far, stop: this.stop, geri: this.geri, tepe: duz({ vertexColors: true, roughness: 0.25 }),
    };
    this.kok.name = 'arac';
    this.kok.add(this.icerik);
    arac.carpinca = (yer, siddet) => this.gocuk(yer, siddet);
    this.kur();
    this.guncelle(0, 0, 0);
  }

  /** Sahneye eklenecek parçalar (yerdeki yumuşak gölge araçla birlikte yatmaz). */
  get nesneler(): THREE.Object3D[] {
    return [this.kok, this.golge];
  }

  /** Boyayı ve jantı değiştirir. Tür, araçtan okunur; gövde yalnızca tür değiştiyse baştan üretilir. */
  gorunusSec(renk: string, jant: JantAdi): void {
    this.renk = renk;
    this.jant = jant;
    this.kur();
  }

  private kur(): void {
    const ad = this.arac.ad;
    if (!this.kurulu.startsWith(`${ad}/`)) this.govdeKur();
    else if (this.kurulu.split('/')[1] !== this.renk) this.boyaSur();
    if (this.kurulu !== `${ad}/${this.renk}/${this.jant}`) this.tekerleriKur();
    this.kurulu = `${ad}/${this.renk}/${this.jant}`;
  }

  private govdeKur(): void {
    const ad = this.arac.ad, N = (this.N = aracNoktalari(ad)), p = aracUret(ad, 0xffffff), icerik = this.icerik, O = this.arac.veri.olcu;
    icerik.traverse((o) => { const g = (o as THREE.Mesh).geometry; g?.dispose(); if (o.name === 'plaka') { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); } });
    icerik.clear();
    this.simit.clear();
    this.boyaGeo = [];
    this.ezilen = [];
    const ekle = (M: Montaj, ezilir: boolean): THREE.Group => {
      const g = M.bitir(this.mal);
      for (const o of g.children as THREE.Mesh[]) {
        if (o.name === 'boya') this.boyaGeo.push(o.geometry);
        if (ezilir) { const a = o.geometry.attributes; this.ezilen.push({ geo: o.geometry, ilk: (a.position.array as Float32Array).slice(), ilkNormal: (a.normal.array as Float32Array).slice() }); }
      }
      return g;
    };
    icerik.add(ekle(p.govde, true));
    // Kapı, dış ön köşesindeki menteşeden döner; parçaların kendi koordinatı aracın ortasına göredir.
    const kapiKur = (M: Montaj, s: number) => { const k = new THREE.Group(), g = ekle(M, true), [x, y, z] = N.mentese!; k.position.set(s * x, y, z); g.position.set(-s * x, -y, -z); k.add(g); icerik.add(k); return k; };
    this.kapi = p.kapilar ? { sol: kapiKur(p.kapilar.sol, 1), sag: kapiKur(p.kapilar.sag, -1) } : null;
    this.simit.position.set(...(this.arac.veri.simit as [number, number, number]));
    this.simit.rotation.set(N.egim, 0, 0);
    this.simit.add(ekle(p.direksiyon, false));
    icerik.add(this.simit);
    for (const l of N.plakalar) icerik.add(plaka(l));
    this.golge.scale.set((O.yari * 2 + 0.49) / 2.15, 1, (O.on - O.arka + 0.64) / 4.95);
    this.golgeZ = (O.on + O.arka) / 2;
    this.boyaSur();
  }
  private golgeZ = 0;

  /** Modeller beyaz boyayla üretilir; kir oranı köşe renginden okunup seçilen renge uygulanır. */
  private boyaSur(): void {
    const c = new THREE.Color(this.renk), k = new THREE.Color();
    for (const g of this.boyaGeo) {
      const r = g.attributes.color as THREE.BufferAttribute;
      let kir = g.userData.kir as Float32Array | undefined;
      if (!kir) { kir = new Float32Array(r.count); for (let i = 0; i < r.count; i++) kir[i] = (1 - r.getZ(i)) / (1 - TOZ.b); g.userData.kir = kir; }
      for (let i = 0; i < r.count; i++) { k.copy(c).lerp(TOZ, kir[i]); r.setXYZ(i, k.r, k.g, k.b); }
      r.needsUpdate = true;
    }
  }

  private tekerleriKur(): void {
    for (const t of this.tekerler) for (const im of t.ag) { im.geometry.dispose(); im.dispose(); this.icerik.remove(im); }
    const ad = this.arac.ad, T = this.arac.veri.teker, ayri = T.yaricapArka !== undefined, moto = !!this.N.gidon;
    const takim = moto ? [[0, 2]] : ayri ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]];
    this.tekerler = takim.map((no, i) => {
      const M = tekerUret(ad, this.jant, i > 0);
      return { no, ag: (['mat', 'parlak'] as const).filter((a) => M.malzemeler.includes(a)).map((a) => {
        const im = new THREE.InstancedMesh(M.geometri(a), this.mal[a], no.length);
        im.castShadow = a === 'mat';
        im.receiveShadow = true;
        im.frustumCulled = false;
        this.icerik.add(im);
        return im;
      }) };
    });
  }

  /** Çarpılan yerin çevresindeki sacı içeri göçertir. yer: araca göre, gövdenin dış yüzünde. */
  gocuk(yer: THREE.Vector3, siddet: number): void {
    const derin = Math.min(0.17, siddet * 0.011), R = 0.55 + Math.min(0.5, siddet * 0.035), O = this.arac.veri.olcu, ix = -yer.x, iz = (O.on + O.arka) / 2 - yer.z, l = Math.hypot(ix, iz) || 1;
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (const { geo, ilk, ilkNormal } of this.ezilen) {
      const k = geo.attributes.position as THREE.BufferAttribute, nr = geo.attributes.normal as THREE.BufferAttribute;
      let oldu = false;
      for (let i = 0; i < k.count; i++) {
        p.fromBufferAttribute(k, i);
        const d = Math.hypot(p.x - yer.x, (p.y - yer.y) * 0.55, p.z - yer.z);
        if (d >= R) continue;
        // Düzgün bir çukur yerine buruşuk sac: yer yer daha çok, yer yer daha az göçer.
        const w = (1 - (d / R) ** 2) ** 2, buruk = 0.62 + 0.38 * Math.sin(p.x * 21 + p.y * 17) * Math.cos(p.z * 19 - p.y * 13), g = derin * w * buruk;
        p.x += (ix / l) * g; p.z += (iz / l) * g; p.y -= g * 0.12;
        n.set(p.x - ilk[i * 3], p.y - ilk[i * 3 + 1], p.z - ilk[i * 3 + 2]);
        const u = n.length();
        if (u > EN_DERIN) p.addScaledVector(n, (EN_DERIN - u) / u);
        k.setXYZ(i, p.x, p.y, p.z);
        oldu = true;
      }
      if (!oldu) continue;
      k.needsUpdate = true;
      geo.computeVertexNormals();
      for (let i = 0; i < k.count; i++) if (k.getX(i) === ilk[i * 3] && k.getY(i) === ilk[i * 3 + 1] && k.getZ(i) === ilk[i * 3 + 2]) nr.setXYZ(i, ilkNormal[i * 3], ilkNormal[i * 3 + 1], ilkNormal[i * 3 + 2]);
    }
  }

  /** Bütün göçükleri düzeltir. */
  onar(): void {
    for (const { geo, ilk, ilkNormal } of this.ezilen) {
      (geo.attributes.position.array as Float32Array).set(ilk);
      (geo.attributes.normal.array as Float32Array).set(ilkNormal);
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    }
  }

  /** Kayıttan gelen hasarı gösterir: vurulan yerler saklanmaz, hasar oranında birkaç göçük yapılır. */
  hasarGoster(hasar: number): void {
    this.onar();
    const O = this.arac.veri.olcu;
    if (hasar > 12) this.gocuk(new THREE.Vector3(O.yari * 0.5, O.boy * 0.4, O.on), hasar * 0.13);
    if (hasar > 35) this.gocuk(new THREE.Vector3(-O.yari * 0.7, O.boy * 0.4, O.arka), hasar * 0.11);
    if (hasar > 60) this.gocuk(new THREE.Vector3(-O.yari, O.boy * 0.4, O.on * 0.4), hasar * 0.08);
  }

  /** Dumanın çıktığı yer: kaputun altı. */
  dumanYeri(h: THREE.Vector3): THREE.Vector3 {
    const [x, y, z] = this.N.kaput;
    return h.set(x + (Math.random() - 0.5) * 0.5, y - 0.3, z + 0.35).applyQuaternion(this.arac.donus).add(this.arac.konum);
  }

  /** Kaputun üstündeki süsün yüksekliği (araç ekseninde). */
  get kaputY(): number { return this.N.kaput[1] - 0.16; }

  /** Kaput kamerasının dünyadaki yeri. */
  kaputYeri(h: THREE.Vector3): THREE.Vector3 {
    return h.set(...this.N.kaput).applyQuaternion(this.arac.donus).add(this.arac.konum);
  }

  /** kapiSol ve kapiSag: 0 kapalı, 1 tam açık. */
  guncelle(dt: number, kapiSol: number, kapiSag: number): void {
    const a = this.arac, N = this.N;
    this.kok.position.copy(a.konum);
    this.kok.quaternion.copy(a.donus);
    if (this.kapi) { this.kapi.sol.rotation.y = -kapiSol * 1.12; this.kapi.sag.rotation.y = kapiSag * 1.12; }
    // Direksiyon simidi tekerden çok döner; gidon tekerle birlikte.
    this.simit.children[0].rotation[N.eksen] = N.eksen === 'z' ? -a.direksiyon * N.oran : a.direksiyon * N.oran;
    for (const { ag, no } of this.tekerler) {
      no.forEach((n, i) => {
        // Sağ tekerler ters çevrilir; dış yüzleri hep dışarı bakar.
        const t = a.tekerler[n], sag = t.yer.x < 0;
        this.v.set(N.gidon ? 0 : t.yer.x, t.yer.y - (N.gidon ? (t.uzunluk + a.tekerler[n + 1].uzunluk) / 2 : t.uzunluk), t.yer.z);
        this.e.set(sag ? -t.donme : t.donme, (t.on ? a.direksiyon : 0) + (sag ? Math.PI : 0), 0);
        this.m.compose(this.v, this.q.setFromEuler(this.e), this.bir);
        for (const im of ag) im.setMatrixAt(i, this.m);
      });
      for (const im of ag) im.instanceMatrix.needsUpdate = true;
    }
    this.farGuc += ((this.farlar ? 1 : 0) - this.farGuc) * yumusat(14, dt);
    this.far.emissiveIntensity = this.farGuc * 3.2;
    // Huzmeyi yüzeyler kendileri hesaplar; ayrı bir ışık kaynağı eklenmez.
    this.v.set(0, N.far[1] + 0.025, N.far[2] - 0.15).applyQuaternion(a.donus).add(a.konum);
    CEVRE.farYer.value.set([this.v.x, this.v.y, this.v.z, this.farGuc]);
    this.v.set(0, 0, 1).applyQuaternion(a.donus);
    const yatay = Math.hypot(this.v.x, this.v.z) || 1;
    CEVRE.farYon.value.set([this.v.x / yatay, this.v.y / yatay, this.v.z / yatay, 0]);
    this.stop.emissiveIntensity += ((a.frenliyor ? 1.9 : this.farlar ? 0.5 : 0.05) - this.stop.emissiveIntensity) * yumusat(18, dt);
    this.geri.emissiveIntensity += ((a.vites < 0 ? 1.2 : 0) - this.geri.emissiveIntensity) * yumusat(18, dt);
    const yerde = a.tekerler.filter((t) => t.temas), g = this.golge;
    g.visible = this.kok.visible && yerde.length > 1;
    if (g.visible) {
      const y = yerde.reduce((s, t) => s + t.nokta.y, 0) / yerde.length;
      // Şehirde zemin tam sıfırdadır; nehir yamacında gölge tekerlerin bastığı yere iner.
      this.v.set(0, 0, this.golgeZ).applyQuaternion(a.donus);
      g.position.set(a.konum.x + this.v.x, (y > -0.06 ? Math.max(y, 0) : y) + 0.024 + this.v.y, a.konum.z + this.v.z);
      if (N.gidon) g.quaternion.setFromAxisAngle(this.v.set(0, 1, 0), a.yon); else g.quaternion.copy(a.donus);
    }
  }

  /** Menüdeki avluda durur; fizikteki araç yerinden oynamaz. 'guncelle' çağrısından sonra kullanılır. */
  sergile(yer: THREE.Vector3, yon: number): void {
    this.kok.position.copy(yer);
    this.kok.quaternion.setFromAxisAngle(YUKARI, yon);
    this.golge.visible = this.kok.visible;
    this.golge.quaternion.copy(this.kok.quaternion);
    this.golge.position.set(0, 0.012, this.golgeZ).applyQuaternion(this.kok.quaternion).add(yer);
  }

  /** Direksiyonu ya da gidonu tutan elin dünyadaki yeri. */
  elNoktasi(sol: boolean, hedef: THREE.Vector3): void {
    this.simit.updateWorldMatrix(true, false);
    const N = this.N;
    if (N.gidon) {
      const [x, y, z] = N.gidon;
      hedef.set(sol ? x : -x, y, z).applyAxisAngle(YUKARI, this.arac.direksiyon).applyMatrix4(this.simit.matrixWorld);
      return;
    }
    const aci = sinirla(-this.arac.direksiyon * N.oran, -0.75, 0.75), a = (sol ? 0.22 : Math.PI - 0.22) + aci;
    hedef.set(Math.cos(a) * N.simitR, Math.sin(a) * N.simitR, 0).applyMatrix4(this.simit.matrixWorld);
  }
}
const YUKARI = new THREE.Vector3(0, 1, 0);

function plaka({ yer, donus, en }: AracNoktalari['plakalar'][number]): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const k = c.getContext('2d')!;
  k.fillStyle = '#f1efe8'; k.fillRect(0, 0, 512, 112);
  k.strokeStyle = '#111'; k.lineWidth = 6; k.strokeRect(5, 5, 502, 102);
  k.fillStyle = '#20408c'; k.fillRect(8, 8, 46, 96);
  k.fillStyle = '#111'; k.font = '800 86px "Arial Narrow", Arial, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
  // 00 diye bir il kodu yoktur: plaka bilerek kurgudur.
  k.fillText('00 TOZ 73', 280, 60, 420);
  const d = new THREE.CanvasTexture(c);
  d.colorSpace = THREE.SRGBColorSpace;
  d.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(en, en * 0.22), new THREE.MeshStandardMaterial({ map: d, roughness: 0.5 }));
  m.name = 'plaka';
  m.position.set(...yer);
  m.rotation.y = donus;
  return m;
}

/** Aracın altındaki yumuşak temas gölgesi. */
function altGolge(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const k = c.getContext('2d')!, r = k.createImageData(64, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) {
    const x = Math.abs(i / 31.5 - 1), y = Math.abs(j / 63.5 - 1), d = Math.max(0, Math.hypot(Math.max(0, x - 0.55) / 0.45, Math.max(0, y - 0.78) / 0.22));
    r.data[(j * 64 + i) * 4 + 3] = 205 * Math.max(0, 1 - d) ** 1.4;
  }
  k.putImageData(r, 0, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 4.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: 0x0a0705 }));
  m.renderOrder = 1;
  return m;
}
