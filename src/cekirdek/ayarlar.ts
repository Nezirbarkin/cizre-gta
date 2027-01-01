import { oku, yaz } from '../kayit/depo';
import { TUS_VARSAYILAN, tusTemizle, type TusDuzeni } from '../girdi/tuslar';

export const KALITELER = ['oto', 'dusuk', 'orta', 'yuksek'] as const;
export type KaliteSecimi = (typeof KALITELER)[number];
export type KaliteAdi = Exclude<KaliteSecimi, 'oto'>;
export const KARAKTERLER = ['erkek', 'kadin', 'ceketli'] as const;
export type KarakterAdi = (typeof KARAKTERLER)[number];
/** Kayıttan gelen ad bilinmiyorsa ilk karakter. */
export const karakterTemizle = (ham: unknown): KarakterAdi => KARAKTERLER.find((k) => k === ham) ?? 'erkek';
export const YER_ADLARI = ['mahalle', 'carsi', 'kiyi', 'bulvar', 'uluCami', 'sanayi', 'dagYolu'] as const;
export type BaslangicYeri = (typeof YER_ADLARI)[number];
/** Oyuncunun seçebildiği görev türleri: ana hikâye, tefeci kolu, yan işler, yarışlar ve alet avı. */
export const GOREV_TURLERI = ['hikaye', 'tefeci', 'isler', 'yarislar', 'aletler'] as const;
export type GorevTuru = (typeof GOREV_TURLERI)[number];

/** Renk körü düzeni: işaretler ve göstergeler birbirinden parlaklıkla da ayrılan renklere geçer. */
export const RENK_DUZENLERI = ['normal', 'kirmiziYesil', 'maviSari'] as const;
export type RenkDuzeni = (typeof RENK_DUZENLERI)[number];
export const SES_KANALLARI = ['sesAna', 'sesKonusma', 'sesEfekt', 'sesCevre', 'sesRadyo'] as const;
export type SesKanali = (typeof SES_KANALLARI)[number];
/** Kişilerin konuştuğu dil; menüler Türkçe kalır. */
export const KONUSMA_DILLERI = ['tr', 'ku'] as const;
export type KonusmaDili = (typeof KONUSMA_DILLERI)[number];

export interface Ayarlar extends Record<SesKanali, number> {
  kalite: KaliteSecimi;
  hassasiyet: number;
  tersY: boolean;
  yaziBoyu: number;
  karakter: KarakterAdi;
  yer: BaslangicYeri;
  /** Yol tarifinin gösterdiği görev türü. */
  gorevTuru: GorevTuru;
  /** Küçük harita bakılan yöne göre dönsün mü? Kapalıysa kuzey hep yukarıdadır. */
  haritaDonsun: boolean;
  /** Otomatik kalitenin bu cihazda son bulduğu düzey; oyun bir dahaki sefere buradan başlar. Hiç ölçülmediyse null. */
  otoDuzey: KaliteAdi | null;
  /** Oyuna girince ekran kendiliğinden kaplansın mı? */
  tamEkran: boolean;
  /** Bilgisayarda, basılacak tuşlar resimleriyle ekranda dursun mu? */
  tusSeridi: boolean;
  tuslar: TusDuzeni;
  renk: RenkDuzeni;
  /** Son yazılan karakter adı; boşsa hazır ad kullanılır. */
  isim: string;
  konusmaDili: KonusmaDili;
  /** Dokunmatik düğmelerin büyüklüğü (1: normal). */
  dugmeBoyu: number;
  titresim: boolean;
  /** Telefonda yürürken kamera gidilen yöne kendiliğinden dönsün mü? */
  kameraIzlesin: boolean;
  /** Telefonda saniyede 30 kare: pil ve ısınma azalır. */
  pilTasarrufu: boolean;
  /** Görülen dokunma ipuçları (bit bit). */
  rehber: number;
}

