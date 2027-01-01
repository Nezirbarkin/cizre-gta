import veri from '../veri/harita.json';
import parklar from '../veri/parklar.json';
import { yumusakAdim } from '../cekirdek/matematik';
import { Hat, icinde, SatirliCizgi, yuvarlat, type N2 } from './geo2';
import { kaldirma } from './yukseklik';

const ters = <T>(l: readonly T[]): T[] => [...l].reverse();

export type YolYuzeyi = 'asfalt' | 'parke' | 'carsi' | 'toprak';
export type YolAdi = 'cevreCadde' | 'kemerSokak' | 'araCadde' | 'bahceSokak' | 'buyukCarsi' | 'ortuluCarsi' | 'eskiMahalle' | 'toprakYol'
  | 'bulvar' | 'kuzeyCadde' | 'kuzeyYolu' | 'sehirDisi' | 'dagYolu' | 'yeniCadde' | 'hayyamSokak' | 'surYolu' | 'medreseYolu' | 'uluCamiYolu' | 'guneyYolu' | 'sanayiCadde' | 'sanayiSokak' | 'kapiSokak' | 'banehaneYolu' | 'tarlaYolu' | 'tepeYolu'
  | 'sahilSokak' | 'dereCadde' | 'imamHatipCadde' | 'parkCadde' | 'denizliSokak' | 'nehirCadde' | 'bulvarParkSokak' | 'beyazitSokak' | 'surSokak' | 'kanalSokak';
export interface Yol {
  ad: YolAdi; yuzey: YolYuzeyi; hat: Hat;
  /** Taşıt yolunun yarı genişliği */ yari: number; kaldirim: number; /** Araç girebilir mi? */ arac: boolean;
  /** Kesişen yollarda hangisinin üstte çizileceği; küçük olan üsttedir. */ kat: number;
  /** Bölünmüş yolda ağaçlı orta refüjün yarı genişliği; yoksa 0 */ refuj: number;
  /** Şehir içinde olmayan, kenarı açık yol */ kirsal: boolean;
}

interface YolEki { arac?: boolean; tur?: number; kat?: number; refuj?: number; kirsal?: boolean }
const yol = (ad: YolAdi, yuzey: YolYuzeyi, yari: number, kaldirim: number, noktalar: readonly N2[], { arac = true, tur = 2, kat = 0, refuj = 0, kirsal = false }: YolEki = {}): Yol =>
  ({ ad, yuzey, yari, kaldirim, arac, kat, refuj, kirsal, hat: new Hat(yuvarlat(noktalar, tur)) });
const v = veri.yollar as unknown as Record<string, N2[]>, w = veri.yeniYollar as unknown as Record<string, N2[]>;

/** Eski mahalledeki kurgu sokak; oyun burada başlar. */
export const ESKI_MAHALLE: readonly N2[] = [[0, 52], [0, 8], [-7, -22], [-4, -60]];
export const ESKI_YARI = 2.9;

/**
 * Ana cadde, güney ve sahil caddeleri birleşip kapalı bir tur oluşturur; ek yeri düz bir yerdedir ki köşede kırık kalmasın.
 * İlk ve son nokta aynıdır.
 */
const ekYeri = v.carsiCadde.findIndex((p) => p[0] > 20), carsiTers = [...v.carsiCadde].reverse();
const CEVRE: N2[] = [...v.carsiCadde.slice(0, ekYeri + 1).reverse(), ...v.anaCadde.slice(1), ...v.guneyCadde.slice(1), ...carsiTers.slice(1, carsiTers.length - ekYeri)];

/** Oyunun ilk şehir merkezi: çarşı, merkez ve eski mahalle. Yollar OpenStreetMap'ten 0,6 ölçekle alınır; genişlikler araç sürülebilsin diye gerçeğe yakın tutulur. */
export const MERKEZ_YOLLARI: readonly Yol[] = [
  yol('cevreCadde', 'asfalt', 4.7, 2.2, CEVRE),
  yol('kemerSokak', 'asfalt', 3.5, 1.8, v.kemerSokak, { kat: 1 }),
  yol('araCadde', 'asfalt', 4, 1.9, v.araCadde, { kat: 2 }),
  yol('bahceSokak', 'parke', 3.2, 1.4, v.bahceSokak, { kat: 3 }),
  yol('buyukCarsi', 'carsi', 5.4, 0, v.buyukCarsi, { arac: false, kat: 4 }),
  yol('ortuluCarsi', 'carsi', 2.7, 0, v.ortuluCarsi, { arac: false, kat: 5 }),
  yol('eskiMahalle', 'parke', ESKI_YARI, 0, ESKI_MAHALLE, { tur: 0, kat: 6 }),
  yol('toprakYol', 'toprak', 2.2, 0, [[-4, -60], [-4.2, -84], [-4.6, -108], [-5.2, -126]], { tur: 1, kat: 7 }),
];

/** Bulvarın kuzey ucundaki kavşak ve köprü yolunun şehirden çıktığı yer. */
const KUZEY_KAVSAK: N2 = [-232, -480], SEHIR_CIKISI: N2 = [100, -488.5];
const kuzey = w.kuzeyYolu, disari = kuzey.findIndex((p) => p[0] > 100);
/** Kurgu: sanayi gerçekte şehrin çok daha güneyindedir, oyunda bulvarın ucuna getirildi. */
const SANAYI: N2[] = [[-43.5, 534], [-20, 568], [20, 590], [66, 577], [70, 540], [58, 490], [38.4, 435]];
/** Kurgu: Cudi manzaralı virajlı yol. Üçüncü sayı yolun yüksekliğidir. */
const DAG: readonly (readonly [number, number, number])[] = [
  [758.5, -435, 0], [800, -428, 0], [838, -436, 0.4], [862, -462, 2], [858, -496, 5], [828, -516, 8.5], [796, -530, 12], [790, -560, 15], [815, -584, 18], [850, -596, 21.5], [872, -622, 25], [864, -656, 28.5],
  [830, -672, 32], [790, -672, 35.5], [752, -682, 39], [728, -712, 42], [700, -742, 43.5], [660, -748, 41.5], [640, -716, 38], [622, -684, 34.5], [588, -676, 31], [556, -694, 27.5], [530, -722, 24], [494, -734, 21], [456, -722, 17.5],
  [428, -694, 14], [410, -650, 10.5], [396, -612, 8], [384, -575, 5.5], [373, -545, 3.5], [365, -519, 1.6], [360, -497, 0.4], [357, -471.3, 0],
];
/** Tarlalardan dağ yoluna çıkan dik toprak yol (kurgu). */
const TEPE: readonly (readonly [number, number, number])[] = [[560, -461.6, 0], [566, -490, 2], [572, -520, 6.5], [600, -570, 14.5], [612, -630, 25], [622, -684, 34.5]];
const duz = (l: readonly (readonly [number, number, number])[]): N2[] => l.map(([x, z]) => [x, z]);

