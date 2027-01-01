import * as THREE from 'three';
import { PARLAK } from '../cevre/lambaTurleri';
import { tohumlu } from '../cekirdek/matematik';
import { icinde, uzak2, type N2 } from './geo2';
import { simgeBul, SU_Y, duzY, type SimgeAdi, type SimgeYeri } from './harita';
import { kemerDolgu, kemerEgrisi, kemerliDuvar, kemerTaslari, kemerTepesi, type KemerAcikligi } from './kemerler';
import type { YapiKiti } from './yapiKiti';
import type { MalzemeAdi, Secenek, V3, Yigin } from './yigin';

/*
 * Cizre'nin simge yapıları: Ulu Cami, Kırmızı Medrese, Hz. Nuh Türbesi, Mem û Zîn Türbesi ve tarihî köprünün ayakta kalan kemeri.
 * Yerleri ve taban ölçüleri OpenStreetMap'ten 0,6 ölçekle, biçimleri fotoğraflara bakılarak kuruldu. Yükseklikler yaklaşıktır.
 * Avlulara yaya girilir; kapalı mekânların içi yoktur ve kapıları kapalıdır. Köprü oyunda gerçek yerinden taşınmıştır.
 * Yerel eksen: x yapının doğusu, z güneyi.
 */
export interface SimgeParcasi { ad: SimgeAdi; no: number; x: number; z: number; pay: number }

const PARCALAR: Record<SimgeAdi, readonly (readonly [x: number, z: number, pay: number])[]> = {
  uluCami: [[0, -14, 17], [1, -4, 17], [0, 10, 17]], medrese: [[-5, 0, 16], [6, 0, 17]], nuh: [[-8, 4, 12], [4, 0, 17]], memuZin: [[0, 0, 19]], tarihiKopru: [[-8, 0, 15], [8, 0, 20]],
};
const dunyada = (s: SimgeYeri, x: number, z: number): N2 => [s.x + s.cx * x - s.cz * z, s.z + s.cz * x + s.cx * z];
/** Simge yapının yerel noktasının dünyadaki yeri. */
export const dunyaNoktasi = (ad: SimgeAdi, x: number, z: number): N2 => dunyada(simgeBul(ad), x, z);
export const SIMGE_PARCALARI: readonly SimgeParcasi[] = (Object.keys(PARCALAR) as SimgeAdi[]).flatMap((ad) => PARCALAR[ad].map(([a, b, pay], no) => { const [x, z] = dunyada(simgeBul(ad), a, b); return { ad, no, x, z, pay }; }));

/** Kapalı yapıların tabanı: yerel x0, z0, x1, z1. */
const TABANLAR: Partial<Record<SimgeAdi, readonly (readonly [number, number, number, number])[]>> = { uluCami: [[-15, -15, 14.5, 17]], medrese: [[-10.7, -14, 10.7, 14]], nuh: [[-13, -2.5, -3.5, 11], [-1.1, 11.2, 11.5, 14], [8.2, -13.2, 12, -6.4]], memuZin: [[-10.2, -3.7, -2.4, 0.9], [-2.4, -1.7, 5.6, 2]] };
/** Nokta simge yapının duvarlarının içinde mi? (Avlular da içeride sayılır.) */
export function simgeYapisi(ad: SimgeAdi, x: number, z: number): boolean {
  const s = simgeBul(ad), a = (x - s.x) * s.cx + (z - s.z) * s.cz, b = (z - s.z) * s.cx - (x - s.x) * s.cz;
  return !!TABANLAR[ad]?.some(([x0, z0, x1, z1]) => a > x0 && a < x1 && b > z0 && b < z1);
}

/** Tanıtım levhaları: yerel konum ve baktığı yön. */
const LEVHALAR: Record<SimgeAdi, readonly [number, number, number, number]> = { uluCami: [9.4, -15.7, 0, -1], medrese: [13.4, -4.4, 1, 0], nuh: [-13.35, 4.4, -1, 0], memuZin: [-8.6, 7.4, -1, 0], tarihiKopru: [9.6, 12.6, 0.7, 0.7] };
export const SIMGE_LEVHALARI: readonly { ad: SimgeAdi; x: number; z: number; yon: number }[] = (Object.keys(LEVHALAR) as SimgeAdi[]).map((ad) => {
  const s = simgeBul(ad), [a, b, dx, dz] = LEVHALAR[ad], [x, z] = dunyada(s, a, b), [ux, uz] = dunyada({ ...s, x: 0, z: 0 }, dx, dz);
  return { ad, x, z, yon: Math.atan2(ux, uz) };
});

const R = (r: number, g = r, b = r) => new THREE.Color(r, g, b);
const SIYAH = R(0.95, 0.96, 1), GRI = R(1.7, 1.72, 1.75), MOLOZ = R(2.7, 2.15, 1.6), ACIK_MOLOZ = R(3.6, 3.1, 2.4), KREM = R(1.45, 1.4, 1.22), PEMBE = R(1.5, 1.3, 1.08), MERMER = R(1.65, 1.63, 1.58), TUGLA = R(1), KURSUN = 0x8d9499, KAPI = 0x6b4629, KARANLIK = 0x1b1713;
const YON = { kuzey: 0, guney: Math.PI, dogu: -Math.PI / 2, bati: Math.PI / 2 } as const;

/** Önü verilen yöne bakan bir cephe çerçevesinde çizer; içeride x cephe boyunca, eksi z dışarı doğrudur. */
function cephe(Y: Yigin, k: V3, yon: keyof typeof YON | number, is: () => void): void {
  const eski = Y.cerceve.clone();
  Y.cerceve.multiply(Y.yerel(k, [0, typeof yon === 'number' ? yon : YON[yon], 0]));
  is();
  Y.cerceve.copy(eski);
}
/** Sol alt arka ve sağ üst ön köşesi verilen katı kutu. */
function blok(Y: Yigin, mal: MalzemeAdi, x: N2, y: N2, z: N2, renk: Secenek['renk'], s: Secenek = {}): void {
  Y.kutu(mal, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], { renk, seviye: 'hep', engel: true, ...s });
}
const YARIM = new THREE.SphereGeometry(1, 20, 7, 0, Math.PI * 2, 0, Math.PI / 2), KAYA = new THREE.IcosahedronGeometry(1, 0), TOP = new THREE.SphereGeometry(1, 10, 7), HILAL = new THREE.TorusGeometry(1, 0.17, 5, 14, 4.5);
const buyut = (m: THREE.Matrix4, x: number, y = x, z = x) => m.scale(new THREE.Vector3(x, y, z));

