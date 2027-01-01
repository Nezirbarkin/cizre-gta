import * as THREE from 'three';
import { aciFarki, yumusakAdim, yumusat } from '../cekirdek/matematik';
import type { SilahAdi } from '../silah/silahlar';
import type { SilahPozu } from './karakterModeli';
import type { Oyuncu } from './oyuncu';

/** Karakter modelinin izlediği beden: oyunda Oyuncu'nun kendisi, açılış ekranında Gösteri. */
export type Beden = Pick<Oyuncu, 'konum' | 'yon' | 'durum' | 'egik' | 'gercekHiz' | 'hiz' | 'nisan' | 'inisHizi' | 'tirmanis' | 'havaSuresi' | 'itme'> & {
  /** El sallama ve elleri bele koyma oranı (0–1). */
  selam?: number; belde?: number;
  /** Yumruk kombinasyonunun ve yuvarlanmanın neresinde (0–1); yapılmıyorsa 0. */
  yumruk?: number; yuvarlan?: number;
};

const TUR = Math.PI * 2, ZIPLAMA = 2.6, CEKIM = 9.8, PARMAK_BEKLEME = 2.5;
/** Düğmeyle istenen hareketler ve süreleri (sn). */
const ISTENEN = { selam: 2.8, yuru: 5, kos: 4.2, yumruk: 2.3, nisan: 3.4, yuvarlan: 1.75, zipla: 1.5 } as const;
export type IstenenHareket = keyof typeof ISTENEN;
type Hareket = IstenenHareket | 'tur' | 'egil' | 'silah' | 'bekle';
/** Hızlı koşu ve yürüyüş (m/sn), yuvarlanırken öne gidilen yol (m). */
const KOSU = 3.7, YURUYUS = 1.35, YUVARLANMA = 0.5;
/** Hareketlerin sırası ve süresi (sn). Silah yalnız oyuncunun silahı varsa gösterilir. */
const SIRA: readonly (readonly [Hareket, number])[] = [['selam', 2.8], ['tur', 7], ['bekle', 0.8], ['egil', 3.2], ['zipla', 1.5], ['silah', 6], ['kos', 4.2], ['bekle', 1.6]];

/** Açılış ekranında karakter el sallar, kendi çevresinde döner, eğilip kalkar, zıplar, koşar ve silahlarını gösterir. */
export class Gosteri implements Beden {
  readonly konum = new THREE.Vector3();
  readonly hiz = new THREE.Vector3();
  yon = 0;
  durum: Oyuncu['durum'] = 'yerde';
  egik = false;
  gercekHiz = 0;
  nisan = false;
  inisHizi = 0;
  tirmanis = null;
  havaSuresi = 0;
  itme = 0;
  selam = 0;
  belde = 0;
  yumruk = 0;
  yuvarlan = 0;
  poz: SilahPozu | null = null;
  /** Oyuncunun elinde tuttuğu silah; varsa gösteri boyunca elinde durur. */
  elde: SilahAdi | null = null;
  /** Oyuncunun silahları; her turda sıradaki gösterilir. */
  silahlar: readonly SilahAdi[] = [];
  private sira = 0;
  private t = 0;
  private silahNo = 0;
  /** Kameraya bakan yön ve ondan ne kadar dönüldüğü. */
  private on = 0;
  private donus = 0;
  private parmak = 0;
  private istek: IstenenHareket | null = null;
  /** Yuvarlanınca öne kayan karakter yavaşça yerine döner. */
  private ileri = 0;

  /** Baştan başlar; ilk hareket el sallamaktır. */
  basla(yer: THREE.Vector3, on: number): void {
    this.konum.copy(yer);
    this.on = this.yon = on;
    this.sira = this.t = this.donus = this.parmak = this.selam = this.belde = this.gercekHiz = this.havaSuresi = this.inisHizi = this.yumruk = this.yuvarlan = this.ileri = 0;
    this.istek = null;
    this.durum = 'yerde';
    this.egik = false;
    this.poz = null;
  }

  get hareket(): Hareket { return this.istek ?? (this.parmak > 0 ? 'bekle' : SIRA[this.sira][0]); }

  /** Düğmeye basılınca: süren hareket bırakılır, istenen hemen yapılır. */
  yap(h: IstenenHareket): void {
    this.istek = h;
    this.t = this.parmak = 0;
    this.donus = aciFarki(this.donus, 0);
  }

  /** Parmakla çevirme; hareketler kısa süre durur. */
  cevir(aci: number): void {
    this.donus += aci;
    // Düğmeyle istenen hareket sürerken de çevrilebilir.
    if (!this.istek) this.parmak = PARMAK_BEKLEME;
  }