/**
 * Bütün yollar. Merkezdekilerin yanına bulvar, yeni mahalle, surların çevresi, sanayi ve şehir dışı eklenir.
 * Medrese ve Ulu Cami'nin önünde yol, yapıya değmesin diye birkaç metre kaydırıldı.
 */
export const YOLLAR: readonly Yol[] = [
  ...MERKEZ_YOLLARI,
  yol('bulvar', 'asfalt', 8.4, 2.4, [KUZEY_KAVSAK, ...w.bulvar], { refuj: 1.4 }),
  yol('kuzeyCadde', 'asfalt', 4.2, 2, [...w.kuzeyCadde, KUZEY_KAVSAK], { kat: 2 }),
  yol('kuzeyYolu', 'asfalt', 4.7, 2, [KUZEY_KAVSAK, ...kuzey.slice(0, disari), SEHIR_CIKISI], { kat: 1 }),
  yol('sehirDisi', 'asfalt', 4.5, 0, [SEHIR_CIKISI, ...kuzey.slice(disari)], { kat: 1, kirsal: true }),
  yol('dagYolu', 'asfalt', 3.7, 0, duz(DAG), { kat: 2, kirsal: true }),
  yol('yeniCadde', 'asfalt', 4.2, 2, [[-266.9, -80.5], ...w.yeniCadde.slice(1), [-244.7, 11.5]], { kat: 1 }),
  yol('hayyamSokak', 'parke', 3.4, 1.8, [[-334.4, -115.9], ...w.parkSokak], { kat: 2 }),
  yol('surYolu', 'asfalt', 3.7, 1.6, [[-234.8, 52], ...w.surYolu.slice(1)], { kat: 1 }),
  yol('medreseYolu', 'parke', 3.2, 1.4, [[-114.8, 70.7], [-106, 54], [-97, 46], [-86, 41], [-75, 27], [-66, 14.5], [-54, 23], ...w.medreseYolu.slice(7)], { kat: 2 }),
  yol('uluCamiYolu', 'asfalt', 3.5, 1.6, [...w.uluCamiYolu.slice(0, 7), [102, 214], [94.8, 239], [78.6, 268], [56.5, 287.3]], { kat: 3 }),
  yol('guneyYolu', 'asfalt', 3.9, 1.8, [[-195.9, 210.3], ...w.guneyYolu.slice(1), [-128, 421.4]], { kat: 2 }),
  yol('sanayiCadde', 'parke', 5, 1.8, SANAYI, { kat: 1 }),
  yol('sanayiSokak', 'parke', 4.4, 1.6, [[-88.9, 476.8], [-40, 474], [10, 477], [54.4, 478.3]], { kat: 3 }),
  yol('kapiSokak', 'parke', ESKI_YARI, 0, [[0, 51.5], [0, 73.1]], { tur: 0, kat: 4 }),
  // Banehane'nin içinden geçen gerçek park yolu
  yol('banehaneYolu', 'parke', 3.2, 0, [[292, -476.9], [297.3, -466.6], [303.3, -457.7], [309.4, -451.4], [341.1, -434.2], [367.5, -418], [378, -406.5], [388.1, -390.4], [400, -384.5], [422.8, -375.2], [477.1, -360.6], [491, -356.1], [517.2, -343.9], [544, -342.8], [577.6, -338], [656.9, -318.2], [685.9, -306.6], [792.5, -225.1], [805.6, -217.4], [882, -204]], { kat: 3, kirsal: true }),
  yol('tarlaYolu', 'toprak', 2.7, 0, [[440, -469.7], [446, -440], [470, -418], [540, -396], [620, -380], [700, -385], [735, -405], [745, -438.3]], { kat: 5, kirsal: true }),
  yol('tepeYolu', 'toprak', 2.6, 0, duz(TEPE), { kat: 6, kirsal: true }),
  // Parkların çevresindeki gerçek sokaklar
  yol('sahilSokak', 'parke', 3.2, 1.4, [[149, -330.6], [136, -334.2], [122.2, -338.7], [98.2, -350.9], [83.8, -362], [77.7, -370.6], [73.5, -385.1], [73.1, -399.6], [75, -411.3], [79.4, -427.7], [85.9, -439.4], [97, -453], [99.5, -466], [92, -476], [80, -481.5], [72, -490.4]], { kat: 4 }),
  yol('dereCadde', 'asfalt', 3.7, 1.6, [[-175.4, 30.2], [-172.6, 27.1], [-142.4, 3.7], [-121.9, -14.2], [-99.4, -40.3], [-81.1, -57.5], [-53.2, -87], [-38.1, -101.7], [-25.3, -115.8], [-9, -135]], { kat: 2 }),
  yol('imamHatipCadde', 'asfalt', 4.2, 2, [[271.4, -28], [273.3, -3.2], [274.2, 95.5], [275.6, 165.1], [279.2, 202.4]], { kat: 1 }),
  yol('parkCadde', 'asfalt', 4.2, 2, [[258, -4], [273.3, -3.2], [343.8, -3], [349.5, 0], [352.5, 8], [355.5, 55], [356.9, 108.7], [357.2, 135.4], [361.4, 158.6], [365.3, 178.3]], { kat: 2 }),
  yol('denizliSokak', 'parke', 3.2, 1.4, [[356.9, 108.7], [376.2, 101.8], [428, 81]], { kat: 3 }),
  yol('nehirCadde', 'asfalt', 3.9, 1.8, [[365.3, 178.3], [332.9, 187.2], [295.8, 197.7], [279.2, 202.4], [258.2, 209], [244, 212.2], [237.2, 214.4], [223.2, 206.5], [212.4, 201.1], [196.2, 195.1], [184.9, 192], [168, 195], [153.3, 198.2], [147.3, 188.1], [129.1, 178.7], [112.4, 168.8]], { kat: 4 }),
  yol('bulvarParkSokak', 'parke', 3.4, 1.6, [[-221.4, 105], [-266.4, 115], [-272, 119], [-273, 123], [-272, 131.6], [-263, 170.3], [-244.2, 173.1], [-210.3, 148.4]], { kat: 1 }),
  yol('beyazitSokak', 'parke', 3.4, 1.6, [[-302, 5.5], [-299.3, 16.1], [-302.5, 40.7], [-304.9, 58.7], [-310.9, 102.7], [-318.5, 163.7], [-263, 170.3]], { kat: 2 }),
  yol('surSokak', 'parke', 3.6, 1.8, [[-120.3, 432.6], [-132.1, 437.1], [-149.4, 446], [-173.4, 461], [-197.9, 476], [-233, 494.3], [-253.5, 505.2], [-289.9, 517.5], [-304.8, 530.5], [-322.6, 538.6], [-342.8, 554.6], [-364.6, 541.5], [-387.3, 522], [-425.6, 489.1], [-440, 473], [-414.1, 435], [-401.2, 445.9], [-394.9, 450.8], [-368, 464.8], [-358.2, 470.5], [-342.8, 482.5], [-335, 481.6], [-292, 465]], { kat: 1 }),
  yol('kanalSokak', 'parke', 3.4, 1.6, [[-289.9, 517.5], [-290.2, 510.4], [-291.3, 486.5], [-292.2, 464.7], [-289.7, 454.7], [-271.4, 448.6], [-256, 440.2], [-231.6, 426.3], [-204.9, 411.2], [-180.2, 401.2], [-154.2, 389.7], [-147.4, 386.4]], { kat: 2 }),
];
/** Yolların geniş açıyla birleştiği, ortası tümüyle asfalt olan kavşaklar. */
export const KAVSAKLAR: readonly { x: number; z: number; r: number; parke?: boolean }[] = [{ x: KUZEY_KAVSAK[0], z: KUZEY_KAVSAK[1], r: 11.5 }, { x: SANAYI[0][0], z: SANAYI[0][1], r: 8.6 }, { x: 267, z: -9, r: 7.5 }, { x: 149, z: -330.6, r: 3.3, parke: true }, { x: 882, z: -204, r: 7, parke: true }];
export const yolBul = (ad: YolAdi): Yol => YOLLAR.find((y) => y.ad === ad)!;

