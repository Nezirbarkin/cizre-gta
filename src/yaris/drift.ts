import { ADIM } from '../dunya/fizik';
import type { Arac } from '../arac/arac';
import { aciFarki, sinirla } from '../cekirdek/matematik';

const EN_AZ_ACI = 0.17, EN_AZ_HIZ = 6, SABIR = 0.9;

/** Drift puanı: ne kadar hızlı ve ne kadar yan gidilirse o kadar çok. Kaymalar art arda gelirse çarpan büyür; çarpınca eldeki puan yanar. */
export class DriftSayaci {
  toplam = 0;
  /** Süren kaymanın henüz haneye yazılmamış puanı ve çarpanı. */
  zincir = 0;
  carpan = 1;
  /** Son yanan ya da yazılan puan; ekranda kısa süre gösterilir. */
  enUzun = 0;
  private kayma = 0;
  private ara = 0;
  private hasar = 0;

  sifirla(a: Arac): void {
    this.toplam = this.zincir = this.kayma = this.ara = this.enUzun = 0;
    this.carpan = 1;
    this.hasar = a.durum.hasar;
  }

  /** yolda: araç asfaltın üstünde mi? Yolun dışındaki kayma sayılmaz. */
  adimla(a: Arac, yolda: boolean): 'yazildi' | 'yandi' | null {
    const g = a.govde.linvel(), v = Math.hypot(g.x, g.z), q = a.govde.rotation(), yon = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)), aci = v > 1 ? Math.abs(aciFarki(Math.atan2(g.x, g.z), yon)) : 0;
    if (a.durum.hasar > this.hasar + 0.01) {
      this.hasar = a.durum.hasar;
      const vardi = this.zincir > 75;
      this.bitir(false);
      if (vardi) return 'yandi';
    }
    if (yolda && v > EN_AZ_HIZ && aci > EN_AZ_ACI && aci < 1.7 && a.tekerler.filter((t) => t.temas).length > 1) {
      this.kayma += ADIM;
      this.ara = SABIR;
      this.carpan = 1 + 0.5 * Math.floor(Math.min(8, this.kayma / 0.75));
      this.zincir += sinirla(v, 0, 32) * sinirla(aci, 0, 0.95) * ADIM * 30 * this.carpan;
      return null;
    }
    if (this.zincir > 0 && (this.ara -= ADIM) <= 0) { const yaz = this.zincir > 75; this.bitir(true); if (yaz) return 'yazildi'; }
    return null;
  }

  /** Süren kaymayı kapatır; yaz: puan haneye geçer. */
  bitir(yaz: boolean): void {
    if (yaz) { this.toplam += Math.round(this.zincir); this.enUzun = Math.max(this.enUzun, Math.round(this.zincir)); }
    this.zincir = this.kayma = this.ara = 0;
    this.carpan = 1;
  }
}
