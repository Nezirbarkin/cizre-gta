import { Hat, uzak2, type N2 } from './geo2';
import { CUDI_PARK, DICLE_PARK, kalede, kiyiUzakligi, KOPRU, kuzeyKoprude, PATIKALAR, SAG_KIYI, simgede, SOL_KIYI, SU_Y, YOLLAR, duzY } from './harita';
import type { Esya, EsyaTuru } from './yerlesimOrtak';

/*
 * Kullanıcının önceki Cizre oyunundaki (CizreSokaklari) park ve kıyı düzeninin bu haritaya uyarlanmışı.
 * G(), o oyunun metre koordinatını bu haritaya çevirir (iki harita da OpenStreetMap'ten; bu harita 0,6 ölçeklidir).
 * Eşyalar gerçek boyda kaldığı için üst üste binenler birkaç metre açıldı.
 */
export const G = (x: number, z: number): N2 => [0.5994 * x - 44.1, 0.5978 * z - 315.7];

/** Yerel x ekseni verilen yöne bakan dönüş. */
const boyunca = (dx: number, dz: number): number => Math.atan2(-dz, dx);

/** Ağaç, bank ve çardakların üstüne gelmemesi gereken yapılar: merkez, dönüş ve taban ölçüsü. */
export interface Engel2 { x: number; z: number; yon: number; en: number; der: number }
const BASKET = { x: 98, z: -702 }, VOLEYBOL = { x: 96, z: -668 }, SAHA = { x: 104, z: -736 }, AMFI = { x: 134, z: -697 };
const OTOPARK: readonly N2[] = [[107, -519], [119, -519], [119, -503], [107, -503]];
const DENIZ_SERIDI: readonly N2[] = [[96.6, -508], [93.4, -520], [81.2, -548], [78, -576], [76, -620], [75, -648], [74, -665], [78, -717], [85.6, -765], [91.6, -806], [92.4, -829], [91.4, -834], [88.6, -808], [82.6, -767], [74.8, -719], [70.8, -668], [70.4, -648], [71.6, -620], [73.6, -576], [78, -543], [89.6, -520], [92.8, -506]];
const HAVUZ = G(532, 325), CIZRE = G(387, 149);
export const ESKI_ENGEL: readonly Engel2[] = [
  { ...BASKET, yon: 0, en: 18, der: 31 }, { ...VOLEYBOL, yon: 0, en: 12, der: 21 }, { ...SAHA, yon: -0.158, en: 19, der: 31 },
  { x: AMFI.x - 5, z: AMFI.z, yon: 0, en: 17, der: 23 }, { x: 113, z: -511, yon: 0, en: 14, der: 18 }, { x: HAVUZ[0], z: HAVUZ[1], yon: 0, en: 5.5, der: 5.5 },
  { x: CIZRE[0], z: CIZRE[1], yon: Math.atan2(0.9, 0.43), en: 8, der: 2.5 }, { x: 213.3, z: -292.6, yon: Math.atan2(0.933, 0.36), en: 3.4, der: 17 },
];

/** Bırca Belek'in sarı sekizgen çardakları: her sırada ilk boş aday kullanılır. */
const CARDAKLAR: readonly (readonly [number, number])[][] = [
  [[251, -216], [250, -212], [250, -207]], [[257, -196], [253, -194], [246, -190]], [[264, -94], [267, -94], [261, -94], [264, -91], [264, -97]],
  [[286, -91], [289, -91], [283, -91], [286, -88], [292, -91], [280, -91]], [[289, -82], [292, -82], [286, -82], [289, -79]], [[282, -104], [285, -104], [279, -104], [282, -101]],
  [[278, -71], [281, -71], [275, -71], [278, -68]], [[293, -65], [296, -65], [290, -65], [293, -62]], [[310, -61], [313, -61], [307, -61], [310, -55], [316, -61]],
  [[304, -75], [307, -75], [301, -75], [304, -72]], [[320, -51], [323, -51], [317, -51], [320, -48]], [[305, -47], [308, -47], [302, -47], [305, -44]],
];