/** Ad yazılmadıysa kullanılan kurgusal adlar. */
export const HAZIR_ISIM: Readonly<Record<KarakterAdi, string>> = { erkek: 'Baran', kadin: 'Berfin', ceketli: 'Azad' };
/** Yazılan addan satır başı, görünmez ve biçim karakterlerini atar; en çok 14 harf. */
export const isimTemizle = (d: unknown): string => (typeof d === 'string' ? [...d.replace(/[\p{C}<>{}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim() : '');

export const VARSAYILAN: Readonly<Ayarlar> = { kalite: 'oto', hassasiyet: 1, tersY: false, yaziBoyu: 1, karakter: 'erkek', yer: 'mahalle', gorevTuru: 'hikaye', haritaDonsun: true, otoDuzey: null, tamEkran: true, tusSeridi: true, tuslar: TUS_VARSAYILAN, renk: 'normal', isim: '', konusmaDili: 'tr', dugmeBoyu: 1, titresim: true, kameraIzlesin: true, pilTasarrufu: false, rehber: 0, sesAna: 0.8, sesKonusma: 1, sesEfekt: 0.8, sesCevre: 0.7, sesRadyo: 0.6 };

/** Kayıttan gelen veriye güvenmez: bozuk ya da eksik alanların yerine varsayılanı koyar. */
export function ayarTemizle(ham: unknown): Ayarlar {
  const h = (typeof ham === 'object' && ham !== null ? ham : {}) as Record<string, unknown>;
  const sayi = (d: unknown, enAz: number, enCok: number, yedek: number) =>
    typeof d === 'number' && Number.isFinite(d) ? Math.min(enCok, Math.max(enAz, d)) : yedek;
  return {
    kalite: KALITELER.includes(h.kalite as KaliteSecimi) ? (h.kalite as KaliteSecimi) : VARSAYILAN.kalite,
    hassasiyet: sayi(h.hassasiyet, 0.2, 3, VARSAYILAN.hassasiyet),
    tersY: typeof h.tersY === 'boolean' ? h.tersY : VARSAYILAN.tersY,
    yaziBoyu: sayi(h.yaziBoyu, 1, 1.5, VARSAYILAN.yaziBoyu),
    karakter: karakterTemizle(h.karakter),
    yer: YER_ADLARI.includes(h.yer as BaslangicYeri) ? (h.yer as BaslangicYeri) : VARSAYILAN.yer,
    gorevTuru: GOREV_TURLERI.includes(h.gorevTuru as GorevTuru) ? (h.gorevTuru as GorevTuru) : VARSAYILAN.gorevTuru,
    haritaDonsun: typeof h.haritaDonsun === 'boolean' ? h.haritaDonsun : VARSAYILAN.haritaDonsun,
    otoDuzey: h.otoDuzey === 'dusuk' || h.otoDuzey === 'orta' || h.otoDuzey === 'yuksek' ? h.otoDuzey : null,
    tamEkran: h.tamEkran !== false, tusSeridi: h.tusSeridi !== false, tuslar: tusTemizle(h.tuslar), renk: RENK_DUZENLERI.includes(h.renk as RenkDuzeni) ? (h.renk as RenkDuzeni) : 'normal', isim: isimTemizle(h.isim), konusmaDili: h.konusmaDili === 'ku' ? 'ku' : 'tr',
    dugmeBoyu: sayi(h.dugmeBoyu, 0.85, 1.2, 1), titresim: h.titresim !== false, kameraIzlesin: h.kameraIzlesin !== false, pilTasarrufu: h.pilTasarrufu === true, rehber: Math.floor(sayi(h.rehber, 0, 255, 0)),
    ...(Object.fromEntries(SES_KANALLARI.map((k) => [k, sayi(h[k], 0, 1, VARSAYILAN[k])])) as Record<SesKanali, number>),
  };
}

type Dinleyici = (a: Ayarlar) => void;

export class AyarDeposu {
  private dinleyiciler = new Set<Dinleyici>();
  private constructor(public deger: Ayarlar) {}

  static async yukle(): Promise<AyarDeposu> {
    return new AyarDeposu(ayarTemizle(await oku('ayarlar')));
  }

  degistir(parca: Partial<Ayarlar>): void {
    this.deger = ayarTemizle({ ...this.deger, ...parca });
    void yaz('ayarlar', this.deger);
    this.dinleyiciler.forEach((d) => d(this.deger));
  }

  dinle(d: Dinleyici): void {
    this.dinleyiciler.add(d);
    d(this.deger);
  }
}
