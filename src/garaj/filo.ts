import araclar from '../veri/araclar.json';
import garaj from '../veri/garaj.json';
import type { AracAdi } from '../arac/arac';
import type { JantAdi } from '../arac/tekerModeli';

/** Oyuncunun bir aracı: türü, görünüşü, geliştirmeleri ve hasarı. */
export interface GarajAraci { tur: AracAdi; renk: string; jant: JantAdi; /** Geliştirme düzeyi 0–3 */ motor: number; fren: number; /** 0–100 */ hasar: number }
export type GarajYeri = keyof typeof garaj.yerler;
export type Gelistirme = 'motor' | 'fren';

export const EN_COK_DUZEY = garaj.motor.length;
export const yeniArac = (tur: AracAdi): GarajAraci => ({ tur, renk: araclar[tur].boya, jant: 'sac', motor: 0, fren: 0, hasar: 0 });

/** Bir sonraki düzeyin fiyatı; en üst düzeydeyse null. */
export const gelistirmeFiyati = (a: GarajAraci, ne: Gelistirme): number | null => garaj[ne][a[ne]] ?? null;
/** Halil Usta çırağından yarı ücret alır. Küsurat onluğa yuvarlanır. */
export const onarimFiyati = (a: GarajAraci, yer: GarajYeri): number => (a.hasar < 0.5 ? 0 : Math.max(10, Math.round((a.hasar * garaj.onarim * garaj.yerler[yer].onarim) / 10) * 10));
export const gorunusFiyati = (a: GarajAraci, renk: string, jant: JantAdi): number => (renk !== a.renk ? garaj.boya : 0) + (jant !== a.jant ? garaj.jantlar[jant] : 0);

/** Oyuncunun parası ve araçları. Bütün alışveriş kuralları buradadır; ekranı ve sahneyi bilmez. */
export class Filo {
  para = 0;
  araclar: GarajAraci[] = [yeniArac('sedan')];
  /** Kullanılan kendi aracının sırası. */
  etkin = 0;
  /** Yoldan alınan araç; garaja dönünce sahibine geri gider. */
  odunc: GarajAraci | null = null;

  /** Görev ya da yan iş için verilen emanet araç; kaydedilmez, iş bitince geri gider. */
  gecici: GarajAraci | null = null;

  /** Oyuncunun şu an kullandığı araç. */
  get simdiki(): GarajAraci { return this.gecici ?? this.odunc ?? this.araclar[this.etkin]; }

  bastan(): void {
    this.para = this.etkin = 0;
    this.araclar = [yeniArac('sedan')];
    this.odunc = this.gecici = null;
  }

  sahip(tur: AracAdi): number { return this.araclar.findIndex((a) => a.tur === tur); }

  /** Parası yetiyorsa öder. */
  private ode(fiyat: number): boolean {
    if (this.para < fiyat) return false;
    this.para -= fiyat;
    return true;
  }

  satinAl(tur: AracAdi): boolean {
    const fiyat = araclar[tur].fiyat;
    if (fiyat <= 0 || this.sahip(tur) >= 0 || !this.ode(fiyat)) return false;
    this.araclar.push(yeniArac(tur));
    return true;
  }

  gorunusUygula(a: GarajAraci, renk: string, jant: JantAdi): boolean {
    const fiyat = gorunusFiyati(a, renk, jant);
    if (!fiyat || !this.ode(fiyat)) return false;
    a.renk = renk;
    a.jant = jant;
    return true;
  }

  gelistir(a: GarajAraci, ne: Gelistirme): boolean {
    const fiyat = gelistirmeFiyati(a, ne);
    if (fiyat === null || !this.ode(fiyat)) return false;
    a[ne]++;
    return true;
  }

  onar(a: GarajAraci, yer: GarajYeri): boolean {
    const fiyat = onarimFiyati(a, yer);
    if (!fiyat || !this.ode(fiyat)) return false;
    a.hasar = 0;
    return true;
  }

  /** Ceza: parası yetmeyenden elindeki alınır, borç yazılmaz. Alınan para döner. */
  cezaKes(miktar: number): number {
    const c = Math.min(miktar, this.para);
    this.para -= c;
    return c;
  }
}