/** Çarşı sokaklarının birleştiği küçük meydan. */
export const MEYDAN = { x: -19.5, z: -223.5, r: 12.5 };

/** Nehir boyu gezi yolu, köprü başındaki rampanın kara tarafından dolaşır. */
const NEHIR_BOYU: N2[] = [[273, -194], [282, -176], [294, -160], [301.5, -147], [300.5, -134], [296.5, -122], [299.5, -113.5], [308, -108], [318, -109], [330.5, -103.6], [377.6, -18.2], [421.6, 61.5], [427.5, 76]];
/** Haritada kopuk duran park yollarını birbirine bağlayan kısa ekler. */
const EK_PATIKALAR: N2[][] = [[[167.5, -213.4], [150, -192.5]], [[190.9, -256.1], [198, -251], [210, -251.5], [217.5, -260], [218.5, -276], [212, -289], [201.5, -299.3]], [[127.4, -243], [112, -233]], [[218.4, -271], [213, -271]], [[141.7, -354.2], [150, -350], [157.1, -334]], [[98.3, -513.5], [99.5, -503], [100, -494]]];
/** Banehane: köprüden inen nehir yolu ile rıhtım; ızgara yolların köprü başına bağlanan uçları oyun için biraz kaydırıldı. */
const BANEHANE_ANA: N2[] = [[416, -260], [436, -248], [455, -238], [469, -231], [476, -217], [478, -202], [486, -188], [500, -181], [510, -179.6], [523.2, -175.5], [553.3, -170.1], [622.6, -168.7], [659, -166.4], [722.5, -161.7], [777, -162.8], [859.5, -168.6], [893.6, -171.6], [896, -186], [884, -198]];
const RIHTIM: N2[] = [[242, -474.5], [262, -449], [283, -424], [307, -393], [340, -353], [365, -324], [392, -290], [416, -260]];
const BANEHANE_EK: N2[][] = [[[476, -217], [483.3, -248.6], [493.6, -277], [511.2, -326.6], [517.2, -343.9]], [[436, -248], [449, -262.4], [483.3, -248.6], [529.2, -232.5]], [[543.9, -271.7], [497.9, -289.3], [462.5, -301.8], [371, -334.5], [343, -349]]];
/** Parktaki yaya yolu. tur: 'ana' geniş beton gezi yolu, 'tas' gri taş rıhtım, 'arnavut' beyaz desenli küp taş, 'beton' ince yol. */
export interface Patika { hat: Hat; en: number; dogu: boolean; tur: 'ana' | 'tas' | 'arnavut' | 'beton'; /** Kesişenlerde üst üste gelmeyi önleyen çizim sırası */ kat: number }
/** Oyunda eşyalar gerçek boyda, uzaklıklar 0,6 ölçektedir: iki yol arasındaki çardaklar ve oyun alanları sığsın diye birkaç metre açılan yollar. */
const park: Record<string, N2[]> = {
  ...(parklar.yol as unknown as Record<string, N2[]>),
  1096771930: [[390.9, 82.2], [413.8, 70.4], [368, -12.5], [330, -83.5], [322.5, -99.6], [310.6, -95.5], [271.1, -95.3]],
  1096771926: [[305.9, -74.7], [355.9, -4.6], [363.6, 9.2], [364.4, 13], [368.5, 38.7], [370.5, 41.8], [404.1, 75.3]],
  1096771924: [[368.5, 38.7], [389.5, 25.6]],
  1096771941: [[229, -185.2], [245, -168]],
  1096771942: [[234.9, -196.9], [239.7, -194.6], [255.4, -177.6]],
};
const osm = (...no: number[]): N2[][] => no.map((n) => park[n]);
export const PATIKALAR: readonly Patika[] = (() => {
  const l: Patika[] = [], ekle = (yollar: N2[][], tur: Patika['tur'], en: number, dogu = false) => { for (const n of yollar) { const hat = new Hat(yuvarlat(n, 2)); if (hat.boy > 5) l.push({ hat, en, dogu, tur, kat: 0 }); } };
  // Kale çevresindeki gezi yolu ve nehir boyu; ilk ikisinin sırası değişmez.
  ekle(osm(1096192775), 'arnavut', 3.2);
  ekle([NEHIR_BOYU], 'ana', 4.2);
  ekle(osm(1096771932, 1096771936, 1096771937, 1096771938, 1096771941, 1096771942, 1096771943, 1096771944, 1096771945, 1096192768, 1096192769, 1096192770, 1096192771, 1096192772, 1096192773, 1096192774, 1096192776), 'arnavut', 2.2);
  // Kalenin kuzeyindeki park: çevre yolu ve ara yollar
  ekle(osm(1096192780), 'ana', 3.6);
  ekle(osm(1096192781, 1096192782, 1096192783, 1096192784), 'beton', 2.2);
  // Köprünün kuzeyindeki sahil
  ekle(osm(1096197457), 'ana', 3.4);
  ekle(osm(1096197436, 1096197437, 1096197438, 1096197445, 1096197454, 1096197455, 1096197456), 'beton', 2.2);
  // Bırca Belek Parkı
  ekle(osm(1096771930, 1096771926, 1096771929), 'beton', 3);
  ekle(osm(1096771924, 1096771925, 1096771927, 1096771928, 1096794520), 'beton', 2.4);
  ekle(EK_PATIKALAR, 'arnavut', 2.2);
  // Banehane
  ekle([BANEHANE_ANA, RIHTIM], 'tas', 4.2, true);
  ekle([...BANEHANE_EK, ...osm(1490199570, 1490199572, 1490199579, 1490199584, 1490199585, 1490199595, 1490199596, 1490199597)], 'arnavut', 2.8, true);
  // Tarihi köprü kalıntısına inen kıyı yolu
  ekle([[[262, -478.2], [256, -505], [250, -540], [252, -572]]], 'beton', 2.4, true);
  // Dicle Fırat Parkı: güneydeki sahil parkından kuzeye uzanır (yolları OpenStreetMap'ten)
  ekle([[[135.1, -636], [140, -668], [140, -700], [137.5, -746], [139, -762], [135, -779], [125, -793], [121, -798], [117, -816]]], 'ana', 3.4);
  ekle([[[84, -766], [113, -767], [125, -770], [137, -773]]], 'beton', 2.4);
  // Cudi Parkı: stadyum yanından nehir boyunca güneye
  ekle([[[427.5, 76], [434, 74], [438, 78], [454, 117], [476, 165], [486, 185], [494, 195], [506, 205], [544, 235], [574, 256], [590, 270]]], 'ana', 2.8);
  // Dikey Bahçe'nin gezinti yolu: köprünün doğu başından kuzeye, duvarla su arasında
  ekle([[[224.2, -497], [224.4, -520], [225.9, -542], [228, -576], [229, -581], [235.2, -601]]], 'tas', 3.4, true);
  // Merdivenin altından geçip köprü kaldırımını gezinti yoluna bağlayan kısa yol
  ekle([[[239, -488.5], [238.6, -494.5], [227, -495], [224.3, -498.5]]], 'beton', 2.2, true);
  l.forEach((p, i) => {
    const dolu = new Set<number>();
    for (let j = 0; j < i; j++) { const o = l[j]; for (let s = 0; s <= p.hat.boy; s += 2) { const n = p.hat.nokta(s); if (o.hat.yakin(n.x, n.z, (o.en + p.en) / 2 + 1)) { dolu.add(o.kat); break; } } }
    while (dolu.has(p.kat)) p.kat++;
  });
  return l;
})();