function kubbe(Y: Yigin, k: V3, r: number, h: number, mal: MalzemeAdi, renk: Secenek['renk'], alemBoyu = 0): void {
  Y.geo(mal, YARIM, buyut(Y.yerel(k), r, h, r), { renk, seviye: 'hep' });
  if (alemBoyu) alem(Y, [k[0], k[1] + h, k[2]], alemBoyu);
}
/** Kubbe ve minare tepesindeki hilal. */
function alem(Y: Yigin, [x, y, z]: V3, b: number): void {
  const s: Secenek = { renk: 0xc9a344, seviye: 'orta' };
  Y.cubuk('metal', [x, y - 0.05, z], [x, y + b * 0.62, z], b * 0.035, { ...s, kenar: 6 });
  Y.geo('metal', TOP, buyut(Y.yerel([x, y + b * 0.2, z]), b * 0.1), s);
  Y.geo('metal', TOP, buyut(Y.yerel([x, y + b * 0.4, z]), b * 0.065), s);
  Y.geo('metal', HILAL, buyut(Y.yerel([x, y + b * 0.8, z], [0, 0, 2.46]), b * 0.18), s);
}
/** Düz yer kaplaması; köşeleri yerel x, z'dir. Fiziği etkilemez. */
function kapla(Y: Yigin, mal: MalzemeAdi, alan: readonly N2[], y: number, renk: Secenek['renk']): void {
  Y.geo(mal, new THREE.ShapeGeometry(new THREE.Shape(alan.map(([x, z]) => new THREE.Vector2(x, -z)))), Y.yerel([0, y, 0], [-Math.PI / 2, 0, 0]), { renk, seviye: 'hep' });
}
/** Aralarında ince derz kalan, renkleri değişen döşeme taşları. */
function doseme(Y: Yigin, mal: MalzemeAdi, alan: readonly N2[], adim: number, y: number, renkler: readonly THREE.Color[], tohum: number, bos: (x: number, z: number) => boolean = () => false, oran = 0.7): void {
  const r = tohumlu(tohum), xs = alan.map((p) => p[0]), zs = alan.map((p) => p[1]), d = adim / 2 - 0.02;
  for (let x = Math.min(...xs) + adim / 2; x < Math.max(...xs); x += adim) for (let z = Math.min(...zs) + adim / 2; z < Math.max(...zs); z += adim) {
    const renk = renkler[Math.floor(r() * renkler.length)], konur = r() < oran;
    if (!konur || bos(x, z) || ![[-d, -d], [d, -d], [d, d], [-d, d]].every(([a, b]) => icinde(x + a, z + b, alan))) continue;
    Y.dortgen(mal, [[x - d, y, z + d], [x + d, y, z + d], [x + d, y, z - d], [x - d, y, z - d]], { renk, seviye: 'orta' });
  }
}
/** Siyah direkli küçük avlu lambası; iki küreli de olabilir. */
function fener(Y: Yigin, x: number, y: number, z: number, cift = false): void {
  const renk = cift ? 0xe9e7e0 : 0x1d1f21, h = cift ? 3.5 : 3;
  Y.cubuk('metal', [x, y, z], [x, y + h, z], cift ? 0.06 : 0.045, { renk, kenar: 7, seviye: 'orta' });
  Y.silindir('metal', [x, y + 0.2, z], 0.13, 0.4, { ust: 0.07, renk, kenar: 8, seviye: 'orta' });
  for (const s of cift ? [-1, 1] : [0]) {
    if (s) Y.cubuk('metal', [x, y + h - 0.35, z], [x + s * 0.55, y + h - 0.05, z], 0.035, { renk, seviye: 'orta' });
    Y.geo('plastik', TOP, buyut(Y.yerel([x + s * 0.55, y + h + 0.14, z]), 0.2), { renk: 0xf6f1e2, seviye: 'orta', parlak: PARLAK.lamba });
  }
  Y.isik([x, y + h + 0.1, z], 'kaleLamba');
  Y.engel([x, y + 1.5, z], [0.18, 3, 0.18]);
}
function tasBank(Y: Yigin, x: number, y: number, z: number, en: number, mal: MalzemeAdi, renk: Secenek['renk'], boyuna = false): void {
  const b = (a: number, h: number, c: number): V3 => (boyuna ? [c, h, a] : [a, h, c]);
  for (const s of [-1, 1]) Y.kutu(mal, [x + (boyuna ? 0 : s * (en / 2 - 0.2)), y + 0.19, z + (boyuna ? s * (en / 2 - 0.2) : 0)], b(0.24, 0.38, 0.4), { renk, seviye: 'orta' });
  Y.kutu(mal, [x, y + 0.43, z], b(en, 0.1, 0.48), { renk, seviye: 'orta' });
  Y.engel([x, y + 0.24, z], b(en, 0.48, 0.46));
}
/** Köşeli, kemerli küçük kubbeli yapı: şadırvan. */
function sadirvan(Y: Yigin, x: number, y: number, z: number, yari: number, n: number, h: number, tas: Secenek['renk'], kubbeRengi: number): void {
  const mal: MalzemeAdi = 'bazalt', en = 2 * yari * Math.tan(Math.PI / n), ic = yari / Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) cephe(Y, [x + Math.sin((i * 2 * Math.PI) / n) * yari, y, z + Math.cos((i * 2 * Math.PI) / n) * yari], (i * 2 * Math.PI) / n + Math.PI, () => {
    kemerliDuvar(Y, { x0: -en / 2, x1: en / 2, h, kalin: 0.3, aciklik: [{ x: 0, en: en * 0.7, duz: h * 0.52 }], mal, renk: tas });
    Y.kutu(mal, [0, h - 0.06, 0.02], [en + 0.14, 0.16, 0.36], { renk: GRI, seviye: 'orta' });
  });
  Y.silindir(mal, [x, y + h - 0.12, z], ic - 0.02, 0.2, { kenar: n, renk: tas, seviye: 'hep', donus: [0, Math.PI / n, 0] });
  Y.silindir('metal', [x, y + h + 0.16, z], ic * 0.93, 0.36, { kenar: 20, renk: kubbeRengi, seviye: 'hep' });
  kubbe(Y, [x, y + h + 0.3, z], ic * 0.9, ic * 0.72, 'metal', kubbeRengi, yari * 0.42);
  // Siyah mermer hazne ve muslukları
  Y.silindir('bazalt', [x, y + 0.45, z], yari * 0.42, 0.9, { kenar: n, renk: SIYAH, seviye: 'orta' });
  Y.silindir('cam', [x, y + 0.91, z], yari * 0.34, 0.02, { kenar: n, renk: 0x3d6f78, seviye: 'orta' });
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) * 2 * Math.PI) / n, q = yari * 0.42; Y.cubuk('metal', [x + Math.sin(a) * q, y + 0.66, z + Math.cos(a) * q], [x + Math.sin(a) * (q + 0.13), y + 0.62, z + Math.cos(a) * (q + 0.13)], 0.018, { renk: 0xc8b06a, seviye: 'ince' }); }
  Y.engel([x, y + 0.45, z], [yari * 0.8, 0.9, yari * 0.8]);
}
/** Yuvarlak minare gövdesi: şerefeler, korkuluklar ve külah. Gövde yarıçapı yukarı doğru daralır. */
function minareGovdesi(Y: Yigin, x: number, z: number, y0: number, serefe: readonly number[], tepe: number, r0: number, r1: number, mal: MalzemeAdi, renk: Secenek['renk'], kulah: { r: number; h: number; renk: number }, demir: boolean): void {
  const K = 20;
  let y = y0, r = r0;
  for (let i = 0; i <= serefe.length; i++) {
    const son = i === serefe.length ? tepe : serefe[i], ust = i === serefe.length ? r * 0.94 : r - (r0 - r1) / serefe.length;
    Y.silindir(mal, [x, (y + son) / 2, z], r, son - y, { ust, kenar: K, renk, seviye: 'hep' });
    if (i === serefe.length) break;
    const g = ust + 0.62;
    Y.silindir(mal, [x, son - 0.28, z], ust + 0.02, 0.56, { ust: g, kenar: K, renk, seviye: 'hep' });
    Y.silindir(demir ? 'beton' : mal, [x, son + 0.06, z], g + 0.05, 0.13, { kenar: K, renk: demir ? MERMER : renk, seviye: 'hep' });
    if (demir) {
      for (let j = 0; j < 16; j++) { const a = (j / 16) * 6.2832, b = ((j + 1) / 16) * 6.2832, P = (t: number, h: number): V3 => [x + Math.sin(t) * (g - 0.05), son + h, z + Math.cos(t) * (g - 0.05)]; Y.cubuk('metal', P(a, 0.1), P(a, 1), 0.022, { renk: 0x3a3d3f, seviye: 'orta' }); for (const h of [0.55, 1]) Y.cubuk('metal', P(a, h), P(b, h), 0.02, { renk: 0x3a3d3f, seviye: 'orta' }); }
    } else Y.geo(mal, new THREE.CylinderGeometry(g, g, 0.8, K, 1, true), Y.yerel([x, son + 0.5, z]), { renk, seviye: 'hep' });
    y = son; r = ust * 0.88;
  }
  Y.silindir(mal, [x, tepe, z], r * 0.94 + 0.1, 0.18, { kenar: K, renk, seviye: 'orta' });
  Y.silindir('metal', [x, tepe + kulah.h / 2 + 0.08, z], kulah.r, kulah.h, { ust: 0.03, kenar: K, renk: kulah.renk, seviye: 'hep' });
  alem(Y, [x, tepe + kulah.h, z], 1.1);
}
/** Girintili sivri kemerli nişler: önde kemerli kabuk, arkada koyu dip ya da kapı. */
function nisler(Y: Yigin, x0: number, x1: number, h: number, l: readonly (KemerAcikligi & { dip?: 'kapi' | 'cam' | 'siva' | 'demir' })[], mal: MalzemeAdi, renk: Secenek['renk'], derin = 0.32, cerceve?: { mal: MalzemeAdi; renk?: Secenek['renk']; en?: number }): void {
  kemerliDuvar(Y, { x0, x1, h, kalin: derin, aciklik: l, mal, renk, cerceve, fiziksiz: true });
  for (const k of l) {
    const S: Secenek & { sivri?: number; z?: number } = { sivri: k.sivri, z: derin - 0.04, seviye: 'orta' };
    if (k.dip === 'siva') kemerDolgu(Y, k.x, 0, k.en, k.duz, 'siva', { ...S, renk: R(1.25) });
    else if (k.dip === 'cam') kemerDolgu(Y, k.x, 0, k.en, k.duz, 'cam', { ...S, renk: 0x25323a, parlak: PARLAK.pencere + 0.4 });
    else if (k.dip) {
      const demir = k.dip === 'demir';
      kemerDolgu(Y, k.x, 0, k.en, k.duz, 'ahsap', { ...S, renk: demir ? 0x2c3a37 : KAPI });
      for (const s of [-1, 1]) for (const [y, b] of [[k.duz * 0.27, k.duz * 0.4], [k.duz * 0.74, k.duz * 0.4]]) Y.kutu('ahsap', [k.x + s * k.en * 0.24, y, derin - 0.055], [k.en * 0.36, b, 0.03], { renk: demir ? 0x35463f : 0x5d3d26, seviye: 'orta' });
      Y.kutu('metal', [k.x + k.en * 0.06, k.duz * 0.5, derin - 0.07], [0.04, 0.16, 0.05], { renk: 0xb39348, seviye: 'ince' });
    } else kemerDolgu(Y, k.x, 0, k.en, k.duz, mal, { ...S, renk: new THREE.Color(renk ?? 0xffffff).multiplyScalar(0.8) });
  }
}
/** Duvar yüzüne gömülü yuvarlak ya da sivri tepeli pencere. */
function kemerPencere(Y: Yigin, x: number, y: number, en: number, duz: number, tas: { mal: MalzemeAdi; renk: Secenek['renk'] }, sivri = 0.52): void {
  kemerDolgu(Y, x, y, en, duz, 'cam', { sivri, renk: 0x25323a, parlak: PARLAK.pencere + 0.35 + (Math.abs(x * 7.3 + y) % 0.5), seviye: 'orta' });
  kemerTaslari(Y, { x, en, duz, sivri }, y, tas.mal, tas.renk, 0.16);
  for (const s of [-1, 1]) Y.kutu(tas.mal, [x + s * (en / 2 + 0.07), y + duz / 2, -0.03], [0.14, duz, 0.1], { renk: tas.renk, seviye: 'orta' });
  Y.kutu(tas.mal, [x, y - 0.07, -0.06], [en + 0.4, 0.13, 0.18], { renk: tas.renk, seviye: 'orta' });
  Y.kutu('plastik', [x, y + duz / 2, -0.03], [0.045, duz + en * 0.4, 0.04], { renk: 0xe9e4da, seviye: 'ince' });
  Y.kutu('plastik', [x, y + duz * 0.55, -0.03], [en, 0.045, 0.04], { renk: 0xe9e4da, seviye: 'ince' });
}

export function simgeKur(kit: YapiKiti, p: SimgeParcasi): void {
  const Y = kit.y, s = simgeBul(p.ad);
  Y.cerceve.copy(new THREE.Matrix4().makeRotationY(Math.atan2(-s.cz, s.cx))).setPosition(s.x, 0, s.z);
  switch (p.ad) {
    case 'uluCami': [ulKuzey, ulAvlu, ulHarim][p.no](kit); break;
    case 'medrese': [medreseBati, medreseDogu][p.no](kit); break;
    case 'nuh': [nuhCami, nuhMeydan][p.no](kit); break;
    case 'memuZin': memuZin(kit, s); break;
    case 'tarihiKopru': Y.cerceve.identity(); [kopruHarabesi, kopruCevresi][p.no](kit, s); break;
  }
  Y.cerceve.identity();
}

