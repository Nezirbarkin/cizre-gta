import isler from '../veri/isler.json';
import type { AracAdi } from '../arac/arac';
import { bolgeBul } from '../dunya/harita';
import { rotaBul } from '../dunya/rota';
import { DURAKLAR } from '../dunya/yeniYerlesim';
import type { Adim, KasaAdi, NesneAdi } from '../gorev/adim';

export type IsAdi = keyof typeof isler;
interface IsVerisi { ad: string; ozet: string; yer: [number, number]; ucret: number; arac?: { tur: AracAdi; renk: string } }
export const ISLER = isler as unknown as Record<IsAdi, IsVerisi>;
export const IS_ADLARI = Object.keys(ISLER) as IsAdi[];
export interface IsKaydi { yapilan: number; enCok: number }

type Yer2 = [number, number];
/** Dolmuş hatları: durakların sırası. */
export const HATLAR: readonly number[][] = [[4, 3, 9, 1, 2], [2, 1, 0, 3, 4], [1, 2, 10, 11, 12], [4, 5, 6, 11, 10]];
/** Taksi yolcularının, teslimat müşterilerinin ve yolda kalan araçların bulunduğu yerler. */
export const SEMTLER: readonly Yer2[] = [[-48.6, -190.2], [1.1, 38.4], [-267.2, -52.6], [93.9, 233.8], [219.7, -150], [5.5, 585.6], [-345, -119], [-216, 125], [-166, 272], [-160, 380], [108, 190], [-60, -499], [70, -80], [34, -270]];
/** Kayıp eşyaların saklandığı köşeler: Bırca Belek ve kıyı parkı. */
export const KAYIP_YERLERI: readonly Yer2[] = [[250, -140], [259.5, -115.7], [240, -175], [256, -200], [236.3, -131.2], [266, -94.9], [300, -60], [245, -215], [222, -190], [275.7, -160.4], [282, -130], [300, -100]];
export const FOTO_KONULARI = ['medrese', 'uluCami', 'nuh', 'memuZin', 'kale', 'kuzeyKopru', 'tarihiKopru', 'meydan', 'seyir'] as const;
const NESNELER: readonly NesneAdi[] = ['canta', 'saat', 'anahtar', 'kitap'];
const YOLDA_KALANLAR: readonly [AracAdi, string][] = [['sedan', '#6e2b26'], ['hatchback', '#2b5f8a'], ['suv', '#4c5a3c'], ['sedan', '#8f9498']];

const yerAdi = (y: Yer2): string => `bolge.${bolgeBul(y[0], y[1])}`;
/** Yolun araçla süresi: ortalama 26 km/sa ve biraz pay. */
const yolSuresi = (a: Yer2, b: Yer2, pay: number): number => Math.round(Math.max(45, rotaBul(a, b, true).boy / 7.2 + pay) / 5) * 5;
const durakYeri = (n: number): Yer2 => [DURAKLAR[n].x, DURAKLAR[n].z];

/** Listeden, birbirinden farklı n öğe. */
function sec<T>(l: readonly T[], n: number, r: () => number): T[] {
  const k = l.slice(), s: T[] = [];
  while (s.length < n && k.length) s.push(k.splice(Math.floor(r() * k.length), 1)[0]);
  return s;
}
/** Verilen yerden uygun uzaklıktaki semtlerden biri. */
function semt(a: Yer2, enAz: number, enCok: number, r: () => number): Yer2 {
  const u = (b: Yer2) => Math.hypot(a[0] - b[0], a[1] - b[1]), l = SEMTLER.filter((b) => u(b) > enAz && u(b) < enCok);
  return l.length ? l[Math.floor(r() * l.length)] : SEMTLER.reduce((x, y) => (Math.abs(u(y) - enAz) < Math.abs(u(x) - enAz) && u(y) > 60 ? y : x));
}