const orneklenmis = (c: readonly N2[], adim: number): N2[] => {
  const h = new Hat(c), n = Math.round(h.boy / adim);
  const s = Array.from({ length: n + 1 }, (_, i) => { const p = h.nokta((i * h.boy) / n); return [p.x, p.z] as N2; });
  // Haritadaki pürüzlü kıyı çizgisini yumuşatır.
  for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) s[i] = [(s[i - 1][0] + 2 * s[i][0] + s[i + 1][0]) / 4, (s[i - 1][1] + 2 * s[i][1] + s[i + 1][1]) / 4];
  return s;
};
const solHam = (veri.solKiyi as unknown as N2[]).filter((p) => p[1] > -900), sagHam = [...(veri.sagKiyi as unknown as N2[])].reverse();
/** Cudi Parkı boyunca batı kıyısı (OpenStreetMap park sınırından). */
const CUDI_KIYI: N2[] = [[465, 120], [481, 153], [501, 183], [521, 202], [554, 228], [597, 256], [631, 306]];
/** Kıyı çizgileri kuzeyden güneye. Oynanan yerin dışında nehir uzatılır (kurgu). */
export const SOL_KIYI = orneklenmis([...solHam, ...CUDI_KIYI, [662, 362], [690, 440], [700, 900]], 8);
const sagGuney = orneklenmis([[330, -900], [318, -640], [262, -520], ...sagHam, [462, -150], [474, -100], [487, -40], [503, 20], [545, 105], [650, 260], [760, 430], [860, 900]], 8).filter((p) => p[1] > -424);
const sagKuzey: N2[] = [...[...(veri.sagKiyiKuzey as unknown as N2[])].reverse(), [250, -428]];
export const SAG_KIYI: readonly N2[] = [...orneklenmis(sagKuzey, 8).filter((p) => p[1] < -428), ...sagGuney];
const solS = new SatirliCizgi(SOL_KIYI), sagS = new SatirliCizgi(SAG_KIYI);