/* ---------- Ulu Cami ---------- */
/** Avlu döşemesinin yüksekliği. */
const UT = 0.45;

/** Kuzey yanı: siyah bazalt duvar, nişleri, dış merdiven ve tuğla minare. */
function ulKuzey(kit: YapiKiti): void {
  const Y = kit.y, H = 5.4;
  blok(Y, 'bazalt', [-15, 14.5], [0, H], [-14.68, -10.32], GRI);
  cephe(Y, [-0.25, 0, -15], 'kuzey', () => {
    nisler(Y, -14.75, 14.75, H, [-3.4, 0.2, 3.8, 7.4, 11, 13.6].map((x, i) => ({ x, en: i === 5 ? 1.3 : 2.2, duz: 1.5, dip: i === 5 ? 'demir' as const : undefined })), 'bazalt', GRI, 0.32, { mal: 'bazalt', renk: R(2.4, 2.35, 2.2), en: 0.26 });
    Y.kutu('bazalt', [0, 0.35, -0.05], [29.5, 0.7, 0.12], { renk: SIYAH, seviye: 'orta' });
    Y.kutu('bazalt', [0, H + 0.02, 0.05], [29.7, 0.26, 0.5], { renk: MOLOZ, seviye: 'hep' });
    // Dış duvara yaslanan taş merdiven
    for (let i = 0; i < 15; i++) blok(Y, 'bazalt', [-13.9 + i * 0.42, -13.9 + (i + 1) * 0.42], [0, 0.24 * (i + 1)], [-1.15, 0], R(2, 1.95, 1.85));
    blok(Y, 'bazalt', [-7.6, -5.9], [0, 3.6], [-1.15, 0], R(2, 1.95, 1.85));
    kemerDolgu(Y, -6.7, 3.6, 0.8, 1.1, 'ahsap', { renk: KAPI, seviye: 'orta' });
  });
  cephe(Y, [1.25, UT, -10], 'guney', () => {
    nisler(Y, -9.25, 9.25, H - UT, [-7.4, -4.4, -1.4, 1.6, 4.6, 7.6].map((x, i) => ({ x, en: 1.9, duz: 1.9, dip: i % 2 ? 'kapi' as const : 'cam' as const })), 'bazalt', GRI, 0.32, { mal: 'bazalt', renk: R(2.4, 2.35, 2.2) });
    Y.kutu('bazalt', [0, H - UT, 0.05], [18.6, 0.24, 0.5], { renk: MOLOZ, seviye: 'hep' });
  });
  kapla(Y, 'toprak', [[-15, -14.9], [14.5, -14.9], [14.5, -10.1], [-15, -10.1]], H + 0.03, 0xe6d3b0);
  // Minare: taş kaide, dört köşe tuğla gövde, yukarı daralan yuvarlak gövde
  const X = -1.6, Z = -12.5;
  blok(Y, 'bazalt', [X - 2.15, X + 2.15], [H - 0.2, 7.6], [Z - 2.15, Z + 2.15], ACIK_MOLOZ);
  for (const s of [-1, 1]) for (const t of [-1, 1]) Y.kutu('bazalt', [X + s * 2, 6.5, Z + t * 2], [0.42, 2.3, 0.42], { renk: SIYAH, seviye: 'orta' });
  blok(Y, 'tugla', [X - 1.72, X + 1.72], [7.6, 12], [Z - 1.72, Z + 1.72], TUGLA);
  for (const [dx, dz, yon] of [[0, -1, 'kuzey'], [0, 1, 'guney'], [1, 0, 'dogu'], [-1, 0, 'bati']] as const) cephe(Y, [X + dx * 1.72, 7.6, Z + dz * 1.72], yon, () => {
    for (const x of [-0.85, 0.85]) { kemerDolgu(Y, x, 0.7, 1.05, 1.9, 'tugla', { renk: R(0.72, 0.68, 0.66), seviye: 'orta' }); kemerTaslari(Y, { x, en: 1.05, duz: 1.9 }, 0.7, 'tugla', R(1.25, 1.2, 1.15), 0.14); }
    Y.kutu('beton', [0, 4.32, -0.03], [3.56, 0.16, 0.16], { renk: MERMER, seviye: 'orta' });
  });
  minareGovdesi(Y, X, Z, 12, [22.4], 25.6, 1.5, 1.02, 'tugla', TUGLA, { r: 1.02, h: 1.7, renk: KURSUN }, true);
  for (const y of [12.6, 14.8, 17, 19.2, 21.2]) Y.silindir('beton', [X, y, Z], 1.5 - ((y - 12) / 10.4) * 0.48 + 0.035, 0.13, { kenar: 20, renk: MERMER, seviye: 'hep' });
  // Meydan
  kapla(Y, 'beton', [[-17, -22], [15.4, -22], [15.4, -15], [-17, -15]], 0.035, R(0.78, 0.76, 0.72));
  doseme(Y, 'beton', [[-16.8, -21.8], [15.2, -21.8], [15.2, -15.1], [-16.8, -15.1]], 1.3, 0.05, [R(1.3, 1.26, 1.18), R(1.02, 1.01, 1), R(1.18, 1.1, 1)], 51, undefined, 1);
  for (const x of [-9, 3, 12.6]) fener(Y, x, 0, -21);
  for (const x of [-3, 7.5]) tasBank(Y, x, 0, -20.6, 1.9, 'bazalt', GRI);
  for (const [x, z] of [[-15, -20], [-13.4, -17.8]] as const) kit.selvi(x, z, 5.6 + x * 0.05);
}

/** Avlu, sokağa açılan kemerli doğu revağı ve batı odaları. */
function ulAvlu(kit: YapiKiti): void {
  const Y = kit.y, H = 5.1, h = H - UT, giris = -3.4;
  // Avlunun bütünü sokaktan iki basamak yüksektir.
  Y.engel([-0.25, UT / 2 - 0.25, 1], [29.5, UT + 0.5, 32]);
  kapla(Y, 'beton', [[-8, -10], [14.5, -10], [14.5, 3.2], [-8, 3.2]], UT, R(0.8, 0.8, 0.79));
  doseme(Y, 'beton', [[-7.9, -9.9], [10.4, -9.9], [10.4, 3.1], [-7.9, 3.1]], 1.2, UT + 0.012, [R(1.38, 1.38, 1.35), R(1.12), R(1.26, 1.24, 1.18)], 52, undefined, 1);
  blok(Y, 'beton', [14.4, 15.05], [0, 0.29], [giris - 1.6, giris + 1.6], R(1.6));
  // Batı odaları
  blok(Y, 'bazalt', [-15, -8.32], [0, H], [-10.4, 3.4], GRI);
  cephe(Y, [-8, UT, -3.4], 'dogu', () => {
    nisler(Y, -6.6, 6.6, h, [-5, -1.7, 1.7, 5].map((x, i) => ({ x, en: 2, duz: 1.9, dip: i % 2 ? 'cam' as const : 'kapi' as const })), 'bazalt', GRI, 0.32, { mal: 'bazalt', renk: R(2.4, 2.35, 2.2) });
    Y.kutu('bazalt', [0, h, 0.05], [13.3, 0.24, 0.5], { renk: MOLOZ, seviye: 'hep' });
  });
  kapla(Y, 'toprak', [[-15, -10], [-8, -10], [-8, 3.2], [-15, 3.2]], H + 0.03, 0xe6d3b0);
  // Doğu revağı: avluya beş kemer, sokağa tek giriş
  cephe(Y, [10.5, UT, -3.4], 'bati', () => kemerliDuvar(Y, { x0: -6.6, x1: 6.6, h, kalin: 0.55, aciklik: [-5.2, -2.6, 0, 2.6, 5.2].map((x) => ({ x, en: 2, duz: 2.1 })), mal: 'bazalt', renk: GRI, cerceve: { mal: 'bazalt', renk: R(2.4, 2.35, 2.2) } }));
  cephe(Y, [14.5, UT, -3.4], 'dogu', () => {
    kemerliDuvar(Y, { x0: -6.6, x1: 6.6, h, kalin: 0.5, aciklik: [{ x: 0, en: 1.5, duz: 2.1 }], mal: 'bazalt', renk: GRI, cerceve: { mal: 'kumtasi', renk: KREM, en: 0.32 } });
    for (const s of [-1, 1]) Y.kutu('kumtasi', [s * 0.93, 1.05, -0.04], [0.34, 2.1, 0.12], { renk: KREM, seviye: 'orta' });
    for (const x of [-4.9, -2.7, 2.7, 4.9]) { kemerDolgu(Y, x, 0.5, 1.3, 1.3, 'bazalt', { renk: SIYAH, seviye: 'orta' }); kemerTaslari(Y, { x, en: 1.3, duz: 1.3 }, 0.5, 'bazalt', R(2.4, 2.35, 2.2), 0.2); }
  });
  Y.kutu('bazalt', [14.45, 0.3, -3.4 - 4.2], [0.3, 0.6, 5.2], { renk: SIYAH, seviye: 'orta' }); Y.kutu('bazalt', [14.45, 0.3, -3.4 + 4.2], [0.3, 0.6, 5.2], { renk: SIYAH, seviye: 'orta' });
  blok(Y, 'bazalt', [10.42, 14.58], [H - 0.35, H + 0.12], [-10.2, 3.3], MOLOZ);
  // Şadırvanlar
  sadirvan(Y, 2.6, UT, -4.4, 2.1, 6, 3.5, SIYAH, KURSUN);
  sadirvan(Y, 7.8, UT, -7.6, 1.25, 8, 2.9, SIYAH, KURSUN);
  // Çiçeklik, çamlar, banklar
  for (const [x, z, en, der] of [[-5.6, 0.6, 3.4, 1.8], [8.9, 1.4, 2.2, 1.8]] as const) {
    blok(Y, 'bazalt', [x - en / 2, x + en / 2], [UT - 0.1, UT + 0.35], [z - der / 2, z + der / 2], R(2, 1.95, 1.85));
    kapla(Y, 'toprak', [[x - en / 2 + 0.15, z - der / 2 + 0.15], [x + en / 2 - 0.15, z - der / 2 + 0.15], [x + en / 2 - 0.15, z + der / 2 - 0.15], [x - en / 2 + 0.15, z + der / 2 - 0.15]], UT + 0.36, 0xb59468);
    kit.selvi(x, z, 6.4, UT + 0.3);
    for (const s of [-1, 1]) kit.cali(x + s * en * 0.33, z, 0.6, UT + 0.32, true);
  }
  for (const z of [-8.4, -1.4]) tasBank(Y, -7, UT, z, 1.8, 'bazalt', GRI, true);
  fener(Y, -4, UT, -8.6); fener(Y, 6.6, UT, 0.4);
}

