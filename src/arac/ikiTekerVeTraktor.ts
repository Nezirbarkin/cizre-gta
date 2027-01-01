import * as THREE from 'three';
import { karistir } from '../cekirdek/matematik';
import { ARACLAR } from './arac';
import { direksiyonSimidi, type AracParcalari } from './kaporta';
import { Montaj, yer, type AracMalzemesi, type V2, type V3 } from './montaj';

const SIYAH = 0x141312, KROM = 0xd9d6cf, DEMIR = 0x3b3835, BLOK = 0x6f6c66, DERI = 0x1d1916;
const v = (p: V3) => new THREE.Vector3(...p);

/** İki nokta arasında uçları yuvarlak, incelen parça (kol, bacak, boru). */
function uzuv(M: Montaj, renk: number, a: V3, b: V3, ra: number, rb: number, mal: AracMalzemesi = 'mat'): void {
  const A = v(a), B = v(b), d = B.clone().sub(A), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  M.ekle(mal, new THREE.CylinderGeometry(rb, ra, l, 9, 1, true), renk, m);
  M.ekle(mal, new THREE.SphereGeometry(ra, 9, 6), renk, yer(a));
  M.ekle(mal, new THREE.SphereGeometry(rb, 9, 6), renk, yer(b));
}

/** Trafikteki motosiklet ve traktörün üstünde oturan, yüzü seçilmeyen sürücü. */
function surucu(M: Montaj, kalca: V3, el: V3, ayak: V3, egim: number, kiyafet: { ust: number; alt: number; bas: number; kask: boolean }): void {
  const [, ky, kz] = kalca, omuzY = ky + 0.47 * Math.cos(egim), omuzZ = kz + 0.47 * Math.sin(egim), TEN = 0xa9754f;
  uzuv(M, kiyafet.ust, [0, ky + 0.03, kz], [0, omuzY - 0.06, omuzZ], 0.155, 0.17);
  for (const s of [1, -1]) {
    const omuz: V3 = [s * 0.19, omuzY - 0.02, omuzZ], e: V3 = [s * el[0], el[1], el[2]], dirsek: V3 = [s * (Math.max(0.19, el[0]) + 0.07), (omuz[1] + e[1]) / 2 - 0.08, (omuz[2] + e[2]) / 2 - 0.02];
    uzuv(M, kiyafet.ust, omuz, dirsek, 0.066, 0.05);
    uzuv(M, kiyafet.ust, dirsek, e, 0.048, 0.036);
    M.ekle('mat', new THREE.SphereGeometry(0.046, 8, 6), kiyafet.kask ? DERI : TEN, yer(e));
    const a: V3 = [s * ayak[0], ayak[1], ayak[2]], diz: V3 = [s * (ayak[0] + 0.04), Math.max(ky - 0.02, ayak[1] + 0.36), Math.max(kz, ayak[2]) + 0.34];
    uzuv(M, kiyafet.alt, [s * 0.09, ky, kz + 0.02], diz, 0.092, 0.064);
    uzuv(M, kiyafet.alt, diz, [a[0], a[1] + 0.09, a[2]], 0.062, 0.046);
    M.kutu('mat', SIYAH, [a[0], a[1] + 0.03, a[2] + 0.05], [0.09, 0.08, 0.25], { yuvarlak: 0.03 });
  }
  const by = omuzY + 0.2, bz = omuzZ + 0.04;
  uzuv(M, TEN, [0, omuzY, omuzZ], [0, by - 0.05, bz], 0.055, 0.055);
  if (kiyafet.kask) {
    M.ekle('parlak', new THREE.SphereGeometry(0.135, 14, 10).scale(0.95, 1.02, 1.08), kiyafet.bas, yer([0, by + 0.02, bz]));
    M.ekle('cam', new THREE.SphereGeometry(0.137, 12, 5, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.26).scale(0.96, 1.02, 1.1), 0xffffff, yer([0, by + 0.02, bz]));
  } else {
    M.ekle('mat', new THREE.SphereGeometry(0.105, 12, 9).scale(0.92, 1.15, 1), TEN, yer([0, by + 0.02, bz]));
    // Kasket
    M.ekle('mat', new THREE.SphereGeometry(0.118, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1.08), kiyafet.bas, yer([0, by + 0.07, bz - 0.005]));
    M.kutu('mat', kiyafet.bas, [0, by + 0.075, bz + 0.13], [0.15, 0.014, 0.1], { yuvarlak: 0.005, donus: [0.18, 0, 0] });
  }
}

