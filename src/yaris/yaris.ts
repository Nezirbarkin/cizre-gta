import * as THREE from 'three';
import { ADIM, type Fizik } from '../dunya/fizik';
import { yolY } from '../dunya/harita';
import { yuzeyBul, type Yuzey } from '../dunya/yuzey';
import { Arac, PARK, type SurusKomutu } from '../arac/arac';
import { sinirla } from '../cekirdek/matematik';
import type { YarisAdi } from '../kayit/kayit';
import { DriftSayaci } from './drift';
import { parkurKur, YARIS_ADLARI, YARISLAR, type YarisVerisi } from './parkur';
import { Surucu } from './surucu';
import { YarisHatti } from './yarisHatti';

export type YarisDurumu = 'yok' | 'sayim' | 'kosu' | 'bitti';
export interface Yarismaci {
  /** null: oyuncu */
  ad: string | null;
  renk: string;
  arac: Arac;
  surucu: Surucu;
  /** Yol üzerindeki yer (m) ve yolun ortasına uzaklık. */
  s: number;
  uzak: number;
  /** Geçilen kontrol noktası sayısı; ilki başlangıç çizgisidir. */
  gecilen: number;
  /** Başlangıç çizgisinden beri alınan yol; sıralama buna göredir. */
  mesafe: number;
  bitis: number | null;
  turBas: number;
  enIyiTur: number | null;
  durgun: number;
  /** Eleme yarışında elendiği an; sürüyorsa null. */
  elendi: number | null;
}
export interface YarisSonucu { ad: string | null; renk: string; sure: number; /** Yarış bittiğinde daha yoldaydı; süresi hesaplanan tahmindir (elemede: elenmedi). */ tahmin: boolean }
export type YarisOlayi = 'basla' | 'kapi' | 'tur' | 'bitti' | 'elendi' | 'yazildi' | 'yandi' | null;

const SAYIM = 3.6, SIRA_ARASI = 7.8, SERIT = 2.1;
export const OYUNCU_RENGI = '#c0392b';

/** Bir yarışın kuralları: dizilme, geri sayım, kontrol noktaları, sıralama, eleme, drift puanı ve rakipler. */
export class Yaris {
  durum: YarisDurumu = 'yok';
  ad: YarisAdi = 'carsiTuru';
  sayac = 0;
  sure = 0;
  tersSure = 0;
  yarismacilar: Yarismaci[] = [];
  sonuclar: YarisSonucu[] = [];
  hat!: YarisHatti;
  readonly drift = new DriftSayaci();
  readonly rakipler: Arac[] = [];
  /** Eleme yarışında son elenen. */
  sonElenen: string | null = null;
  private hatlar = new Map<YarisAdi, YarisHatti>();
  private kose = new THREE.Vector3();

  constructor(private fizik: Fizik, private oyuncuAraci: Arac) {}

  get veri(): YarisVerisi { return YARISLAR[this.ad]; }
  /** Yarış sürerken araçtan inilmez, kayıt alınmaz. */
  get suruyor(): boolean { return this.durum !== 'yok'; }
  get oyuncu(): Yarismaci { return this.yarismacilar.find((y) => y.ad === null)!; }
  /** Elenmemiş yarışçılar. */
  get surenler(): Yarismaci[] { return this.yarismacilar.filter((y) => y.elendi === null); }

  hatBul(ad: YarisAdi): YarisHatti {
    let h = this.hatlar.get(ad);
    if (!h) this.hatlar.set(ad, (h = new YarisHatti(parkurKur(ad))));
    return h;
  }

  private kapiArasiBul(ad: YarisAdi): number {
    const V = YARISLAR[ad], h = this.hatBul(ad);
    return (h.kapali ? h.boy : h.boy + V.bitis! - V.baslangic) / V.kapi;
  }
  private get kapiArasi(): number { return this.kapiArasiBul(this.ad); }
  /** Son kontrol noktası (bitiş). Eleme yarışı tek araç kalana kadar sürer. */
  private get kapiToplam(): number { return this.veri.bicim === 'eleme' ? Infinity : this.veri.tur * this.veri.kapi; }