/** Güneydeki ibadet mekânı: açık renk kesme taş cephe, büyük sivri kemerli kapı. */
function ulHarim(kit: YapiKiti): void {
  const Y = kit.y, H = 7.3, h = H - UT, tas = { mal: 'kumtasi' as const, renk: R(1.7, 1.66, 1.5) };
  blok(Y, 'kumtasi', [-15, 14.5], [0, H], [3.2, 17], KREM);
  Y.kutu('bazalt', [-0.25, 0.45, 10.1], [29.64, 0.9, 13.94], { renk: SIYAH, seviye: 'orta' });
  cephe(Y, [1.25, UT, 3.2], 'kuzey', () => {
    // Kapı kütlesi hafifçe öne çıkar; siyah beyaz kemer taşları
    blok(Y, 'kumtasi', [-2.7, -1.6], [-0.4, h + 1], [-0.55, 0.1], KREM); blok(Y, 'kumtasi', [1.6, 2.7], [-0.4, h + 1], [-0.55, 0.1], KREM);
    cephe(Y, [0, 0, -0.55], 'kuzey', () => {
      kemerliDuvar(Y, { x0: -1.62, x1: 1.62, h: h + 1, kalin: 0.6, aciklik: [{ x: 0, en: 3, duz: 3.1 }], mal: 'kumtasi', renk: KREM, fiziksiz: true });
      const e = kemerEgrisi(3, 3.1, 0.66, 7);
      for (let i = 0; i + 1 < e.length; i++) { const [a, b] = [e[i], e[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; Y.kutu(i % 2 ? 'bazalt' : 'kumtasi', [(a[0] + b[0]) / 2 + nx * 0.19, (a[1] + b[1]) / 2 + ny * 0.19, -0.03], [l + 0.05, 0.38, 0.12], { renk: i % 2 ? SIYAH : tas.renk, donus: [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])], seviye: 'orta' }); }
    });
    kemerDolgu(Y, 0, 0, 1.9, 2.3, 'ahsap', { renk: KAPI, seviye: 'orta', z: -0.03 });
    kemerTaslari(Y, { x: 0, en: 1.9, duz: 2.3 }, 0, 'kumtasi', tas.renk, 0.2);
    for (const s of [-1, 1]) for (const y of [0.7, 1.75]) Y.kutu('ahsap', [s * 0.46, y, -0.05], [0.7, 0.85, 0.04], { renk: 0x6b4529, seviye: 'orta' });
    for (const s of [-1, 1]) {
      // Yan kapılar, üstlerinde yuvarlak tepeli pencere ve gölgelik
      const x = s * 5.7;
      kemerDolgu(Y, x, 0, 1.2, 2, 'ahsap', { renk: KAPI, seviye: 'orta', sivri: 0.52 });
      kemerTaslari(Y, { x, en: 1.2, duz: 2, sivri: 0.52 }, 0, 'kumtasi', tas.renk, 0.18);
      kit.tente(x, 3.35, 2.3, 1.2, 0x6f7f4d, 0xe6dcc4);
      kemerPencere(Y, x, 4, 1, 1.1, tas);
      kemerPencere(Y, s * 8.4, 1.1, 0.95, 1.5, tas); kemerPencere(Y, s * 8.4, 4, 0.95, 1.1, tas); kemerPencere(Y, s * 3.7, 4, 0.8, 1.1, tas);
    }
    Y.engel([0, 1, -0.2], [3.2, 2.5, 0.5]);
    Y.kutu('kumtasi', [-1.5, h - 0.1, -0.06], [29.8, 0.22, 0.4], { renk: tas.renk, seviye: 'hep' });
    Y.kutu('kumtasi', [0, h + 1, -0.24], [5.7, 0.2, 0.9], { renk: tas.renk, seviye: 'hep' });
  });
  cephe(Y, [14.5, 0, 10.1], 'dogu', () => { for (const x of [-5.1, -1.7, 1.7, 5.1]) { kemerPencere(Y, x, 1.6, 1, 1.6, tas); kemerPencere(Y, x, 4.7, 1, 1, tas); } Y.kutu('kumtasi', [0, H - 0.1, -0.06], [14, 0.22, 0.4], { renk: tas.renk, seviye: 'hep' }); });
  cephe(Y, [-0.25, 0, 17], 'guney', () => { for (const x of [-12, -8, -4, 4, 8, 12]) kemerPencere(Y, x, 4, 1, 1.2, tas); });
  kapla(Y, 'beton', [[-15, 3.2], [14.5, 3.2], [14.5, 17], [-15, 17]], H + 0.03, R(1.5));
  for (const [x, z, a, b] of [[-0.25, 16.85, 29.5, 0.3], [-0.25, 3.35, 29.5, 0.3], [-14.85, 10.1, 0.3, 13.8], [14.35, 10.1, 0.3, 13.8]] as const) Y.kutu('kumtasi', [x, H + 0.25, z], [a, 0.5, b], { renk: KREM, seviye: 'hep' });
  for (let i = 0; i < 6; i++) kit.konaklar.push(Y.araziNoktasi(-12 + i * 4.6, H + 0.5, 3.35));
}

/* ---------- Kırmızı Medrese ---------- */
const MT = 0.3, MH = 5.2, MX = 10.7, MZ = 14, AX = 4.55, AZ = 5.7;
const BAZALT_CERCEVE = { mal: 'bazalt' as const, renk: R(1.5), en: 0.2 };