export const SU_Y = -2.15;
const YAMAC = 11, KIYI_Y = -2.05, DIP = 4.4;

const IC_KIYI = { d: 200, sol: true };
let sonX = NaN, sonZ = NaN, sonKiyi: Readonly<{ d: number; sol: boolean }> = IC_KIYI;
/** Kıyıya uzaklık: karada artı, suda eksi (en çok 40 m). 'sol' oynanan taraftır. */
export function kiyiUzakligi(x: number, z: number): Readonly<{ d: number; sol: boolean }> {
  if (x < 60) return IC_KIYI;
  // Zemin kurulurken aynı nokta art arda sorulur.
  if (x === sonX && z === sonZ) return sonKiyi;
  const solunda = solS.sagdaTek(x, z), sagS2 = sagS.sagdaTek(x, z), d = Math.min(solS.uzaklik(x, z), sagS.uzaklik(x, z));
  sonX = x; sonZ = z;
  return (sonKiyi = { d: !solunda && sagS2 ? -d : d, sol: solunda });
}

const solHat = new Hat(SOL_KIYI), sagHat = new Hat(SAG_KIYI);
/** Kıyının en yakın noktası; nehrin sesi oradan gelir. */
export function nehirYeri(x: number, z: number): { x: number; z: number; d: number } {
  if (x < 60) return { x: 200, z, d: 200 };
  const k = kiyiUzakligi(x, z);
  if (k.d <= 0) return { x, z, d: 0 };
  const a = solHat.enYakin(x, z), b = sagHat.enYakin(x, z), p = a.d < b.d ? solHat.nokta(a.s) : sagHat.nokta(b.s);
  return { x: p.x, z: p.z, d: Math.min(a.d, b.d) };
}

