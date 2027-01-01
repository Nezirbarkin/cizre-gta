import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { KOPRU } from './harita';
import type { V3 } from './yigin';
import type { YapiKiti } from './yapiKiti';

/*
 * Cizre'nin asma köprüsü. Biçimi gerçek köprünün fotoğraflarına göre kuruldu: çapraz bağlı iki kırmızı çelik kule,
 * yelpaze gibi açılan ampullü halatlar, dışa yatık beyaz korkuluk ve iki uçta kesme taş ayaklar.
 * Boyu haritanın 0,6 ölçeğine göre kısadır.
 */
const KIRMIZI = 0xb3231b, BEYAZ = 0xe9ebec, KIRIS = 0x9fb1bd, KOYU = 0x2c2e31, AMPUL = new THREE.Color(1.5, 1.36, 1.02);
/** Kum taşı dokusunu gri kesme taşa çeviren renk. */
const GRI_TAS = new THREE.Color(0.6, 0.77, 1.12), ACIK_TAS = new THREE.Color(0.85, 1.05, 1.4);
const TABAN = 5, KORKULUK = 1.15;

/** Güvertenin üstünden ölçülen kule kesiti: yükseklik ve orta çizgiden uzaklık. */
const KULE: readonly (readonly [number, number])[] = [[-3.5, 2.95], [4.4, 3.55], [17.4, 1.15]];
const kuleX = (h: number): number => { const [a, b, c] = KULE, [p, q] = h < b[0] ? [a, b] : [b, c]; return p[1] + ((q[1] - p[1]) * (h - p[0])) / (q[0] - p[0]); };

/** Köprünün s0–s1 arası. */
export function kopruKur(kit: YapiKiti, s0: number, s1: number): void {
  const Y = kit.y, { hat, y, sol, sag } = KOPRU, m = (s0 + s1) / 2;
  Y.cerceve.identity();
  const a = hat.nokta(s0), b = hat.nokta(s1), y0 = y(s0), y1 = y(s1), yon = Math.atan2(b.x - a.x, b.z - a.z), uz = s1 - s0, orta = [(a.x + b.x) / 2, (a.z + b.z) / 2] as const;
  if (m > sol[1] && m < sag[0]) {
    Y.cerceve.copy(Y.yerel([orta[0], (y0 + y1) / 2, orta[1]], [0, yon, 0])).multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(y1 - y0, uz)));
    guverte(kit, uz, Math.round(s0 / uz));
    for (const k of KOPRU.kuleler) if (k >= s0 && k < s1) { const p = hat.nokta(k); Y.cerceve.identity(); Y.cerceve.copy(Y.yerel([p.x, y(k), p.z], [0, yon, 0])); kule(kit, k); }
    return;
  }
  // Uçlarda yerel +z hep nehre bakar.
  const solda = m < hat.boy / 2, [k0, k1] = solda ? sol : sag;
  Y.cerceve.copy(Y.yerel([orta[0], 0, orta[1]], [0, yon + (solda ? 0 : Math.PI), 0]));
  if (m > k0 && m < k1) sahanlik(kit, uz, solda ? s1 >= k1 - 0.01 : s0 <= k0 + 0.01);
  else rampa(kit, uz, solda ? y0 : y1, solda ? y1 : y0);
}

