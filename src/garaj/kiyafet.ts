import veri from '../veri/kiyafetler.json';
import { KARAKTERLER, type KarakterAdi } from '../cekirdek/ayarlar';

/** Üst, alt, başlık, gözlük, kol saati ve saç rengi. */
export const GIYSI_TURLERI = ['ust', 'alt', 'bas', 'goz', 'kol', 'sac'] as const;
export type GiysiTuru = (typeof GIYSI_TURLERI)[number];
/** Oyuncunun üstündekiler: her tür için parçanın adı. */
export type Giysi = Record<GiysiTuru, string>;
export interface Parca {
  no: string; renk: string; fiyat: number;
  /** Takılan parçanın şekli ve ikinci rengi (cam, kadran, desen). */
  bicim?: string; renk2?: string;
  desen?: 'kare' | 'cizgi';
  /** Deri gibi parlar. */
  parlak?: boolean;
}

/** Giyim dükkânlarının kapısı. */
export const DUKKANLAR = veri.dukkanlar as unknown as readonly (readonly [number, number])[];
export const PARCALAR = Object.fromEntries(GIYSI_TURLERI.map((tur) => [tur, veri[tur]])) as unknown as Readonly<Record<GiysiTuru, readonly Parca[]>>;
/** Dükkândan alınabilen diğer oyuncunun fiyatı; bir kez alınınca aralarında parasız geçilir. */
export const OYUNCULAR: readonly KarakterAdi[] = KARAKTERLER;
export const OYUNCU_FIYATI = veri.oyuncuFiyati;
export const oyuncuAdi = (k: KarakterAdi): string => `oyuncu:${k}`;
/** Oyuna başlarken üstünde olanlar; para verilmez. */
export const ILK_GIYSI: Readonly<Giysi> = { ust: 'ilk', alt: 'ilk', bas: 'yok', goz: 'yok', kol: 'yok', sac: 'ilk' };

export const parca = (tur: GiysiTuru, no: string): Parca => PARCALAR[tur].find((p) => p.no === no) ?? PARCALAR[tur][0];
/** Dükkândaki renk kutusunun rengi; ilk giysi, karakterin kendi rengiyle gösterilir. */
export const kutuRengi = (tur: GiysiTuru, p: Parca, k: KarakterAdi): string => p.renk || (tur === 'ust' || tur === 'alt' || tur === 'sac' ? veri.ilkRenk[k][tur] : '');

/** Satın alınanlar 'tur:ad' olarak saklanır. */
export const gardiropAdi = (tur: GiysiTuru, no: string): string => `${tur}:${no}`;
export const sahipMi = (gardirop: ReadonlySet<string>, tur: GiysiTuru, no: string): boolean => parca(tur, no).fiyat === 0 || gardirop.has(gardiropAdi(tur, no));
/** Denenen takımda henüz alınmamış parçaların toplamı. */
export const giysiFiyati = (gardirop: ReadonlySet<string>, g: Giysi): number => GIYSI_TURLERI.reduce((s, tur) => s + (sahipMi(gardirop, tur, g[tur]) ? 0 : parca(tur, g[tur]).fiyat), 0);

const parcaMi = (tur: GiysiTuru, no: unknown): no is string => typeof no === 'string' && PARCALAR[tur].some((p) => p.no === no);
/** Kayıttan gelen gardırobu ve giysiyi okur; satın alınmamış ya da bilinmeyen parça giyilmez. */
export function gardiropTemizle(ham: unknown): string[] {
  const l = Array.isArray(ham) ? ham : [];
  return [...GIYSI_TURLERI.flatMap((tur) => PARCALAR[tur].filter((p) => p.fiyat > 0 && l.includes(gardiropAdi(tur, p.no))).map((p) => gardiropAdi(tur, p.no))), ...OYUNCULAR.map(oyuncuAdi).filter((a) => l.includes(a))];
}
export function giysiTemizle(ham: unknown, gardirop: readonly string[]): Giysi {
  const h = (typeof ham === 'object' && ham !== null ? ham : {}) as Record<string, unknown>, sahip = new Set(gardirop);
  return Object.fromEntries(GIYSI_TURLERI.map((tur) => { const no = h[tur]; return [tur, parcaMi(tur, no) && sahipMi(sahip, tur, no) ? no : ILK_GIYSI[tur]]; })) as unknown as Giysi;
}