type Koy = (tur: EsyaTuru, x: number, z: number, yon?: number, boy?: number, ek?: Partial<Esya>) => void;
/** Yoldan, park sınırından, yapılardan ve öteki eşyalardan uzak mı? */
type Bos = (x: number, z: number, pay: number, ara: number, kiyi?: number) => boolean;

/** Yolun s metresinde nehre bakan yan. */
const nehirYani = (h: Hat, s: number): 1 | -1 => (kiyiUzakligi(...h.yan(s, 4)).d < kiyiUzakligi(...h.yan(s, -4)).d ? 1 : -1);
const yolBulun = (bas: N2) => PATIKALAR.find((p) => uzak2(p.hat.n[0], bas) < 1.5)!;

/** Yolun bir yanına, uç uca parçalarla dizilen korkuluk ya da çit. */
function diz(h: Hat, s0: number, s1: number, off: (s: number) => number, boy: number, ekle: (x: number, z: number, yon: number, en: number) => void): void {
  const n = Math.max(1, Math.round((s1 - s0) / boy)), P = (i: number): N2 => { const s = s0 + ((s1 - s0) * i) / n; return h.yan(s, off(s)); };
  for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1); ekle((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, boyunca(b[0] - a[0], b[1] - a[1]), uzak2(a, b)); }
}

