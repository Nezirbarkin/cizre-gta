import { GOREV_TURLERI, type GorevTuru } from '../cekirdek/ayarlar';
import { IS_ADLARI } from '../isler/isler';
import { oku, yaz } from '../kayit/depo';
import { YARIS_ADLARI } from '../yaris/parkur';
import { GOREV_ADLARI, TEFECI_GOREVLERI } from './gorev';

/** Her görev türünün görevleri; alet avı tek parçadır, yalnız bütünüyle açılıp kapanır. */
export const TUR_GOREVLERI: Readonly<Record<GorevTuru, readonly string[]>> = { hikaye: GOREV_ADLARI, tefeci: TEFECI_GOREVLERI, isler: IS_ADLARI, yarislar: YARIS_ADLARI, aletler: [] };
/** Yönetim sayfasının yazdığı, oyunun okuduğu adlar: 'isler' bütün türü, 'isler/taksi' tek görevi kapatır. */
export const GOREV_KODLARI: readonly string[] = GOREV_TURLERI.flatMap((tur) => [tur, ...TUR_GOREVLERI[tur].map((ad) => `${tur}/${ad}`)]);

/** Sunucudan gelen veriye güvenilmez: biçimi tutmuyorsa null, tanınmayan adlar atılır. */
export function kapaliCoz(ham: unknown): string[] | null {
  const l = typeof ham === 'object' && ham !== null ? (ham as { kapali?: unknown }).kapali : null;
  return Array.isArray(l) ? GOREV_KODLARI.filter((k) => l.includes(k)) : null;
}

const ADRES = 'yonetim/durum.php', DEPO = 'kapaliGorevler', BEKLEME = 6000, ARA = 60_000;

/**
 * Yönetim sayfasından kapatılan görevler. Kapalı görev oyunda "Yakında" diye görünür ve başlatılamaz; süren görev yarıda kesilmez.
 * Bağlantı yoksa cihazda saklanan son durum geçerlidir; hiç bilinmiyorsa her şey açıktır.
 */
export class AcikGorevler {
  private kapali = new Set<string>();
  private sonDeneme = -Infinity;
  /** Durum değişince çağrılır. */
  degisti: () => void = () => {};

  kur(kapali: readonly string[]): void {
    if (kapali.length === this.kapali.size && kapali.every((k) => this.kapali.has(k))) return;
    this.kapali = new Set(kapali);
    this.degisti();
  }

  acik(tur: GorevTuru, ad: string): boolean { return !this.kapali.has(tur) && !this.kapali.has(`${tur}/${ad}`); }
  /** Türün içinde oynanabilecek en az bir görev var mı? */
  turAcik(tur: GorevTuru): boolean { const l = TUR_GOREVLERI[tur]; return !this.kapali.has(tur) && (!l.length || l.some((ad) => this.acik(tur, ad))); }

  async basla(): Promise<void> {
    const k = kapaliCoz({ kapali: await oku(DEPO) });
    if (k) this.kur(k);
    await this.yenile();
  }

  /** Sunucuya en çok dakikada bir sorar. */
  async yenile(): Promise<void> {
    const an = performance.now();
    if (an - this.sonDeneme < ARA) return;
    this.sonDeneme = an;
    try {
      const c = await fetch(`${import.meta.env.BASE_URL}${ADRES}?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(BEKLEME) });
      // Geliştirme sunucusunda ve PHP'siz yerde bu adres JSON vermez; durum olduğu gibi kalır.
      if (!c.ok || !/json/.test(c.headers.get('content-type') ?? '')) return;
      const k = kapaliCoz(await c.json());
      if (!k) return;
      this.kur(k);
      void yaz(DEPO, k);
    } catch { /* bağlantı yok: son bilinen durum sürer */ }
  }
}
