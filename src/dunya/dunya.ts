import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isikli, type Malzemeler } from '../grafik/malzemeler';
import type { Varliklar } from '../grafik/varliklar';
import type { KaliteDegeri } from '../grafik/grafik';
import type { Ortme, Ortulen } from '../grafik/ortme';
import type { Fizik } from './fizik';
import { SINIR_HATLARI } from './harita';
import type { IsciIstegi, IsciYaniti } from './parcaIsci';
import type { ParcaBilgisi, ParcaSonucu } from './parcaKur';
import type { ModelAdi } from './yapiKiti';
import type { Katman, MalzemeAdi } from './yigin';

export interface Etkilesim { konum: THREE.Vector3; yaricap: number; tur: 'cay' | 'su' }
interface Ag { ag: THREE.Mesh; orta: number; hepsi: number; golge: boolean; /** Şu an çizilen dizin sayısı */ aralik: number }
interface Parca { bilgi: ParcaBilgisi; /** Engelleri, lambaları ve eşyaları geldi mi? */ temel: boolean; /** Uzak görünüşü bellekte mi? (Boş parçada da doğru olur.) */ uzakHazir: boolean; yakin: Ag[] | null; uzak: THREE.Mesh | null; modeller: [ModelAdi, Float32Array][]; engeller: Float32Array; carpisanlar: RAPIER.Collider[] | null; ortulen: Ortulen | null; d: number }

const MODELLER: ModelAdi[] = ['sandalye', 'klima', 'elektrik_kutusu', 'cop_kovasi', 'lastik'];
/** Ayrıntılı modellerin çizildiği en büyük uzaklık (kalitedeki 'yakin' değerinin katı); ötesinde sade kutuları görünür. */
const MODEL_KATI: Partial<Record<ModelAdi, number>> = { klima: 0.8 };
/** Fizik engelleri yalnızca oyuncunun ve aracın çevresinde kurulu tutulur; binlerce uzak kutu işlemciyi yormasın. */
const ENGEL_KUR = 45, ENGEL_SIL = 80;
/** Uzak görünüşler kalitedeki 'uzak' değerinden biraz önce kurulur, epey uzaklaşınca bellekten silinir. */
const UZAK_PAY = 25, UZAK_SIL = 90;
/** Yerdeki döşemeler ve ince otlar gölge düşürmez. */
const GOLGESIZ = new Set<MalzemeAdi>(['asfalt', 'parke', 'carsi', 'toprak', 'ot', 'tabela', 'cimen']);

/** Nokta, r kadar şişirilmiş kutulardan birinin içinde mi? (Zemine yatık ince kutular sayılmaz.) */
function icindeMi(d: Float32Array, k: THREE.Vector3, r: number): boolean {
  for (let i = 0; i < d.length; i += 10) {
    const dx = k.x - d[i], dz = k.z - d[i + 2], hx = d[i + 7], hy = d[i + 8], hz = d[i + 9];
    if (Math.abs(dx) + Math.abs(dz) > (hx + hz + 2 * r) * 1.5 || k.y + 0.6 > d[i + 1] + hy + r || k.y + 0.6 < d[i + 1] - hy - r || d[i + 1] + hy < k.y + 0.45) continue;
    const a = 2 * Math.atan2(d[i + 4], d[i + 6]), c = Math.cos(a), s = Math.sin(a);
    if (Math.abs(dx * c - dz * s) < hx + r && Math.abs(dx * s + dz * c) < hz + r) return true;
  }
  return false;
}

type IsciHazir = Extract<IsciYaniti, { tur: 'hazir' }>;
/** Haritayı arka planda kuran işçi. Oyun açılır açılmaz başlatılır; yerleşimi hesaplarken dosyalar iner. */
export class HaritaIscisi {
  readonly hazir: Promise<IsciHazir>;
  parcaGelince: (s: ParcaSonucu) => void = () => {};
  hata: Error | null = null;
  private w = new Worker(new URL('./parcaIsci.ts', import.meta.url), { type: 'module' });

  constructor(yaprakOrani: number) {
    this.hazir = new Promise((tamam, olmadi) => {
      const bozuldu = (ileti: string) => olmadi((this.hata = new Error(ileti)));
      this.w.onmessage = (o: MessageEvent<IsciYaniti>) => {
        const y = o.data;
        if (y.tur === 'hazir') tamam(y);
        else if (y.tur === 'parca') this.parcaGelince(y.sonuc);
        else bozuldu(y.ileti);
      };
      this.w.onerror = (h) => bozuldu(`Harita işçisi: ${h.message}`);
    });
    // Hata, yanıtı bekleyen yerde gösterilir.
    this.hazir.catch(() => {});
    this.yolla({ tur: 'basla', yaprakOrani });
  }