function guverte(kit: YapiKiti, uz: number, no: number): void {
  const Y = kit.y, w = KOPRU.yari;
  Y.kutu('beton', [0, -0.09, 0], [w * 2, 0.16, uz + 0.06], { renk: 0x8d8f92, seviye: 'hep' });
  // Koyu ve açık gri, tahta gibi dizilmiş taş döşeme; kenarda açık beton şerit
  const n = Math.round(uz / 0.5);
  for (let i = 0; i < n; i++) Y.kutu('beton', [0, 0.001, -uz / 2 + ((i + 0.5) * uz) / n], [w * 2 - 0.7, 0.014, uz / n - 0.02], { renk: [0x4f5256, 0x9a9ca0, 0x6a6d72, 0x55585c][(i + no * 5) % 4], seviye: 'orta', atla: [3] });
  for (const s of [-1, 1]) {
    Y.kutu('beton', [s * (w - 0.17), 0.012, 0], [0.34, 0.05, uz + 0.04], { renk: 0xe2e0da, seviye: 'orta' });
    Y.kutu('metal', [s * (w + 0.02), -0.42, 0], [0.22, 0.78, uz + 0.06], { renk: KIRIS, seviye: 'hep' });
    Y.kutu('metal', [s * (w + 0.1), -0.05, 0], [0.12, 0.09, uz + 0.06], { renk: 0xc9d4da, seviye: 'orta' });
    const egri = (h: number) => s * (w - 0.02 + 0.34 * (h / 1.2) ** 1.7);
    for (let i = 0; i < 3; i++) {
      const z = -uz / 2 + ((i + 0.5) * uz) / 3;
      for (const [h0, h1] of [[0, 0.45], [0.45, 0.85], [0.85, 1.22]] as const) Y.kutu('metal', [(egri(h0) + egri(h1)) / 2, (h0 + h1) / 2, z], [0.09, h1 - h0 + 0.02, 0.035], { renk: BEYAZ, donus: [0, 0, -Math.atan2(egri(h1) - egri(h0), h1 - h0)], seviye: 'orta' });
    }
    for (const h of [0.2, 0.42, 0.64, 0.86, 1.2]) Y.cubuk('metal', [egri(h), h, -uz / 2 - 0.02], [egri(h), h, uz / 2 + 0.02], h > 1 ? 0.034 : 0.017, { renk: BEYAZ, kenar: h > 1 ? 6 : 4, seviye: h > 1 ? 'hep' : 'orta' });
    // Korkuluğun beyaz filesi
    for (let i = 0, k = Math.round(uz / 0.22); i < k; i++) { const z = -uz / 2 + (i * uz) / k; Y.cubuk('metal', [egri(0.05), 0.05, z], [egri(1.18), 1.18, z + 0.24], 0.004, { renk: BEYAZ, kenar: 3, seviye: 'ince' }); Y.cubuk('metal', [egri(0.05), 0.05, z + 0.24], [egri(1.18), 1.18, z], 0.004, { renk: BEYAZ, kenar: 3, seviye: 'ince' }); }
    Y.engel([s * (w + 0.1), 0.7, 0], [0.24, 1.6, uz + 0.12]);
  }
  for (const z of [-uz / 3, 0, uz / 3]) Y.kutu('metal', [0, -0.36, z], [w * 2, 0.34, 0.14], { renk: KIRIS, seviye: 'orta' });
  Y.engel([0, -0.2, 0], [w * 2 + 0.3, 0.4, uz + 0.12]);
}