  kare(dt: number, yer: THREE.Vector3): void {
    this.konum.copy(yer);
    if (this.istek) {
      if ((this.t += dt) >= ISTENEN[this.istek]) { this.istek = null; this.t = 0; this.sira = SIRA.length - 1; this.donus = aciFarki(this.donus, 0); }
    } else if (this.parmak > 0) {
      // Parmak bırakılınca hareketler baştan alınır.
      if ((this.parmak -= dt) <= 0) { this.t = 0; this.sira = 0; }
    } else {
      this.t += dt;
      while (this.t >= SIRA[this.sira][1]) { this.t -= SIRA[this.sira][1]; this.ilerle(); }
    }
    const h = this.hareket, t = this.t, sure = this.istek ? ISTENEN[this.istek] : SIRA[this.sira][1];
    // Dönüşler baştan ve sondan yumuşar; bitince karakter yine kameraya bakar.
    if (h === 'tur' || h === 'kos' || h === 'yuru') this.donus = TUR * yumusakAdim(0, 1, t / sure);
    else if (this.parmak <= 0 && h !== 'nisan') { this.donus = aciFarki(this.donus, 0); this.donus -= this.donus * yumusat(5, dt); }
    this.yon = this.on + this.donus;
    this.selam += ((h === 'selam' && t > 0.25 && t < sure - 0.5 ? 1 : 0) - this.selam) * yumusat(8, dt);
    this.belde += ((h === 'tur' && !this.elde ? 1 : 0) - this.belde) * yumusat(6, dt);
    this.egik = h === 'egil' && t < sure - 1.1;
    // Yerinde dönerken küçük adımlar atar, koşarken yerinde koşar.
    const hiz = h === 'kos' || h === 'yuru' ? (h === 'kos' ? KOSU : YURUYUS) * Math.min(1, t * 2.5, (sure - t) * 2.5) : h === 'tur' ? 0.55 * yumusakAdim(0, 0.12, t / sure) * (1 - yumusakAdim(0.86, 1, t / sure)) : 0;
    this.gercekHiz += (hiz - this.gercekHiz) * yumusat(9, dt);
    this.zipla(h === 'zipla' ? t - 0.15 : -1);
    this.yumruk = h === 'yumruk' ? t / sure : 0;
    this.yuvarlan = h === 'yuvarlan' ? t / sure : 0;
    if (this.yuvarlan) this.ileri = YUVARLANMA * yumusakAdim(0.15, 0.85, this.yuvarlan); else this.ileri -= this.ileri * yumusat(2.2, dt);
    // Yumruk ve takla hafif yandan görünür.
    const p = this.yumruk || this.yuvarlan;
    this.yon += 0.5 * yumusakAdim(0, 0.16, p) * (1 - yumusakAdim(0.84, 1, p));
    this.konum.x += Math.sin(this.yon) * this.ileri;
    this.konum.z += Math.cos(this.yon) * this.ileri;
    // Silahı olan: elindekini hep taşır, değilse sırası gelen silahı gösterir. Düğmeyle istenince de nişan alır.
    const gosterir = h === 'silah' || h === 'nisan', s = this.elde ?? (gosterir ? this.silahlar[this.silahNo % this.silahlar.length] : undefined), serbest = h !== 'selam' && h !== 'yumruk' && h !== 'yuvarlan';
    this.nisan = gosterir && !!s && t > 0.55 && t < sure - 0.9;
    if (this.nisan && h === 'silah') this.yon = this.on + this.donus + Math.sin(((t - 0.55) / (sure - 1.45)) * TUR) * 0.85;
    this.poz = s && serbest && (this.elde || t < sure - 0.5) ? { ad: s, nisan: this.nisan, egim: 0, dolma: 0 } : null;
  }

  private ilerle(): void {
    if (SIRA[this.sira][0] === 'silah') this.silahNo++;
    this.donus = aciFarki(this.donus, 0);
    do this.sira = (this.sira + 1) % SIRA.length; while (SIRA[this.sira][0] === 'silah' && !this.silahlar.length);
  }

  private zipla(t: number): void {
    const y = ZIPLAMA * t - (CEKIM / 2) * t * t, havada = t > 0 && y > 0;
    if (!havada && this.durum === 'havada') this.inisHizi = ZIPLAMA;
    this.durum = havada ? 'havada' : 'yerde';
    this.havaSuresi = havada ? t : 0;
    if (havada) this.konum.y += y;
  }
}
