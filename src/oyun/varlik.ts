import araclar from '../veri/araclar.json';
import type { AracAdi } from '../arac/arac';
import { HAZIR_ISIM, type KarakterAdi } from '../cekirdek/ayarlar';
import type { MetinAnahtari } from '../cekirdek/metin';
import { GIYSI_TURLERI, ILK_GIYSI, oyuncuAdi, OYUNCULAR, PARCALAR, sahipMi, type GiysiTuru } from '../garaj/kiyafet';
import { yeniArac } from '../garaj/filo';
import type { AletBicimi } from '../gorev/nesneler';
import type { Kayit } from '../kayit/kayit';
import { SILAH_ADLARI, type SilahAdi } from '../silah/silahlar';
import { ALETLER } from './aletAvi';

/** Açılış ekranında gösterilenler: oyuncunun nesi var? */
export interface VarlikBilgisi {
  /** Devam edilecek bir kayıt var mı? Yoksa yeni oyuna başlarken verilenler gösterilir. */
  kayitli: boolean;
  isim: string;
  karakter: KarakterAdi;
  para: number;
  silahlar: { ad: SilahAdi; sarjor: number; yedek: number; elde: boolean }[];
  giysiler: { tur: GiysiTuru; no: string; ustunde: boolean }[];
  /** no: kayıttaki sırası. Kullanılan araç başta durur. */
  araclar: { no: number; tur: AracAdi; ad: string; renk: string; hasar: number; etkin: boolean }[];
  /** Dedenin takımından bulunanlar. */
  aletler: { no: number; bicim: AletBicimi; ad: MetinAnahtari }[];
  aletTop: number;
}

/** Kayıttaki varlıkların özeti; kayıt yoksa oyuna başlarken verilenler. */
export function varlikOzeti(k: Kayit | null, karakter: KarakterAdi = k?.karakter ?? 'erkek', isim = k?.isim ?? ''): VarlikBilgisi {
  const A = k?.araclar.length ? k.araclar : [yeniArac('sedan')], etkin = k?.etkinArac ?? 0, sahip = new Map(k?.silahlik.silahlar.map((s) => [s.ad, s])), gardirop = new Set(k?.gardirop), giysi = k?.giysi ?? ILK_GIYSI;
  return {
    kayitli: !!k, isim: isim || HAZIR_ISIM[karakter], karakter, para: k?.para ?? 0,
    silahlar: SILAH_ADLARI.filter((ad) => sahip.has(ad)).map((ad) => { const s = sahip.get(ad)!; return { ad, sarjor: s.sarjor, yedek: s.yedek, elde: k!.silahlik.elde === ad }; }),
    // 'yok' bir giysi değildir; saçın kendi rengi de gösterilmez.
    giysiler: GIYSI_TURLERI.flatMap((tur) => PARCALAR[tur].filter((p) => sahipMi(gardirop, tur, p.no) && p.no !== 'yok' && !(tur === 'sac' && p.no === 'ilk')).map((p) => ({ tur, no: p.no, ustunde: giysi[tur] === p.no }))),
    araclar: A.map((a, no) => ({ no, tur: a.tur, ad: araclar[a.tur].ad, renk: a.renk, hasar: Math.round(a.hasar), etkin: no === etkin })).sort((a, b) => Number(b.etkin) - Number(a.etkin)),
    aletler: [...(k?.aletler ?? [])].sort((a, b) => a - b).filter((no) => ALETLER[no]).map((no) => ({ no, bicim: ALETLER[no].bicim, ad: ALETLER[no].ad as MetinAnahtari })), aletTop: ALETLER.length,
  };
}

/** Açılış ekranında dokunulan kart: silah, giysi, araç (sırası) ya da oyuncu. */
export type VarlikSecimi = { silah: SilahAdi } | { giysi: GiysiTuru; no: string } | { arac: number } | { karakter: KarakterAdi };

/** Seçimi yapılmış kaydı verir; sende olmayan şey seçilemez, o zaman kayıt olduğu gibi döner. */
export function varlikSecimi(k: Kayit, s: VarlikSecimi): Kayit {
  // Elindeki silaha dokununca kaldırır; üstündeki parçaya dokununca çıkarır, ilk giysisi kalır.
  if ('silah' in s) return k.silahlik.silahlar.some((x) => x.ad === s.silah) ? { ...k, silahlik: { ...k.silahlik, elde: k.silahlik.elde === s.silah ? null : s.silah } } : k;
  if ('giysi' in s) return sahipMi(new Set(k.gardirop), s.giysi, s.no) ? { ...k, giysi: { ...k.giysi, [s.giysi]: k.giysi[s.giysi] === s.no ? ILK_GIYSI[s.giysi] : s.no } } : k;
  // Başkasından alınmış araç geri verilmiş olur.
  if ('arac' in s) return k.araclar[s.arac] && (s.arac !== k.etkinArac || k.odunc) ? { ...k, etkinArac: s.arac, odunc: null } : k;
  // İki oyuncu da sende kalır, para gitmez; hazır ad kullanılıyorsa o da değişir.
  return s.karakter === k.karakter ? k : { ...k, karakter: s.karakter, isim: k.isim === HAZIR_ISIM[k.karakter] ? HAZIR_ISIM[s.karakter] : k.isim, gardirop: [...new Set([...k.gardirop, ...OYUNCULAR.map(oyuncuAdi)])] };
}
