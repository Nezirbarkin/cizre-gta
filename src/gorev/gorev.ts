import gorevler from '../veri/gorevler.json';
import { ADIM } from '../dunya/fizik';
import type { AracAdi } from '../arac/arac';
import type { GorevTuru } from '../cekirdek/ayarlar';
import type { MetinAnahtari } from '../cekirdek/metin';
import type { EtkinGorev, GorevAdi } from '../kayit/kayit';
import { kisiNo, type Adim, type Basarisizlik } from './adim';
import type { SilahAdi } from '../silah/silahlar';
import type { KisiAdi } from './kisiler';

export type { Basarisizlik } from './adim';
export type Satir = readonly [KisiAdi, MetinAnahtari];
export interface GorevVerisi { ad: string; ozet: string; bolum: number; veren: string; odul: number; odulArac?: AracAdi; odulSilah?: SilahAdi; /** Ana hikâyenin dışındaki kol; kendi sırasıyla ilerler. */ kol?: 'tefeci'; giris: string[][]; adimlar: Adim[] }
interface Olaylar {
  /** Yeni adım başladı; yeniden deneme buradan sürer. */
  adim: () => void;
  tamam: (ad: GorevAdi, odul: number) => void;
  isTamam: () => void;
  basarisiz: (neden: Basarisizlik) => void;
}

const GOREVLER = gorevler as unknown as Record<GorevAdi, GorevVerisi>;
/** Ana hikâyenin ve tefeci kolunun görevleri; sıra dosyadaki sıradır. */
export const TUM_GOREVLER = Object.keys(GOREVLER) as GorevAdi[];
export const GOREV_ADLARI = TUM_GOREVLER.filter((g) => !GOREVLER[g].kol);
export const TEFECI_GOREVLERI = TUM_GOREVLER.filter((g) => GOREVLER[g].kol === 'tefeci');
/** Tefeci kolu, bu görev bitince açılır. */
export const TEFECI_KAPISI: GorevAdi = 'kopanKayis';
export const gorevVerisi = (ad: GorevAdi): GorevVerisi => GOREVLER[ad];
export const gorevAdi = (ad: GorevAdi): MetinAnahtari => GOREVLER[ad].ad as MetinAnahtari;

/** Süren yan iş: adımları iş başlarken kurulur, kaydedilmez. */
export interface EtkinIs { ad: MetinAnahtari; adimlar: Adim[]; adim: number; kalan: number | null }

/** Görevlerin ve yan işlerin akışı: konuşmalar, adımlar, süre, başarı ve başarısızlık. Dünyaya dokunmaz; olanı bildirir. */
export class Gorevler {
  etkin: EtkinGorev | null = null;
  is: EtkinIs | null = null;
  readonly biten = new Set<GorevAdi>();
  konusma: { satirlar: readonly Satir[]; no: number } | null = null;
  /** Günlükten yeniden oynanmak istenen, bitmiş görev; veren kişi onu önerir. */
  secili: GorevAdi | null = null;
  /** Oyuncunun seçtiği görev türü: yol tarifi bunun sıradaki görevine gider. */
  tur: GorevTuru = 'hikaye';
  /** Yönetimden kapatılan görev başlatılamaz, sıradaki görev de olmaz. */
  acik: (ad: GorevAdi) => boolean = () => true;
  private bitince: () => void = () => {};

  constructor(private olay: Olaylar) {}

  /** Kayıttaki duruma döner. */
  kur(biten: readonly GorevAdi[], etkin: EtkinGorev | null): void {
    this.biten.clear();
    biten.forEach((b) => this.biten.add(b));
    this.etkin = etkin && { ...etkin };
    this.is = this.konusma = this.secili = null;
  }

  get suruyor(): boolean { return !!(this.etkin ?? this.is); }
  get adimlar(): readonly Adim[] { return this.is?.adimlar ?? (this.etkin ? gorevVerisi(this.etkin.ad).adimlar : []); }
  get adim(): Adim | null { const e = this.is ?? this.etkin; return e && this.adimlar[e.adim]; }
  get kalan(): number | null { return (this.is ?? this.etkin)?.kalan ?? null; }
  get ad(): MetinAnahtari | null { return this.is?.ad ?? (this.etkin && gorevAdi(this.etkin.ad)); }

  /** Hikâyede sırası gelen ya da yeniden oynanmak istenen görev; hepsi bittiyse null. Kapalı görev atlanır, açılınca sırası gelir. */
  siradaki(): GorevAdi | null { return this.secili ?? GOREV_ADLARI.find((g) => !this.biten.has(g) && this.acik(g)) ?? null; }

  /** Tefeci kolunda sırası gelen görev; henüz açılmadıysa ya da bittiyse null. */
  yanSirada(): GorevAdi | null { return this.tefeciAcildi ? TEFECI_GOREVLERI.find((g) => !this.biten.has(g) && this.acik(g)) ?? null : null; }
  get tefeciAcildi(): boolean { return this.biten.has(TEFECI_KAPISI) || !this.acik(TEFECI_KAPISI); }