/** Tuğla dış duvarın altındaki koyu bazalt sıra ve üstündeki korkuluk. */
function medreseEtek(Y: Yigin, x: N2, z: N2): void {
  Y.kutu('bazalt', [(x[0] + x[1]) / 2, 0.5, (z[0] + z[1]) / 2], [x[1] - x[0], 1.05, z[1] - z[0]], { renk: R(1.35), seviye: 'hep' });
}
function medreseBati(kit: YapiKiti): void {
  const Y = kit.y, dam = 0xd9b48c;
  Y.engel([0, MT / 2 - 0.25, 0], [MX * 2, MT + 0.5, MZ * 2]);
  // Batı kanadı: ortasında yüksek eyvan
  blok(Y, 'tugla', [-MX, -AX - 0.3], [0, MH], [-7.7, -2], TUGLA); blok(Y, 'tugla', [-MX, -AX - 0.3], [0, MH], [2, MZ], TUGLA);
  blok(Y, 'tugla', [-MX, -9], [0, 6.7], [-2.6, 2.6], TUGLA);
  blok(Y, 'tugla', [-9.1, -AX - 0.05], [5.1, 6.7], [-2.6, 2.6], TUGLA);
  cephe(Y, [-AX, MT, 0], 'dogu', () => {
    kemerliDuvar(Y, { x0: -2.6, x1: 2.6, h: 6.7 - MT, kalin: 0.6, aciklik: [{ x: 0, en: 3.4, duz: 2.6 }], mal: 'tugla', renk: TUGLA, cerceve: { mal: 'tugla', renk: R(1.4, 1.3, 1.2), en: 0.3 } });
    nisler(Y, 2.6, AZ + 0.1, MH - MT, [{ x: 4.15, en: 1.5, duz: 2, dip: 'demir' }], 'tugla', TUGLA, 0.3, BAZALT_CERCEVE);
    nisler(Y, -AZ - 0.1, -2.6, MH - MT, [{ x: -4.15, en: 1.5, duz: 2, dip: 'kapi' }], 'tugla', TUGLA, 0.3, BAZALT_CERCEVE);
  });
  cephe(Y, [-9, MT, 0], 'dogu', () => { kemerDolgu(Y, 0, 0.9, 1.3, 1.3, 'cam', { renk: 0x25323a, seviye: 'orta', parlak: PARLAK.pencere + 0.3 }); kemerTaslari(Y, { x: 0, en: 1.3, duz: 1.3 }, 0.9, 'bazalt', R(1.5), 0.16); });
  // Kuzey kanadı: önünde dört kemerli revak
  blok(Y, 'tugla', [-MX, MX], [0, MH], [-MZ, -7.7], TUGLA);
  cephe(Y, [0, MT, -AZ], 'guney', () => kemerliDuvar(Y, { x0: -AX, x1: AX, h: MH - MT, kalin: 0.5, aciklik: [-3.3, -1.1, 1.1, 3.3].map((x) => ({ x, en: 1.65, duz: 2.1 })), mal: 'tugla', renk: TUGLA, cerceve: { mal: 'tugla', renk: R(1.4, 1.3, 1.2), en: 0.2 } }));
  blok(Y, 'tugla', [-AX, AX], [MH - 0.75, MH], [-7.75, -6.15], TUGLA);
  cephe(Y, [0, MT, -7.68], 'guney', () => { for (const x of [-3.3, -1.1, 1.1, 3.3]) { kemerDolgu(Y, x, 0, 0.85, 1.45, 'ahsap', { renk: KAPI, seviye: 'orta' }); kemerTaslari(Y, { x, en: 0.85, duz: 1.45 }, 0, 'bazalt', R(1.5), 0.14); } });
  medreseEtek(Y, [-MX - 0.06, -MX + 0.4], [-MZ, MZ]); medreseEtek(Y, [-MX - 0.06, MX + 0.06], [-MZ - 0.06, -MZ + 0.4]);
  // Damlar
  kapla(Y, 'toprak', [[-MX, -MZ], [MX, -MZ], [MX, -7.7], [-MX, -7.7]], MH + 0.03, dam); kapla(Y, 'toprak', [[-AX, -7.7], [AX, -7.7], [AX, -AZ - 0.1], [-AX, -AZ - 0.1]], MH + 0.03, dam);
  kapla(Y, 'toprak', [[-MX, -7.7], [-AX - 0.1, -7.7], [-AX - 0.1, -2.6], [-MX, -2.6]], MH + 0.03, dam); kapla(Y, 'toprak', [[-MX, 2.6], [-AX - 0.1, 2.6], [-AX - 0.1, MZ], [-MX, MZ]], MH + 0.03, dam);
  Y.kutu('tugla', [0, MH + 0.18, -MZ + 0.15], [MX * 2, 0.36, 0.3], { renk: TUGLA, seviye: 'hep' });
  for (const [a, b] of [[-MZ, -2.6], [2.6, MZ]]) Y.kutu('tugla', [-MX + 0.15, MH + 0.18, (a + b) / 2], [0.3, 0.36, b - a], { renk: TUGLA, seviye: 'hep' });
  for (let i = 0; i < 4; i++) kit.konaklar.push(Y.araziNoktasi(-8 + i * 5, MH + 0.36, -MZ + 0.15));
}
function medreseDogu(kit: YapiKiti): void {
  const Y = kit.y, dam = 0xd9b48c;
  // Avlu: koyu taş döşeme, bilezikli kuyu
  kapla(Y, 'beton', [[-9, -7.7], [MX, -7.7], [MX, 10.2], [-9, 10.2]], MT, R(0.5, 0.49, 0.47));
  doseme(Y, 'beton', [[-AX, -AZ], [AX, -AZ], [AX, AZ], [-AX, AZ]], 0.95, MT + 0.012, [R(0.8, 0.79, 0.77), R(0.62), R(0.72, 0.68, 0.62)], 53, undefined, 1);
  Y.silindir('kumtasi', [1.7, MT + 0.3, 1.9], 0.72, 0.6, { kenar: 18, renk: KREM, seviye: 'hep' }); Y.silindir('bazalt', [1.7, MT + 0.66, 1.9], 0.8, 0.16, { kenar: 18, renk: SIYAH, seviye: 'orta' }); Y.silindir('plastik', [1.7, MT + 0.75, 1.9], 0.48, 0.02, { kenar: 18, renk: KARANLIK, seviye: 'orta' });
  Y.engel([1.7, MT + 0.4, 1.9], [1.35, 0.9, 1.35]);
  for (const z of [-3.6, 3.9]) tasBank(Y, -3.8, MT, z, 1.6, 'bazalt', R(1.5), true);
  fener(Y, -2.4, MT, -3.8); fener(Y, 3.6, MT, 4.8);
  // Doğu kanadı: ortasından avluya geçilir
  blok(Y, 'tugla', [AX + 0.3, MX], [0, MH], [-7.7, -1.1], TUGLA); blok(Y, 'tugla', [AX + 0.3, MX], [0, MH], [1.1, MZ], TUGLA); blok(Y, 'tugla', [AX, MX], [3.7, MH], [-1.15, 1.15], TUGLA);
  cephe(Y, [AX, MT, 0], 'bati', () => {
    nisler(Y, 1.1, AZ + 0.1, MH - MT, [{ x: 2.35, en: 1.4, duz: 2, dip: 'kapi' }, { x: 4.4, en: 1.4, duz: 2, dip: 'kapi' }], 'tugla', TUGLA, 0.3, BAZALT_CERCEVE);
    nisler(Y, -AZ - 0.1, -1.1, MH - MT, [{ x: -4.4, en: 1.4, duz: 2, dip: 'kapi' }, { x: -2.35, en: 1.4, duz: 2, dip: 'kapi' }], 'tugla', TUGLA, 0.3, BAZALT_CERCEVE);
    kemerTaslari(Y, { x: 0, en: 2, duz: 2.1 }, 0, 'tugla', R(1.4, 1.3, 1.2), 0.24);
  });
  // Güney eyvanı: mescidin önü
  blok(Y, 'tugla', [-AX - 0.1, -3.1], [0, 6], [AZ + 0.3, MZ], TUGLA); blok(Y, 'tugla', [3.1, AX + 0.1], [0, 6], [AZ + 0.3, MZ], TUGLA); blok(Y, 'tugla', [-3.2, 3.2], [0, 6], [9.6, MZ], TUGLA); blok(Y, 'tugla', [-3.2, 3.2], [5, 6], [AZ + 0.1, 9.7], TUGLA);
  cephe(Y, [0, MT, AZ], 'kuzey', () => kemerliDuvar(Y, { x0: -AX - 0.1, x1: AX + 0.1, h: 6 - MT, kalin: 0.6, aciklik: [{ x: 0, en: 5.4, duz: 1.6, sivri: 0.6 }], mal: 'tugla', renk: TUGLA, cerceve: { mal: 'tugla', renk: R(1.4, 1.3, 1.2), en: 0.32 } }));
  cephe(Y, [0, MT, 9.6], 'kuzey', () => {
    kemerDolgu(Y, 0, 0, 1.5, 2.1, 'ahsap', { renk: KAPI, seviye: 'orta' }); kemerTaslari(Y, { x: 0, en: 1.5, duz: 2.1 }, 0, 'kumtasi', KREM, 0.22);
    for (const s of [-1, 1]) kemerPencere(Y, s * 2.1, 0.9, 0.8, 1.2, { mal: 'bazalt', renk: R(1.5) }, 0.66);
  });
  // Dış yüz: yüksek kapı kütlesi, alçak bazalt sıra
  for (const s of [-1, 1]) blok(Y, 'tugla', s < 0 ? [MX - 0.1, 11.7] : [MX - 0.1, 11.7], [0, 7.2], s < 0 ? [-2.7, -1.62] : [1.62, 2.7], TUGLA);
  blok(Y, 'tugla', [9.6, 11.3], [4.4, 7.2], [-1.7, 1.7], TUGLA);
  cephe(Y, [11.7, 0, 0], 'dogu', () => {
    kemerliDuvar(Y, { x0: -1.64, x1: 1.64, h: 7.2, kalin: 0.5, aciklik: [{ x: 0, en: 3.1, duz: 3.2 }], mal: 'tugla', renk: TUGLA, cerceve: { mal: 'tugla', renk: R(1.45, 1.35, 1.25), en: 0.3 }, fiziksiz: true });
    Y.kutu('kumtasi', [0, 6.75, -0.03], [4.6, 0.2, 0.12], { renk: KREM, seviye: 'orta' });
  });
  cephe(Y, [11.2, 0, 0], 'dogu', () => kemerliDuvar(Y, { x0: -1.64, x1: 1.64, h: 5, kalin: 0.5, aciklik: [{ x: 0, en: 1.5, duz: 2.5 }], mal: 'tugla', renk: TUGLA, cerceve: { mal: 'bazalt', renk: R(1.5), en: 0.24 } }));
  blok(Y, 'bazalt', [11.65, 12.05], [0, 0.15], [-1.6, 1.6], R(1.8));
  for (const [a, b] of [[-MZ, -2.7], [2.7, MZ]] as const) medreseEtek(Y, [MX - 0.4, MX + 0.06], [a, b]);
  medreseEtek(Y, [-MX - 0.06, MX + 0.06], [MZ - 0.4, MZ + 0.06]);
  cephe(Y, [MX, 0, 0], 'dogu', () => { for (const x of [-11.5, -8.4, -5.3, 5.3, 8.4, 11.5]) { kemerDolgu(Y, x, 1.5, 1.2, 1.4, 'tugla', { renk: R(0.75, 0.7, 0.68), seviye: 'orta' }); kemerTaslari(Y, { x, en: 1.2, duz: 1.4 }, 1.5, 'tugla', R(1.35, 1.25, 1.15), 0.16); } });
  kapla(Y, 'toprak', [[AX, -7.7], [MX, -7.7], [MX, MZ], [AX, MZ]], MH + 0.03, dam); kapla(Y, 'toprak', [[-AX, AZ + 0.1], [AX, AZ + 0.1], [AX, MZ], [-AX, MZ]], 6.03, dam);
  Y.kutu('tugla', [0, MH + 0.18, MZ - 0.15], [MX * 2, 0.36, 0.3], { renk: TUGLA, seviye: 'hep' });
  for (const [a, b] of [[-MZ, -2.7], [2.7, MZ]]) Y.kutu('tugla', [MX - 0.15, MH + 0.18, (a + b) / 2], [0.3, 0.36, b - a], { renk: TUGLA, seviye: 'hep' });
  // Önündeki taş döşeli alan ve palmiyeler
  kapla(Y, 'parke', [[MX, -16], [19, -16], [18, 0], [11.5, 16], [MX, 16]], 0.03, 0xe9ddc9);
  for (const [x, z, h] of [[15.6, -11.5, 6.6], [16, -6, 7.2], [14.4, 6.6, 6.9], [12.4, 11.6, 6.3], [12.6, -13.6, 6]] as const) {
    kit.palmiye(x, z, h);
    Y.silindir('bazalt', [x, 0.12, z], 0.85, 0.24, { kenar: 14, renk: R(1.7), seviye: 'orta' }); Y.silindir('toprak', [x, 0.245, z], 0.68, 0.02, { kenar: 14, renk: 0xb59468, seviye: 'orta' });
  }
  for (const z of [-8.8, 8.9]) tasBank(Y, 12.2, 0, z, 1.8, 'bazalt', R(1.7), true);
  fener(Y, 13.6, 0, 2.8); fener(Y, 13.8, 0, -9);
}

