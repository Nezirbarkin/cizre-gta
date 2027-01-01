import { tohumlu } from '../cekirdek/matematik';
import { eskiParklariDose, ESKI_ENGEL } from './eskiParklar';
import { GIRIS_ENGEL, parkGirisleriDose } from './parkGirisleri';
import { Hat, uzak2, type N2 } from './geo2';
import { acikAlanBul, acikAlanda, batiPark, doguPark, kalede, kapida, kiyiUzakligi, KOPRU, parkta, PATIKALAR, simgede, SOL_KIYI, YOLLAR, type AcikAlanAdi, type Patika } from './harita';
import type { Duvar, Esya, EsyaTuru } from './yerlesimOrtak';

/*
 * Parkların içindekiler. Yolların, oyun alanlarının, sahaların ve yapıların yeri OpenStreetMap'ten alındı; görünüşleri sokak
 * görüntülerine bakılarak elle modellendi. Ağaç, bank ve lambalar yol boyunca kuralla dizilir.
 */

/** Parktaki bir yer ve baktığı yön. */
export interface Yer2 { x: number; z: number; yon: number }
export interface PiknikYeri extends Yer2 { mangal: Yer2; kilim: Yer2 | null; /** Burada insanlar var mı? */ dolu: boolean }
/** Yeri belli yapı: oyun alanı, kafe, saha... en ve der taban ölçüsüdür. */
export interface ParkYapisi extends Yer2 { tur: EsyaTuru; en: number; der: number; renk?: number; /** Kafenin önündeki masalı terasın derinliği */ teras?: number }

const D = Math.PI / 180;
/** Haritadaki çocuk oyun alanları. renk: kauçuk zeminin rengi. */
export const OYUN_ALANLARI: readonly ParkYapisi[] = [
  { tur: 'oyunAlani', x: 239.5, z: -184.3, yon: 47 * D, en: 10.8, der: 10.8, renk: 0x34363a },
  { tur: 'oyunAlani', x: 317.6, z: -39.8, yon: -35 * D, en: 15, der: 15, renk: 0x3f7f8a },
  { tur: 'oyunAlani', x: 332.2, z: -61.8, yon: 60 * D, en: 12, der: 12, renk: 0xa5503a },
  { tur: 'oyunAlani', x: 347.8, z: -33.6, yon: 62 * D, en: 12, der: 12, renk: 0x4a7a4e },
  { tur: 'oyunAlani', x: 373, z: 12.2, yon: 62 * D, en: 11.6, der: 11.6, renk: 0x3f7f8a },
  { tur: 'oyunAlani', x: 377.9, z: -350.8, yon: 0.4, en: 19, der: 19, renk: 0xa5503a },
];
/** Haritada binası görünen park yapıları; kafelerin önünde masalı teras olur. */
export const PARK_YAPILARI: readonly ParkYapisi[] = [
  ...OYUN_ALANLARI,
  // Kalenin çevresi
  { tur: 'parkEvi', x: 178, z: -199, yon: 125 * D, en: 9, der: 6.5 },
  { tur: 'parkEvi', x: 250, z: -160, yon: -60 * D, en: 8, der: 5 },
  { tur: 'kafe', x: 232.7, z: -256, yon: 95 * D, en: 11, der: 7, renk: 0x6d4a2f },
  { tur: 'fitness', x: 222, z: -169, yon: 40 * D, en: 8, der: 5 },
  // Bırca Belek Parkı
  { tur: 'kafe', x: 286.5, z: -64.8, yon: 0, en: 13, der: 6, renk: 0x7a4430 },
  { tur: 'parkEvi', x: 291, z: -39, yon: 90 * D, en: 9, der: 7.5 },
  { tur: 'kafe', x: 395.1, z: 49.9, yon: -61 * D, en: 12, der: 6.5, renk: 0x9a3b2c },
  { tur: 'suKulesi', x: 359.05, z: -16.4, yon: 0.3, en: 7.4, der: 7.4 },
  { tur: 'fitness', x: 336, z: -22, yon: -30 * D, en: 8, der: 5 },
  // Kalenin kuzeyindeki sahil
  { tur: 'sekizKosk', x: 101.5, z: -427, yon: 0, en: 9.2, der: 9.2 },
  { tur: 'kafe', x: 92.5, z: -373.2, yon: 118 * D, en: 10, der: 5.5, renk: 0xd9cbb0, teras: 3 },
  // Banehane
  { tur: 'kubbeliYapi', x: 316, z: -419, yon: 0.2, en: 19, der: 19 },
  { tur: 'saha', x: 348.2, z: -413.4, yon: 59 * D, en: 16, der: 27 },
  { tur: 'saha', x: 339.4, z: -398.8, yon: 59 * D, en: 16, der: 27 },
  { tur: 'bufe', x: 485, z: -224, yon: -1.9, en: 5, der: 4 },
  { tur: 'parkEvi', x: 440, z: -330, yon: 160 * D, en: 5, der: 4 },
  { tur: 'parkEvi', x: 621, z: -262, yon: -30 * D, en: 5, der: 4 },
];
/** Noktanın bir park yapısına (ve kafenin önündeki terasa) uzaklığı 'pay' metreden az mı? */
export function yapida(x: number, z: number, pay: number): boolean {
  return [...PARK_YAPILARI, ...([...ESKI_ENGEL, ...GIRIS_ENGEL] as unknown as readonly ParkYapisi[])].some((y) => {
    const dx = x - y.x, dz = z - y.z;
    if (Math.abs(dx) > 26 || Math.abs(dz) > 26) return false;
    if (y.en === y.der) return Math.hypot(dx, dz) < y.en / 2 + pay;
    const a = Math.abs(dx * Math.cos(y.yon) - dz * Math.sin(y.yon)), b = dx * Math.sin(y.yon) + dz * Math.cos(y.yon);
    return a < y.en / 2 + pay && b > -y.der / 2 - pay && b < y.der / 2 + pay + (y.tur === 'kafe' ? y.teras ?? 5.5 : 0);
  });
}