/** Bir yan işin adımlarını kurar; her seferinde yerler değişir. */
export function isKur(ad: IsAdi, r: () => number = Math.random): Adim[] {
  const V = ISLER[ad], bas: Yer2 = V.yer, l: Adim[] = [];
  if (V.arac) l.push({ tur: 'arac', hedef: `is.${ad}.bin`, odunc: { ...V.arac, yer: bas } });
  if (ad === 'dolmus') {
    const hat = HATLAR[Math.floor(r() * HATLAR.length)];
    let icinde = 0, once = bas;
    hat.forEach((d, i) => {
      const y = durakYeri(d), son = i === hat.length - 1, indir = son ? icinde : i ? Math.min(icinde, Math.floor(r() * 3)) : 0, al = son ? 0 : 1 + Math.floor(r() * 3);
      icinde += al - indir;
      l.push({ tur: 'yolcu', hedef: son ? 'is.dolmus.son' : 'is.dolmus.durak', yerAdi: yerAdi(y), yer: y, al, indir, yuk: 48, sure: yolSuresi(once, y, 32) });
      once = y;
    });
  } else if (ad === 'taksi') {
    let once = bas;
    for (let i = 0; i < 3; i++) {
      const a = semt(once, 60, 330, r), b = semt(a, 220, 620, r);
      l.push({ tur: 'yolcu', hedef: 'is.taksi.al', yerAdi: yerAdi(a), yer: a, al: 1 + Math.floor(r() * 2), sure: yolSuresi(once, a, 40) });
      l.push({ tur: 'yolcu', hedef: 'is.taksi.birak', yerAdi: yerAdi(b), yer: b, indir: l[l.length - 1].al, yuk: 40, sure: yolSuresi(a, b, 28) });
      once = b;
    }
  } else if (ad === 'teslimat') {
    const kasa: KasaAdi = r() < 0.5 ? 'cay' : 'ekmek';
    l[0].kasa = kasa;
    let once = bas;
    for (let i = 0; i < 4; i++) {
      const y = semt(once, 90, 420, r);
      l.push({ tur: 'teslim', hedef: kasa === 'cay' ? 'is.teslimat.cay' : 'is.teslimat.ekmek', yerAdi: yerAdi(y), yer: y, nasil: 'arac', kasa, yuk: 30, sure: yolSuresi(once, y, 24) });
      once = y;
    }
  } else if (ad === 'cekme') {
    const y = semt(bas, 180, 520, r), [tur, renk] = YOLDA_KALANLAR[Math.floor(r() * YOLDA_KALANLAR.length)], usta: Yer2 = [-30.2, 484];
    l.push({ tur: 'cek', hedef: 'is.cekme.yanas', hedef2: 'is.cekme.gotur', yerAdi: yerAdi(y), cekilen: { tur, renk, yer: y }, yer: usta, r: 13, yuk: 60, sure: yolSuresi(bas, y, 60) + yolSuresi(y, usta, 40) });
  } else if (ad === 'kayip') {
    const y = KAYIP_YERLERI[Math.floor(r() * KAYIP_YERLERI.length)], nesne = NESNELER[Math.floor(r() * NESNELER.length)];
    l.push({ tur: 'ara', hedef: `is.kayip.${nesne}`, nesne, yer: [258, -145], noktalar: [y], sure: 210 });
    l.push({ tur: 'teslim', hedef: 'is.kayip.gotur', yer: [bas[0] + 1.2, bas[1] + 0.6], nasil: 'yaya', sure: 120 });
  } else {
    const k = sec(FOTO_KONULARI.filter((f) => f !== 'seyir' || r() < 0.4), 3, r);
    l.push({ tur: 'foto', hedef: 'is.foto.cek', konular: k, sure: 540 });
  }
  return l;
}

/** İşin karşılığı. hiz: adımlardan artan sürenin payı, ozen: yükün ya da yolcunun sağlamlığı (0–1), yildiz: fotoğraf puanı. */
export function isUcreti(ad: IsAdi, o: { hiz: number; ozen: number; yildiz: number }): { ucret: number; bahsis: number } {
  const u = ISLER[ad].ucret, bahsis = ad === 'foto' ? u * 0.1 * Math.max(0, o.yildiz - 3) : u * (0.35 * o.hiz + 0.35 * o.ozen);
  return { ucret: u, bahsis: Math.round(bahsis / 10) * 10 };
}