function kule(kit: YapiKiti, ks: number): void {
  const Y = kit.y, { y, sol, sag } = KOPRU, yk = y(ks), tepe = KULE[2][0];
  const kiris = (h: number, r: number) => Y.kutu('metal', [0, h, 0], [kuleX(h) * 2 + 0.3, r * 2, r * 1.8], { renk: KIRMIZI, seviye: 'hep' });
  const capraz = (h0: number, h1: number, r: number) => { for (const s of [-1, 1]) Y.cubuk('metal', [s * kuleX(h0), h0, s * 0.05], [-s * kuleX(h1), h1, s * 0.05], r, { renk: KIRMIZI, kenar: 4, seviye: 'hep' }); };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) { const [h0, x0] = KULE[i], [h1, x1] = KULE[i + 1]; Y.kutu('metal', [(s * (x0 + x1)) / 2, (h0 + h1) / 2, 0], [0.46, Math.hypot(h1 - h0, x1 - x0) + 0.12, 0.62], { renk: KIRMIZI, donus: [0, 0, (-s * (x1 - x0)) / (h1 - h0)], seviye: 'hep' }); }
    // Suyun içinden yükselen açık gri beton ayaklar
    Y.silindir('beton', [s * 3, -5.2 - yk / 2, 0], 1.75, 9.4 - yk, { ust: 1.15, kenar: 8, renk: 0xd4d2cc, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
    Y.engel([s * 3, -4, 0], [2.4, 9, 2.4]);
    Y.engel([s * 3.3, 1.2, 0], [0.5, 9, 0.6]);
  }
  Y.kutu('beton', [0, -3.75, 0], [8.4, 0.5, 2.5], { renk: 0xdad8d2, seviye: 'hep' });
  for (const h of [-3.3, -1]) kiris(h, 0.17);
  capraz(-3.3, -1, 0.14);
  // Geçit kirişinden tepeye üst üste çaprazlar
  const kat = [4.4, 7.7, 10.6, 13.1, 15.3, tepe - 0.15];
  kat.forEach((h, i) => { kiris(h, i === 0 || i === kat.length - 1 ? 0.3 : 0.17); if (i) capraz(kat[i - 1], h, 0.13); });
  Y.kutu('metal', [0, tepe + 0.2, 0], [KULE[2][1] * 2 + 0.9, 0.24, 0.9], { renk: KIRMIZI, seviye: 'hep' });

  for (const s of [-1, 1]) for (const yonu of [-1, 1]) for (let i = 0; i < 3; i++) {
    const dz = yonu * (11.5 + i * 9.8), sd = ks + dz * (ks < KOPRU.hat.boy / 2 ? 1 : 1);
    if (sd < sol[1] + 1 || sd > sag[0] - 1) continue;
    const ust: V3 = [s * 0.95, tepe - 0.35 - (2 - i) * 0.5, yonu * 0.3], alt: V3 = [s * (KOPRU.yari + 0.16), y(sd) - yk - 0.1, dz], boy = Math.hypot(ust[1] - alt[1], dz);
    const ara = (t: number): V3 => [alt[0] + (ust[0] - alt[0]) * t, alt[1] + (ust[1] - alt[1]) * t, alt[2] + (ust[2] - alt[2]) * t];
    Y.cubuk('metal', alt, ust, 0.036, { renk: 0x3a3d40, kenar: 5, seviye: 'hep' });
    // Halatın güverteye bağlandığı açık renk kovan ve çatal
    Y.cubuk('metal', alt, ara(1.5 / boy), 0.075, { renk: 0xd5dadd, kenar: 8, seviye: 'orta' });
    Y.kutu('metal', [alt[0], alt[1], dz], [0.12, 0.3, 0.36], { renk: 0xb9c2c8, seviye: 'orta' });
    for (let k = 2.4; k < boy - 1; k += 1.15) { const p = ara(k / boy); Y.kutu('plastik', [p[0], p[1] - 0.07, p[2]], [0.09, 0.09, 0.09], { renk: AMPUL, seviye: 'orta', parlak: PARLAK.ampul }); Y.isik([p[0], p[1] - 0.07, p[2]], 'ampul'); }
  }
}

/** Köprü başının nehre bakan yarısından yana açılan taş seyir terası; iki yanda olunca köprü başı T biçimini alır. */
function teras(kit: YapiKiti, s: number, uz: number): void {
  const Y = kit.y, H = KOPRU.taban, w = TABAN, uc = w + 6, alt = -4.2, x = (s * (w + uc)) / 2, boy = uc - w;
  Y.kutu('kumtasi', [x, (H + alt) / 2 - 0.06, 0], [boy, H - alt - 0.12, uz], { renk: GRI_TAS, seviye: 'hep' });
  Y.kutu('beton', [x, H - 0.09, 0], [boy + 0.15, 0.2, uz + 0.1], { renk: 0xc4c8cc, seviye: 'hep' });
  Y.dortgen('parke', [[x - boy / 2, H + 0.03, uz / 2], [x + boy / 2, H + 0.03, uz / 2], [x + boy / 2, H + 0.03, -uz / 2], [x - boy / 2, H + 0.03, -uz / 2]], { renk: 0xc8ccd2, seviye: 'hep' });
  Y.engel([x, (H + alt) / 2 + 0.015, 0], [boy, H - alt + 0.03, uz]);
  tasKorkuluk(kit, [s * (uc - 0.18), H, -uz / 2], [s * (uc - 0.18), H, uz / 2 - 0.18]);
  tasKorkuluk(kit, [s * w, H, uz / 2 - 0.18], [s * (uc - 0.18), H, uz / 2 - 0.18]);
  tasKorkuluk(kit, [s * w, H, -uz / 2 + 0.18], [s * (uc - 0.18), H, -uz / 2 + 0.18]);
  // Nehre bakan yüzde üçlü kemerli nişler
  const once = Y.cerceve.clone();
  Y.cerceve.multiply(Y.yerel([x, 0, uz / 2 + 0.01], [0, Math.PI, 0]));
  for (const k of [-1.7, 0, 1.7]) kit.kemer(k, 0.1, 1.1, 1.5, { mal: 'ahsap', renk: 0x201c19 }, 0xaeb6c0);
  Y.cerceve.copy(once);
}