  /** Haritada ve sokakta gösterilen başvuru yeri: başlangıç çizgisinin sağ şeridi. */
  basvuruYeri(ad: YarisAdi): { x: number; z: number; yon: number } {
    const H = this.hatBul(ad), s = YARISLAR[ad].baslangic;
    return H.nokta(s - 4, Math.min(SERIT, H.yari(s) - 1.3));
  }

  /** Yönetimden kapatılan yarışa girilmez. */
  acik: (ad: YarisAdi) => boolean = () => true;
  /** (x, z) noktasına en yakın, açık başvuru yeri; hepsi kapalıysa uzaklık sonsuzdur. */
  yakinYaris(x: number, z: number): { ad: YarisAdi; uzak: number } {
    let ad = YARIS_ADLARI[0], uzak = Infinity;
    for (const a of YARIS_ADLARI) if (this.acik(a)) { const p = this.basvuruYeri(a), d = Math.hypot(p.x - x, p.z - z); if (d < uzak) { uzak = d; ad = a; } }
    return { ad, uzak };
  }

  /** Yarışın toplam yolu; eleme yarışında bir tur. */
  uzunluk(ad: YarisAdi): number { return this.kapiArasiBul(ad) * YARISLAR[ad].kapi * YARISLAR[ad].tur; }

  /** Kontrol noktasının yoldaki yeri (0: başlangıç çizgisi). */
  kapiYeri(no: number): number { return this.veri.baslangic + no * this.kapiArasi; }
  /** Bu kontrol noktası bitiş çizgisi mi? */
  sonKapi(no: number): boolean { return no === this.kapiToplam; }
  kapiVar(no: number): boolean { return no <= this.kapiToplam; }
  /** Oyuncunun geçeceği sıradaki kontrol noktası. */
  get siradakiKapi(): number { return Math.min(this.oyuncu.gecilen, this.kapiToplam); }
  /** Oyuncunun bulunduğu tur (1'den başlar). */
  get tur(): number { return Math.max(1, Math.min(Math.ceil(this.oyuncu.gecilen / this.veri.kapi), this.veri.bicim === 'eleme' ? Infinity : this.veri.tur)); }
  /** Bir sonraki elemeye kalan süre (sn). */
  get elemeKalan(): number { const ilk = this.veri.elemeIlk ?? 0, a = this.veri.elemeArasi ?? 1; return this.sure < ilk ? ilk - this.sure : a - ((this.sure - ilk) % a); }

  /** Süre sınırlı yarışta kalan süre (sn). */
  get sureKalan(): number { return (this.veri.sureSiniri ?? Infinity) - this.sure; }

  /** Araçları çizgiye dizer ve geri sayımı başlatır. Oyuncu en arkadan başlar. */
  baslat(ad: YarisAdi): void {
    this.bitir();
    this.ad = ad;
    this.hat = this.hatBul(ad);
    const V = this.veri, H = this.hat;
    while (this.rakipler.length < V.rakipler.length) this.rakipler.push(new Arac(this.fizik, V.rakipler[this.rakipler.length].arac, { konum: new THREE.Vector3(0, 0, 40), yon: 0 }));
    const kur = (ad: string | null, renk: string, arac: Arac, beceri: number, i: number): Yarismaci => {
      const s = V.baslangic - 5 - Math.floor(i / 2) * SIRA_ARASI - (i % 2) * 2.5, gen = Math.min(SERIT, H.yari(s) - 1.2), serit = i % 2 ? gen : -gen, p = H.nokta(s, serit), surucu = new Surucu(H, H.profil(arac.veri, yuzeyBul), beceri);
      arac.govde.setEnabled(true);
      arac.isinla(new THREE.Vector3(p.x, yolY(p.x, p.z) + 0.04, p.z), p.yon);
      surucu.kay = serit - H.kayma(s);
      return { ad, renk, arac, surucu, s, uzak: 0, gecilen: 0, mesafe: s - V.baslangic, bitis: null, turBas: 0, enIyiTur: null, durgun: 0, elendi: null };
    };
    this.yarismacilar = V.rakipler.map((r, i) => {
      const a = this.rakipler[i];
      a.turSec(r.arac);
      a.durum.hasar = 0;
      return kur(r.ad, r.renk, a, r.beceri, i);
    });
    this.yarismacilar.push(kur(null, OYUNCU_RENGI, this.oyuncuAraci, 0.8, V.rakipler.length));
    this.sonuclar = [];
    this.sonElenen = null;
    this.sayac = SAYIM;
    this.sure = this.tersSure = 0;
    this.drift.sifirla(this.oyuncuAraci);
    this.durum = 'sayim';
  }

