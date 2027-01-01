import { icinde, type Hat, KutuIzgarasi, uzak2, type Kutu2, type N2 } from './geo2';
import { acikAlanda, kapida, MEYDAN, parkta, PATIKALAR, simgede, TARLA, type Yol, type YolAdi } from './harita';
import type { KiyiEsyaTuru } from './kiyiParkEsyalari';
import type { ParkEsyaTuru } from './parkEsyalari';
import type { ParkGirisTuru } from './parkGirisleri';
import type { SahilEsyaTuru } from './sahilEsyalari';
import type { SehirEsyaTuru } from './sehirEsyalari';
import type { TabelaAdi } from './tabelaDuzeni';
import type { MalzemeAdi } from './yigin';

/* Yerleşimin iki geçişinin de (yerlesim.ts, yeniYerlesim.ts) kullandığı türler, renkler ve arsa hesapları. */

export type DukkanAdi = keyof typeof import('../veri/dukkanlar.json');
export type LotTuru = 'ev' | 'avlu' | 'dukkan' | 'tas' | 'cayBahcesi' | 'apartman' | 'atolye' | 'depo' | 'modifiye' | 'hurda';
export interface Lot extends Kutu2 {
  tur: LotTuru;
  /** Cephe ortası; yerel z ekseni (nx, nz) yoldan içeri bakar. */
  ox: number; oz: number; nx: number; nz: number;
  en: number; der: number; kat: number; renk: number;
  mal?: 'siva' | 'briket';
  dukkanlar: DukkanAdi[];
  /** Yanında bitişik bina yoksa o yan duvara da pencere açılır (x-, x+). */
  acik: [boolean, boolean];
  /** Arkadaki boşluğa bakan yan aralıkları: yan (-1, 1), derinlik başı ve sonu. Görünmez duvarla kapatılır. */
  bosluk: [number, number, number][];
  /** Kırdaki tek ev: arkasında görünmez duvar olmaz. */
  kirda?: boolean;
  tohum: number;
}
export interface Duvar { a: N2; b: N2; tip: 'avlu' | 'tas' | 'park' | 'tarla' | 'demir' | 'tel' | 'bazaltCit'; renk: number }
export type EsyaTuru = 'lamba' | 'direk' | 'agac' | 'selvi' | 'palmiye' | 'cali' | 'bank' | 'saksiAgac' | 'masa' | 'seyyar' | 'duba' | 'cop' | 'ortu' | 'bayrak' | 'tas' | 'kamis' | 'cesme' | 'iskele' | 'kayik' | 'cimen' | 'cicek' | 'parkLamba' | 'moloz' | 'zebra' | 'kapi' | 'inceLamba' | ParkEsyaTuru | SahilEsyaTuru | SehirEsyaTuru | KiyiEsyaTuru | ParkGirisTuru;
export interface Esya { tur: EsyaTuru; x: number; z: number; yon: number; boy: number; tohum: number; uc?: N2; /** Levhada ya da durakta yazan */ yazi?: TabelaAdi; /** Yapının ve sahanın taban ölçüsü */ en?: number; der?: number; renk?: number; /** Döşemenin çokgeni ve malzemesi */ alan?: readonly N2[]; mal?: MalzemeAdi }
export interface YolParcasi { yol: number; s0: number; s1: number }
export interface Yerlesim { lotlar: Lot[]; duvarlar: Duvar[]; esyalar: Esya[]; yolParcalari: YolParcasi[] }

export const SIVA = [0xe9d6b4, 0xe6dccb, 0xd9b48c, 0xe4cdb0, 0xc9d3c8, 0xe8dcc6, 0xe6d9c0, 0xd7a58a, 0xe8e2d4, 0xe9dcb9, 0xe7cfa6, 0xb9c3cf, 0xd8cbb8, 0xe3c39c];
export const CARSI: DukkanAdi[] = ['manav', 'baharat', 'kuruyemis', 'kumas', 'ceyiz', 'hali', 'bakirci', 'giyim', 'terzi', 'ayakkabi', 'zuccaciye', 'kirtasiye', 'kuyumcu', 'berber', 'lokanta', 'tatlici', 'peynirci', 'firin', 'cay'];
export const CADDE: DukkanAdi[] = ['nalbur', 'lokanta', 'bakkal', 'berber', 'kirtasiye', 'giyim', 'firin', 'zuccaciye', 'tatlici', 'cay', 'manav', 'terzi'];

export const DERINLIK: Partial<Record<LotTuru, number>> = { avlu: 12.6, tas: 9, cayBahcesi: 11.5 };

export function lotYap(tur: LotTuru, ox: number, oz: number, nx: number, nz: number, en: number, der: number, kat: number, renk: number, tohum: number): Lot {
  return { tur, ox, oz, nx, nz, en, der, kat, renk, dukkanlar: [], acik: [true, true], bosluk: [], tohum, x: ox + (nx * der) / 2, z: oz + (nz * der) / 2, cx: nz, cz: -nx, hx: en / 2, hz: der / 2 };
}