export function eskiParklariDose(koy: Koy, bos: Bos, r: () => number): void {
  const yaz = (tur: EsyaTuru, p: N2, yon = 0, ek: Partial<Esya> = {}, boy = 1) => koy(tur, p[0], p[1], yon, boy, ek);

  // — Dicle Fırat: sahalar, projektörler, palmiyeler, nehre bakan basamaklar ve cadde kapısı
  koy('basketSahasi', BASKET.x, BASKET.z);
  koy('voleybolSahasi', VOLEYBOL.x, VOLEYBOL.z);
  koy('haliSaha', SAHA.x, SAHA.z, -0.158, 1, { en: 18, der: 30 });
  koy('basamak', AMFI.x, AMFI.z, -Math.PI / 2);
  for (const q of [G(276, -741), G(256, -692), G(251, -641), G(241, -610)]) yaz('projektor', q, Math.PI / 2);
  for (const q of [G(315, -753), G(312, -730), G(303, -697)]) yaz('palmiye', q, r() * 6.28, {}, 6 + r());

  // — Deniz Caddesi'nin park kenarındaki şeridi: duvarla harita sınırı arası
  koy('kaplama', 84, -668, 0, 1, { alan: DENIZ_SERIDI, mal: 'asfalt', renk: 0xffffff });

  // — Mem û Zîn: caddedeki iki kapı, taş döşeli otopark, kıyı korkuluğu ve yolu kesen açık renk şeritler
  koy('kaplama', 113, -511, 0, 2, { alan: OTOPARK, mal: 'parke', renk: 0xd8d0c2 });
  for (let z = -516.5; z < -504; z += 2.8) yaz('parkCizgisi', [114.5, z], Math.PI / 2);
  for (const z of [-517, -505]) yaz('parkLamba', [108, z]);
  const mem = yolBulun([117.4, -532.4]);
  if (mem) {
    const h = mem.hat;
    for (let s = 4; s < h.boy - 3; s += 5.5) { const n = h.nokta(s); koy('tasSerit', n.x, n.z, boyunca(-n.yz, n.yx), 1, { en: mem.en }); }
  }
  for (const q of [G(253, -464), G(260, -407), G(237, -388)]) yaz('projektor', q, Math.PI / 2);

  // — Bırca Belek: caddeden dört kemerli giriş ve sarı çardaklar
  for (const sira of CARDAKLAR) {
    const q = sira.map(([x, z]) => G(x, z)).find(([x, z]) => bos(x, z, 2.7, 4.6, 4));
    if (q) yaz('sekizCardak', q, Math.atan2(-1, -0.3), { renk: 0xc9892f });
  }

  // — Sur Dibi: ahşap kemerli kapı ve kemer kapaklı taş çöp hazneleri
  for (const q of [G(475.7, 248.8), G(496.6, 227.6)]) yaz('hazne', q, 0.75);

  // — Havuzbaşı: üç katlı havuz ve dağınık ağaçlar
  yaz('havuzKademe', HAVUZ);
  for (const q of [G(514, 307), G(519, 319), G(530, 308)]) yaz('agac', q, r() * 6.28, {}, 4.6 + r());

  // — Atatürk Parkı köşesi: demir kemerli giriş, piknik çardakları ve kızıl koşu şeridi
  for (const [x, z] of [[355, -26], [371, -2], [378, 22]]) if (bos(x, z, 2.4, 3.4, 4)) koy('golgelik', x, z, 0.92, 2);
  const kosu = new Hat([[358.6, -6], [366.4, 8], [368.5, 24]]);
  diz(kosu, 0, kosu.boy, () => 0, 3, (x, z, yon, en) => koy('tasSerit', x, z, yon, 1, { en: en + 0.05, der: 1.15, renk: 0x975447 }));

  // — Bırca Belek kalesinin önü: kırmızı CİZRE harfleri ve çiçekli tünel
  yaz('cizreYazi', CIZRE, Math.atan2(0.9, 0.43));
  koy('cicekTuneli', 213.3, -292.6, Math.atan2(0.933, 0.36), 1, { en: 15 });

  // — Banehane: Konak girişi ve rıhtımın ahşap gölgelikleri
  const rihtim = yolBulun([242, -474.5]);
  if (rihtim) for (const s of [188, 214, 240, 266]) {
    const h = rihtim.hat, kara = -nehirYani(h, s), [x, z] = h.yan(s, kara * (rihtim.en / 2 + 3.4)), n = h.nokta(s);
    if (s > h.boy - 4 || !bos(x, z, 2.2, 3.5, 4)) continue;
    const yon = boyunca(n.yx, n.yz), ters = Math.sin(yon) * (n.x - x) + Math.cos(yon) * (n.z - z) > 0 ? Math.PI : 0;
    koy('golgelik', x, z, yon + ters, 1);
    const c = h.yan(s + 3.6, kara * (rihtim.en / 2 + 1.4));
    yaz('ahsapCop', c);
  }

  // — Cudi Parkı: nehir yanında çapraz ahşap korkuluk, içeride ağaç sırası ve kapı
  const cudi = yolBulun([427.5, 76]);
  if (cudi) {
    const h = cudi.hat, yan = (s: number) => nehirYani(h, s) * (cudi.en / 2 + 1.6);
    diz(h, 30, h.boy - 2, yan, 2.4, (x, z, yon) => { if (kiyiUzakligi(x, z).d > 1.5) koy('caprazCit', x, z, yon); });
    for (let s = 24; s < h.boy - 6; s += 9) {
      const [x, z] = h.yan(s, -nehirYani(h, s) * (cudi.en / 2 + 3));
      if (bos(x, z, 1, 3, 4)) koy(r() < 0.4 ? 'selvi' : 'agac', x, z, r() * 6.28, 4.6 + r() * 1.8);
    }
  }
  serp(koy, bos, r, CUDI_PARK, 60, ['agac', 'selvi', 'cali'], 330);
  serp(koy, bos, r, DICLE_PARK, 70, ['agac', 'agac', 'selvi', 'palmiye', 'cali'], 520, 160);

  dikeyBahce(koy, r);
  kiyiDolgusu(koy, r);
}

/** Park çokgeninin içine ağaç ve ot serper. xEn: kıyıdaki taşlık boş kalsın diye doğu sınırı. */
function serp(koy: Koy, bos: Bos, r: () => number, alan: readonly N2[], adet: number, turler: readonly EsyaTuru[], ot: number, xEn = Infinity): void {
  const xs = alan.map((p) => p[0]), zs = alan.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.min(xEn, Math.max(...xs)), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (let i = 0, n = 0; i < adet * 25 && n < adet; i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), tur = turler[Math.floor(r() * turler.length)];
    if (!bos(x, z, 1.6, 6)) continue;
    koy(tur, x, z, r() * 6.28, tur === 'selvi' ? 6 + r() * 3 : tur === 'cali' ? 0.8 + r() * 0.5 : 4.4 + r() * 2);
    n++;
  }
  for (let i = 0, n = 0; i < ot * 20 && n < ot; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (bos(x, z, 0.5, 1.7)) { koy(r() > 0.85 ? 'cicek' : 'cimen', x, z, r() * 6.28, 0.7 + r() * 0.6); n++; } }
}