  /** Yarışı kapatır, rakipleri kaldırır. */
  bitir(): void {
    this.durum = 'yok';
    this.yarismacilar = [];
    for (const r of this.rakipler) r.govde.setEnabled(false);
  }

  /** Oyuncunun kumandası: geri sayımda araç bekler, yarış bitince kendi kendine yavaşça sürer. */
  oyuncuKomutu(k: SurusKomutu): SurusKomutu {
    if (this.durum === 'sayim') return PARK;
    if (this.durum !== 'bitti') return k;
    const o = this.oyuncu;
    return o.surucu.komut(o.arac, o.s, this.araclar, 1, 8);
  }

  private get araclar(): Arac[] { return this.surenler.map((y) => y.arac); }

  /** Sabit adım; oyuncunun aracı bundan önce ilerletilmiş olmalıdır. */
  adimla(yuzey: (x: number, z: number) => Yuzey): YarisOlayi {
    if (this.durum === 'yok') return null;
    let olay: YarisOlayi = null;
    const kalan = this.elemeKalan;
    if (this.durum === 'sayim') {
      this.sayac -= ADIM;
      if (this.sayac <= 0) { this.durum = 'kosu'; olay = 'basla'; }
    } else this.sure += ADIM;
    const hepsi = this.araclar, oyuncu = this.oyuncu;
    for (const y of this.yarismacilar) {
      if (y.elendi !== null && y !== oyuncu) continue;
      if (y !== oyuncu) y.arac.adimla(this.durum === 'sayim' ? PARK : y.surucu.komut(y.arac, y.s, hepsi, this.cekisme(y, oyuncu), y.bitis === null ? Infinity : 9), yuzey);
      if (this.durum === 'sayim') continue;
      const o = this.ilerlet(y);
      if (y === oyuncu) olay = o ?? olay;
      else this.kurtar(y);
    }
    const g = oyuncu.arac.govde.linvel(), p = this.hat.nokta(oyuncu.s, 0);
    this.tersSure = this.durum === 'kosu' && g.x * Math.sin(p.yon) + g.z * Math.cos(p.yon) < -2.5 ? this.tersSure + ADIM : 0;
    if (this.durum === 'kosu') {
      if (this.veri.bicim === 'drift') olay = this.drift.adimla(oyuncu.arac, oyuncu.uzak < this.hat.yari(oyuncu.s) + 0.6) ?? olay;
      if (this.sureKalan <= 0) { this.sonucla(); return 'bitti'; }
      if (this.veri.bicim === 'eleme' && kalan < this.elemeKalan) olay = this.ele();
    }
    return olay;
  }

  /** En arkadakini yarıştan çıkarır. */
  private ele(): YarisOlayi {
    const son = this.siralama().filter((y) => y.elendi === null).at(-1)!;
    son.elendi = this.sure;
    if (son.ad === null || this.surenler.length === 1) { this.sonucla(); return 'bitti'; }
    this.sonElenen = son.ad;
    son.arac.govde.setEnabled(false);
    return 'elendi';
  }

  /** Oyuncu çok geride ya da çok öndeyse rakiplerin hızı birkaç yüzde değişir; yarış kopmaz. */
  private cekisme(y: Yarismaci, oyuncu: Yarismaci): number {
    const f = y.mesafe - oyuncu.mesafe;
    return 1 - 0.09 * sinirla((f - 15) / 70, 0, 1) + 0.05 * sinirla((-f - 15) / 60, 0, 1);
  }

