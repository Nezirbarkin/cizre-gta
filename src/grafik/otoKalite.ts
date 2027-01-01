import type { KaliteAdi } from '../cekirdek/ayarlar';

const SIRA: KaliteAdi[] = ['dusuk', 'orta', 'yuksek'];

/**
 * Ortalama kare hızını izler. Düşükse kaliteyi, o da yetmezse çözünürlüğü azaltır.
 * Bir kez zorlanan üst kaliteye geri dönmez; böylece görüntü sürekli değişip durmaz.
 */
export class OtoKalite {
  kalite: KaliteAdi = 'orta';
  olcek = 1;
  private sure = 0;
  private kare = 0;
  private iyi = 0;
  private isinma = 2;
  private tavan = 2;

  sifirla(): void {
    this.sure = this.kare = this.iyi = 0;
    this.isinma = 2;
    this.tavan = 2;
    this.olcek = 1;
  }

  /** Görünüm değişince ilk karelerin takılması sayılmaz. */
  isin(): void { this.sure = this.kare = this.iyi = 0; this.isinma = 1.5; }

  /** Değişiklik gerekiyorsa true döner. Kare sayısı 30'la sınırlıysa cihazın ne kadar boş olduğu bilinemez; yalnız düşürülür. */
  olc(dt: number, sinirli = false): boolean {
    if (dt > 0.5) return false;
    if (this.isinma > 0) { this.isinma -= dt; return false; }
    this.sure += dt;
    this.kare++;
    if (this.sure < 2.5) return false;
    const fps = this.kare / this.sure;
    this.sure = this.kare = 0;
    const i = SIRA.indexOf(this.kalite);
    if (fps < (sinirli ? 25 : 34)) {
      this.iyi = 0;
      if (i > 0) { this.tavan = i - 1; this.kalite = SIRA[i - 1]; this.isinma = 1.5; return true; }
      if (this.olcek > 0.65) { this.olcek = Math.max(0.65, this.olcek - 0.12); this.isinma = 1; return true; }
      return false;
    }
    this.iyi = fps > 56 ? this.iyi + 1 : 0;
    if (this.iyi >= 4) {
      this.iyi = 0;
      if (this.olcek < 1) { this.olcek = Math.min(1, this.olcek + 0.12); return true; }
      if (i < this.tavan) { this.kalite = SIRA[i + 1]; this.isinma = 1.5; return true; }
    }
    return false;
  }
}