const NEHIR_YOLU = PATIKALAR[1];
const digerYolda = (x: number, z: number, pay: number, haric?: Patika): boolean => PATIKALAR.some((p) => p !== haric && p.hat.yakin(x, z, p.en / 2 + pay));
/** Verilen noktanın, yolun hangi yanında nehre daha yakın olduğu. */
const nehirYani = (h: Hat, s: number): 1 | -1 => (kiyiUzakligi(...h.yan(s, 4)).d < kiyiUzakligi(...h.yan(s, -4)).d ? 1 : -1);
/** Nehir boyunda, köprünün iki yanındaki çardaklı kesimler. */
const kesimler = ((): [number, number][] => {
  const h = NEHIR_YOLU.hat, l: number[] = [];
  for (let s = 0; s < h.boy; s++) { const z = h.nokta(s).z; if ((z > -188 && z < -158) || (z > -99 && z < 70)) l.push(s); }
  const ara = l.findIndex((s, i) => i > 0 && s - l[i - 1] > 2);
  return [[l[0], l[ara - 1]], [l[ara], l[l.length - 1]]];
})();

/** Birca Belek parkında yolun kara tarafına yan yana dizilmiş, alınlığı yola bakan ahşap çardaklar. */
export const CARDAK_SIRASI: readonly Yer2[] = kesimler.flatMap(([a, b]) => {
  const l: Yer2[] = [];
  for (let s = a + 3; s <= b - 2; s += 5.3) {
    const n = NEHIR_YOLU.hat.nokta(s), y = nehirYani(NEHIR_YOLU.hat, s), [x, z] = NEHIR_YOLU.hat.yan(s, -y * (NEHIR_YOLU.en / 2 + 2.9));
    if (!digerYolda(x, z, 2.3, NEHIR_YOLU) && !yapida(x, z, 2.6)) l.push({ x, z, yon: Math.atan2(n.x - x, n.z - z) });
  }
  return l;
});
/** Yolun nehir tarafındaki çapraz desenli alçak ahşap çit; aralarda nehre inen boşluklar kalır. */
export const CAPRAZ_CIT: readonly Yer2[] = kesimler.flatMap(([a, b]) => {
  const l: Yer2[] = [];
  for (let s = a, i = 0; s <= b; s += 2.4, i++) { if (i % 9 === 8) continue; const n = NEHIR_YOLU.hat.nokta(s), [x, z] = NEHIR_YOLU.hat.yan(s, nehirYani(NEHIR_YOLU.hat, s) * (NEHIR_YOLU.en / 2 + 1.5)); l.push({ x, z, yon: Math.atan2(n.yx, n.yz) + Math.PI / 2 }); }
  return l;
});

