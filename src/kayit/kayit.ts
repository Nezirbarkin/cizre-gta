import araclar from '../veri/araclar.json';
import garaj from '../veri/garaj.json';
import gorevler from '../veri/gorevler.json';
import yarislar from '../veri/yarislar.json';
import { isimTemizle, karakterTemizle, type KarakterAdi } from '../cekirdek/ayarlar';
import aletler from '../veri/aletler.json';
import { gardiropTemizle, giysiTemizle, type Giysi } from '../garaj/kiyafet';
import isListesi from '../veri/isler.json';
import type { IsAdi, IsKaydi } from '../isler/isler';
import cevre from '../veri/cevre.json';
import type { HavaAdi } from '../cevre/hava';
import type { AracAdi } from '../arac/arac';
import { EN_COK_DUZEY, yeniArac, type GarajAraci } from '../garaj/filo';
import { SINIR_HATLARI } from '../dunya/harita';
import { silahlikTemizle, type SilahlikKaydi } from '../silah/silahlik';
import { oku, topluYaz } from './depo';

export type GorevAdi = keyof typeof gorevler;
export type YarisAdi = keyof typeof yarislar;
export interface YerKaydi { x: number; y: number; z: number; yon: number }
export interface YarisKaydi { /** En iyi toplam süre ve tur (sn) */ enIyi: number | null; enIyiTur: number | null; enIyiSira: number | null; /** Drift yarışındaki en yüksek puan */ enIyiPuan: number | null; kosulan: number }
export interface EtkinGorev { ad: GorevAdi; adim: number; /** Süreli adımda kalan saniye */ kalan: number | null }
export interface Kayit {
  surum: 1;
  /** Kaydın yazıldığı an (ms) ve toplam oynama süresi (sn). */
  tarih: number;
  sure: number;
  karakter: KarakterAdi;
  para: number;
  can: number;
  enerji: number;
  oyuncu: YerKaydi;
  aracta: boolean;
  /** Oyuncunun araçları. Yer, kullanılan aracın durduğu yerdir. */
  araclar: (YerKaydi & GarajAraci)[];
  etkinArac: number;
  /** Yoldan alınan araç (etkin aracın yerinde durur). */
  odunc: GarajAraci | null;
  /** Aranma kademesi, 0–5. */
  aranma: number;
  bitenGorevler: GorevAdi[];
  etkinGorev: EtkinGorev | null;
  yarislar: Partial<Record<YarisAdi, YarisKaydi>>;
  /** Günün saati (0–24) ve hava; eski kayıtlarda yoktur, o zaman sabah ve açık hava sayılır. */
  saat: number;
  hava: HavaAdi;
  /** 0.9.0 ile gelenler; eski kayıtlarda yoktur. isim boşsa hazır ad kullanılır. */
  isim: string;
  /** Bulunan aletlerin sıra numaraları. */
  aletler: number[];
  isler: Partial<Record<IsAdi, IsKaydi>>;
  giysi: Giysi;
  /** Satın alınmış giysi parçaları. */
  gardirop: string[];
  /** 1.3.0 ile gelen silahlar; eski kayıtta boştur. */
  silahlik: SilahlikKaydi;
}

export const YUVA_SAYISI = 3;
const DOSYA_IMZASI = 'tas-ve-toz-kayit', EN_COK_PARA = 1e9;

type Ham = Record<string, unknown>;
const nesne = (d: unknown): Ham | null => (typeof d === 'object' && d !== null && !Array.isArray(d) ? (d as Ham) : null);
const sayi = (d: unknown, enAz: number, enCok: number, yedek: number): number => (typeof d === 'number' && Number.isFinite(d) ? Math.min(enCok, Math.max(enAz, d)) : yedek);
const bos = (d: unknown, enAz: number, enCok: number): number | null => (typeof d === 'number' && Number.isFinite(d) && d >= enAz && d <= enCok ? d : null);
const varMi = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k);

/** Haritanın sınır kutusu; kayıttaki yerler bunun içinde olmalıdır. */
const HX = SINIR_HATLARI[0].map((n) => n[0]), HZ = SINIR_HATLARI[0].map((n) => n[1]);
const KUTU = [Math.min(...HX), Math.max(...HX), Math.min(...HZ), Math.max(...HZ)] as const;

