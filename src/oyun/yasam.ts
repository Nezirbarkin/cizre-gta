import type * as THREE from 'three';
import kisiler from '../veri/kisiler.json';
import { ADIM, type Fizik } from '../dunya/fizik';
import type { Arac } from '../arac/arac';
import type { Binis } from '../arac/binis';
import type { Cevre } from '../cevre/cevre';
import type { Grafik } from '../grafik/grafik';
import type { Varliklar } from '../grafik/varliklar';
import type { Oyuncu } from '../oyuncu/oyuncu';
import { aracEngeli, Trafik, type Bakis, type Engel, type TrafikAraci } from '../trafik/trafik';
import { TrafikGorunusu } from '../trafik/trafikGorunusu';
import { AracKalabaligi } from '../arac/kalabalik';
import type { TopluModeller } from '../arac/topluVeri';
import type { Doluluk } from '../yaya/doluluk';
import { bankKoltuklari } from '../yaya/koltuklar';
import { YayaGorunusu } from '../yaya/yayaGorunusu';
import { Yayalar, type YayaAraci } from '../yaya/yayalar';

interface Baglam { fizik: Fizik; cevre: Cevre; sahne: THREE.Scene; oyuncu: Oyuncu; arac: Arac; binis: Binis; kamera: THREE.PerspectiveCamera; doluluk: Doluluk; banklar: Float32Array; yarista: () => boolean; modeller: TopluModeller; /** Yarışçılar ve güvenlik: fizikle süren öbür araçlar */ digerleri: () => { arac: Arac; renk: string; tepe?: boolean }[] }

const yayaAraci = (a: Arac, v: number): YayaAraci => ({ x: a.konum.x, z: a.konum.z, yon: a.yon, v, durur: false, on: a.veri.olcu.on, arka: -a.veri.olcu.arka, yari: a.veri.olcu.yari });

/** Şehrin canlı kısmı: trafik ve yayalar. Oyuncuyla, araçla ve birbirleriyle ilişkilerini kurar. */
export class Yasam {
  readonly trafik: Trafik;
  readonly yayalar: Yayalar;
  readonly kalabalik: AracKalabaligi;
  private trafikGorunusu: TrafikGorunusu;
  private yayaGorunusu: YayaGorunusu;
  private engeller: Engel[] = [];
  private yayaAraclari: YayaAraci[] = [];
  /** Oyuncunun yeri ve baktığı yön; ortaya çıkan araçlar görüş alanının dışından gelir. */
  readonly bakis: Bakis = { x: 0, z: 0, yx: 0, yz: 1 };
  private sonX = Infinity;
  private sonZ = 0;
  private carpmaZ = 0;

  constructor(private b: Baglam) {
    this.trafik = new Trafik(b.fizik, undefined, (x, z) => b.doluluk.arasiKapali(this.bakis.x, this.bakis.z, x, z));
    this.kalabalik = new AracKalabaligi(b.modeller, b.cevre.lambalar.haleMal);
    this.trafikGorunusu = new TrafikGorunusu(this.trafik, this.kalabalik);
    // Görevdeki kişilerin durduğu yerlerden geçilmez.
    for (const k of Object.values(kisiler)) b.doluluk.daire(k.yer[0], k.yer[1], 0.55);
    this.yayalar = new Yayalar(b.doluluk, bankKoltuklari(b.banklar));
    this.yayaGorunusu = new YayaGorunusu(this.yayalar);
    b.sahne.add(this.kalabalik.grup);
  }

  /** İnsan modellerini arka planda hazırlar; oyun bunu beklemeden açılır. */
  async yukle(varlik: Varliklar, grafik: Grafik): Promise<void> {
    try { await this.yayaGorunusu.yukle(varlik, grafik); } catch (h) { console.error('Yayalar yüklenemedi', h); }
  }

  sayiAyarla(arac: number, yaya: number): void {
    this.trafik.enCok = arac;
    this.yayalar.enCok = yaya;
  }

  /** Menüye dönünce ya da oyuncu ışınlanınca çevre boşalır; sonra yeni yere göre dolar. */
  bosalt(): void {
    this.trafik.bosalt();
    this.yayalar.bosalt();
  }