/** Karşı kıyıda yol kenarlarına serpilmiş sekizgen çardaklar; her birinin yanında tuğla mangal. Doğu ucuna doğru seyrekleşirler. */
export const PIKNIK: readonly PiknikYeri[] = (() => {
  const l: PiknikYeri[] = [], dogu = PATIKALAR.filter((p) => p.dogu && p.hat.n[0][1] > -470), sonu = KOPRU.hat.nokta(KOPRU.hat.boy);
  const bos = (x: number, z: number, pay: number) => [[pay, 0], [-pay, 0], [0, pay], [0, -pay]].every(([a, b]) => doguPark(x + a, z + b)) && kiyiUzakligi(x, z).d > 7 + pay && !KOPRU.hat.yakin(x, z, pay + 6)
    && !digerYolda(x, z, pay) && !yolda(x, z, pay + 0.5) && !yapida(x, z, pay + 1.5);
  for (const p of dogu) for (let s = 8, k = 0; s < p.hat.boy - 6; s += 9, k++) for (const yan of k % 2 ? [1, -1] : [-1, 1]) {
    const n = p.hat.nokta(s), [x, z] = p.hat.yan(s, yan * (p.en / 2 + 4.3));
    if (!bos(x, z, 2.7) || l.some((o) => uzak2([o.x, o.z], [x, z]) < (x < 560 ? 19 : 42))) continue;
    const yon = Math.atan2(n.x - x, n.z - z);
    // Mangal çardağın yanında durur, önü yola bakar.
    const mangal = [1, -1].map((t): N2 => [x + n.yx * t * 4.5 + Math.sin(yon) * -0.6, z + n.yz * t * 4.5 + Math.cos(yon) * -0.6]).find(([a, b]) => bos(a, b, 0.9));
    if (!mangal) continue;
    const t = Math.sign((mangal[0] - x) * n.yx + (mangal[1] - z) * n.yz), kx = x - n.yx * t * 5 - Math.sin(yon) * 1.2, kz = z - n.yz * t * 5 - Math.cos(yon) * 1.2;
    l.push({ x, z, yon, mangal: { x: mangal[0], z: mangal[1], yon }, kilim: bos(kx, kz, 1.4) ? { x: kx, z: kz, yon: yon + 0.3 } : null, dolu: false });
    break;
  }
  // Köprüden inince ilk görülen çardaklarda insanlar oturur.
  const sira = [...l].filter((p) => p.kilim).sort((a, b) => uzak2([a.x, a.z], [sonu.x, sonu.z]) - uzak2([b.x, b.z], [sonu.x, sonu.z]));
  for (const p of sira.slice(0, 4)) p.dolu = true;
  return l;
})();

function yolda(x: number, z: number, pay: number): boolean { return YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + pay)); }

type Bolum = 'sahil' | 'kale' | 'birca' | 'banehane';
const bolum = (x: number, z: number): Bolum => (doguPark(x, z) ? 'banehane' : z > -130 ? 'birca' : z < -312 || (x > 216 && z < -262) ? 'sahil' : 'kale');

