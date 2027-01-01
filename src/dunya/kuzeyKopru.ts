import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { KUZEY_KOPRU, SU_Y } from './harita';
import type { V3, Yigin } from './yigin';
import type { YapiKiti } from './yapiKiti';

/*
 * Cizre Köprüsü: üç açıklıklı, açık gövdeli betonarme kemer; sivri burunlu ayaklar, yeşil parmaklık ve dışa kıvrık tel çit,
 * kıvrık yol lambaları. Biçimi kullanıcının önceki Cizre oyunundaki köprüden uyarlandı. Yeri OpenStreetMap'ten.
 * Güverte, kemerler sığsın diye ortada hafifçe yükselir (KUZEY_KOPRU.y).
 */
const PARCA = 7, BETON = new THREE.Color(1.5, 1.4, 1.18), KOYU = new THREE.Color(1.15, 1.07, 0.92), YESIL = 0x2c5a45, DIREK = 0x8d9296, BUZ = 0xe8f0ff, TURUNCU = 0xc85a18;
/** Açıklıkların köprü boyundaki yeri (0–1) ve ayaklar. */
const ACIKLIK: readonly (readonly [number, number])[] = [[0.005, 0.31], [0.34, 0.665], [0.695, 0.915]], AYAK = [0.325, 0.68], DOGU = 0.915;
const KEMER_X = 4.4, ALT = 0.95, UZENGI = SU_Y + 0.35, KURE = new THREE.SphereGeometry(1, 8, 5), ALTIGEN = new THREE.CylinderGeometry(1, 1, 1, 6);

/** Köprünün kurulurken bölündüğü yerler. */
export const KUZEY_KOPRU_KESIM: readonly number[] = (() => { const { s0, s1 } = KUZEY_KOPRU, n = Math.round((s1 - s0) / PARCA); return Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n); })();

const yer = (t: number): number => KUZEY_KOPRU.s0 + (KUZEY_KOPRU.s1 - KUZEY_KOPRU.s0) * t;
/** Kemerin s metresindeki iç ve dış yüzü; açıklığın dışında null. */
function kemer(s: number): [number, number] | null {
  for (const [a, b] of ACIKLIK) {
    const s0 = yer(a), s1 = yer(b);
    if (s < s0 - 1e-6 || s > s1 + 1e-6) continue;
    const u = (s - s0) / (s1 - s0), tepe = KUZEY_KOPRU.y((s0 + s1) / 2) - ALT - 0.5, kavis = 4 * u * (1 - u), ic = UZENGI + (tepe - UZENGI) * kavis, kalin = 1.15 - 0.6 * kavis;
    return [ic, Math.max(ic + 0.2, Math.min(ic + kalin, KUZEY_KOPRU.y(s) - ALT + 0.05))];
  }
  return null;
}

/** Yüzü verilen yöne bakan dörtgen. */
function yuz(Y: Yigin, k: [V3, V3, V3, V3], n: V3, renk: THREE.Color): void {
  const [a, b, , d] = k, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const ters = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2] < 0;
  Y.dortgen('beton', ters ? [k[0], k[3], k[2], k[1]] : k, { renk, seviye: 'hep' });
}