/** Motosikletin gidonu, çatalı ve ön çamurluğu bu eksen çevresinde birlikte döner. */
export const CATAL_EGIM = -0.43;
export const GIDON_EL: V3 = [0.33, 0.045, -0.12];

/** Çekirge 150: tek silindirli, düz seleli, eski tip hafif motosiklet. */
export function motosikletUret(boya: number, icsiz: boolean): AracParcalari {
  const V = ARACLAR.motosiklet, M = new Montaj((p) => Math.max(0.02, 0.22 - p.y * 0.2)), R = V.teker.yaricap, zo = V.teker.on, za = V.teker.arka;
  // Çatkı
  for (const s of [1, -1]) {
    M.cubuk('mat', SIYAH, [[0, 0.93, 0.33], [s * 0.05, 0.62, 0.3], [s * 0.09, 0.32, 0.2], [s * 0.1, 0.3, -0.16], [s * 0.09, 0.52, -0.26], [s * 0.09, 0.74, -0.4], [s * 0.1, 0.76, -0.86]], 0.016, 7);
    M.cubuk('mat', DEMIR, [[s * 0.09, 0.36, -0.14], [s * 0.1, 0.32, -0.4], [s * 0.1, R, za]], 0.02, 7);
    // Arka amortisör ve yayı
    M.cubuk('parlak', 0x9a968e, [[s * 0.125, 0.34, za + 0.03], [s * 0.125, 0.7, za + 0.16]], 0.013, 7);
    for (let i = 0; i < 7; i++) M.ekle('mat', new THREE.TorusGeometry(0.027, 0.006, 5, 12), 0x8d2a20, yer([s * 0.125, 0.42 + i * 0.036, za + 0.06 + i * 0.013], [Math.PI / 2 - 0.35, 0, 0]));
    M.cubuk('mat', DEMIR, [[s * 0.08, 0.33, -0.08], [s * 0.2, 0.33, -0.08]], 0.011, 6);
    M.kutu('mat', DERI, [s * 0.215, 0.335, -0.08], [0.1, 0.03, 0.036], { yuvarlak: 0.012 });
    M.kutu('boya', boya, [s * 0.105, 0.62, -0.3], [0.03, 0.17, 0.24], { yuvarlak: 0.02, donus: [0.18, 0, 0] });
  }
  M.cubuk('mat', SIYAH, [[0, 0.93, 0.33], [0, 0.86, 0], [0, 0.74, -0.36]], 0.022, 7);
  // Motor: karter, kanatlı silindir, karbüratör, egzoz
  M.silindir('parlak', BLOK, [0, 0.38, -0.02], 0.115, 0.25, [0, 0, Math.PI / 2], 20);
  M.kutu('parlak', BLOK, [0, 0.4, 0.07], [0.2, 0.17, 0.24], { yuvarlak: 0.03 });
  M.silindir('parlak', 0x8d8a83, [0.13, 0.38, -0.02], 0.08, 0.02, [0, 0, Math.PI / 2], 18);
  for (let i = 0; i < 7; i++) M.kutu('parlak', 0x86837c, [0, 0.505 + i * 0.027, 0.115 + i * 0.006], [0.17, 0.011, 0.18], { yuvarlak: 0.004 });
  M.kutu('mat', SIYAH, [0, 0.6, -0.03], [0.09, 0.1, 0.11], { yuvarlak: 0.02 });
  M.cubuk('parlak', KROM, [[-0.05, 0.63, 0.21], [-0.09, 0.5, 0.31], [-0.12, 0.28, 0.24], [-0.14, 0.24, -0.1]], 0.019, 9);
  M.cubuk('parlak', KROM, [[-0.14, 0.24, -0.1], [-0.155, 0.27, -0.45], [-0.165, 0.33, -0.86]], 0.035, 10);
  M.silindir('mat', 0x080808, [-0.166, 0.332, -0.872], 0.024, 0.004, [Math.PI / 2 - 0.12, 0, 0], 12);
  M.kutu('boya', boya, [0.115, 0.36, -0.34], [0.02, 0.07, 0.46], { yuvarlak: 0.008, donus: [-0.08, 0, 0] });
  // Depo
  M.izgara('boya', boya, 16, 20, (a, b) => {
    const t = a, u = b * Math.PI * 2, uc = Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.42, en = karistir(0.085, 0.142, Math.sin(t * Math.PI * 0.62 + 0.55)) * uc, boy = 0.115 * uc;
    return [Math.cos(u) * en, 0.865 + Math.sin(u) * boy * (Math.sin(u) < 0 ? 0.55 : 1) + t * 0.035, -0.14 + t * 0.45];
  });
  M.silindir('parlak', KROM, [0, 1.0, 0.11], 0.03, 0.014, [0, 0, 0], 14);
  for (const s of [1, -1]) M.kutu('parlak', KROM, [s * 0.137, 0.9, 0.12], [0.006, 0.05, 0.05], { donus: [Math.PI / 4, 0, 0] });
  // Sele ve kuyruk
  M.izgara('mat', DERI, 18, 12, (a, b) => { const z = karistir(-0.86, -0.08, a), u = b * 2 - 1, w = karistir(0.13, 0.095, a) * Math.sin(Math.min(1, a * 9 + 0.15) * 1.57); return [Math.sin(u * 1.75) * w, 0.79 + 0.055 * Math.cos(u * 1.75) + 0.022 * Math.cos(a * 7) + 0.03 * (1 - a) - 0.02, z]; });
  M.izgara('boya', boya, 16, 8, (a, b) => { const t = karistir(0.12, 0.62, a) * Math.PI, u = b * 2 - 1, r = R + 0.07; return [u * 0.075, R + r * Math.sin(t) - 0.028 * u * u, za - r * Math.cos(t) * 1]; });
  M.kutu('mat', SIYAH, [0, 0.745, -0.95], [0.13, 0.07, 0.09], { yuvarlak: 0.02 });
  M.kutu('stop', 0xffffff, [0, 0.75, -0.995], [0.12, 0.06, 0.03], { yuvarlak: 0.012 });
  M.cubuk('parlak', KROM, [[0.11, 0.8, -0.62], [0.12, 0.9, -0.86], [0, 0.92, -0.97], [-0.12, 0.9, -0.86], [-0.11, 0.8, -0.62]], 0.011, 7);
  for (const s of [1, -1]) { M.cubuk('mat', SIYAH, [[s * 0.05, 0.72, -0.94], [s * 0.15, 0.72, -0.94]], 0.007, 5); M.ekle('mat', new THREE.SphereGeometry(0.03, 9, 7), 0xd9791c, yer([s * 0.165, 0.72, -0.94])); }
  M.cubuk('mat', DEMIR, [[0.09, 0.3, -0.12], [0.19, 0.06, -0.2]], 0.01, 6);

  // Gidon, çatal, far: kaynak koordinatlar aracınkidir, döndüğü eksene taşınır.
  const D = new Montaj((p) => Math.max(0.02, 0.2 - p.y * 0.18)), [, sy, sz] = V.simit, m = new THREE.Matrix4().compose(new THREE.Vector3(0, sy, sz), new THREE.Quaternion().setFromEuler(new THREE.Euler(CATAL_EGIM, 0, 0)), new THREE.Vector3(1, 1, 1));
  D.taban = m.clone().invert();
  const cz = (y: number) => zo - (y - R) * Math.tan(-CATAL_EGIM);
  for (const s of [1, -1]) {
    D.cubuk('parlak', KROM, [[s * 0.085, R, zo], [s * 0.085, 0.98, cz(0.98)]], 0.016, 8);
    D.cubuk('mat', DEMIR, [[s * 0.085, R, zo], [s * 0.085, 0.58, cz(0.58)]], 0.024, 8);
    D.cubuk('parlak', KROM, [[0, 1.02, 0.36], [s * 0.08, 1.05, 0.355], [s * 0.2, 1.1, 0.31], [s * 0.36, 1.09, 0.22]], 0.012, 7);
    D.cubuk('mat', SIYAH, [[s * 0.26, 1.1, 0.275], [s * 0.38, 1.09, 0.21]], 0.019, 8);
    D.cubuk('parlak', 0x9a968e, [[s * 0.24, 1.09, 0.33], [s * 0.37, 1.08, 0.27]], 0.006, 5);
    D.cubuk('mat', SIYAH, [[s * 0.23, 1.1, 0.3], [s * 0.27, 1.26, 0.27]], 0.006, 5);
    D.silindir('mat', SIYAH, [s * 0.275, 1.29, 0.26], 0.048, 0.016, [Math.PI / 2, 0, 0], 14);
    D.silindir('parlak', 0xaeb6ba, [s * 0.275, 1.29, 0.251], 0.042, 0.002, [Math.PI / 2, 0, 0], 14);
    D.cubuk('mat', SIYAH, [[s * 0.06, 0.88, 0.45], [s * 0.17, 0.88, 0.44]], 0.007, 5);
    D.ekle('mat', new THREE.SphereGeometry(0.03, 9, 7), 0xd9791c, yer([s * 0.185, 0.88, 0.44]));
  }
  for (const y of [0.79, 0.99]) D.kutu('mat', SIYAH, [0, y, cz(y)], [0.22, 0.035, 0.075], { yuvarlak: 0.012 });
  D.ekle('mat', new THREE.SphereGeometry(0.095, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), SIYAH, yer([0, 0.91, 0.52]));
  D.ekle('parlak', new THREE.TorusGeometry(0.092, 0.009, 6, 24), KROM, yer([0, 0.91, 0.522]));
  D.ekle('far', new THREE.SphereGeometry(0.088, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).rotateX(Math.PI / 2), 0xffffff, yer([0, 0.91, 0.522]));
  for (const x of [-0.045, 0.045]) { D.silindir('mat', SIYAH, [x, 1.05, 0.44], 0.04, 0.045, [0.9, 0, 0], 14); D.silindir('mat', 0xe9e2d0, [x, 1.0665, 0.4266], 0.032, 0.004, [-0.67, 0, 0], 14); }
  D.izgara('boya', boya, 14, 8, (a, b) => { const t = karistir(0.2, 0.86, a) * Math.PI, u = b * 2 - 1, r = R + 0.04; return [u * 0.062, R + r * Math.sin(t) - 0.024 * u * u, zo + r * Math.cos(t)]; });
  if (icsiz) surucu(M, V.koltuk as V3, [0.32, 1.12, 0.22], [0.2, 0.36, -0.08], 0.16, { ust: 0x3d4a55, alt: 0x2a2f3a, bas: 0xc7c2b4, kask: true });
  return { govde: M, kapilar: null, direksiyon: D };
}

