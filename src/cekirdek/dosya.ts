/*
 * Adı değişmeyen dosyalar (model, doku, ses, düğme resmi) için adres. Tarayıcı bu dosyaları saklar; içerik değişince adresin
 * sonundaki özet de değişir ve yeni oyun eski dosyayla açılmaya çalışmaz. Özetleri vite.config.ts hesaplar.
 */
declare const __DOSYA_OZETI__: Record<string, string> | undefined;
const OZET: Record<string, string> = typeof __DOSYA_OZETI__ === 'undefined' ? {} : __DOSYA_OZETI__;

export const dosyaYolu = (yol: string, ozetler = OZET): string => import.meta.env.BASE_URL + yol + (ozetler[yol] ? `?v=${ozetler[yol]}` : '');

/** İndirir; bağlantı koparsa birkaç kez yeniden dener. Sunucu, olmayan dosyanın yerine sayfa gönderirse bunu hata sayar. */
export async function indir(yol: string, deneme = 4, ara = 700): Promise<ArrayBuffer> {
  for (let n = 1; ; n++) {
    try {
      const c = await fetch(dosyaYolu(yol));
      if (!c.ok || /text\/html/.test(c.headers.get('content-type') ?? '')) throw new Error(`${yol}: ${c.status}`);
      return await c.arrayBuffer();
    } catch (h) {
      if (n >= deneme) throw h;
      await new Promise((r) => setTimeout(r, ara * 2 ** (n - 1)));
    }
  }
}