/** Haritanın dışını gösteren ya da sayı olmayan konumu reddeder. */
function yer(d: unknown): YerKaydi | null {
  const h = nesne(d), x = bos(h?.x, KUTU[0], KUTU[1]), y = bos(h?.y, -12, 120), z = bos(h?.z, KUTU[2], KUTU[3]);
  return x === null || y === null || z === null ? null : { x, y, z, yon: sayi(h!.yon, -100, 100, 0) };
}

/** Aracın türünü, görünüşünü ve geliştirmelerini okur; ilk sürümün kaydında yalnızca tür vardır. */
function aracOku(d: unknown, satilik: boolean): GarajAraci | null {
  const h = nesne(d);
  if (!h || !varMi(araclar, h.tur) || (satilik && araclar[h.tur].fiyat <= 0)) return null;
  const y = yeniArac(h.tur as AracAdi), duzey = (v: unknown) => Math.floor(sayi(v, 0, EN_COK_DUZEY, 0));
  return { tur: y.tur, renk: typeof h.renk === 'string' && /^#[0-9a-f]{6}$/i.test(h.renk) ? h.renk : y.renk, jant: varMi(garaj.jantlar, h.jant) ? h.jant : y.jant, motor: duzey(h.motor), fren: duzey(h.fren), hasar: sayi(h.hasar, 0, 100, 0) };
}

/**
 * Kayıttan ya da dosyadan gelen veriye güvenmez. Küçük bozuklukların yerine varsayılanı koyar;
 * sürümü ya da yeri okunamayan kayıt için null döner.
 */
export function kayitTemizle(ham: unknown): Kayit | null {
  const h = nesne(ham), oyuncu = yer(h?.oyuncu);
  if (!h || h.surum !== 1 || !oyuncu) return null;
  // Aynı türden iki araç olmaz; ilki geçerlidir.
  const arac = (Array.isArray(h.araclar) ? h.araclar : []).flatMap((d) => { const y = yer(d), a = aracOku(d, true); return y && a ? [{ ...y, ...a }] : []; }).filter((a, i, l) => l.findIndex((b) => b.tur === a.tur) === i);
  const g = nesne(h.etkinGorev), adlar = Array.isArray(h.bitenGorevler) ? h.bitenGorevler : [], Y = nesne(h.yarislar) ?? {};
  const etkin = g && varMi(gorevler, g.ad) && Number.isInteger(g.adim) && (g.adim as number) >= 0 && (g.adim as number) < gorevler[g.ad].adimlar.length
    ? { ad: g.ad, adim: g.adim as number, kalan: bos(g.kalan, 0, 3600) } : null;
  const kosular: Kayit['yarislar'] = {};
  for (const ad of Object.keys(yarislar) as YarisAdi[]) {
    const y = nesne(Y[ad]);
    if (y) kosular[ad] = { enIyi: bos(y.enIyi, 1, 36000), enIyiTur: bos(y.enIyiTur, 1, 36000), enIyiSira: bos(y.enIyiSira, 1, 20), enIyiPuan: bos(y.enIyiPuan, 1, 1e7), kosulan: Math.floor(sayi(y.kosulan, 0, 1e6, 0)) };
  }
  const I = nesne(h.isler) ?? {}, isler: Kayit['isler'] = {}, gardirop = gardiropTemizle(h.gardirop);
  for (const ad of Object.keys(isListesi) as IsAdi[]) { const y = nesne(I[ad]); if (y) isler[ad] = { yapilan: Math.floor(sayi(y.yapilan, 0, 1e6, 0)), enCok: Math.floor(sayi(y.enCok, 0, 1e6, 0)) }; }
  return {
    surum: 1, tarih: sayi(h.tarih, 0, 8.6e15, 0), sure: sayi(h.sure, 0, 1e9, 0), karakter: karakterTemizle(h.karakter),
    para: Math.floor(sayi(h.para, 0, EN_COK_PARA, 0)), can: sayi(h.can, 1, 100, 100), enerji: sayi(h.enerji, 0, 100, 100),
    oyuncu, aracta: h.aracta === true && arac.length > 0, araclar: arac, etkinArac: arac.length ? Math.floor(sayi(h.etkinArac, 0, arac.length - 1, 0)) : 0,
    odunc: arac.length ? aracOku(h.odunc, true) : null, aranma: Math.floor(sayi(h.aranma, 0, 5, 0)),
    bitenGorevler: [...new Set(adlar.filter((a): a is GorevAdi => varMi(gorevler, a)))], etkinGorev: etkin, yarislar: kosular,
    saat: bos(h.saat, 0, 24) ?? cevre.baslangicSaat, hava: varMi(cevre.hava, h.hava) ? h.hava : 'acik',
    isim: isimTemizle(h.isim), isler, gardirop, giysi: giysiTemizle(h.giysi, gardirop), silahlik: silahlikTemizle(h.silahlik),
    aletler: [...new Set((Array.isArray(h.aletler) ? h.aletler : []).filter((n): n is number => Number.isInteger(n) && n >= 0 && n < aletler.liste.length))],
  };
}

export const disaAktar = (k: Kayit): string => JSON.stringify({ dosya: DOSYA_IMZASI, kayit: k }, null, 1);
/** Dosyadan okunan yazıyı kayda çevirir; bu oyunun kaydı değilse null. */
export function iceAktar(yazi: string): Kayit | null {
  try {
    const h = nesne(JSON.parse(yazi));
    return h?.dosya === DOSYA_IMZASI ? kayitTemizle(h.kayit) : null;
  } catch { return null; }
}

export type Yuva = { durum: 'bos' } | { durum: 'bozuk' } | { durum: 'dolu'; kayit: Kayit };

/** Üç kayıt yuvası. Her yuvanın bir önceki hâli yedekte durur; asıl kayıt bozulursa yedek açılır. */
export class KayitDeposu {
  readonly yuvalar: Yuva[] = Array.from({ length: YUVA_SAYISI }, () => ({ durum: 'bos' }));
  /** En son oynanan yuva; hiç yoksa -1. */
  son = -1;
  private sira: Promise<unknown> = Promise.resolve();

  private constructor() {}

  static async yukle(): Promise<KayitDeposu> {
    const d = new KayitDeposu();
    await Promise.all(d.yuvalar.map(async (_, i) => {
      const [asil, yedek] = await Promise.all([oku(`kayit${i}`), oku(`kayit${i}.yedek`)]);
      const k = kayitTemizle(asil) ?? kayitTemizle(yedek);
      d.yuvalar[i] = k ? { durum: 'dolu', kayit: k } : asil !== undefined || yedek !== undefined ? { durum: 'bozuk' } : { durum: 'bos' };
    }));
    const s = await oku('sonYuva');
    d.son = typeof s === 'number' && d.yuvalar[s]?.durum === 'dolu' ? s : d.enYeni();
    return d;
  }

  private enYeni(): number {
    let en = -1, t = -1;
    this.yuvalar.forEach((y, i) => { if (y.durum === 'dolu' && y.kayit.tarih > t) { t = y.kayit.tarih; en = i; } });
    return en;
  }

  /** Yazmalar sıraya girer; art arda gelen iki kayıt birbirine karışmaz. */
  private yaz(d: Record<string, unknown>): Promise<boolean> {
    const s = this.sira.then(() => topluYaz(d));
    this.sira = s;
    return s;
  }

  kaydet(i: number, k: Kayit): Promise<boolean> {
    const o = this.yuvalar[i];
    this.yuvalar[i] = { durum: 'dolu', kayit: k };
    this.son = i;
    return this.yaz({ [`kayit${i}`]: k, ...(o.durum === 'dolu' ? { [`kayit${i}.yedek`]: o.kayit } : {}), sonYuva: i });
  }

  sil(i: number): Promise<boolean> {
    this.yuvalar[i] = { durum: 'bos' };
    if (this.son === i) this.son = this.enYeni();
    return this.yaz({ [`kayit${i}`]: undefined, [`kayit${i}.yedek`]: undefined, sonYuva: this.son < 0 ? undefined : this.son });
  }
}