/** Cudi'ye bakan seyir terasının ortası. */
export const SEYIR = { x: 888.5, z: -624, r: 11 };
/** Kuzey köprüsünün kuzey yakasındaki tepelerin başladığı çizgi: şehir dışı yolu. */
const SEHIR_DISI: N2[] = [...kuzey.slice(disari), [2000, -430]];
export const yolZ = (x: number): number => { let i = 0; while (i + 2 < SEHIR_DISI.length && SEHIR_DISI[i + 1][0] < x) i++; const [a, b] = [SEHIR_DISI[i], SEHIR_DISI[i + 1]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };

/** Nehir vadisinin kesiti: karada 0, kıyıya doğru yamaç, nehir yatağı. Arazinin yükseltmesi (kaldirma) buna eklenir. */
function kesitY(x: number, z: number): number {
  if (x < 95) return 0;
  const { d } = kiyiUzakligi(x, z);
  return d >= YAMAC ? 0 : d >= 0 ? KIYI_Y * (1 - yumusakAdim(0, YAMAC, d)) : KIYI_Y - DIP * yumusakAdim(0, 20, -d);
}
/** Zeminin hesaplanan yüksekliği: Cizre'nin gerçek yükseltileri (yukseklik.ts) ve nehrin kesiti. */
export const hamZeminY = (x: number, z: number): number => kesitY(x, z) + kaldirma(x, z);

/** Zemin örgüsünün kare boyu (metre). Çizim, fizik ve eşya yerleşimi aynı örgüyü kullanır. */
export const ORGU = 5;
const kose = new Map<number, number>();
function kesitKose(i: number, j: number): number {
  const k = i * 4096 + j + 2048;
  let y = kose.get(k);
  if (y === undefined) kose.set(k, (y = kesitY(i * ORGU, j * ORGU)));
  return y;
}
export const koseY = (i: number, j: number): number => kesitKose(i, j) + kaldirma(i * ORGU, j * ORGU);
/**
 * Arazi düz olsaydı zeminin yüksekliği: şehirde 0, nehirde yatak. Harita parçaları bu düzlemde kurulur;
 * sonra Yigin her köşeyi arazinin yükseltmesi kadar kaldırır.
 */
export function duzY(x: number, z: number): number {
  if (x < 95) return 0;
  const a = x / ORGU, b = z / ORGU, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, h0 = kesitKose(i, j), h3 = kesitKose(i + 1, j + 1);
  if (u > v) { const h1 = kesitKose(i + 1, j); return h0 + u * (h1 - h0) + v * (h3 - h1); }
  const h2 = kesitKose(i, j + 1);
  return h0 + v * (h2 - h0) + u * (h3 - h2);
}
/** Zeminin çizilen ve basılan yüksekliği. */
export const zeminY = (x: number, z: number): number => duzY(x, z) + kaldirma(x, z);
/** Dicle'yi kuzeyde geçen araç köprüsü (Cizre Köprüsü): uçlarda yol yüksekliğinde, ortada kemerlerin sığması için hafif yüksek. */
export const KUZEY_KOPRU = (() => {
  const hat = yolBul('sehirDisi').hat, s0 = hat.enYakin(105, -488).s, s1 = hat.enYakin(233, -481.6).s, tumsek = 4;
  /** Güvertenin yolun s metresindeki yüksekliği; uçlarda eğim sıfırdan başlar. */
  const y = (s: number): number => (s <= s0 || s >= s1 ? 0 : tumsek * Math.sin((Math.PI * (s - s0)) / (s1 - s0)) ** 2);
  return { hat, s0, s1, yari: 4.5, dis: 6.6, y };
})();
const kopruKutu = [KUZEY_KOPRU.hat.nokta(KUZEY_KOPRU.s0).x, KUZEY_KOPRU.hat.nokta(KUZEY_KOPRU.s1).x];
export const kuzeyKoprude = (x: number, z: number): boolean => x > kopruKutu[0] && x < kopruKutu[1] && KUZEY_KOPRU.hat.yakin(x, z, KUZEY_KOPRU.dis);
/** Arazi düz olsaydı yol yüzeyinin yüksekliği: köprüde güverte, başka yerde zeminle aynı. */
export const duzYolY = (x: number, z: number): number => (x < 95 ? 0 : kuzeyKoprude(x, z) ? KUZEY_KOPRU.y(KUZEY_KOPRU.hat.enYakin(x, z).s) : duzY(x, z));
/** Yol yüzeyinin yüksekliği. */
export const yolY = (x: number, z: number): number => duzYolY(x, z) + kaldirma(x, z);
/** Suyun derinliği; karada eksi. */
export const suDerinligi = (x: number, z: number): number => (x < 95 ? -1 : SU_Y - zeminY(x, z));

/**
 * Asma köprü: iki uçta parktan taş sahanlığa çıkan rampa, arada kulelere asılı güverte. Yeri ve doğrultusu OpenStreetMap'ten.
 * Kulelerin yeri gerçek açıklıkların oranındadır (yan 54 m, orta 102 m, yan 54 m).
 */
export const KOPRU = (() => {
  const hat = new Hat([[303.5, -118.1], [467.1, -227.7]]), L = hat.boy, taban = 3.2, sol = [18, 29.5] as const, sag = [L - 28.5, L - 17] as const, asili = sag[0] - sol[1];
  const y = (s: number) => 0.06 + (s < sol[0] ? (taban * Math.max(0, s)) / sol[0] : s > sag[1] ? (taban * Math.max(0, L - s)) / (L - sag[1]) : taban + (s > sol[1] && s < sag[0] ? 1.1 * Math.sin((Math.PI * (s - sol[1])) / asili) : 0));
  // Kurulurken bölündüğü yerler: rampa, sahanlık, güverte, sahanlık, rampa
  const kesim = ([[0, 3], [sol[0], 2], [sol[1], Math.round(asili / 6)], [sag[0], 2], [sag[1], 3]] as const).flatMap(([a, n], i, l) => { const b = i + 1 < l.length ? l[i + 1][0] : L; return Array.from({ length: n }, (_, j) => a + ((b - a) * j) / n); }).concat(L);
  return { hat, yari: 2.2, rampaYari: 2.9, taban, sol, sag, y, kesim, kuleler: [sol[1] + asili * 0.258, sag[0] - asili * 0.258] };
})();

/** Küçük alanların içindeki birer nokta; kenarlar buraya doğru çekilir. */
const MERKEZLER: Record<AcikAlanAdi, N2> = { medresePark: [-106, -10], bulvarPark: [-286, 115], guneyPark: [-365, 505], kucukPark: [106, 153], otopark: [248, -75], haliSaha: [249, -26], stad: [316, 115] };
const hatNoktalari = (ad: YolAdi): readonly N2[] => yolBul(ad).hat.n;
const cevre = hatNoktalari('cevreCadde'), parkSon = cevre.findIndex((p) => p[0] > 271), parkBas = cevre.findIndex((p, i) => i > parkSon && p[0] < 88.5);
const alan = parklar.alan as unknown as Record<string, N2[]>;
const kiyiParcasi = (kiyi: readonly N2[], z0: number, z1: number): N2[] => kiyi.filter((p) => p[1] > z0 && p[1] < z1);
/** Dicle'nin batı kıyısındaki parklar: kalenin kuzeyindeki sahil, kale parkı ve Bırca Belek Parkı. Kara yanı caddelerle, doğusu nehirle biter. */
export const PARK: readonly N2[] = [...alan.sahilKenari, ...[...hatNoktalari('bahceSokak')].reverse(), ...cevre.slice(parkSon, parkBas).reverse(), ...alan.parkCaddesiKenari, ...ters(kiyiParcasi(SOL_KIYI, -462, 70))];
/** İlk kurulan mahallelerin arsaları bu sınıra göre dağıtıldı; ev yerleri değişmesin diye korunur. */
export const ESKI_PARK: readonly N2[] = [[142, -347], ...[...hatNoktalari('bahceSokak')].reverse(), ...cevre.slice(cevre.findIndex((p) => p[0] > 272), parkBas).reverse(), [273.3, 13], ...ters(kiyiParcasi(SOL_KIYI, -347, 13))];
/** Kuzey köprüsünün kuzeyindeki sahil parkı. */
export const KUZEY_SAHIL: readonly N2[] = [...alan.kuzeySahilKenari, ...ters(kiyiParcasi(SOL_KIYI, -640, -500))];
/** Karşı kıyıdaki Banehane Parkı. */
export const BANEHANE: readonly N2[] = [...kiyiParcasi(SAG_KIYI, -477, -158), ...ters(alan.banehaneKenari)];
/** Dicle Fırat Parkı: sahil parkının kuzeyi, batısı caddeye doğusu nehre dayanır. */
const DICLE_KENARI: N2[] = [[76.4, -640], [75, -665], [79, -717], [87, -766], [93, -806], [94, -832]];
export const DICLE_PARK: readonly N2[] = [...DICLE_KENARI, ...kiyiParcasi(SOL_KIYI, -836, -640)];
/** Cudi Parkı: stadyumun doğusundan başlayıp nehirle yamaç arasında güneye uzanan dar şerit. */
const CUDI_KENARI: N2[] = [[421, 71], [434, 86], [447, 118], [468, 168], [481, 191], [501, 212], [539, 247], [567, 271], [600, 298]];
export const CUDI_PARK: readonly N2[] = [...CUDI_KENARI, ...ters(kiyiParcasi(SOL_KIYI, 72, 300))];
/** Parkların kıra ve boş araziye bakan uzun kenarlarındaki tel örgü. */
export const TEL_ORGU: readonly N2[][] = [alan.banehaneKenari.slice(16)];
/** Park yolunun yanındaki spor sahalarını ayıran çitler; aralar açıktır. */
export const BANEHANE_CITI: readonly N2[][] = [[[311, -445.4], [325, -437.8]], [[330, -435.2], [362, -416.2]]];

/** Mahalle aralarındaki küçük parklar, otopark ve stadyum: buralara ev yapılmaz. Sınırları yolların kenarına çekilir. */
export type AcikAlanAdi = 'medresePark' | 'bulvarPark' | 'guneyPark' | 'kucukPark' | 'otopark' | 'haliSaha' | 'stad';
export interface AcikAlan { ad: AcikAlanAdi; alan: readonly N2[]; park: boolean; kutu: readonly [number, number, number, number] }
export const ACIK_ALANLAR: readonly AcikAlan[] = (['medresePark', 'bulvarPark', 'guneyPark', 'kucukPark', 'otopark', 'haliSaha', 'stad'] as const).map((ad) => {
  const h = new Hat([...alan[ad], alan[ad][0]]), n = Math.round(h.boy / 1.5), l: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = h.nokta((i * h.boy) / n), q: [number, number] = [p.x, p.z];
    // Yolun ve kaldırımın üstüne düşen kenar parkın içine doğru itilir.
    for (let k = 0; k < 60; k++) {
      const y = YOLLAR.find((o) => o.hat.yakin(q[0], q[1], o.yari + o.kaldirim + 0.12));
      if (!y) break;
      const m = y.hat.nokta(y.hat.enYakin(q[0], q[1]).s), g: N2 = MERKEZLER[ad], [dx, dz] = [q[0] - m.x, q[1] - m.z], d = Math.hypot(dx, dz) || 1, ic = dx * (g[0] - m.x) + dz * (g[1] - m.z) > 0 ? 1 : -1;
      q[0] += (dx / d) * ic * 0.25; q[1] += (dz / d) * ic * 0.25;
    }
    l.push(q);
  }
  return { ad, alan: l, park: ad.endsWith('Park'), kutu: [Math.min(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[0])), Math.max(...l.map((p) => p[1]))] as const };
});
/** Noktanın içinde olduğu küçük park, otopark ya da stadyum. */
export function acikAlanda(x: number, z: number): AcikAlan | null {
  for (const a of ACIK_ALANLAR) if (x > a.kutu[0] && z > a.kutu[1] && x < a.kutu[2] && z < a.kutu[3] && icinde(x, z, a.alan)) return a;
  return null;
}
export const acikAlanBul = (ad: AcikAlanAdi): AcikAlan => ACIK_ALANLAR.find((a) => a.ad === ad)!;
/** Çevrili parkların kapıları: çitte, duvarda ve ev sırasında boş bırakılan yerler. */
export const PARK_KAPILARI: readonly { x: number; z: number; r: number }[] = ([['guneyPark', -384, 461], ['guneyPark', -413, 492], ['stad', 281, 92], ['stad', 281, 148]] as const).map(([ad, x, z]) => { const a = acikAlanBul(ad).alan, h = new Hat([...a, a[0]]), p = h.nokta(h.enYakin(x, z).s); return { x: p.x, z: p.z, r: 3.4 }; });
export const kapida = (x: number, z: number, pay: number): boolean => PARK_KAPILARI.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + pay);
/** Batı kıyısındaki parklarda mı? */
export const batiPark = (x: number, z: number): boolean => (x > 72 && x < 446 && z > -641 && z < 110 && (z < -495 ? icinde(x, z, KUZEY_SAHIL) : icinde(x, z, PARK)))
  || (z < -639 && z > -834 && x > 72 && x < 225 && icinde(x, z, DICLE_PARK)) || (z > 68 && z < 302 && x > 420 && x < 632 && icinde(x, z, CUDI_PARK));