  yolla(i: IsciIstegi): void { this.w.postMessage(i); }
}

/** Haritayı oyuncunun çevresinde parça parça kurar, uzaklaşınca sadeleştirir. Ağır iş arka plandaki işçidedir. */
export class Dunya {
  readonly grup = new THREE.Group();
  readonly etkilesimler: Etkilesim[] = [];
  readonly konaklar: THREE.Vector3[] = [];
  /** Her bina için merkez (2), yerel x yönü (2) ve yarı boylar (2); küçük ve büyük harita çizer. */
  izler: Float32Array = new Float32Array();
  /** Bankların yeri ve yönü (x, z, yön); yayalar oturur. */
  banklar: Float32Array = new Float32Array();
  /** Yanına gidilemeyen sade evler; manzara ve haritalar çizer. */
  uzakEvler: Float32Array = new Float32Array();
  private parcalar: Parca[] = [];
  private uzakMal = isikli(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  private modelAglari = new Map<ModelAdi, THREE.InstancedMesh[]>();
  private kalite!: KaliteDegeri;
  private bekleyen = -1;
  private merkez = new THREE.Vector3(1e6, 0, 0);
  private son = new THREE.Vector3(1e6, 0, 0);
  private arac = new THREE.Vector3(1e6, 0, 0);
  private sonArac = new THREE.Vector3(1e6, 0, 0);
  private degisti = true;
  /** İlk görüntü hazırlanırken uzak parçalar kurulmaz; işlemci gölgelendiricilere kalır. */
  uzakBekle = false;

  private constructor(private isci: HaritaIscisi, private fizik: Fizik, private mal: Malzemeler, private ortme: Ortme, private haberVer: (isiklar: Float32Array, engeller: Float32Array) => void) {}

  static async kur(isci: HaritaIscisi, fizik: Fizik, mal: Malzemeler, varlik: Varliklar, kalite: KaliteDegeri, ortme: Ortme, parcaGeldi: (isiklar: Float32Array, engeller: Float32Array) => void): Promise<Dunya> {
    const d = new Dunya(isci, fizik, mal, ortme, parcaGeldi);
    d.kalite = kalite;
    for (const hat of SINIR_HATLARI) for (let i = 0; i + 1 < hat.length; i++) {
      const [ax, az] = hat[i], [bx, bz] = hat[i + 1], l = Math.hypot(bx - ax, bz - az);
      fizik.kutu(new THREE.Matrix4().makeRotationY(Math.atan2(bx - ax, bz - az)).setPosition((ax + bx) / 2, 12, (az + bz) / 2), [1, 60, l + 1]);
    }
    isci.parcaGelince = (s) => d.parcaGeldi(s);
    const [y] = await Promise.all([isci.hazir, d.modelleriYukle(varlik)]);
    d.izler = y.izler;
    d.banklar = y.banklar;
    d.uzakEvler = y.uzakEvler;
    d.parcalar = y.parcalar.map((bilgi) => ({ bilgi, temel: false, uzakHazir: false, yakin: null, uzak: null, modeller: [], engeller: new Float32Array(), carpisanlar: null, ortulen: null, d: Infinity }));
    return d;
  }

  kaliteAyarla(k: KaliteDegeri): void {
    this.kalite = k;
    this.tazele();
  }

  /** Parçalar bir sonraki karede baştan değerlendirilir. */
  tazele(): void { this.degisti = true; }

  hazirMi(k: THREE.Vector3, r: number): boolean {
    this.degisti = true;
    this.guncelle(k);
    return this.parcalar.every((p) => p.d >= Math.min(r, this.kalite.orta) || (p.temel && !!p.yakin));
  }

  /** Verilen yerin çevresi kurulana kadar bekler. */
  async hazirla(k: THREE.Vector3, r: number, ilerleme: (oran: number) => void): Promise<void> {
    this.degisti = true;
    this.guncelle(k);
    for (;;) {
      if (this.isci.hata) throw this.isci.hata;
      // Kalite beklerken düşerse uzak parçalar hiç istenmez; yalnızca istenecekleri bekle.
      const l = this.parcalar.filter((p) => p.d < Math.min(r, this.kalite.orta)), b = l.filter((p) => p.temel && p.yakin).length;
      ilerleme(b / Math.max(1, l.length));
      if (b === l.length) return;
      await new Promise((t) => setTimeout(t, 30));
    }
  }

  /** Oyuncu birkaç metre ilerledikçe hangi parçanın ne kadar ayrıntılı çizileceğini seçer. */
  guncelle(k: THREE.Vector3, arac?: THREE.Vector3): void {
    if (arac) this.arac.copy(arac);
    if (!this.degisti && k.distanceToSquared(this.son) < 9 && this.arac.distanceToSquared(this.sonArac) < 9) return;
    this.degisti = false;
    this.son.copy(k);
    this.sonArac.copy(this.arac);
    this.merkez.copy(k);
    const { yakin, orta, golgeMesafesi, uzak } = this.kalite;
    for (const p of this.parcalar) {
      p.d = kutuUzakligi(p.bilgi.kutu, k);
      const e = Math.min(p.d, kutuUzakligi(p.bilgi.kutu, this.arac));
      if (!p.carpisanlar && e < ENGEL_KUR && p.temel) {
        // Parça geç yüklenir de araç bir kutunun içinde kalırsa fizik onu fırlatır; araç çıkana kadar beklenir.
        if (icindeMi(p.engeller, this.arac, 1.4) || icindeMi(p.engeller, k, 0.25)) this.degisti = true;
        else p.carpisanlar = this.fizik.kutular(p.engeller);
      }
      else if (p.carpisanlar && e > ENGEL_SIL) { this.fizik.sil(p.carpisanlar); p.carpisanlar = null; }
      if (p.yakin && p.d > orta + 55) { for (const a of p.yakin) { this.grup.remove(a.ag); a.ag.geometry.dispose(); } p.yakin = null; this.ortmeGuncelle(p); }
      if (p.uzakHazir && p.d > uzak + UZAK_SIL) { if (p.uzak) { this.grup.remove(p.uzak); p.uzak.geometry.dispose(); p.uzak = null; } p.uzakHazir = false; this.ortmeGuncelle(p); }
      const s = p.d < yakin ? 0 : p.d < orta ? 1 : 2, gorunur = s < 2 && p.yakin;
      if (p.uzak) p.uzak.visible = !gorunur && p.d < uzak + UZAK_PAY;
      for (const a of p.yakin ?? []) {
        a.ag.visible = s < 2 && (s === 0 || a.orta > 0);
        a.aralik = s === 0 ? a.hepsi : a.orta;
        a.ag.geometry.setDrawRange(0, a.aralik);
        a.ag.castShadow = a.golge && p.d < golgeMesafesi;
      }
    }
    this.modelleriYerlestir(k);
    this.siradaki();
  }

  /** Sıradaki en acil parçayı işçiden ister; aynı anda tek istek vardır. */
  private siradaki(): void {
    if (this.bekleyen >= 0) return;
    let en: Parca | null = null, enP = Infinity;
    for (const p of this.parcalar) {
      const lazim = !p.yakin && p.d < this.kalite.orta + 15, puan = lazim ? p.d : p.uzakHazir || p.d > this.kalite.uzak + UZAK_PAY ? Infinity : 1000 + p.d;
      if (puan < enP && (!this.uzakBekle || p.d < 50)) { enP = puan; en = p; }
    }
    if (!en) return;
    this.bekleyen = en.bilgi.id;
    this.isci.yolla({ tur: 'kur', id: en.bilgi.id, yakin: en.d < this.kalite.orta + 15 });
  }

  private parcaGeldi(s: ParcaSonucu): void {
    const p = this.parcalar[s.id];
    this.bekleyen = -1;
    if (!p.temel) {
      p.temel = true;
      p.engeller = s.engeller;
      p.modeller = s.modeller;
      this.haberVer(s.isiklar, s.engeller);
      for (const e of s.etkilesimler) this.etkilesimler.push({ ...e, konum: new THREE.Vector3(...e.konum) });
      for (let i = 0; i < s.konaklar.length; i += 3) this.konaklar.push(new THREE.Vector3().fromArray(s.konaklar, i));
    }
    if (!p.uzakHazir) { p.uzakHazir = true; if (s.uzak) p.uzak = this.agKur(s.uzak, this.uzakMal); }
    if (s.yakin && !p.yakin) p.yakin = s.yakin.map((k) => {
      const a: Ag = { ag: this.agKur(k, this.mal[k.mal as MalzemeAdi]), orta: k.orta, hepsi: k.idx.length, golge: !GOLGESIZ.has(k.mal as MalzemeAdi) && k.orta > 0, aralik: 0 };
      // İnce ayrıntılar gölge haritasına girmez; farkı seçilmez, yükü büyüktür.
      a.ag.onBeforeShadow = () => a.ag.geometry.setDrawRange(0, Math.min(a.aralik, a.orta));
      a.ag.onAfterShadow = () => a.ag.geometry.setDrawRange(0, a.aralik);
      return a;
    });
    this.ortmeGuncelle(p);
    this.degisti = true;
    this.guncelle(this.merkez);
  }

  /** Parçanın ağları değişince, evlerin arkasında kalıp kalmadığı yeni ağların kutusuyla ölçülür. */
  private ortmeGuncelle(p: Parca): void {
    const aglar = [...(p.yakin ?? []).map((a) => a.ag), ...(p.uzak ? [p.uzak] : [])];
    if (!aglar.length) { if (p.ortulen) this.ortme.sil(p.ortulen); p.ortulen = null; return; }
    p.ortulen ??= this.ortme.ekle(new THREE.Box3(), []);
    p.ortulen.nesneler = aglar;
    p.ortulen.kutu.makeEmpty();
    for (const a of aglar) p.ortulen.kutu.union(a.geometry.boundingBox!);
  }

  private agKur(k: Katman, mal: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(k.kon, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(k.nor, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(yarimOndalik(k.renk), 4));
    if (k.uv) g.setAttribute('uv', new THREE.BufferAttribute(k.uv, 2));
    g.setIndex(new THREE.BufferAttribute(k.kon.length / 3 < 65536 ? new Uint16Array(k.idx) : k.idx, 1));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(k.kutu[0], k.kutu[1], k.kutu[2]), new THREE.Vector3(k.kutu[3], k.kutu[4], k.kutu[5]));
    g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    // Ekran kartına giden veri bellekte ikinci kez tutulmaz.
    for (const a of [...Object.values(g.attributes), g.index!]) (a as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { (this as { array: unknown }).array = null; });
    const m = new THREE.Mesh(g, mal);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.visible = false;
    this.grup.add(m);
    return m;
  }

  private modelleriYerlestir(k: THREE.Vector3): void {
    const say = new Map<ModelAdi, number>(), m = new THREE.Matrix4(), { yakin } = this.kalite;
    for (const p of this.parcalar) if (p.d < yakin * 1.6) for (const [ad, d] of p.modeller) for (let i = 0; i < d.length; i += 16) {
      const n = say.get(ad) ?? 0, aglar = this.modelAglari.get(ad), r = yakin * (MODEL_KATI[ad] ?? 1.4);
      if (!aglar || n >= aglar[0].instanceMatrix.count || (d[i + 12] - k.x) ** 2 + (d[i + 13] - k.y) ** 2 + (d[i + 14] - k.z) ** 2 > r * r) continue;
      m.fromArray(d, i);
      for (const a of aglar) a.setMatrixAt(n, m);
      say.set(ad, n + 1);
    }
    for (const [ad, aglar] of this.modelAglari) for (const a of aglar) { a.count = say.get(ad) ?? 0; a.visible = a.count > 0; a.instanceMatrix.needsUpdate = true; }
  }

  /** Aynı modelin bütün kopyaları tek çağrıda (instancing) çizilir. */
  private async modelleriYukle(varlik: Varliklar): Promise<void> {
    await Promise.all(MODELLER.map(async (ad) => {
      const { scene } = await varlik.model(ad), gruplar = new Map<THREE.Material, THREE.BufferGeometry[]>();
      scene.updateMatrixWorld(true);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) gruplar.set(m.material as THREE.Material, [...(gruplar.get(m.material as THREE.Material) ?? []), ondalik(m.geometry, m.matrixWorld)]);
      });
      this.modelAglari.set(ad, [...gruplar].map(([malz, gs]) => {
        const im = new THREE.InstancedMesh(mergeGeometries(gs), malz, 160);
        im.name = ad;
        im.count = 0;
        im.visible = false;
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        this.grup.add(im);
        return im;
      }));
    }));
  }
}