/* ---------- Hz. Nuh Camisi ve Türbesi ---------- */
const NX: N2 = [-13, -3.5], NZ: N2 = [-2.5, 11], NH = 9.6;
function nuhCami(kit: YapiKiti): void {
  const Y = kit.y, cx = (NX[0] + NX[1]) / 2, cz = (NZ[0] + NZ[1]) / 2, w = NX[1] - NX[0], d = NZ[1] - NZ[0], tas = { mal: 'kumtasi' as const, renk: R(1.75, 1.62, 1.42) };
  kapla(Y, 'beton', [[-18, 2.5], [-15, -5.6], [-11, -9.5], [-6, -14.5], [-3.5, -14.42], [-3.5, 14], [-10.5, 14], [-18.5, 11.5]], 0.035, R(1.15, 1.11, 1.04));
  blok(Y, 'kumtasi', NX, [0, NH], NZ, PEMBE);
  Y.kutu('kumtasi', [cx, 0.5, cz], [w + 0.16, 1, d + 0.16], { renk: R(1.15, 1.02, 0.86), seviye: 'hep' });
  for (const y of [3.25, 6.35, NH - 0.12]) Y.kutu('kumtasi', [cx, y, cz], [w + 0.22, y > 9 ? 0.3 : 0.16, d + 0.22], { renk: tas.renk, seviye: 'hep' });
  for (const [k, yon, n, uz] of [[[cx, 0, NZ[0]], 'kuzey', 3, w], [[cx, 0, NZ[1]], 'guney', 3, w], [[NX[0], 0, cz], 'bati', 4, d], [[NX[1], 0, cz], 'dogu', 4, d]] as const) cephe(Y, k, yon, () => {
    for (let i = 0; i < n; i++) for (const y of [1.15, 4.15, 7.15]) { const x = ((i + 0.5) / n - 0.5) * (uz - 0.8); if (yon !== 'dogu' || y > 3 || Math.abs(x) > 4) kemerPencere(Y, x, y, 1.05, 1.1, tas); }
  });
  Y.kutu('beton', [cx, NH + 0.03, cz], [w, 0.06, d], { renk: MERMER, seviye: 'hep' });
  for (const [x, z, a, b] of [[cx, NZ[0] + 0.13, w, 0.26], [cx, NZ[1] - 0.13, w, 0.26], [NX[0] + 0.13, cz, 0.26, d], [NX[1] - 0.13, cz, 0.26, d]] as const) Y.kutu('kumtasi', [x, NH + 0.3, z], [a, 0.5, b], { renk: PEMBE, seviye: 'hep' });
  // Kasnak ve kurşun kaplı kubbe
  Y.silindir('kumtasi', [cx, NH + 0.95, cz], 3.75, 1.9, { kenar: 24, renk: PEMBE, seviye: 'hep' });
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; cephe(Y, [cx + Math.sin(a) * 3.76, NH + 0.4, cz + Math.cos(a) * 3.76], a + Math.PI, () => kemerDolgu(Y, 0, 0, 0.6, 0.75, 'cam', { sivri: 0.52, renk: 0x25323a, parlak: PARLAK.pencere + 0.6, seviye: 'orta' })); }
  Y.silindir('metal', [cx, NH + 1.98, cz], 3.95, 0.16, { kenar: 24, renk: KURSUN, seviye: 'hep' });
  kubbe(Y, [cx, NH + 2.05, cz], 3.8, 3.2, 'metal', KURSUN, 1.5);
  // Plazaya bakan iki ince minare
  for (const z of [NZ[0] - 0.75, NZ[1] + 0.95]) {
    blok(Y, 'kumtasi', [-4.45, -2.55], [0, NH + 1.2], [z - 0.95, z + 0.95], PEMBE);
    Y.silindir('kumtasi', [-3.5, NH + 1.65, z], 1.2, 0.95, { ust: 0.75, kenar: 8, renk: PEMBE, seviye: 'hep', donus: [0, Math.PI / 8, 0] });
    minareGovdesi(Y, -3.5, z, NH + 2, [16.4, 20.8], 24, 0.74, 0.6, 'kumtasi', PEMBE, { r: 0.72, h: 3, renk: KURSUN }, false);
  }
  // Yükseltilmiş giriş sahanlığı, iki kollu merdiven, beyaz korkuluk
  const T = 1.24, X: N2 = [-3.5, -0.9];
  blok(Y, 'beton', X, [0, T], [1.3, 7.2], MERMER);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = 4.25 + s * (2.95 + i * 0.32), b = a + s * 0.32; blok(Y, 'beton', [X[0], X[1] - 0.9], [0, T - (i + 1) * 0.155], a < b ? [a, b] : [b, a], MERMER); }
  const parmaklik = (a: V3, b: V3) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(l / 0.24), P = (t: number, h: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i <= n; i++) Y.silindir('beton', P(i / n, 0.42), 0.055, 0.8, { kenar: 6, renk: 0xf4f1ea, seviye: 'orta' });
    Y.cubuk('beton', P(0, 0.86), P(1, 0.86), 0.075, { renk: 0xf4f1ea, kenar: 6, seviye: 'hep' });
    if (Math.abs(a[1] - b[1]) < 0.01) Y.engel(P(0.5, 0.45), [Math.max(0.12, Math.abs(b[0] - a[0])), 0.95, Math.max(0.12, Math.abs(b[2] - a[2]))]);
  };
  parmaklik([X[1] - 0.08, T, 1.3], [X[1] - 0.08, T, 7.2]);
  for (const s of [-1, 1]) { const z = 4.25 + s * 2.95; parmaklik([X[1] - 0.9, T, z], [X[1] - 0.08, T, z]); parmaklik([X[1] - 0.98, T - 0.1, z], [X[1] - 0.98, 0.1, z + s * 2.24]); Y.engel([X[1] - 0.98, 0.9, z + s * 1.1], [0.1, 1.8, 2.2]); }
  cephe(Y, [NX[1], T, 4.25], 'dogu', () => {
    blok(Y, 'kumtasi', [-1.9, -1.15], [-0.2, 4.6], [-0.35, 0.05], tas.renk); blok(Y, 'kumtasi', [1.15, 1.9], [-0.2, 4.6], [-0.35, 0.05], tas.renk);
    cephe(Y, [0, 0, -0.35], 'kuzey', () => kemerliDuvar(Y, { x0: -1.16, x1: 1.16, h: 4.6, kalin: 0.4, aciklik: [{ x: 0, en: 2, duz: 2.4 }], mal: 'kumtasi', renk: tas.renk, fiziksiz: true }));
    kemerDolgu(Y, 0, 0, 1.9, 2.4, 'ahsap', { renk: KAPI, seviye: 'orta', z: -0.02 });
    for (const s of [-1, 1]) for (const y of [0.65, 1.7]) Y.kutu('ahsap', [s * 0.46, y, -0.04], [0.68, 0.8, 0.04], { renk: 0x6b4529, seviye: 'orta' });
  });
  for (let i = 0; i < 4; i++) kit.konaklar.push(Y.araziNoktasi(NX[1] - 0.13, NH + 0.55, NZ[0] + 2 + i * 3));
}
function nuhMeydan(kit: YapiKiti): void {
  const Y = kit.y, M: readonly N2[] = [[-3.5, -14.42], [12.5, -14], [12, 14], [-3.5, 14]], tx = 5.4, tz = 6.6;
  // Pembe, beyaz ve mavi gri mermer karışık döşenmiştir.
  kapla(Y, 'beton', M, 0.035, R(0.85, 0.82, 0.78));
  doseme(Y, 'beton', [[-3.4, -14.2], [12.3, -13.8], [11.8, 13.8], [-3.4, 13.8]], 1.12, 0.05, [R(1.4, 1.37, 1.3), R(1.36, 1.05, 0.95), R(0.86, 0.98, 1.08), R(1.25, 1.14, 0.98), R(1.12)], 54, (x, z) => (Math.abs(x - tx) < 3.2 && Math.abs(z - tz) < 3.2) || (x < -0.6 && z > -3.6), 1);
  // Türbe: mavi beyaz çinili dört köşe yapı, açık renk piramit çatı
  const e = 2.55, h = 3.5;
  blok(Y, 'beton', [tx - e - 0.35, tx + e + 0.35], [0, 0.3], [tz - e - 0.35, tz + e + 0.35], MERMER);
  blok(Y, 'cini', [tx - e, tx + e], [0.3, h], [tz - e, tz + e], 0xffffff);
  Y.kutu('beton', [tx, 0.55, tz], [e * 2 + 0.1, 0.5, e * 2 + 0.1], { renk: MERMER, seviye: 'hep' }); Y.kutu('beton', [tx, h + 0.1, tz], [e * 2 + 0.5, 0.26, e * 2 + 0.5], { renk: MERMER, seviye: 'hep' });
  for (const s of [-1, 1]) for (const t of [-1, 1]) Y.kutu('beton', [tx + s * e, h / 2 + 0.15, tz + t * e], [0.3, h - 0.3, 0.3], { renk: MERMER, seviye: 'hep' });
  Y.geo('metal', new THREE.ConeGeometry((e + 0.2) * Math.SQRT2, 2.5, 4, 1, true), Y.yerel([tx, h + 1.45, tz], [0, Math.PI / 4, 0]), { renk: 0xb9cbd0, seviye: 'hep' });
  for (const s of [-1, 1]) for (const t of [-1, 1]) Y.cubuk('metal', [tx + s * (e + 0.18), h + 0.24, tz + t * (e + 0.18)], [tx, h + 2.68, tz], 0.05, { renk: 0x7e8d92, seviye: 'orta' });
  alem(Y, [tx, h + 2.62, tz], 0.8);
  for (const [k, yon] of [[[tx - e, 0.3, tz], 'bati'], [[tx, 0.3, tz - e], 'kuzey'], [[tx + e, 0.3, tz], 'dogu'], [[tx, 0.3, tz + e], 'guney']] as const) cephe(Y, k, yon, () => {
    if (yon === 'bati') { kemerDolgu(Y, 0, 0, 1.2, 1.9, 'ahsap', { renk: 0x24584f, seviye: 'orta' }); kemerTaslari(Y, { x: 0, en: 1.2, duz: 1.9 }, 0, 'beton', MERMER, 0.2); for (const s of [-1, 1]) Y.kutu('beton', [s * 0.7, 0.95, -0.03], [0.2, 1.9, 0.12], { renk: MERMER, seviye: 'orta' }); }
    else { kemerPencere(Y, 0, 0.8, 1.2, 1.1, { mal: 'beton', renk: MERMER }, 0.66); for (let i = -2; i <= 2; i++) Y.cubuk('metal', [i * 0.22, 0.8, -0.07], [i * 0.22, 2.2, -0.07], 0.012, { renk: 0x2a2a28, seviye: 'ince' }); }
  });
  // Güneydeki alçak, beyaz kubbeli revak
  cephe(Y, [5.2, 0, 11.2], 'kuzey', () => {
    const x = [-5, -2.5, 0, 2.5, 5];
    kemerliDuvar(Y, { x0: -6.3, x1: 6.3, h: 3.2, kalin: 0.4, aciklik: x.map((q) => ({ x: q, en: 1.9, duz: 1.5 })), mal: 'kumtasi', renk: PEMBE });
    blok(Y, 'kumtasi', [-6.3, 6.3], [0, 3.2], [2.3, 2.7], PEMBE); blok(Y, 'kumtasi', [-6.3, 6.3], [2.95, 3.25], [0, 2.7], R(1.75, 1.62, 1.42));
    for (const s of [-1, 1]) blok(Y, 'kumtasi', s < 0 ? [-6.3, -5.95] : [5.95, 6.3], [0, 3.2], [0.3, 2.4], PEMBE);
    for (const q of x) kubbe(Y, [q, 3.22, 1.35], 1.05, 0.85, 'beton', R(2.05, 2.03, 2), 0.35);
  });
  sadirvan(Y, 3.2, 0.03, -7.2, 1.45, 8, 2.7, R(2.6, 2.4, 2.1), 0x4a5154);
  // Kuzeydoğudaki kiremit saçaklı alçak beyaz yapı
  blok(Y, 'siva', [8.2, 12], [0, 3.1], [-13.2, -6.4], R(1.25)); 
  cephe(Y, [8.2, 0, -9.8], 'bati', () => { kit.pencere(-2.2, 1.6, 1, 1.1); kit.pencere(2.2, 1.6, 1, 1.1); Y.kutu('ahsap', [0, 1.05, -0.02], [0.95, 2.1, 0.06], { renk: KAPI, seviye: 'orta' }); });
  const s0: V3[] = [[7.6, 3, -13.8], [12.4, 3, -13.8], [12.4, 3, -5.8], [7.6, 3, -5.8]], t0: V3[] = [[10, 4.1, -11.6], [10, 4.1, -8]], kir: Secenek = { renk: 0xb4593a, seviye: 'hep' };
  Y.dortgen('siva', [s0[3], t0[1], t0[0], s0[0]], kir); Y.dortgen('siva', [s0[1], t0[0], t0[1], s0[2]], kir); Y.dortgen('siva', [s0[0], t0[0], t0[0], s0[1]].map((v) => [...v] as unknown as V3) as [V3, V3, V3, V3], kir);
  Y.dortgen('siva', [s0[2], t0[1], t0[1], s0[3]].map((v) => [...v] as unknown as V3) as [V3, V3, V3, V3], kir);
  Y.kutu('ahsap', [10, 2.97, -9.8], [4.7, 0.08, 7.9], { renk: 0x7d5a3c, seviye: 'hep' });
  fener(Y, 2.2, 0.03, 0.6, true); fener(Y, 10.6, 0.03, 2, true); fener(Y, -0.6, 0.03, -10.4, true);
  for (const [x, z, b] of [[10.8, 5.2, true], [10.8, -2.4, true], [-1.4, -12.6, false], [3.2, -10.8, false]] as const) tasBank(Y, x, 0.03, z, 1.7, 'beton', MERMER, b);
  for (const [x, z] of [[7.4, -5.4], [-2.2, -5.6], [11, 8.6]] as const) kit.saksi(x, z, 0.6, 0.03);
}