  /** Bir fizik adımı; fizik motoru ilerlemeden önce çağrılır. */
  adimla(): void {
    const { oyuncu: o, arac, binis } = this.b, yaya = !binis.aracta;
    if (this.b.yarista()) { if (this.trafik.araclar.length) this.trafik.bosalt(); return; }
    this.engeller.length = 0;
    for (const e of aracEngeli({ x: arac.konum.x, z: arac.konum.z, yon: arac.yon, v: this.hiz(arac) }, arac.ad)) this.engeller.push(e);
    for (const { arac: g } of this.b.digerleri()) for (const e of aracEngeli({ x: g.konum.x, z: g.konum.z, yon: g.yon, v: this.hiz(g) }, g.ad)) this.engeller.push(e);
    if (yaya) this.engeller.push({ x: o.konum.x, z: o.konum.z, r: 0.45, vx: o.hiz.x, vz: o.hiz.z });
    for (const k of this.yayalar.kisiler) this.engeller.push({ x: k.x, z: k.z, r: 0.35, vx: k.vx, vz: k.vz });
    this.trafik.adimla(o.konum, this.engeller);
    this.carpmaZ -= ADIM;
    if (yaya && this.carpmaZ <= 0 && (o.durum === 'yerde' || o.durum === 'havada')) for (const a of this.trafik.araclar) if (a.v > 2.5 && this.degiyor(a)) { this.carpmaZ = 1.4; o.savrul(Math.sin(a.yon) * a.v * 0.8, Math.cos(a.yon) * a.v * 0.8, 1.6 + a.v * 0.12); o.hasar((a.v - 1.5) * 5); break; }
  }

  /** Aracın kendi yönündeki hızı. */
  private hiz(a: Arac): number { const g = a.govde.linvel(); return g.x * Math.sin(a.yon) + g.z * Math.cos(a.yon); }

  private degiyor(a: TrafikAraci): boolean {
    const o = this.b.oyuncu.konum, dx = o.x - a.x, dz = o.z - a.z, s = Math.sin(a.yon), c = Math.cos(a.yon), on = dx * s + dz * c;
    return on > 0 && on < a.on + 0.3 && Math.abs(-dx * c + dz * s) < a.yari + 0.27 && o.y - a.y < 1.2;
  }

  /** Çizimden önce, her karede. a: iki fizik adımı arasındaki oran. */
  kare(dt: number, a: number, ilerle: boolean): void {
    const { cevre, oyuncu: o, kamera, arac } = this.b, K = this.bakis, yarista = this.b.yarista();
    if (ilerle) {
      if (Math.hypot(o.konum.x - this.sonX, o.konum.z - this.sonZ) > 40) this.bosalt();
      this.sonX = o.konum.x; this.sonZ = o.konum.z;
      const e = kamera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1;
      K.x = o.konum.x; K.z = o.konum.z; K.yx = -e[8] / l; K.yz = -e[10] / l;
      if (!yarista) this.trafik.yenile(dt, cevre.saat, cevre.hava.simdi, K, this.engeller);
      this.yayalar.yenile(dt, cevre.saat, cevre.hava.simdi, K);
      const A = this.yayaAraclari;
      A.length = 0;
      A.push(yayaAraci(arac, this.hiz(arac)));
      for (const { arac: r } of this.b.digerleri()) A.push(yayaAraci(r, this.hiz(r)));
      for (const t of this.trafik.araclar) A.push({ x: t.x, z: t.z, yon: t.yon, v: t.v, durur: true, on: t.on, arka: t.arka, yari: t.yari });
      this.yayalar.guncelle({ dt: Math.min(dt, 0.05), oyuncu: { x: o.konum.x, z: o.konum.z, yaya: !this.b.binis.aracta }, araclar: A, yarista });
    }
    this.kalabalik.basla(cevre.gece, dt, kamera);
    this.trafikGorunusu.guncelle(a, dt);
    for (const g of this.b.digerleri()) this.kalabalik.aracKoy(g.arac, g.renk, g.tepe);
    this.kalabalik.bitir();
    this.yayaGorunusu.guncelle(dt, kamera);
  }
}