/** Taş babalar arasında koyu çelik boruların geçtiği korkuluk; x boyunca, verilen yükseklikten başlar. */
function tasKorkuluk(kit: YapiKiti, a: V3, b: V3): void {
  const Y = kit.y, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / 2.4)), yon = Math.atan2(dx, dz);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + dx * t, z = a[2] + dz * t, h = a[1] + (b[1] - a[1]) * t;
    Y.kutu('kumtasi', [x, h + KORKULUK / 2 - 0.1, z], [0.36, KORKULUK + 0.2, 0.36], { renk: GRI_TAS, donus: [0, yon, 0], seviye: 'hep' });
    Y.kutu('beton', [x, h + KORKULUK + 0.05, z], [0.5, 0.12, 0.5], { renk: 0xc9ccd0, donus: [0, yon, 0], seviye: 'orta' });
    Y.kutu('beton', [x, h + KORKULUK + 0.15, z], [0.34, 0.1, 0.34], { renk: 0xc9ccd0, donus: [0, yon, 0], seviye: 'orta' });
  }
  for (const k of [0.24, 0.52, 0.8]) Y.cubuk('metal', [a[0], a[1] + k, a[2]], [b[0], b[1] + k, b[2]], 0.03, { renk: KOYU, kenar: 6, seviye: 'orta' });
  Y.engel([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.6, (a[2] + b[2]) / 2], [0.3, 1.3, Math.hypot(l, b[1] - a[1]) + 0.2], [Math.atan2(a[1] - b[1], l), yon, 0]);
}

/** Köprü başındaki kesme taş ayak: üstü geniş sahanlık, nehre bakan yüzünde kemerler, iki yanda merdiven. */
function sahanlik(kit: YapiKiti, uz: number, nehirde: boolean): void {
  const Y = kit.y, H = KOPRU.taban, w = TABAN, alt = -4.2;
  Y.kutu('kumtasi', [0, (H + alt) / 2 - 0.06, 0], [w * 2, H - alt - 0.12, uz + 0.02], { renk: GRI_TAS, seviye: 'hep' });
  Y.kutu('beton', [0, H - 0.09, 0], [w * 2 + 0.3, 0.2, uz + (nehirde ? 0.02 : 0)], { renk: 0xc4c8cc, seviye: 'hep' });
  Y.dortgen('parke', [[-w, H + 0.03, uz / 2], [w, H + 0.03, uz / 2], [w, H + 0.03, -uz / 2], [-w, H + 0.03, -uz / 2]], { renk: 0xc8ccd2, seviye: 'hep' });
  Y.engel([0, (H + alt) / 2 + 0.015, 0], [w * 2, H - alt + 0.03, uz + 0.02]);
  const M = 2.6;
  for (const s of [-1, 1]) {
    if (nehirde) {
      teras(kit, s, uz);
      tasKorkuluk(kit, [s * (w - 0.18), H, uz / 2 - 0.18], [s * (KOPRU.yari + 0.3), H, uz / 2 - 0.18]);
    } else {
      // Kıyı tarafındaki yarıda yanlardan parka inen merdiven
      const bas = -uz / 2 + 0.9, son = bas + M, n = 26;
      tasKorkuluk(kit, [s * (w - 0.18), H, son + 0.2], [s * (w - 0.18), H, uz / 2]);
      for (let i = 0; i < n; i++) { const h = H - (i + 1) * 0.17; Y.kutu('beton', [s * (w + 0.15 + i * 0.3), h - 0.28, (bas + son) / 2], [0.32, 0.6, M], { renk: i % 2 ? 0xb4b8bc : 0xc4c8cc, seviye: 'hep' }); }
      const L = n * 0.3, D = n * 0.17;
      Y.engel([s * (w + L / 2), H - D / 2 - 0.27, (bas + son) / 2], [Math.hypot(L, D), 0.5, M], [0, 0, -s * Math.atan2(D, L)]);
      for (const z of [bas - 0.18, son + 0.18]) tasKorkuluk(kit, [s * (w + 0.2), H - 0.1, z], [s * (w + 6.4), H - 3.6, z]);
    }
  }
  if (nehirde) {
    const once = Y.cerceve.clone();
    Y.cerceve.multiply(Y.yerel([0, 0, uz / 2 + 0.01], [0, Math.PI, 0]));
    kit.kemer(0, -1.2, 1.5, 1.9, { mal: 'ahsap', renk: 0x3a2a1f }, 0xaeb6c0);
    for (const x of [-3.3, 3.3]) kit.kemer(x, -0.5, 1.15, 1.4, { mal: 'ahsap', renk: 0x201c19 }, 0xaeb6c0);
    Y.kutu('beton', [0, -1.35, -0.5], [w * 2 + 0.6, 0.3, 1.2], { renk: 0xbfc3c7, seviye: 'orta' });
    Y.cerceve.copy(once);
    // Kıyıyı koruyan iri taşlar
    for (let i = 0; i < 15; i++) { const x = -w - 1 + (i * (w * 2 + 2)) / 14, b = 0.5 + ((i * 7) % 5) * 0.11; Y.geo('kumtasi', KAYA, Y.yerel([x, -2.3, uz / 2 + 1.1 + ((i * 3) % 4) * 0.45], [i, i * 2.1, 0]).scale(new THREE.Vector3(b * 1.3, b, b)), { renk: ACIK_TAS, seviye: 'orta' }); }
  }
}
const KAYA = new THREE.IcosahedronGeometry(1, 1);