export interface Kenar { hat: Hat; yan: 1 | -1; yari: number; ad: YolAdi; yol?: Yol }
/** Yolun s metresinden başlayan 'en' genişliğindeki cephenin ortası, içeri bakan yönü ve boyu; kavisli yolda cephe geri çekilir. */
export function cepheBul(k: Kenar, s: number, en: number): { ox: number; oz: number; nx: number; nz: number; l: number } {
  const a = k.hat.yan(s, k.yan * k.yari), b = k.hat.yan(s + en, k.yan * k.yari), l = uzak2(a, b) || 1;
  const nx = (-(b[1] - a[1]) / l) * k.yan, nz = ((b[0] - a[0]) / l) * k.yan;
  let ox = (a[0] + b[0]) / 2, oz = (a[1] + b[1]) / 2, it = 0;
  for (let i = 1; i < 6; i++) { const p = k.hat.yan(s + (en * i) / 6, k.yan * k.yari); it = Math.max(it, (p[0] - ox) * nx + (p[1] - oz) * nz); }
  ox += nx * it; oz += nz * it;
  return { ox, oz, nx, nz, l };
}

export interface KenarNoktasi { x: number; z: number; /** Yoldan dışarı bakan yön */ nx: number; nz: number }

/** Yolun bir yanındaki bina hizası, en çok yarım metre aralıklı noktalarla. Keskin köşenin dış yanını yay ile tamamlar. */
export function kenarNoktalari(k: { hat: Hat; yan: number; yari: number }): KenarNoktasi[] {
  const l: KenarNoktasi[] = [], n = Math.ceil(k.hat.boy / 0.5);
  const ekle = (cx: number, cz: number, a: number) => l.push({ x: cx + Math.cos(a) * k.yari, z: cz + Math.sin(a) * k.yari, nx: Math.cos(a), nz: Math.sin(a) });
  let onceki: number | null = null;
  for (let i = 0; i <= n; i++) {
    const s = (i * k.hat.boy) / n, c = k.hat.nokta(s), [ox, oz] = k.hat.yan(s, k.yan), a = Math.atan2(oz - c.z, ox - c.x);
    if (onceki !== null) {
      const f = Math.atan2(Math.sin(a - onceki), Math.cos(a - onceki)), m = Math.floor((Math.abs(f) * k.yari) / 0.5);
      for (let j = 1; j <= m; j++) ekle(c.x, c.z, onceki + (f * j) / (m + 1));
    }
    ekle(c.x, c.z, a);
    onceki = a;
  }
  return l;
}

/** Bina gelmeyen aralıkları duvar ya da çitle kapatır. */
export function kenarDuvarlari(l: KenarNoktasi[], yol: Yol | undefined, lotlar: Lot[], duvarlar: Duvar[], r: () => number, yollar: readonly Yol[], kapali: (p: KenarNoktasi) => boolean = () => false): void {
  const izgara = new KutuIzgarasi(lotlar);
  const turBul = (p: KenarNoktasi): Duvar['tip'] | null => {
    const x = p.x + p.nx * 0.3, z = p.z + p.nz * 0.3, ix = p.x + p.nx * 1.5, iz = p.z + p.nz * 1.5;
    if (yollar.some((y) => y !== yol && y.hat.yakin(x, z, y.yari + y.kaldirim - 0.05)) || kapali(p)) return null;
    // Simge yapıların önü açık kalır; kendi duvarları vardır.
    if (yol && [1.5, 3.5].some((d) => simgede(p.x + p.nx * d, p.z + p.nz * d))) return null;
    if (Math.hypot(x - MEYDAN.x, z - MEYDAN.z) < MEYDAN.r + (yol ? 0 : 0.2)) return null;
    // Keskin köşenin iç yanında hiza çizgisi yolun kendi üstüne düşer.
    if (yol?.hat.yakin(x, z, yol.yari + yol.kaldirim - 0.1)) return null;
    if (acikAlanda(ix, iz) || kapida(x, z, 1)) return null;
    if (parkta(ix, iz)) return PATIKALAR.some((y) => y.hat.yakin(x, z, y.en / 2 + 0.5)) ? null : 'park';
    if (icinde(ix, iz, TARLA)) return yol ? 'tarla' : null;
    return izgara.yakin(x, z).some((o) => Math.abs((x - o.x) * o.cx + (z - o.z) * o.cz) < o.hx + 0.02 && Math.abs(-(x - o.x) * o.cz + (z - o.z) * o.cx) < o.hz + 0.8) ? null : 'avlu';
  };
  let bas = -1, tip: Duvar['tip'] | null = null, renk = 0;
  for (let i = 0; i <= l.length; i++) {
    const t = i < l.length ? turBul(l[i]) : null;
    if (t === tip && i - bas < 6) continue;
    if (tip) {
      const pay = tip === 'avlu' ? 0.8 : 0, A = l[bas], B = l[t === tip ? i : i - 1], dx = B.x - A.x, dz = B.z - A.z, u = Math.hypot(dx, dz) || 1;
      // Tek noktalık boşlukta duvar, hizanın yönünde uzatılır.
      const [yx, yz] = u > 0.2 ? [dx / u, dz / u] : [-A.nz, A.nx];
      duvarlar.push({ a: [A.x + A.nx * 0.12 - yx * pay, A.z + A.nz * 0.12 - yz * pay], b: [B.x + B.nx * 0.12 + yx * pay, B.z + B.nz * 0.12 + yz * pay], tip, renk });
    }
    if (t !== tip) renk = SIVA[Math.floor(r() * SIVA.length)];
    tip = t; bas = i;
  }
}