/* ---------- Mem û Zîn Türbesi ve Abdaliye ---------- */
function memuZin(kit: YapiKiti, s: SimgeYeri): void {
  const Y = kit.y, r = tohumlu(60);
  kapla(Y, 'cimen', s.alan.map(([x, z]): N2 => [x - s.x, z - s.z]), 0.035, 0xf4ecc8);
  const T: readonly N2[] = [[-12.4, 1.2], [9.5, 1.2], [9.5, 6.6], [-11.4, 6.6]];
  kapla(Y, 'beton', T, 0.055, R(0.62, 0.58, 0.5));
  doseme(Y, 'beton', T, 0.92, 0.07, [R(1.15, 1.08, 0.96), R(0.85, 0.83, 0.8), R(1.2, 1.08, 0.9)], 55, undefined, 1);
  // Abdaliye: siyah kesme taş kütle, beyaz sıvalı sivri kemerli niş
  const A = { x: [-10.2, -2.4] as N2, z: [-3.7, 0.9] as N2, h: 3.5 }, cx = -6.3;
  blok(Y, 'bazalt', A.x, [0, A.h], [A.z[0], A.z[1] - 0.6], GRI);
  cephe(Y, [cx, 0, A.z[1]], 'guney', () => {
    nisler(Y, -3.9, 3.9, A.h, [{ x: -2.2, en: 1.2, duz: 1.6, dip: 'demir' }, { x: 0.9, en: 2.5, duz: 1.35, dip: 'siva' }, { x: 3.1, en: 0.7, duz: 1.1, dip: 'cam' }], 'bazalt', GRI, 0.62, { mal: 'bazalt', renk: R(2.6, 2.5, 2.3), en: 0.24 });
    for (const x of [-3.88, 3.88]) Y.engel([x, 1.7, 0.3], [0.1, 3.4, 0.6]);
    Y.engel([0, 1.7, 0.36], [7.8, 3.4, 0.5]);
  });
  Y.kutu('bazalt', [cx, A.h + 0.05, (A.z[0] + A.z[1]) / 2], [A.x[1] - A.x[0] + 0.24, 0.24, A.z[1] - A.z[0] + 0.24], { renk: R(2.2, 2.1, 1.95), seviye: 'hep' });
  kapla(Y, 'toprak', [[A.x[0], A.z[0]], [A.x[1], A.z[0]], [A.x[1], A.z[1]], [A.x[0], A.z[1]]], A.h + 0.18, 0xd8c39c);
  // Mem û Zîn: yanındaki moloz taş, alçak yapı; önünde küçük ahşap sundurma
  blok(Y, 'bazalt', [-2.4, 5.6], [0, 2.9], [-1.7, 2], MOLOZ);
  Y.kutu('bazalt', [1.6, 2.95, 0.15], [8.2, 0.2, 3.9], { renk: ACIK_MOLOZ, seviye: 'hep' });
  cephe(Y, [1.6, 0, 2], 'guney', () => {
    kemerDolgu(Y, 0, 0, 1, 1.6, 'ahsap', { renk: KAPI, seviye: 'orta' }); kemerTaslari(Y, { x: 0, en: 1, duz: 1.6 }, 0, 'bazalt', SIYAH, 0.2);
    for (const q of [-2.6, 2.6]) kemerPencere(Y, q, 0.9, 0.6, 0.7, { mal: 'bazalt', renk: R(2.4) }, 0.66);
    for (const q of [-1.1, 1.1]) { Y.kutu('ahsap', [q, 1.15, -1.3], [0.12, 2.3, 0.12], { renk: 0x6e4c30, seviye: 'orta' }); Y.engel([q, 1.15, -1.3], [0.14, 2.3, 0.14]); }
    Y.kutu('ahsap', [0, 2.42, -0.72], [2.7, 0.08, 1.65], { renk: 0x7d5a3c, donus: [-0.14, 0, 0], seviye: 'hep' });
    for (const q of [-0.9, -0.45, 0, 0.45, 0.9]) Y.kutu('ahsap', [q, 2.32, -0.72], [0.07, 0.1, 1.6], { renk: 0x5a3f28, donus: [-0.14, 0, 0], seviye: 'orta' });
  });
  for (const [x, z] of [[-9.4, 2], [-4.6, 5.9], [4.2, 5.9], [7.4, 2.6]] as const) tasBank(Y, x, 0.05, z, 1.7, 'bazalt', R(1.7), x === 7.4);
  // Doğudaki yüksek moloz duvar ve kuzeybatıdaki yuvarlak bazalt kaide
  for (let i = 0; i < 9; i++) { const h = 3.7 + r() * 0.7; blok(Y, 'bazalt', [12, 13], [0, h], [-13 + i * 2.7, -13 + (i + 1) * 2.7], MOLOZ.clone().multiplyScalar(0.9 + r() * 0.2)); for (let k = 0; k < 3; k++) Y.geo('bazalt', KAYA, buyut(Y.yerel([12.5 + (r() - 0.5) * 0.6, h, -13 + (i + r()) * 2.7], [r() * 3, r() * 3, 0]), 0.35, 0.22, 0.35), { renk: ACIK_MOLOZ, seviye: 'orta' }); }
  Y.silindir('bazalt', [-10.4, 1.1, -9.6], 2.1, 2.2, { kenar: 20, renk: GRI, seviye: 'hep' }); Y.silindir('bazalt', [-10.4, 2.26, -9.6], 2.2, 0.2, { kenar: 20, renk: R(2.4, 2.3, 2.1), seviye: 'hep' });
  for (const a of [0, Math.PI / 4]) Y.engel([-10.4, 1.1, -9.6], [3.6, 2.4, 3.6], [0, a, 0]);
  for (const [x, z, h] of [[-5, -10, 5.4], [3, -8.6, 5], [8.6, -11.4, 5.8], [-3, 11.6, 5.2], [5.4, 11, 5.6]] as const) kit.agac(x, z, h);
  for (const [x, z] of [[-12.4, -5.4], [8.8, -4.6], [10.4, 13.2]] as const) kit.selvi(x, z, 5.4);
  for (let i = 0; i < 7; i++) kit.cali(-9 + i * 2.7 + r(), 9 + r() * 1.4, 0.5 + r() * 0.3, 0, true);
  fener(Y, -9.8, 0.05, 6); fener(Y, 6.4, 0.05, 6); fener(Y, -0.4, 0.05, 12.6);
  // Bulvar yanındaki alçak demir parmaklık; ortasındaki geçit yayalar içindir.
  const a: N2 = [-14.7, -14.7], b: N2 = [-8.9, 15.7], boy = uzak2(a, b), kapi: N2 = [boy * 0.59, boy * 0.59 + 1.5];
  for (const [p, q] of [[0, kapi[0]], [kapi[1], boy]]) for (let i = 0, n = Math.round((q - p) / 2.4); i < n; i++) {
    const t0 = (p + ((q - p) * i) / n) / boy, t1 = (p + ((q - p) * (i + 1)) / n) / boy, P = (t: number): N2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [u, v] = [P(t0), P(t1)];
    cephe(Y, [(u[0] + v[0]) / 2, 0, (u[1] + v[1]) / 2], Math.atan2(u[1] - v[1], v[0] - u[0]), () => citDilimi(Y, uzak2(u, v), 0x2c2e2f));
  }
  for (let i = 0; i < 3; i++) kit.konaklar.push(Y.araziNoktasi(-9 + i * 2.6, A.h + 0.2, 0.8));
}
/** Bazalt etekli, demir çubuklu alçak çit; yerel x boyunca. */
function citDilimi(Y: Yigin, l: number, renk: number): void {
  Y.kutu('bazalt', [0, 0.2, 0], [l + 0.02, 0.42, 0.28], { renk: R(1.9), seviye: 'hep' });
  Y.kutu('metal', [-l / 2 + 0.04, 0.75, 0], [0.07, 0.75, 0.07], { renk, seviye: 'orta' });
  for (const y of [0.55, 1.05]) Y.kutu('metal', [0, y, 0], [l, 0.045, 0.045], { renk, seviye: 'orta' });
  for (let i = 1, n = Math.round(l / 0.2); i < n; i++) Y.kutu('metal', [-l / 2 + (i * l) / n, 0.8, 0], [0.018, 0.52, 0.018], { renk, seviye: 'ince' });
  Y.engel([0, 0.65, 0], [l + 0.05, 1.3, 0.28]);
}