export const doguPark = (x: number, z: number): boolean => x > 225 && z < -150 && z > -480 && icinde(x, z, BANEHANE);
export const parkta = (x: number, z: number): boolean => batiPark(x, z) || doguPark(x, z) || !!acikAlanda(x, z)?.park;
/** Kalenin surları, avlusu ve hemen çevresi: ağaç, bank ve çit konmaz. */
export const KALE_ALANI: readonly N2[] = [[102, -240], [112, -236], [123, -238], [136, -262], [172, -261], [198, -257], [206, -251.5], [214, -259], [215.5, -282], [205, -291], [162, -305], [150, -307], [141, -310], [134, -296], [124, -284], [105, -250]];
export const kalede = (x: number, z: number): boolean => x > 100 && x < 218 && z < -234 && icinde(x, z, KALE_ALANI);

/** Eski mahallenin kuzeyindeki boş arazi. */
export const TARLA: readonly N2[] = [[-42, -62], [42, -62], [42, -96], [19.8, -109.1], [9.2, -117.2], [-3.2, -130.6], [-18.4, -151.1], [-42, -183]];

/** Dicle'nin doğusunda gezilebilen kırsal: tarlalar, köy evleri, dağ yolu. */
export const KIR: readonly N2[] = [[262, -645], [330, -705], [400, -790], [560, -800], [720, -800], [900, -730], [945, -640], [925, -480], [918, -330], [906, -205], ...ters(alan.banehaneKenari.slice(1, 16)), [230, -482], [214, -500], [214, -540], [222, -590]];

export const icindeKir = (x: number, z: number): boolean => x > 212 && z < -300 && icinde(x, z, KIR);