export function kuzeyKopruKur(kit: YapiKiti, i: number): void {
  const Y = kit.y, { hat, yari: w, dis, y } = KUZEY_KOPRU, s0 = KUZEY_KOPRU_KESIM[i], s1 = KUZEY_KOPRU_KESIM[i + 1], a = hat.nokta(s0), b = hat.nokta(s1);
  const duz = Math.hypot(b.x - a.x, b.z - a.z), yon = Math.atan2(b.x - a.x, b.z - a.z), y0 = y(s0), y1 = y(s1), orta: V3 = [(a.x + b.x) / 2, 0, (a.z + b.z) / 2];
  const l = Math.hypot(duz, y1 - y0) + 0.05, K = 0.18;

  // — Güverte: eğimi izleyen çerçevede asfalt, kaldırımlar ve parmaklıklar
  Y.cerceve.copy(Y.yerel([orta[0], (y0 + y1) / 2, orta[2]], [0, yon, 0])).multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(y1 - y0, duz)));
  Y.dortgen('asfalt', [[-w, 0, l / 2], [w, 0, l / 2], [w, 0, -l / 2], [-w, 0, -l / 2]], { seviye: 'hep' });
  Y.kutu('beton', [0, -0.36, 0], [dis * 2 - 0.1, 0.62, l], { renk: BETON, seviye: 'hep', atla: [2] });
  Y.engel([0, -0.5, 0], [dis * 2, 1, l]);
  Y.kutu('plastik', [0, 0.012, 0], [0.14, 0.01, l * 0.42], { renk: 0xe8e6dc, seviye: 'hep' });
  for (const s of [-1, 1]) {
    Y.kutu('plastik', [s * (w - 0.22), 0.012, 0], [0.12, 0.01, l], { renk: 0xe8e6dc, seviye: 'orta' });
    const x = (w + dis) / 2;
    Y.kutu('parke', [s * x, K / 2 - 0.02, 0], [dis - w, K + 0.04, l], { renk: 0xe8dcc8, seviye: 'hep' });
    Y.kutu('beton', [s * (w + 0.1), K / 2 - 0.02, 0], [0.22, K + 0.05, l], { renk: 0xd9d2c4, seviye: 'orta' });
    Y.engel([s * x, K / 2 - 0.1, 0], [dis - w, K + 0.2, l]);
    // Döşemenin dış silmesi
    Y.kutu('beton', [s * (dis + 0.06), -0.02, 0], [0.24, 0.22, l], { renk: BETON, seviye: 'hep' });
    // Yeşil parmaklık ve arkasında dışa kıvrılan tel çit
    const u = s * (dis - 0.5), f = s * (dis - 0.24), g = s * (dis + 0.12);
    for (let k = 0, n = Math.round(l / 2.35); k < n; k++) {
      const z = -l / 2 + ((k + 0.5) * l) / n;
      Y.kutu('metal', [u, K + 0.5, z], [0.08, 1, 0.08], { renk: YESIL, seviye: 'orta' });
      Y.cubuk('metal', [f, K, z], [f, K + 2.2, z], 0.035, { renk: YESIL, seviye: 'orta' });
      Y.cubuk('metal', [f, K + 2.2, z], [g, K + 2.72, z], 0.028, { renk: YESIL, seviye: 'orta' });
    }
    for (const [h, kalin] of [[0.14, 0.05], [0.99, 0.08]] as const) Y.kutu('metal', [u, K + h, 0], [kalin, kalin, l], { renk: YESIL, seviye: h > 0.5 ? 'hep' : 'orta' });
    for (let k = 0, n = Math.round(l / 0.18); k < n; k++) Y.kutu('metal', [u, K + 0.56, -l / 2 + ((k + 0.5) * l) / n], [0.025, 0.84, 0.025], { renk: YESIL, seviye: 'ince' });
    for (const h of [1.3, 1.75, 2.2]) Y.kutu('metal', [f, K + h, 0], [0.03, 0.03, l], { renk: YESIL, seviye: h > 2 ? 'hep' : 'orta' });
    Y.kutu('metal', [g, K + 2.72, 0], [0.04, 0.04, l], { renk: YESIL, seviye: 'hep' });
    for (let k = 0, n = Math.round(l / 0.24); k < n; k++) { const z = -l / 2 + ((k + 0.5) * l) / n; Y.cubuk('metal', [f, K + 1.05, z], [f, K + 2.2, z], 0.006, { renk: YESIL }); }
    Y.cubuk('metal', [s * (dis - 0.68), K + 0.09, -l / 2], [s * (dis - 0.68), K + 0.09, l / 2], 0.05, { renk: TURUNCU, seviye: 'orta' });
    Y.engel([s * (dis - 0.34), 1.1, 0], [0.42, 2.2, l]);
    // Direkten direğe sarkan ışık saçakları
    const direk = s * (dis - 0.72);
    Y.cubuk('metal', [direk, K, -l / 2], [direk, K + 4.2, -l / 2], 0.04, { renk: DIREK, seviye: 'orta' });
    const tel = (t: number): V3 => [direk, K + 4.2 - 1.3 * t * (1 - t), -l / 2 + t * l];
    for (let k = 0; k < 5; k++) Y.cubuk('metal', tel(k / 5), tel((k + 1) / 5), 0.008, { renk: DIREK });
    for (let k = 1; k < 12; k += 2) { const p = tel(k / 12), boy = 0.22 + ((k * 7 + i * 3) % 5) * 0.11; Y.kutu('plastik', [p[0], p[1] - boy / 2, p[2]], [0.022, boy, 0.022], { renk: BUZ, seviye: 'orta', parlak: PARLAK.ampul }); }
  }
  // Kıvrık yol lambası, iki yanda şaşırtmalı
  if (i % 2 === 0) {
    const s = i % 4 ? -1 : 1, x = s * (dis - 0.5), P = (t: number): V3 => [x - s * 2.1 * t * t, K + 8 * Math.sin((t * Math.PI) / 2), 0];
    for (let k = 0; k < 8; k++) Y.cubuk('metal', P(k / 8), P((k + 1) / 8), 0.1 - k * 0.007, { renk: DIREK, kenar: 6, seviye: 'hep' });
    Y.kutu('plastik', [x - s * 2.35, K + 7.95, 0], [0.62, 0.13, 0.32], { renk: 0xf4efdf, seviye: 'orta', parlak: PARLAK.lamba });
    Y.isik([x - s * 2.3, K + 7.8, 0], 'lamba');
    Y.engel([x, 2, 0], [0.22, 4, 0.22]);
  }

  // — Kemerler, dikmeler ve ayaklar: dik durur, yükseklikler sudan ölçülür
  const alan = (s: number): V3 => { const p = hat.nokta(s); return [p.x, 0, p.z]; };
  Y.cerceve.copy(Y.yerel(orta, [0, yon, 0]));
  const z = (s: number): number => -duz / 2 + ((s - s0) / (s1 - s0)) * duz;
  const adimlar = [s0, s0 + (s1 - s0) / 3, s0 + ((s1 - s0) * 2) / 3, s1, ...ACIKLIK.flat().map(yer).filter((s) => s > s0 && s < s1)].sort((p, q) => p - q);
  for (let k = 0; k + 1 < adimlar.length; k++) {
    const p = adimlar[k], q = adimlar[k + 1];
    const A = kemer(p), B = kemer(q), M = kemer((p + q) / 2);
    if (q - p < 0.05 || !A || !B || !M) continue;
    for (const s of [-1, 1]) {
      const c = s * KEMER_X, x0 = c - 0.5, x1 = c + 0.5, za = z(p), zb = z(q);
      for (const [x, n] of [[x0, -1], [x1, 1]] as const) yuz(Y, [[x, A[0], za], [x, B[0], zb], [x, B[1], zb], [x, A[1], za]], [n, 0, 0], BETON);
      yuz(Y, [[x0, A[0], za], [x1, A[0], za], [x1, B[0], zb], [x0, B[0], zb]], [0, -1, 0], KOYU);
      yuz(Y, [[x0, A[1], za], [x1, A[1], za], [x1, B[1], zb], [x0, B[1], zb]], [0, 1, 0], BETON);
      // Gece kemerin dış yüzünde mavi çizgi
      Y.cubuk('plastik', [c + s * 0.54, A[0] + 0.12, za], [c + s * 0.54, B[0] + 0.12, zb], 0.05, { renk: 0x1c3f9e, seviye: 'orta', parlak: PARLAK.ampul });
    }
  }
  // İnce kare dikmeler ve üstlerindeki enine kirişler
  for (const [t0, t1] of ACIKLIK) for (let s = yer(t0) + 2.2; s < yer(t1) - 1.4; s += 2.9) {
    if (s < s0 || s >= s1) continue;
    const k = kemer(s)!, tavan = y(s) - ALT + 0.28;
    if (tavan - k[1] < 0.3) continue;
    for (const x of [-KEMER_X, KEMER_X]) Y.kutu('beton', [x, (k[1] + tavan) / 2 - 0.05, z(s)], [0.46, tavan - k[1] + 0.1, 0.52], { renk: BETON, seviye: 'hep' });
    Y.kutu('beton', [0, tavan - 0.5, z(s)], [dis * 2 - 0.8, 0.3, 0.42], { renk: KOYU, seviye: 'orta' });
  }
  // Suyun içindeki sivri burunlu iki ayak
  for (const t of AYAK) {
    const s = yer(t);
    if (s < s0 || s >= s1) continue;
    const tavan = y(s) - ALT + 0.25, ust = SU_Y + 1.15;
    Y.geo('beton', ALTIGEN, Y.yerel([0, (ust - 6.5) / 2, z(s)], [0, Math.PI / 2, 0]).scale(new THREE.Vector3(1.8, ust + 6.5, 7.4)), { renk: BETON, seviye: 'hep' });
    Y.geo('beton', ALTIGEN, Y.yerel([0, ust + 0.14, z(s)], [0, Math.PI / 2, 0]).scale(new THREE.Vector3(1.55, 0.3, 6.6)), { renk: KOYU, seviye: 'hep' });
    for (const x of [-KEMER_X, KEMER_X]) { Y.kutu('beton', [x, (ust + tavan) / 2, z(s)], [1.15, tavan - ust, 1.2], { renk: BETON, seviye: 'hep' }); Y.kutu('plastik', [x + Math.sign(x) * 0.62, ust + 0.6, z(s)], [0.12, 0.34, 0.26], { renk: 0xd98c3c, seviye: 'orta', parlak: PARLAK.ampul }); }
    Y.kutu('beton', [0, tavan - 0.3, z(s)], [dis * 2 - 0.5, 0.44, 1.25], { renk: BETON, seviye: 'hep' });
    Y.engel([0, (ust - 6.5) / 2, z(s)], [11, ust + 6.5, 3.2]);
  }
  // Doğu başındaki dolu kenar ayak
  if (s1 > yer(DOGU) + 0.5) {
    const p = Math.max(s0, yer(DOGU)), tavan = Math.min(y(p), y(s1)) - 0.62;
    Y.kutu('beton', [0, (tavan - 6) / 2, (z(p) + z(s1)) / 2], [dis * 2 - 0.9, tavan + 6, z(s1) - z(p) + 0.05], { renk: BETON, seviye: 'hep' });
    Y.engel([0, (tavan - 6) / 2, (z(p) + z(s1)) / 2], [dis * 2 - 0.9, tavan + 6, z(s1) - z(p)]);
  }
  // Batı ayağının yanındaki çakıl adacığı
  const ada = yer(AYAK[0] - 0.035);
  if (ada >= s0 && ada < s1) {
    Y.cerceve.identity();
    for (let k = 0; k < 16; k++) {
      const p = alan(ada - k * 0.55), buyuk = k < 4, e = buyuk ? 2.6 - k * 0.35 : 0.3 + ((k * 7) % 5) * 0.13;
      Y.geo('toprak', KURE, Y.yerel([p[0] + Math.sin(k * 2.3) * (buyuk ? 0.8 : 3.2), SU_Y - (buyuk ? 0.25 : -0.05), p[2] + 5.4 + Math.cos(k * 1.7) * 1.6], [0, k, 0]).scale(new THREE.Vector3(e, e * (buyuk ? 0.3 : 0.6), e * 0.85)), { renk: buyuk ? 0xcbbd9c : 0xa59c8d, seviye: 'hep' });
    }
  }
}