/** Köprünün doğu başından inen taş merdiven, gezinti yolunun kara yanında bitki duvarı ve lambalar. */
function dikeyBahce(koy: Koy, r: () => number): void {
  const yol = yolBulun([224.2, -497]);
  if (!yol) return;
  const h = yol.hat, kara = (s: number): 1 | -1 => (h.yan(s, 1)[0] > h.nokta(s).x ? 1 : -1);
  diz(h, 3, Math.min(h.boy - 2, 84), (s) => kara(s) * (yol.en / 2 + 0.9), 3.2, (x, z, yon, en) => {
    const duz = [Math.sin(yon), Math.cos(yon)], nehre = duz[0] < 0 ? 0 : Math.PI;
    koy('dikeyDuvar', x, z, yon + nehre, 1, { en: en + 0.04, der: Math.max(1.8, 2.3 - duzY(x, z)) });
  });
  for (let s = 9; s < h.boy - 4; s += 14) { const [x, z] = h.yan(s, -kara(s) * (yol.en / 2 + 0.5)); koy('inceLamba', x, z); }
  for (let s = 8; s < 90; s += 11) { const [x, z] = h.yan(s, kara(s) * (yol.en / 2 + 6 + r() * 4)); if (!YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + 1.5))) koy(r() < 0.5 ? 'selvi' : 'agac', x, z, r() * 6.28, 4.5 + r() * 1.5); }
  const dugum: N2[] = [[239, -489], [238.6, -494.5], [227, -495], [224.4, -498.5]], pay = [0, 0.3, 0.85, 1], son = duzY(...dugum[3]);
  for (let i = 0; i < 3; i++) koy('tasMerdiven', dugum[i][0], dugum[i][1], 0, son * pay[i], { uc: dugum[i + 1], der: son * pay[i + 1] });
}

/** Park kıyılarında iri kaya dolgu ve sazlık. Köprü başlarında, iskelede, kalede ve yolların üstünde yoktur. */
function kiyiDolgusu(koy: Koy, r: () => number): void {
  const uygun = (x: number, z: number) => !kalede(x, z) && !simgede(x, z) && !kuzeyKoprude(x, z) && Math.abs(z + 486) > 12 && !KOPRU.hat.yakin(x, z, 15)
    && Math.hypot(x - 276, z + 246) > 22 && !YOLLAR.some((y) => y.hat.yakin(x, z, y.yari + y.kaldirim + 1)) && !PATIKALAR.some((p) => p.hat.yakin(x, z, p.en / 2 + 1.2)) && duzY(x, z) < 0.05;
  const parcalar: [readonly N2[], number, number][] = [[SOL_KIYI, -830, -500], [SOL_KIYI, -462, -300], [SOL_KIYI, -200, 298], [SAG_KIYI, -600, -500], [SAG_KIYI, -470, -160]];
  for (const [kiyi, z0, z1] of parcalar) {
    const h = new Hat(kiyi.filter((p) => p[1] > z0 && p[1] < z1));
    for (let s = 1, i = 0; s < h.boy - 1; s += 3.3, i++) {
      const n = h.nokta(s), ic = (a: number): N2 => h.yan(s, a), kara = kiyiUzakligi(...ic(5)).d > kiyiUzakligi(...ic(-5)).d ? 1 : -1;
      const [x, z] = ic(kara * 1.4);
      if (uygun(x, z) && duzY(x, z) > SU_Y - 0.6) koy('kayaDolgu', x, z, boyunca(n.yx, n.yz), 0.85 + r() * 0.4);
      // Sazlık kümeleri aralıklıdır.
      const [sx, sz] = ic(-kara * 1.3);
      if (i % 9 < 5 && uygun(sx, sz)) koy('sazlik', sx, sz, 0, 0.8 + r() * 0.35);
    }
  }
}