/* ---------- Tarihî köprü ---------- */
/** İki ayağın yerel x'i ve kemerin ölçüleri. */
const KB = { a: -19.5, b: 3, en: 5.4, duz: 2.2 };
function kopruHarabesi(kit: YapiKiti, s: SimgeYeri): void {
  const Y = kit.y, r = tohumlu(1164), xa = s.x + KB.a, xb = s.x + KB.b, z = s.z, w = KB.en / 2;
  const kaya = (x: number, y: number, q: number, b: number, renk = MOLOZ) => Y.geo('bazalt', KAYA, buyut(Y.yerel([x, y, q], [r() * 3, r() * 3, r() * 3]), b, b * 0.7, b * 0.85), { renk, seviye: 'hep' });
  // Batı ayağı suyun içindedir: dört köşe, düzgün kesme taş, üstü yıkık.
  const dip = SU_Y - 3;
  blok(Y, 'bazalt', [xa - 3, xa + 2.6], [dip, 5.2], [z - w - 0.3, z + w + 0.3], R(2.3, 2.05, 1.7));
  blok(Y, 'bazalt', [xa - 3.35, xa + 2.95], [dip, SU_Y + 0.9], [z - w - 0.65, z + w + 0.65], GRI);
  for (const q of [-1, 1]) Y.silindir('bazalt', [xa - 0.2, (dip + 3.4) / 2, z + q * (w + 0.3)], 2.3, 3.4 - dip, { ust: 1.9, kenar: 14, renk: R(2.1, 1.9, 1.6), seviye: 'hep' });
  // Doğu ayağı kıyıda: yuvarlak yüzlü, moloz dolgulu
  const yb = duzY(xb + 1, z);
  Y.silindir('bazalt', [xb + 1.4, 1.2, z], 3.5, 8.4, { ust: 3.1, kenar: 18, renk: R(2.2, 1.95, 1.6), seviye: 'hep' });
  blok(Y, 'bazalt', [xb - 1.6, xb + 3.4], [-3, 5.6], [z - w - 0.1, z + w + 0.1], R(2.3, 2.05, 1.7));
  Y.engel([xb + 1.6, 1.4, z], [6, 8.2, 6.4]);
  // Kemer: iki yüzde kesme taş sıra, arada karın
  const sol = xa + 2.6, sag = xb - 1.6, en = sag - sol, orta = (sol + sag) / 2, D = 22, e = kemerEgrisi(en, KB.duz, 0.53, D / 2), T = 1.05;
  for (let i = 0; i < D; i++) {
    const [ax, ay] = e[i], [bx, by] = e[i + 1], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, aci = Math.atan2(by - ay, bx - ax);
    const k = (o: number): V3 => [orta + (ax + bx) / 2 + nx * o, (ay + by) / 2 + ny * o, z];
    Y.kutu('bazalt', k(T / 2), [l + 0.12, T, KB.en], { renk: i % 3 === 1 ? R(2.5, 2.2, 1.75) : R(2.15, 1.95, 1.6), donus: [0, 0, aci], seviye: 'hep' });
    Y.engel(k(T / 2), [l + 0.1, T, KB.en], [0, 0, aci]);
    // Sırtındaki dökülmüş moloz; ayaklara yaklaştıkça kalınlaşır
    const uc = Math.abs(i + 0.5 - D / 2) / (D / 2), kal = 0.25 + uc * uc * 1.5;
    for (let j = 0; j < 3; j++) { const [x, y] = k(T + kal * 0.3 * j); kaya(x + (r() - 0.5) * 0.5, y, z + (j - 1) * KB.en * 0.3 + (r() - 0.5) * 0.5, 0.55 + r() * 0.4 + uc * 0.4); }
  }
  // Ayakların üstündeki yıkık dolgu
  for (const [x, y, n, g] of [[xa - 0.4, 5.4, 22, 2.5], [xb + 1.5, 5.6, 26, 2.8]] as const) for (let i = 0; i < n; i++) { const d = i / n; kaya(x + (r() - 0.5) * 2 * g * (1 - d * 0.6), y + d * 2.6, z + (r() - 0.5) * (KB.en + 0.6) * (1 - d * 0.5), 0.6 + r() * 0.7, r() > 0.6 ? ACIK_MOLOZ : MOLOZ); }
  // Kıyıya ve suya düşmüş taşlar
  for (let i = 0; i < 16; i++) { const x = sol + r() * (en + 6), q = z + (r() > 0.5 ? 1 : -1) * (w + 1 + r() * 4), y = duzY(x, q); if (y > SU_Y - 0.7) { const b = 0.35 + r() * 0.6; kaya(x, y + b * 0.2, q, b); Y.engel([x, y + b * 0.1, q], [b * 1.3, b, b * 1.2]); } }
  // Ayağın karaya bakan yüzündeki kabartma levhalar; aşınmış oldukları için figürler ayrıntılı değildir.
  for (const q of [-1, 1]) cephe(Y, [xb + 1.4, yb + 1.1, z + q * (w + 0.55)], q < 0 ? 'kuzey' : 'guney', () => {
    for (const x of [-0.95, 0.95]) {
      Y.kutu('kumtasi', [x, 0.6, 0.1], [1.3, 1.5, 0.7], { renk: R(0.92, 0.84, 0.7), seviye: 'hep' });
      Y.kutu('kumtasi', [x, 0.6, -0.27], [1.05, 1.22, 0.06], { renk: R(0.7, 0.64, 0.53), seviye: 'orta' });
      Y.silindir('kumtasi', [x, 0.85, -0.31], 0.27, 0.07, { kenar: 16, renk: R(0.95, 0.88, 0.74), donus: [Math.PI / 2, 0, 0], seviye: 'orta' });
      for (const t of [-1, 1]) Y.kutu('kumtasi', [x + t * 0.24, 0.32, -0.3], [0.2, 0.5, 0.05], { renk: R(0.95, 0.88, 0.74), donus: [0, 0, t * 0.3], seviye: 'orta' });
    }
  });
}
/** Kara tarafını çeviren alçak ahşap çit; patikanın geldiği yerde yaya geçidi vardır. */
function kopruCevresi(kit: YapiKiti, s: SimgeYeri): void {
  const Y = kit.y, hat: readonly N2[] = [[-19, -17.5], [15.5, -17.5], [15.5, 15.5], [-27, 15.5]];
  for (let i = 0; i + 1 < hat.length; i++) {
    const [p, q] = [hat[i], hat[i + 1]], n = Math.round(uzak2(p, q) / 2.2);
    for (let j = 0; j < n; j++) {
      const P = (t: number): N2 => [s.x + p[0] + ((q[0] - p[0]) * t) / n, s.z + p[1] + ((q[1] - p[1]) * t) / n], u = P(j), v = P(j + 1), yu = duzY(...u), yv = duzY(...v);
      if (Math.max(yu, yv) < SU_Y - 1.2 || Math.hypot((u[0] + v[0]) / 2 - s.x - 12, (u[1] + v[1]) / 2 - s.z - 15.5) < 1.1) continue;
      Y.cubuk('ahsap', [u[0], yu - 0.3, u[1]], [u[0], yu + 1.05, u[1]], 0.07, { renk: 0x6e5236, kenar: 6, seviye: 'orta' }); Y.cubuk('ahsap', [v[0], yv - 0.3, v[1]], [v[0], yv + 1.05, v[1]], 0.07, { renk: 0x6e5236, kenar: 6, seviye: 'orta' });
      for (const h of [0.5, 0.92]) Y.cubuk('ahsap', [u[0], yu + h, u[1]], [v[0], yv + h, v[1]], 0.05, { renk: 0x7d6042, kenar: 5, seviye: 'orta' });
      Y.engel([(u[0] + v[0]) / 2, (yu + yv) / 2 + 0.45, (u[1] + v[1]) / 2], [uzak2(u, v) + 0.05, 1.3 + Math.abs(yv - yu), 0.16], [0, Math.atan2(u[1] - v[1], v[0] - u[0]), 0]);
    }
  }
}
/** Köprü kemerinin tepe yüksekliği (testler için). */
export const KOPRU_TEPESI = kemerTepesi(KB.b - 1.6 - KB.a - 2.6, KB.duz, 0.53);