  /** Süren görevin bu adımında kullanılan emanet araç: son verilen geçerlidir. */
  odunc(): Adim['odunc'] | null {
    const e = this.is ?? this.etkin;
    return e ? this.adimlar.slice(0, e.adim + 1).findLast((a) => a.odunc)?.odunc ?? null : null;
  }

  /** Bu kişiyle konuşunca ne olur? */
  konusulunca(k: KisiAdi): { tur: 'adim' | 'gorev' | 'selam'; gorev?: GorevAdi } {
    if (this.adim) return { tur: kisiNo(this.adim) === k ? 'adim' : 'selam' };
    const g = [this.secili, this.yanSirada(), this.siradaki()].find((g) => g && gorevVerisi(g).veren === k);
    return g ? { tur: 'gorev', gorev: g } : { tur: 'selam' };
  }

  /** Yol tarifinin götürdüğü kişi: süren adımınki ya da seçilen türde sıradaki görevi veren. */
  hedefKisi(): KisiAdi | null {
    if (this.adim) return kisiNo(this.adim);
    const g = this.secili ?? (this.tur === 'hikaye' ? this.siradaki() ?? this.yanSirada() : this.tur === 'tefeci' ? this.yanSirada() : null);
    return g ? (gorevVerisi(g).veren as KisiAdi) : null;
  }
  /** Ana hikâyenin sıradaki görevini veren kişi; görev sürüyorsa o adımın kişisi. */
  anaKisi(): KisiAdi | null {
    if (this.adim) return kisiNo(this.adim);
    const g = this.siradaki();
    return g ? (gorevVerisi(g).veren as KisiAdi) : null;
  }
  /** Ana hikâye sürerken tefeci kolunun görevini veren kişi; yoksa null. */
  yanKisi(): KisiAdi | null { const g = this.adim ? null : this.yanSirada(); return g ? (gorevVerisi(g).veren as KisiAdi) : null; }

  konus(k: KisiAdi, selam: MetinAnahtari): void {
    const s = this.konusulunca(k);
    if (s.tur === 'adim') this.konusmaBasla(this.adim!.konusma!, () => this.ilerle());
    else if (s.gorev) this.ac(s.gorev);
    else this.konusmaBasla([[k, selam]], () => {});
  }

  /** Görevin giriş konuşmasını açar; konuşma bitince görev başlar. Bitmiş görev de yeniden oynanabilir. */
  ac(ad: GorevAdi): void {
    this.konusmaBasla(gorevVerisi(ad).giris, () => { this.is = this.secili = null; this.etkin = { ad, adim: -1, kalan: null }; this.ilerle(); });
  }

  isBasla(ad: MetinAnahtari, adimlar: Adim[]): void {
    this.etkin = null;
    this.is = { ad, adimlar, adim: -1, kalan: null };
    this.ilerle();
  }

  private konusmaBasla(satirlar: string[][], bitince: () => void): void {
    this.konusma = { satirlar: satirlar as unknown as Satir[], no: 0 };
    this.bitince = bitince;
  }

  /** Konuşmanın sonraki satırı; son satırdan sonra konuşma kapanır. */
  devam(): void {
    if (!this.konusma || ++this.konusma.no < this.konusma.satirlar.length) return;
    this.konusma = null;
    this.bitince();
  }

  /** Süren adım yapıldı; sıradakine geçer. */
  ilerle(): void {
    const e = this.is ?? this.etkin;
    if (!e) return;
    if (++e.adim < this.adimlar.length) {
      e.kalan = this.adimlar[e.adim].sure ?? null;
      this.olay.adim();
      return;
    }
    if (this.is) { this.is = null; this.olay.isTamam(); return; }
    const ad = this.etkin!.ad, odul = this.biten.has(ad) ? 0 : gorevVerisi(ad).odul;
    this.biten.add(ad);
    this.etkin = null;
    this.olay.tamam(ad, odul);
  }

  /** Sabit adım. surus: oyuncu direksiyonda; baygin: canı bitti; bekle: yarışta süre işlemez. */
  adimla(surus: boolean, baygin: boolean, bekle = false): void {
    const e = this.is ?? this.etkin;
    if (!e || this.konusma) return;
    if (baygin) return this.olay.basarisiz('baygin');
    if (this.adim!.tur === 'arac' && surus) return this.ilerle();
    if (!bekle && e.kalan !== null && (e.kalan -= ADIM) <= 0) { e.kalan = 0; this.olay.basarisiz('sure'); }
  }

  /** Süren adımı süresi dolu hâlde baştan başlatır. */
  yenidenDene(): void {
    const e = this.is ?? this.etkin;
    if (e) e.kalan = this.adim!.sure ?? null;
  }

  birak(): void {
    this.etkin = this.is = null;
    this.konusma = null;
  }
}