/** Sahanlıktan parka inen taş kaplı eğimli yol. h0: karadaki, h1: nehir tarafındaki yükseklik. */
function rampa(kit: YapiKiti, uz: number, h0: number, h1: number): void {
  const Y = kit.y, w = KOPRU.rampaYari, aci = Math.atan2(h1 - h0, uz), P = (x: number, h: number, z: number): V3 => [x, h, z];
  Y.dortgen('parke', [P(-w, h1 + 0.03, uz / 2), P(w, h1 + 0.03, uz / 2), P(w, h0 + 0.03, -uz / 2), P(-w, h0 + 0.03, -uz / 2)], { renk: 0xc8ccd2, seviye: 'hep' });
  // Rampanın dibinden park yoluna uzanan döşeme
  if (h0 < 0.2) Y.dortgen('parke', [P(-w, h0 + 0.02, -uz / 2), P(w, h0 + 0.02, -uz / 2), P(w + 1.6, 0.045, -uz / 2 - 4.4), P(-w - 1.6, 0.045, -uz / 2 - 4.4)], { renk: 0xc8ccd2, seviye: 'hep' });
  for (const s of [-1, 1]) {
    const x = s * (w + 0.18), k: [V3, V3, V3, V3] = [P(x, -2.6, -uz / 2), P(x, -2.6, uz / 2), P(x, h1, uz / 2), P(x, h0, -uz / 2)];
    Y.dortgen('kumtasi', s < 0 ? k : [k[1], k[0], k[3], k[2]], { renk: GRI_TAS, seviye: 'hep' });
    Y.kutu('beton', [s * w, (h0 + h1) / 2 + 0.01, 0], [0.42, 0.14, Math.hypot(uz, h1 - h0) + 0.03], { renk: 0xc4c8cc, donus: [-aci, 0, 0], seviye: 'orta' });
    if (h1 > 0.5) tasKorkuluk(kit, [s * w, h0, -uz / 2], [s * w, h1, uz / 2]);
  }
  Y.engel([0, (h0 + h1) / 2 - 0.22, 0], [w * 2 + 0.4, 0.5, Math.hypot(uz, h1 - h0) + 0.06], [-aci, 0, 0]);
  if (h1 > 1.4) Y.engel([0, h0 / 2 - 1.2, 0], [w * 2, h0 + 2, uz]);
}
