import { soz, t, type MetinAnahtari } from '../cekirdek/metin';
import type { AyarDeposu } from '../cekirdek/ayarlar';
import type { Konusma } from '../ses/konusma';
import type { Yaya } from '../yaya/yayalar';

/** Yanından geçilen kişinin sözü bu uzaklıktan duyulur. */
const DUYMA = 5.5, SELAM = ['sokak.selam1', 'sokak.selam2', 'sokak.selam3', 'sokak.selam4', 'sokak.selam5', 'sokak.selam6'] as const;
const SOHBET = [1, 2, 3, 4, 5, 6].map((i) => [`sokak.soru${i}`, `sokak.cevap${i}`] as [MetinAnahtari, MetinAnahtari]);

/** Sokaktaki insanlar: yanlarından geçince selam verir, sohbet edenlerin konuşması duyulur. Ses yoksa söz altyazıda kalır. */
export class SokakSohbeti {
  private bekle = 5;
  private sira = Math.floor(Math.random() * 6);
  private sonra: { kim: Yaya; anahtar: MetinAnahtari; z: number } | null = null;
  private sonKisi: Yaya | null = null;

  constructor(private b: { ayar: AyarDeposu; konusma: Konusma; altyazi: (yazi: string | null) => void; kisiler: () => readonly Yaya[] }) {}

  /** uygun: oyuncu yaya, kimseyle konuşmuyor, görev sesi yok. */
  kare(dt: number, uygun: boolean, x: number, z: number): void {
    if (!uygun) { if (this.sonra) { this.sonra = null; this.b.altyazi(null); } this.bekle = Math.max(this.bekle, 3); return; }
    const uz = (k: Yaya) => Math.hypot(k.x - x, k.z - z);
    if (this.sonra) {
      // Karşıdaki, soru bitince cevap verir.
      if (this.b.konusma.konusuyor || (this.sonra.z -= dt) > 0) return;
      const { kim, anahtar } = this.sonra;
      this.sonra = null;
      if (uz(kim) < DUYMA * 1.6) this.de(kim, anahtar, uz(kim));
      return;
    }
    if ((this.bekle -= dt) > 0) return;
    this.bekle = 0.4;
    let en: Yaya | null = null, d = DUYMA;
    for (const k of this.b.kisiler()) if (k !== this.sonKisi && k.hal !== 'kac' && k.hal !== 'misafir' && uz(k) < d) { d = uz(k); en = k; }
    if (!en) return;
    const no = this.sira++;
    this.sonKisi = en;
    if (en.hal === 'sohbet' && en.es) { const [soru, cevap] = SOHBET[no % SOHBET.length]; const kim = en.es, sesli = this.de(en, soru, d); this.b.konusma.hazirla(cevap, kim.model === 1); this.sonra = { kim, anahtar: cevap, z: sesli ? 0.4 : 2.8 }; } else if (d < 3.4) this.de(en, SELAM[no % SELAM.length], d); else { this.sonKisi = null; return; }
    this.bekle = 14 + Math.random() * 12;
  }

  private de(k: Yaya, anahtar: MetinAnahtari, uz: number): boolean {
    const dil = this.b.ayar.deger.konusmaDili, yasli = k.sac === '8f8a82';
    this.b.altyazi(dil === 'tr' ? t(anahtar) : `${soz(anahtar, {}, dil)}\n${t(anahtar)}`);
    // Herkesin sesi biraz başkadır: boyu ve yaşı perdeyi değiştirir.
    return this.b.konusma.soyle(anahtar, {}, { kadin: k.model === 1, perde: (yasli ? 0.82 : 1) + (1 - k.boy) * 2.4, hiz: yasli ? 0.92 : 1.04 }, 1 - 0.7 * Math.min(1, uz / (DUYMA * 1.6)));
  }
}