/** Bütün parkları döşer: yapılar, çardaklar, yol boyu lamba ve banklar, ağaçlar, çim. */
export function parklariDose(E: Esya[], duvarlar: Duvar[]): void {
  const r = tohumlu(730), konan = new Map<number, N2[]>(), goz = (x: number, z: number) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  const koy = (tur: EsyaTuru, x: number, z: number, yon = 0, boy = 1, ek: Partial<Esya> = {}) => { E.push({ tur, x, z, yon, boy, tohum: Math.floor(r() * 1e6), ...ek }); if (tur !== 'cimen' && tur !== 'cicek' && tur !== 'kaplama') { const k = goz(x, z), l = konan.get(k); if (l) l.push([x, z]); else konan.set(k, [[x, z]]); } };
  const yakinda = (x: number, z: number, ara: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (konan.get(goz(x + i * 10, z + j * 10))?.some((q) => uzak2(q, [x, z]) < ara)) return true; return false; };
  const koprude = (x: number, z: number, pay: number) => KOPRU.hat.yakin(x, z, 5.5 + pay) || (KOPRU.hat.yakin(x, z, 14) && Math.abs(kiyiUzakligi(x, z).d) < 14);
  /** pay: yollardan ve park sınırından uzaklık; ara: konmuş eşyalara uzaklık. */
  const bos = (x: number, z: number, pay: number, ara: number, kiyi = 5) => [[pay, 0], [-pay, 0], [0, pay], [0, -pay]].every(([a, b]) => parkta(x + a, z + b)) && !kalede(x, z) && !digerYolda(x, z, pay) && !yolda(x, z, pay + 0.3) && !koprude(x, z, pay) && !yapida(x, z, pay + 0.6) && kiyiUzakligi(x, z).d > kiyi && !simgede(x, z) && !yakinda(x, z, ara);

  for (const y of PARK_YAPILARI) koy(y.tur, y.x, y.z, y.yon, y.teras ?? 5.5, { en: y.en, der: y.der, renk: y.renk });
  for (const c of CARDAK_SIRASI) koy('cardak', c.x, c.z, c.yon);
  for (const c of CAPRAZ_CIT) koy('caprazCit', c.x, c.z, c.yon);
  for (const p of PIKNIK) { koy('sekizCardak', p.x, p.z, p.yon); koy('mangal', p.mangal.x, p.mangal.z, p.mangal.yon, p.dolu ? 2 : 1); if (p.kilim) { if (p.dolu) koy('kilim', p.kilim.x, p.kilim.z, p.kilim.yon); } }

  parkGirisleriDose(koy, duvarlar);
  eskiParklariDose(koy, bos, r);
  // Kalenin kuzeyindeki sahil boyunca krem rengi çapraz çit
  const kiyi = new Hat(SOL_KIYI.filter((p) => p[1] < -296 && p[1] > -640));
  for (let s = 1, i = 0; s < kiyi.boy - 1; s += 2.4, i++) {
    const [x, z] = kiyi.yan(s, 5.2), n = kiyi.nokta(s);
    if (i % 11 !== 10 && batiPark(x, z) && !yolda(x, z, 1.4) && !digerYolda(x, z, 0.4)) koy('beyazCit', x, z, Math.atan2(n.yx, n.yz) + Math.PI / 2);
  }
  // Banehane rıhtımının siyah korkuluğu
  for (const p of PATIKALAR) if (p.tur === 'tas') for (let s = 2, i = 0; s < p.hat.boy - 2; s += 2.4, i++) {
    const n = p.hat.nokta(s), yan = nehirYani(p.hat, s), [x, z] = p.hat.yan(s, yan * (p.en / 2 + 0.45));
    if (i % 12 === 11 || kiyiUzakligi(x, z).d > 24 || kiyiUzakligi(x, z).d < 1 || digerYolda(x, z, 0.5, p) || KOPRU.hat.yakin(x, z, 7) || yolda(x, z, 1)) continue;
    koy('korkuluk', x, z, Math.atan2(n.yx, n.yz) + Math.PI / 2);
  }

  // Yol boyu: lamba, bank, ağaç
  for (const p of PATIKALAR) {
    const m = p.hat.nokta(p.hat.boy / 2), b = bolum(m.x, m.z), genis = p.tur === 'ana' || p.tur === 'tas', suslu = p === NEHIR_YOLU || b === 'banehane' || b === 'kale', adim = genis ? 15 : b === 'banehane' ? 26 : 19;
    if (!parkta(m.x, m.z)) continue;
    for (let s = 6, k = 0; s < p.hat.boy - 3; s += adim, k++) {
      const n = p.hat.nokta(s), yon = Math.atan2(n.yx, n.yz), nehir = genis ? nehirYani(p.hat, s) : k % 2 ? 1 : -1;
      const [lx, lz] = p.hat.yan(s, -nehir * (p.en / 2 + 0.55));
      if (parkta(lx, lz) && !digerYolda(lx, lz, 0.25) && !yolda(lx, lz, 0.4) && !koprude(lx, lz, 0) && !kalede(lx, lz) && !yapida(lx, lz, 0.5) && !yakinda(lx, lz, 1.5) && kiyiUzakligi(lx, lz).d > 1) koy(b === 'sahil' ? 'yesilLamba' : suslu ? 'susluLamba' : 'parkLamba', lx, lz, yon + (nehir * Math.PI) / 2);
      // Banklar geniş yollarda nehre bakar.
      const [bx, bz] = p.hat.yan(s + 6, -nehir * (p.en / 2 + 0.8)), q = p.hat.nokta(s + 6);
      if ((genis || k % 2 === 0) && bos(bx, bz, 0.4, 1.7, 1)) koy(b === 'sahil' && genis && k % 2 === 0 ? 'oturmaDuvari' : 'bank', bx, bz, Math.atan2(q.yx, q.yz) - (nehir * Math.PI) / 2);
      if (genis) {
        const [ax, az] = p.hat.yan(s + 10.5, nehir * (p.en / 2 + (p === NEHIR_YOLU ? 3.4 : 2.1)));
        if (bos(ax, az, 0.9, 3, 4)) koy('palmiye', ax, az, r() * 6.28, 5 + r() * 1.6);
        const [cx, cz] = p.hat.yan(s + 2, -nehir * (p.en / 2 + 4.6));
        if (b === 'sahil' && k % 2 === 1 && bos(cx, cz, 3.1, 5)) koy('yesilCardak', cx, cz, Math.atan2(n.x - cx, n.z - cz));
      }
    }
  }
  // Kafelerin yanına, Bırca Belek girişine kırmızı şemsiyeli masalar
  for (const [x, z] of [[308, -88], [313, -86], [306, -83.5], [311.5, -81.5], [389, 34], [393, 38]] as const) if (bos(x, z, 1.6, 3)) koy('semsiyeliMasa', x, z, r() * 6);

  /** Bir alana kuralla serpme. */
  const serp = (x0: number, z0: number, x1: number, z1: number, adet: number, pay: number, ara: number, kur: (x: number, z: number) => void) => { for (let i = 0, n = 0; i < adet * 25 && n < adet; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (bos(x, z, pay, ara)) { kur(x, z); n++; } } };
  const agac = (oran: Partial<Record<'agac' | 'selvi' | 'sogut' | 'palmiye' | 'cali', number>>) => (x: number, z: number) => {
    let t = r() * Object.values(oran).reduce((a, b) => a + b, 0);
    const tur = (Object.keys(oran) as (keyof typeof oran)[]).find((k) => (t -= oran[k]!) < 0) ?? 'agac';
    koy(tur, x, z, r() * 6.28, tur === 'selvi' ? 6 + r() * 3 : tur === 'sogut' ? 5.2 + r() * 1.6 : tur === 'cali' ? 0.8 + r() * 0.5 : 4.7 + r() * 2);
  };
  const ot = (x: number, z: number) => koy(r() > 0.82 ? 'cicek' : 'cimen', x, z, r() * 6.28, 0.7 + r() * 0.6);
  // Köprünün kuzeyindeki sahil: genç ağaçlar, geniş çim
  serp(76, -636, 155, -500, 34, 1.8, 7, agac({ agac: 5, selvi: 2, cali: 1 })); serp(76, -636, 155, -500, 110, 0.5, 1.7, ot);
  for (const [x, z] of [[111, -600], [98, -588], [122, -560]] as const) if (bos(x, z, 3.1, 4)) koy('yesilCardak', x, z, r() * 6);
  // Kalenin kuzeyindeki sahil: çınarlar, palmiyeler
  serp(74, -462, 240, -310, 62, 1.8, 6.5, agac({ agac: 6, palmiye: 2, selvi: 1, cali: 1 })); serp(74, -462, 240, -310, 190, 0.5, 1.7, ot);
  // Kale çevresi: uzun çamlar, selviler, piknik çardakları
  serp(150, -235, 285, -150, 10, 2.9, 7, (x, z) => koy('cardak', x, z, r() * 6.28)); serp(95, -310, 300, -130, 84, 1.7, 6, agac({ selvi: 5, agac: 5, cali: 1 })); serp(95, -310, 300, -130, 210, 0.5, 1.7, ot);
  // Bırca Belek Parkı: sık ağaçlar, salkım söğütler, çalı sıraları
  serp(275, -128, 440, 100, 112, 1.7, 6, agac({ agac: 6, sogut: 3, selvi: 2, cali: 2, palmiye: 1 })); serp(275, -128, 440, 100, 260, 0.5, 1.8, ot);
  // Banehane: batısı ağaçlık, doğusu düz ve açık çayır
  serp(300, -440, 560, -160, 6, 1.6, 12, (x, z) => koy('projektor', x, z, r() * 6.28)); serp(300, -420, 560, -160, 12, 2, 7, (x, z) => koy('piknikMasa', x, z, r() * 6.28));
  serp(240, -470, 580, -160, 128, 1.8, 6.4, agac({ agac: 5, sogut: 3, palmiye: 2, selvi: 2 })); serp(580, -345, 900, -158, 60, 2, 11, agac({ agac: 5, selvi: 1, cali: 3 }));
  serp(240, -470, 580, -160, 280, 0.5, 1.8, ot); serp(580, -345, 900, -158, 170, 0.5, 2, ot);

  kucukAlanlar(koy, duvarlar, yakinda, r);
}