const kutuUzakligi = ([x0, z0, x1, z1]: ParcaBilgisi['kutu'], k: THREE.Vector3): number => Math.hypot(Math.max(x0 - k.x, 0, k.x - x1), Math.max(z0 - k.z, 0, k.z - z1));

/** 16 bitlik renkler; tarayıcı bu türü tanımıyorsa 32 bite açılır. */
function yarimOndalik(d: Uint16Array): THREE.TypedArray {
  const F16 = (globalThis as { Float16Array?: new (b: ArrayBufferLike, o: number, n: number) => THREE.TypedArray }).Float16Array;
  return F16 ? new F16(d.buffer, d.byteOffset, d.length) : Float32Array.from(d, (x) => THREE.DataUtils.fromHalfFloat(x));
}

/** Sıkıştırılmış (tamsayı) köşe verisini birleştirilebilir ondalık veriye çevirir. */
function ondalik(k: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [ad, n] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const a = k.attributes[ad];
    if (!a) continue;
    const d = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) d[i * n + j] = a.getComponent(i, j);
    g.setAttribute(ad, new THREE.BufferAttribute(d, n));
  }
  if (k.index) g.setIndex(Array.from(k.index.array));
  g.applyMatrix4(m);
  return g.index ? g.toNonIndexed() : g;
}