/** Bereket 60: uzun burunlu, bez gölgelikli tarla traktörü. */
export function traktorUret(boya: number, icsiz: boolean): AracParcalari {
  const V = ARACLAR.traktor, kir = (p: THREE.Vector3) => Math.min(0.42, Math.max(0.05, 0.62 - p.y * 0.4 + Math.sin(p.z * 9 + p.x * 5) * 0.05)), M = new Montaj(kir), T = V.teker, ra = T.yaricapArka!, zo = T.on, za = T.arka;
  // Kaput: önden arkaya hafif genişleyen, üstü yuvarlak burun
  const kesit = (z: number, u: number): V3 => {
    const t = (z - 0.12) / 1.5, w = karistir(0.27, 0.235, t), ust = karistir(1.43, 1.36, t), alt = karistir(0.98, 1.0, t), a = (u * 2 - 1) * 1.5708, k = 3.6;
    const sx = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (2 / k), sy = Math.abs(Math.cos(a)) ** (2 / k);
    return [sx * w, alt + (ust - alt) * sy, z];
  };
  M.izgara('boya', boya, 14, 26, (a, b) => kesit(karistir(0.12, 1.62, a), b));
  M.levha('boya', boya, Array.from({ length: 27 }, (_, i): V2 => { const p = kesit(1.62, i / 26); return [p[0], p[1]]; }), (x, y) => [x, y, 1.62]);
  M.kutu('mat', 0x12100f, [0, 1.17, 1.625], [0.36, 0.27, 0.02], { yuvarlak: 0.01 });
  for (let i = 0; i < 9; i++) M.kutu('parlak', 0x8f8b84, [-0.16 + i * 0.04, 1.17, 1.638], [0.012, 0.25, 0.012]);
  M.kutu('parlak', KROM, [0, 1.34, 1.632], [0.07, 0.07, 0.012], { donus: [0, 0, Math.PI / 4] });
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) M.kutu('mat', 0x12100f, [s * 0.262, 1.17, 0.72 + i * 0.09], [0.012, 0.16, 0.035], { donus: [0, 0, 0] });
    // Farlar burnun iki yanında
    M.cubuk('mat', SIYAH, [[s * 0.23, 1.2, 1.42], [s * 0.34, 1.22, 1.46]], 0.014, 6);
    M.ekle('boya', new THREE.SphereGeometry(0.095, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), boya, yer([s * 0.38, 1.22, 1.46]));
    M.ekle('parlak', new THREE.TorusGeometry(0.092, 0.01, 6, 22), KROM, yer([s * 0.38, 1.22, 1.462]));
    M.ekle('far', new THREE.SphereGeometry(0.088, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).rotateX(Math.PI / 2), 0xffffff, yer([s * 0.38, 1.22, 1.462]));
  }
  // Motor bloğu, vites kutusu, ön dingil
  M.kutu('mat', 0x4a4742, [0, 0.8, 0.72], [0.34, 0.42, 1.3], { yuvarlak: 0.04 });
  M.kutu('mat', 0x55514b, [0, 0.72, -0.35], [0.4, 0.42, 1.1], { yuvarlak: 0.06 });
  for (let i = 0; i < 4; i++) M.silindir('mat', DEMIR, [0.19, 0.92, 0.42 + i * 0.2], 0.035, 0.08, [0, 0, Math.PI / 2], 10);
  M.silindir('mat', 0x7f2a1c, [-0.24, 0.78, 0.6], 0.06, 0.2, [0, 0, 0], 14);
  M.kutu('mat', 0x3a3733, [0, 0.42, zo], [1.12, 0.1, 0.12], { yuvarlak: 0.02 });
  M.kutu('mat', 0x3a3733, [0, 0.55, zo], [0.2, 0.3, 0.2], { yuvarlak: 0.03 });
  M.silindir('mat', 0x3a3733, [0, ra, za], 0.13, 1.2, [0, 0, Math.PI / 2], 16);
  M.cubuk('mat', DEMIR, [[0.5, 0.42, zo - 0.12], [0.2, 0.5, 0.5], [0.2, 0.7, -0.1]], 0.018, 6);
  // Egzoz bacası
  M.cubuk('mat', 0x2b2724, [[-0.15, 1.38, 0.95], [-0.15, 1.62, 0.95], [-0.15, 1.98, 0.95]], 0.034, 10);
  M.silindir('mat', 0x4a3f37, [-0.15, 1.66, 0.95], 0.055, 0.34, [0, 0, 0], 14);
  M.kutu('mat', 0x2b2724, [-0.15, 2.0, 0.93], [0.08, 0.01, 0.1], { donus: [-0.4, 0, 0] });
  // Gösterge paneli
  M.kutu('boya', boya, [0, 1.2, 0.08], [0.5, 0.46, 0.1], { yuvarlak: 0.03 });
  for (const x of [-0.13, 0, 0.13]) { M.silindir('mat', 0x0b0b0b, [x, 1.33, 0.026], 0.045, 0.01, [Math.PI / 2, 0, 0], 16); M.kutu('mat', 0xe9e2d0, [x, 1.34, 0.02], [0.004, 0.034, 0.003], { donus: [0, 0, 0.5 - x * 3] }); }
  // Basamak tablası, pedallar, kollar
  for (const s of [1, -1]) { M.kutu('mat', 0x3a3733, [s * 0.37, 0.76, -0.14], [0.36, 0.03, 0.62]); for (let i = 0; i < 6; i++) M.kutu('mat', 0x55514b, [s * 0.37, 0.778, -0.38 + i * 0.1], [0.32, 0.008, 0.02]); M.kutu('mat', DEMIR, [s * 0.5, 0.5, -0.02], [0.24, 0.03, 0.2]); M.cubuk('mat', DEMIR, [[s * 0.5, 0.76, 0.05], [s * 0.5, 0.5, 0.05]], 0.014, 6); M.kutu('mat', 0x101010, [s * 0.32, 0.86, 0.06], [0.09, 0.1, 0.02], { donus: [-0.5, 0, 0] }); }
  M.cubuk('parlak', 0x77736c, [[0.06, 0.92, -0.2], [0.09, 1.12, -0.3]], 0.011, 6);
  M.ekle('mat', new THREE.SphereGeometry(0.032, 10, 7), 0x7a2018, yer([0.09, 1.14, -0.31]));
  // Koltuk
  M.cubuk('mat', DEMIR, [[0, 0.9, -0.5], [0, 1.04, -0.72]], 0.035, 8);
  M.kutu('mat', DERI, [0, 1.12, -0.74], [0.46, 0.12, 0.42], { yuvarlak: 0.05 });
  M.kutu('mat', DERI, [0, 1.33, -0.97], [0.44, 0.34, 0.1], { yuvarlak: 0.045, donus: [-0.2, 0, 0] });
  M.kutu('mat', 0x7a2a22, [0, 1.186, -0.73], [0.36, 0.012, 0.34], { yuvarlak: 0.004 });
  for (let i = -1; i <= 1; i++) M.kutu('mat', i ? 0xe0c48c : 0x2f5f5a, [i * 0.11, 1.194, -0.73], [0.066, 0.006, 0.066], { donus: [0, Math.PI / 4, 0] });
  // Arka çamurluklar
  for (const s of [1, -1]) {
    const r = ra + 0.09, aci = (t: number) => karistir(0.06, 0.86, t) * Math.PI;
    M.izgara('boya', boya, 22, 3, (a, b) => { const t = aci(a); return [s * karistir(0.46, 0.93, b), ra + r * Math.sin(t) - (b > 0.9 ? 0.035 : 0), za + r * Math.cos(t)]; });
    M.izgara('boya', boya, 22, 2, (a, b) => { const t = aci(a), rr = karistir(0.42, r, b); return [s * 0.46, Math.max(0.78, ra + rr * Math.sin(t)), za + rr * Math.cos(t)]; });
    M.kutu('mat', 0x161514, [s * 0.72, 1.2, za - 0.62], [0.24, 0.1, 0.03], { yuvarlak: 0.01 });
    M.kutu('stop', 0xffffff, [s * 0.77, 1.2, za - 0.638], [0.12, 0.075, 0.02], { yuvarlak: 0.008 });
    M.kutu('mat', 0xc96a18, [s * 0.66, 1.2, za - 0.638], [0.06, 0.075, 0.02], { yuvarlak: 0.008 });
    // Gölgelik direkleri
    M.cubuk('mat', SIYAH, [[s * 0.52, 1.36, -1.22], [s * 0.52, 2.28, -1.2]], 0.02, 7);
    M.cubuk('mat', SIYAH, [[s * 0.47, 0.78, 0.12], [s * 0.5, 1.5, 0.1], [s * 0.52, 2.28, 0.0]], 0.02, 7);
  }
  M.kutu('mat', 0x3a3733, [0, 0.86, -1.38], [0.5, 0.12, 0.16], { yuvarlak: 0.02 });
  M.cubuk('mat', DEMIR, [[0.2, 0.62, -1.2], [0.16, 0.5, -1.52], [-0.16, 0.5, -1.52], [-0.2, 0.62, -1.2]], 0.028, 8);
  // Çizgili bez gölgelik
  const KUMAS = [0xc9b48a, 0x8d3a26, 0xc9b48a, 0x2f5f5a];
  for (let i = 0; i < 12; i++) M.izgara('mat', KUMAS[i % 4], 5, 2, (a, b) => { const x = karistir(-0.66, 0.66, (i + a) / 12), z = karistir(-1.34, 0.14, b); return [x, 2.36 - 0.12 * (x / 0.66) ** 2 - 0.03 * Math.sin(b * Math.PI), z]; });
  for (const z of [-1.34, 0.14]) for (let i = 0; i < 12; i++) M.levha('mat', KUMAS[(i + 1) % 4], [[0, 0], [0.11, 0], [0.055, -0.09]], (a, b) => { const x = -0.66 + i * 0.11 + a; return [x, 2.36 - 0.12 * (x / 0.66) ** 2 + b, z]; });
  if (icsiz) { M.taban = null; surucu(M, V.koltuk as V3, [0.15, 1.45, -0.3], [0.32, 0.78, -0.08], 0.08, { ust: 0x6a6f5c, alt: 0x3c3a34, bas: 0x4b4640, kask: false }); }
  return { govde: M, kapilar: null, direksiyon: direksiyonSimidi(0.2) };
}