type Koy = (tur: EsyaTuru, x: number, z: number, yon?: number, boy?: number, ek?: Partial<Esya>) => void;

/** Mahalle aralarındaki küçük parklar, otopark, halı sahalar ve stadyum. */
function kucukAlanlar(koy: Koy, duvarlar: Duvar[], yakinda: (x: number, z: number, ara: number) => boolean, r: () => number): void {
  const orta = (ad: AcikAlanAdi): N2 => { const { kutu: k } = acikAlanBul(ad); return [(k[0] + k[2]) / 2, (k[1] + k[3]) / 2]; };
  /** Bütün alanı ya da verilen çokgeni döşer. kat: üst üste gelenlerin sırası. */
  const kapla = (alan: readonly N2[], mal: Esya['mal'], renk: number, kat = 0) => { const x = alan.reduce((a, p) => a + p[0], 0) / alan.length, z = alan.reduce((a, p) => a + p[1], 0) / alan.length; koy('kaplama', x, z, 0, kat, { alan, mal, renk }); };
  const cevir = (ad: AcikAlanAdi, tip: Duvar['tip'], renk = 0xffffff) => {
    const { alan } = acikAlanBul(ad), h = new Hat([...alan, alan[0]]), n = Math.round(h.boy / 2.5), P = (i: number): N2 => { const p = h.nokta((i * h.boy) / n); return [p.x, p.z]; };
    for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1), m: N2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!kapida(...m, 0)) duvarlar.push({ a, b, tip, renk }); }
  };
  const serp = (ad: AcikAlanAdi, adet: number, pay: number, ara: number, kur: (x: number, z: number) => void) => { const { kutu: k } = acikAlanBul(ad); for (let i = 0, n = 0; i < adet * 30 && n < adet; i++) { const x = k[0] + r() * (k[2] - k[0]), z = k[1] + r() * (k[3] - k[1]); if ([[pay, 0], [-pay, 0], [0, pay], [0, -pay]].every(([a, b]) => acikAlanda(x + a, z + b)?.ad === ad) && !yakinda(x, z, ara)) { kur(x, z); n++; } } };

  // Kırmızı Medrese'nin yanındaki park: açık renk taş döşeme, palmiyeler, küçük yuvarlak ağaçlar, siyah fenerler
  const M = acikAlanBul('medresePark').alan, [mx, mz] = [-106, -11];
  kapla(M, 'kumtasi', 0xf1e9da);
  kapla(M.map(([x, z]): N2 => [mx + (x - mx) * 0.55 - 4, mz + (z - mz) * 0.55 - 2]), 'cimen', 0xffffff, 1);
  serp('medresePark', 7, 1.6, 6, (x, z) => koy('palmiye', x, z, r() * 6, 6 + r() * 1.6));
  serp('medresePark', 9, 1.4, 5, (x, z) => koy('agac', x, z, r() * 6, 3.4 + r() * 0.8));
  serp('medresePark', 6, 1.2, 4, (x, z) => koy('susluLamba', x, z, r() * 6));
  serp('medresePark', 8, 1.3, 3.2, (x, z) => koy('bank', x, z, Math.atan2(mx - x, mz - z)));

  // Bulvarın batısındaki uzun park: kuru çim, genç ağaçlar, tuğla saksı-banklar
  const B = acikAlanBul('bulvarPark').alan;
  kapla(B, 'cimen', 0xf2e6b8);
  serp('bulvarPark', 6, 2, 11, (x, z) => koy('tuglaSaksi', x, z, r() * 0.4 + 0.1));
  serp('bulvarPark', 17, 1.3, 6, (x, z) => koy('agac', x, z, r() * 6, 3.4 + r() * 1.1));
  serp('bulvarPark', 7, 1.2, 5, (x, z) => koy('parkLamba', x, z));
  serp('bulvarPark', 8, 1.2, 4, (x, z) => koy('bank', x, z, r() < 0.5 ? 1.4 : -1.7));
  serp('bulvarPark', 60, 0.6, 1.2, (x, z) => koy('cimen', x, z, r() * 6, 0.6 + r() * 0.5));

  // Güneydeki büyük park: tel çitli, sıra sıra genç ağaç, girişte bej taş yapı
  const G = acikAlanBul('guneyPark').alan;
  kapla(G, 'cimen', 0xefdfb4);
  const [gx, gz] = [-381, 486];
  kapla([[-390, 463], [-382, 460], [-372, 473], [-362, 484], [-350, 493], [-318, 492], [-318, 497], [-352, 499], [-370, 490], [-382, 476]], 'parke', 0xf0e2d2, 1);
  koy('parkEvi', gx - 1.5, gz + 9, 160 * D, 1, { en: 9, der: 6 });
  cevir('guneyPark', 'tel');
  for (let i = -8; i <= 8; i++) for (let j = -7; j <= 7; j++) {
    const x = orta('guneyPark')[0] + i * 6.6 + j * 1.2 + (r() - 0.5), z = orta('guneyPark')[1] + j * 6.4 - i * 1.1 + (r() - 0.5), yolda = (x > -354 && z > 489 && z < 502) || (x <= -354 && Math.abs(z - 459 - (x + 386) * 1.03) < 7);
    if ([[2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => acikAlanda(x + a, z + b)?.ad === 'guneyPark') && !yolda && uzak2([x, z], [gx, gz + 4]) > 15) koy('agac', x, z, r() * 6, 2.9 + r() * 1.1);
  }
  serp('guneyPark', 8, 1.5, 3, (x, z) => koy('parkLamba', x, z)); serp('guneyPark', 8, 1.5, 3, (x, z) => koy('bank', x, z, r() * 6.28)); serp('guneyPark', 90, 0.6, 1, (x, z) => koy('cimen', x, z, r() * 6, 0.6 + r() * 0.5));

  // Çeşmeli küçük park
  const K = acikAlanBul('kucukPark').alan;
  kapla(K, 'cimen', 0xffffff);
  kapla([[105.2, 147], [107, 147], [107.4, 159], [105.4, 159]], 'kumtasi', 0xc98a72, 1);
  koy('kayaCesme', 104, 154.6);
  for (const [x, z] of [[108.8, 149.4], [109, 156.8], [102.6, 157.3]] as const) if (acikAlanda(x, z)) koy('agac', x, z, 0, 3.8 + r());
  cevir('kucukPark', 'demir');

  // Kale yolundaki otopark ve halı sahalar
  kapla(acikAlanBul('otopark').alan, 'parke', 0xd9d4ca);
  for (const [x, yan] of [[231.5, 1], [246, -1], [251.2, 1]] as const) for (let z = -114; z < -45; z += 2.7) if ([[-2.6, 0], [2.6, 2.7]].every(([a, b]) => acikAlanda(x + a, z + b)?.ad === 'otopark')) koy('parkCizgisi', x, z, (yan * Math.PI) / 2);
  serp('otopark', 5, 1, 12, (x, z) => koy('parkLamba', x, z));
  kapla(acikAlanBul('haliSaha').alan, 'beton', 0xd8d2c6);
  koy('haliSaha', 242.6, -26, 0.045, 1, { en: 12.4, der: 22.5 }); koy('haliSaha', 255.3, -32.7, 0.045, 1, { en: 11, der: 12.4 });
  for (const [x, z] of [[251.6, -21.5], [255.4, -23.2]] as const) koy('agac', x, z, x, 3.8);
  koy('bank', 252.4, -25, 0.05);

  // İlçe stadyumu: çim saha, batı yanında tribün
  kapla(acikAlanBul('stad').alan, 'toprak', 0xe6c9a0);
  koy('futbolSahasi', 315.5, 115.3, 0.032, 1, { en: 40.3, der: 62.7 });
  koy('tribun', 287, 117, Math.PI / 2, 1, { en: 32, der: 7 });
  for (const [x, z] of [[291, 82], [341, 80], [293, 151], [342, 148]] as const) koy('projektor', x, z, Math.atan2(315 - x, 115 - z));
  cevir('stad', 'avlu', 0xe8e2d4);
}