  /** Yol üzerindeki yeri ve geçilen kontrol noktasını günceller. Kestirmeden giden, atladığı noktaya dönmelidir. */
  private ilerlet(y: Yarismaci): YarisOlayi {
    const k = y.arac.konumNesnesi(this.kose), e = this.hat.yol.enYakin(k.x, k.z), once = y.s, H = this.hat;
    y.s = e.s;
    y.uzak = e.d;
    let olay: YarisOlayi = null;
    if (y.bitis === null) {
      const kapi = this.kapiYeri(y.gecilen), a = H.fark(once, kapi), b = H.fark(y.s, kapi);
      if (a < 0 && a > -30 && b >= 0 && b < 30 && e.d < H.yari(y.s) + 5) {
        y.gecilen++;
        olay = 'kapi';
        const no = y.gecilen - 1, an = this.sure - (b / Math.max(b - a, 1e-3)) * ADIM;
        if (no === 0) y.turBas = an;
        else if (no % this.veri.kapi === 0) {
          const t = an - y.turBas;
          y.enIyiTur = Math.min(y.enIyiTur ?? Infinity, t);
          y.turBas = an;
          olay = 'tur';
          if (this.sonKapi(no)) { y.bitis = an; olay = 'bitti'; if (y.ad === null) this.sonucla(); }
        }
      }
    }
    const son = y.gecilen - 1;
    y.mesafe = y.gecilen === 0 ? Math.min(0, H.fark(y.s, this.kapiYeri(0))) : son * this.kapiArasi + sinirla(H.fark(y.s, this.kapiYeri(son)), 0, y.bitis === null ? this.kapiArasi - 0.01 : 40);
    return olay;
  }

  /** Takılan ya da yoldan çıkan rakibi olduğu yerde yola koyar. */
  private kurtar(y: Yarismaci): void {
    // Bitirip parkurun sonunda duran rakip yerinde kalır.
    y.durgun = Math.abs(y.arac.ileriHiz) < 0.7 && y.bitis === null ? y.durgun + ADIM : 0;
    if (y.durgun > 2.5 || y.uzak > this.hat.yari(y.s) + 3) this.yolaKoy(y);
  }

  /** Aracı ulaştığı yerde, boş bir şeride koyar. */
  yolaKoy(y: Yarismaci): void {
    const s = y.gecilen === 0 ? this.veri.baslangic + Math.max(-25, y.mesafe) : this.kapiYeri(0) + y.mesafe, gen = Math.min(SERIT, this.hat.yari(s) - 1.2);
    for (const [geri, serit] of [[0, 0], [0, gen], [0, -gen], [6, gen], [6, -gen], [12, 0]]) {
      const p = this.hat.nokta(s - geri, serit);
      if (this.araclar.some((a) => a !== y.arac && Math.hypot(a.konum.x - p.x, a.konum.z - p.z) < 5)) continue;
      y.arac.isinla(new THREE.Vector3(p.x, yolY(p.x, p.z) + 0.06, p.z), p.yon);
      y.s = this.hat.yol.enYakin(p.x, p.z).s;
      y.surucu.kay = serit - this.hat.kayma(s);
      break;
    }
    y.durgun = 0;
  }

  /** Bitirenler süresine, yoldakiler aldıkları yola göre sıralanır; elenenler sondadır. */
  siralama(): Yarismaci[] {
    return [...this.yarismacilar].sort((a, b) => (b.elendi ?? Infinity) - (a.elendi ?? Infinity) || (a.bitis ?? Infinity) - (b.bitis ?? Infinity) || b.mesafe - a.mesafe || 0);
  }

  private sonucla(): void {
    this.drift.bitir(true);
    this.durum = 'bitti';
    const sira = this.siralama();
    if (this.veri.bicim === 'eleme') { this.sonuclar = sira.map((y) => ({ ad: y.ad, renk: y.renk, tahmin: y.elendi === null, sure: y.elendi ?? this.sure })); return; }
    const toplam = this.kapiArasi * this.kapiToplam;
    this.sonuclar = sira.map((y) => ({ ad: y.ad, renk: y.renk, tahmin: y.bitis === null, sure: y.bitis ?? this.sure + Math.max(0.05, (toplam - y.mesafe) / Math.max(6, y.mesafe / Math.max(this.sure, 1))) })).sort((a, b) => a.sure - b.sure);
  }

  /** Süre ya da puan hedefli yarışta kazanılan madalya: 0 altın, 1 gümüş, 2 bronz; yoksa -1. */
  madalya(): number {
    const h = this.veri.hedefler, o = this.oyuncu;
    if (!h) return -1;
    return this.veri.bicim === 'drift' ? h.findIndex((p) => this.drift.toplam >= p) : h.findIndex((s) => o.bitis !== null && o.bitis <= s);
  }

  araDeger(a: number): void {
    if (this.durum !== 'yok') for (const y of this.yarismacilar) if (y.ad !== null && y.elendi === null) y.arac.araDeger(a);
  }
}