/** Görünmeyen sınır duvarlarının izlediği çizgiler: haritanın çevresi. */
export const SINIR_HATLARI: readonly N2[][] = [
  [...KIR.slice(0, 10), [906, -152], [727, -143], [556, -151], [497, -147], [502, -60], [508, 30], [566, 150], [640, 270], [606, 306], [565, 274], [537, 250], [499, 215], [479, 193], [466, 170], [445, 119], [432, 100], [396, 126], [392, 204], [290, 240], [200, 240], [200, 640], [-490, 640], [-490, -545], [60, -545], [93.5, -506], [90.5, -520], [79, -543], [74.5, -576], [72.5, -620], [71.5, -648], [72, -668], [76, -718], [84, -767], [90, -808], [91, -833], [262, -833], [262, -645]],
];
/** Oynanan alanın dikdörtgenleri: şehir ve Dicle ile doğusu. Zeminin ince örgüsü ve fizik bu alandadır. */
export const ALANLAR = { sehir: { x0: -520, x1: 95, z0: -860, z1: 650 }, guney: { x0: 95, x1: 215, z0: 250, z1: 650 }, dogu: { x0: 95, x1: 960, z0: -860, z1: 320 } } as const;

/** Simge yapıların çevresi: buralara ev, ağaç ve trafik konmaz; araçla girilmez. */
export type SimgeAdi = 'uluCami' | 'medrese' | 'nuh' | 'memuZin' | 'tarihiKopru';
/** Yerel eksenli yapı yeri: x yapının sağı, z arkası. */
export interface SimgeYeri { x: number; z: number; /** Yerel x ekseni */ cx: number; cz: number; alan: readonly N2[]; ad: SimgeAdi }
const simge = (ad: SimgeAdi, x: number, z: number, cx: number, cz: number, yerel: readonly N2[]): SimgeYeri => ({ ad, x, z, cx, cz, alan: yerel.map(([a, b]) => [x + cx * a - cz * b, z + cz * a + cx * b]) });
export const SIMGELER: readonly SimgeYeri[] = [
  simge('uluCami', 68, 243, 0.874, 0.486, [[-17, -22], [15.4, -22], [15.4, 18.5], [-17, 18.5]]),
  simge('medrese', -89.1, 6.3, 0.938, 0.346, [[-12.5, -16], [19, -16], [18, 0], [11.5, 16], [-12.5, 16]]),
  simge('nuh', -90, 78.2, 0.9, 0.43, [[-18, 2.5], [-15, -5.6], [-11, -9.5], [-6, -14.5], [12.5, -14], [12, 14], [-10.5, 14], [-18.5, 11.5]]),
  simge('memuZin', -164, 247, 1, 0, [[-15, -15], [14, -15], [14, 16], [-9, 16]]),
  simge('tarihiKopru', 240, -588, 1, 0, [[-22, -18], [16, -18], [16, 16], [-22, 16]]),
];
export const simgeBul = (ad: SimgeAdi): SimgeYeri => SIMGELER.find((s) => s.ad === ad)!;
/** Noktanın içinde olduğu simge yapı alanı. */
export function simgede(x: number, z: number): SimgeAdi | null {
  for (const s of SIMGELER) if (Math.abs(x - s.x) < 34 && Math.abs(z - s.z) < 34 && icinde(x, z, s.alan)) return s.ad;
  return null;
}

export type Bolge = 'mahalle' | 'tarla' | 'carsi' | 'merkez' | 'kiyi' | 'kale' | 'bircaPark' | 'banehane' | 'kopru' | 'bulvar' | 'yeniMahalle' | 'medresePark' | 'bulvarPark' | 'guneyPark' | 'kucukPark' | 'otopark' | 'haliSaha' | 'stad' | 'kuzeyMahalle' | 'surIci' | 'guneyMahalle' | 'sanayi' | 'kuzeyKopru' | 'kir' | 'dagYolu' | 'seyir' | SimgeAdi;
export function bolgeBul(x: number, z: number): Bolge {
  const s = simgede(x, z);
  if (s) return s;
  if (kuzeyKoprude(x, z)) return 'kuzeyKopru';
  if (doguPark(x, z)) return KOPRU.hat.yakin(x, z, 3.2) ? 'kopru' : 'banehane';
  if (x > 200 && z < -395 && !kiyiUzakligi(x, z).sol) return Math.hypot(x - SEYIR.x, z - SEYIR.z) < 24 ? 'seyir' : z < yolZ(x) - 55 ? 'dagYolu' : 'kir';
  const acik = acikAlanda(x, z);
  if (acik) return acik.ad;
  if (z > 446 && x > -128) return 'sanayi';
  if (x < -275) return 'yeniMahalle';
  if (bulvarHat.yakin(x, z, 24)) return 'bulvar';
  if (z > 196) return 'guneyMahalle';
  if (z > 56 || (x < -44 && z > -60)) return 'surIci';
  if (z < -350 && x < 120) return 'kuzeyMahalle';
  if (z > -61 && x < 44) return 'mahalle';
  if (icinde(x, z, TARLA)) return 'tarla';
  if (kalede(x, z)) return 'kale';
  if (x > 300 && KOPRU.hat.yakin(x, z, 3.2)) return 'kopru';
  if (x > 300 && !kiyiUzakligi(x, z).sol) return z < -150 ? 'banehane' : 'kir';
  if (z > -130 && batiPark(x, z)) return 'bircaPark';
  if (x > 70 && (parkta(x, z) || kiyiUzakligi(x, z).d < YAMAC)) return 'kiyi';
  return z < -160 && x < 62 ? 'carsi' : 'merkez';
}
const bulvarHat = yolBul('bulvar').hat;

/** Nokta haritanın görünmez sınırının içinde mi? */
export const haritada = (x: number, z: number): boolean => icinde(x, z, SINIR_HATLARI[0]);
/** Haritanın görünmez sınırına uzaklık. */
const sinirHat = SINIR_HATLARI.map((n) => new Hat(n));
export const sinirda = (x: number, z: number, pay: number): boolean => sinirHat.some((h) => h.yakin(x, z, pay));

/** Bir noktanın hangi yolun taşıt yolunda olduğu; yoksa null. */
export function yoldaki(x: number, z: number, pay = 0): Yol | null {
  for (const y of YOLLAR) if (y.hat.yakin(x, z, y.yari + pay)) return y;
  return null;
}
