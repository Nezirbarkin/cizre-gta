import { SILAHLAR, SILAH_ADLARI, silahMi, type SilahAdi } from './silahlar';

/** Namludaki şarjörde ve yedekte kalan mermi. */
export interface SilahKaydi { ad: SilahAdi; sarjor: number; yedek: number }
export interface SilahlikKaydi { silahlar: SilahKaydi[]; elde: SilahAdi | null }
/** Alışverişte parayı tutan: Filo. */
interface Kasa { para: number }

/** Oyuncunun silahları ve mermileri. Alışveriş, şarjör ve atış hızı kuralları buradadır; sahneyi bilmez. */
export class Silahlik {
  readonly sahip = new Map<SilahAdi, { sarjor: number; yedek: number }>();
  /** Elde tutulan; null: silahsız. */
  elde: SilahAdi | null = null;
  /** Şarjör değiştirmeye kalan süre (sn). */
  doldurma = 0;
  private bekle = 0;
  private birakildi = true;

  get durum(): { sarjor: number; yedek: number } | null { return this.elde && this.sahip.get(this.elde)!; }
  get doluyor(): boolean { return this.doldurma > 0; }
  /** 0–1: şarjör değiştirmenin neresinde. */
  get dolmaOrani(): number { return this.elde && this.doldurma > 0 ? 1 - this.doldurma / SILAHLAR[this.elde].doldurma : 0; }

  bosalt(): void { this.sahip.clear(); this.elde = null; this.doldurma = this.bekle = 0; }

  /** Ücretsiz verir (görev); zaten varsa yalnız mermi ekler. */
  ver(ad: SilahAdi, mermi: number): void {
    const s = this.sahip.get(ad), V = SILAHLAR[ad];
    if (s) s.yedek = Math.min(V.enCok, s.yedek + mermi); else this.sahip.set(ad, { sarjor: V.sarjor, yedek: Math.min(V.enCok, mermi) });
  }

  /** Silah yoksa verir; yedek mermisi azsa bu sayıya tamamlar. Elleri boşsa eline alır. */
  sagla(ad: SilahAdi, mermi: number): void {
    const s = this.sahip.get(ad);
    if (!s) this.ver(ad, mermi); else s.yedek = Math.max(s.yedek, Math.min(SILAHLAR[ad].enCok, mermi));
    if (!this.elde) this.sec(ad);
  }

  /** Bütün silahları boş mu? */
  get mermisiz(): boolean { return [...this.sahip.values()].every((s) => s.sarjor + s.yedek === 0); }
  /** Saf dışı kalan hasımdan, elindeki silaha birkaç mermi. */
  topla(): void { if (this.elde) this.ver(this.elde, Math.ceil(SILAHLAR[this.elde].sarjor * 0.35)); }

  satinAl(ad: SilahAdi, kasa: Kasa): boolean {
    const V = SILAHLAR[ad];
    if (this.sahip.has(ad) || kasa.para < V.fiyat) return false;
    kasa.para -= V.fiyat;
    this.ver(ad, V.sarjor * 2);
    return true;
  }

  /** Bir kutu mermi; taşınabilecekten fazlası satılmaz. */
  mermiAl(ad: SilahAdi, kasa: Kasa): boolean {
    const V = SILAHLAR[ad], s = this.sahip.get(ad);
    if (!s || s.yedek >= V.enCok || kasa.para < V.paketFiyati) return false;
    kasa.para -= V.paketFiyati;
    s.yedek = Math.min(V.enCok, s.yedek + V.paket);
    return true;
  }

  sec(ad: SilahAdi | null): void {
    if (ad && !this.sahip.has(ad)) return;
    this.elde = ad;
    this.doldurma = 0;
    this.bekle = 0.25;
  }

  /** Sıradaki silah; sonuncudan sonra eller boşalır. */
  sonraki(): SilahAdi | null {
    const l = SILAH_ADLARI.filter((a) => this.sahip.has(a)), i = this.elde ? l.indexOf(this.elde) : -1;
    this.sec(l[i + 1] ?? null);
    return this.elde;
  }

  doldur(): boolean {
    const s = this.durum;
    if (!s || this.doldurma > 0 || s.sarjor >= SILAHLAR[this.elde!].sarjor || s.yedek <= 0) return false;
    this.doldurma = SILAHLAR[this.elde!].doldurma;
    return true;
  }

  /** 'ates': bir atış yapıldı. 'bos': tetik boşa düştü. 'doldur': şarjör değişmeye başladı. */
  adimla(dt: number, tetik: boolean): 'ates' | 'bos' | 'doldur' | 'doldu' | null {
    const ad = this.elde, s = this.durum;
    this.bekle = Math.max(-0.1, this.bekle - dt);
    const ilk = tetik && this.birakildi;
    this.birakildi = !tetik;
    if (!ad || !s) return null;
    const V = SILAHLAR[ad];
    if (this.doldurma > 0) {
      if ((this.doldurma -= dt) > 0) return null;
      this.doldurma = 0;
      const al = Math.min(V.sarjor - s.sarjor, s.yedek);
      s.sarjor += al;
      s.yedek -= al;
      return 'doldu';
    }
    if (!tetik || this.bekle > 0 || !(V.otomatik || ilk)) { if (ilk && this.bekle > 0) this.birakildi = true; return null; }
    if (s.sarjor <= 0) {
      if (this.doldur()) return 'doldur';
      this.bekle = 0.35;
      return 'bos';
    }
    s.sarjor--;
    // Kare hızı düşükken de atış sayısı korunsun diye kalan süre devredilir.
    this.bekle += 1 / V.atim;
    return 'ates';
  }

  kayit(): SilahlikKaydi { return { silahlar: [...this.sahip].map(([ad, s]) => ({ ad, ...s })), elde: this.elde }; }
  kur(k: SilahlikKaydi | null): void {
    this.bosalt();
    for (const s of k?.silahlar ?? []) this.sahip.set(s.ad, { sarjor: s.sarjor, yedek: s.yedek });
    if (k?.elde) this.sec(k.elde);
  }
}

/** Kayıttan gelen silahları okur; bilinmeyen silah atılır, mermi sınıra çekilir. Eski kayıtta hiç yoktur. */
export function silahlikTemizle(ham: unknown): SilahlikKaydi {
  const h = (typeof ham === 'object' && ham !== null ? ham : {}) as Record<string, unknown>, tam = (d: unknown, enCok: number) => (typeof d === 'number' && Number.isFinite(d) ? Math.min(enCok, Math.max(0, Math.floor(d))) : 0);
  const silahlar = (Array.isArray(h.silahlar) ? h.silahlar : []).flatMap((d): SilahKaydi[] => {
    const s = (typeof d === 'object' && d !== null ? d : {}) as Record<string, unknown>;
    return silahMi(s.ad) ? [{ ad: s.ad, sarjor: tam(s.sarjor, SILAHLAR[s.ad].sarjor), yedek: tam(s.yedek, SILAHLAR[s.ad].enCok) }] : [];
  }).filter((s, i, l) => l.findIndex((b) => b.ad === s.ad) === i);
  return { silahlar, elde: silahMi(h.elde) && silahlar.some((s) => s.ad === h.elde) ? h.elde : null };
}
