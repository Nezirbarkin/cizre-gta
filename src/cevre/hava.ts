import veri from '../veri/cevre.json';
import { karistir, sinirla } from '../cekirdek/matematik';

export type HavaAdi = keyof typeof veri.hava;
export const HAVALAR = Object.keys(veri.hava) as HavaAdi[];
type Deger = (typeof veri.hava)['acik'];
const ALANLAR = Object.keys(veri.hava.acik) as (keyof Deger)[];

/** Hava durumu: birkaç dakikada bir değişir, yeni havaya yumuşak geçer. */
export class Hava {
  simdi: HavaAdi = 'acik';
  /** Oyuncu havayı elle seçtiyse kendiliğinden değişmez. */
  sabit = false;
  /** Şu an görünen, iki hava arasında karışmış değerler. */
  readonly d: Deger = { ...veri.hava.acik };
  /** Zeminin ıslaklığı: yağmurda artar, sonra yavaş yavaş kurur. */
  islak = 0;
  private onceki: Deger = { ...veri.hava.acik };
  private gecis = 1;
  private kalan: number;

  constructor(private r: () => number = Math.random) {
    this.kalan = this.sure();
  }

  private sure(): number { const [a, b] = veri.havaSuresi; return karistir(a, b, this.r()); }

  /** Havayı değiştirir. hemen: geçiş beklenmez. */
  sec(ad: HavaAdi, hemen = false): void {
    if (ad !== this.simdi) { this.onceki = { ...this.d }; this.gecis = 0; this.simdi = ad; }
    if (hemen) { this.gecis = 1; Object.assign(this.d, veri.hava[ad]); this.islak = this.d.yagmur; }
    this.kalan = this.sure();
  }

  guncelle(dt: number): void {
    if (!this.sabit && (this.kalan -= dt) <= 0) this.sec(this.sirada());
    if (this.gecis < 1) {
      this.gecis = Math.min(1, this.gecis + dt / veri.havaGecisi);
      const t = this.gecis * this.gecis * (3 - 2 * this.gecis), h = veri.hava[this.simdi];
      for (const a of ALANLAR) this.d[a] = karistir(this.onceki[a], h[a], t);
    }
    this.islak = sinirla(this.islak + (this.d.yagmur > 0.25 ? (dt * this.d.yagmur) / veri.islanma : -dt / veri.kuruma), 0, 1);
  }

  /** Olasılığa göre sıradaki hava; aynı hava üst üste gelmez. */
  private sirada(): HavaAdi {
    const l = HAVALAR.filter((h) => h !== this.simdi), p = veri.havaOlasilik;
    let x = this.r() * l.reduce((s, h) => s + p[h], 0);
    for (const h of l) if ((x -= p[h]) <= 0) return h;
    return l[l.length - 1];
  }
}
