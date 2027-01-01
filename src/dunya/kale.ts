import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { tohumlu } from '../cekirdek/matematik';
import { uzak2, type N2 } from './geo2';
import type { V3 } from './yigin';
import type { YapiKiti } from './yapiKiti';

/*
 * Birca Belek (Cizre Kalesi). Surların, kulenin, burcun ve kışlanın yeri OpenStreetMap'ten 0,6 ölçekle alındı;
 * taş sıraları ve biçimler fotoğraflara göre kuruldu. Yükseklikler yaklaşıktır, iç mekânlar yoktur.
 */
type SurTuru = 'moloz' | 'bazalt' | 'alcak';
export type KaleParcasi = { x: number; z: number; pay: number } & (
  | { tur: 'sur'; a: N2; b: N2; h: number; stil: SurTuru; no: number; kapi?: boolean }
  | { tur: 'teras'; x0: number; x1: number }
  | { tur: 'kule' | 'burc' | 'rampa' | 'muze' | 'salon' | 'kisla' });

/** Avlunun toprak seviyesinden yüksekliği. */
const TERAS = 3.4, TERAS_BAS = 138, TERAS_SON = 191;
const KUZEY: readonly N2[] = [[137, -287], [143.5, -300], [147.5, -301], [159, -295], [161, -300], [204, -284]], GUNEY: readonly N2[] = [[129, -284], [172, -267], [199, -263], [203, -262.4]];
const RAMPA = { ust: [190.8, -273.2] as N2, alt: [212, -271] as N2, yari: 3 };
const ara = (c: readonly N2[], x: number): number => { let i = 0; while (i + 2 < c.length && c[i + 1][0] < x) i++; const [a, b] = [c[i], c[i + 1]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); };
const KREM = new THREE.Color(1.42, 1.42, 1.36), KULE_KREM = new THREE.Color(1.7, 1.75, 1.72), SIYAH = new THREE.Color(0.8, 0.82, 0.86), MOLOZ = new THREE.Color(2.7, 2.05, 1.45), GRI = new THREE.Color(1.5, 1.5, 1.5), KIRIK = new THREE.Color(1.15, 1.0, 0.82);

/** Kale girişinin rampası ve duvar dibi; araç girmesin diye buraya dubalar konur. */
export const KALE_DUBALARI: readonly N2[] = [-2.5, -1.25, 0, 1.25, 2.5].map((k) => [212.4 - k * 0.094, -271 + k]);
/** Kuzey surunun önündeki palmiye sırası. */
export const KALE_PALMIYELERI: readonly N2[] = Array.from({ length: 6 }, (_, i) => { const x = 164 + i * 7; return [x - 2, ara(KUZEY, x) - 6.2]; });
/** Avluyu parktan ayıran demirli alçak duvar; ortasında yaya geçidi. */
export const AVLU_CITI: readonly (readonly [N2, N2])[] = [[[104, -243.2], [113.4, -243.2]], [[119, -241.2], [127.5, -246]], [[127.5, -246], [146, -253.4]], [[148.6, -254.5], [165.5, -263]], [[165.5, -263], [166.8, -267.4]]];

export const KALE: readonly KaleParcasi[] = (() => {
  const l: KaleParcasi[] = [], r = tohumlu(1185);
  const sur = (n: readonly N2[], h: number, stil: SurTuru, kapi?: number) => {
    for (let i = 0; i + 1 < n.length; i++) {
      const [a, b] = [n[i], n[i + 1]], boy = uzak2(a, b), k = Math.max(1, Math.round(boy / 8)), P = (t: number): N2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      for (let j = 0; j < k; j++) { const p = P(j / k), q = P((j + 1) / k); l.push({ tur: 'sur', x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, pay: boy / k / 2 + 1, a: p, b: q, h: h + (r() - 0.5) * 0.7, stil, no: Math.floor(r() * 1e6), kapi: kapi === i && j === (k >> 1) }); }
    }
  };
  // Dış yüz hep çizginin solunda kalacak sırada
  sur([[147.6, -301], [159, -295], [161, -300], [189, -289.6]], 6.6, 'moloz');
  sur([[201.5, -262.6], [199, -263], [172, -267], [129, -284]], 8, 'bazalt', 1);
  sur([[129, -284], [127, -286], [132, -288], [137, -287], [142.6, -299]], 6.4, 'moloz');
  sur([[103, -244], [106, -247], [110, -248], [124, -273], [129, -284]], 4.2, 'alcak');
  sur([[191, -287.5], [191, -276.9]], 4.5, 'bazalt');
  sur([[191, -269.5], [191, -264.8]], 4.5, 'bazalt');
  for (let i = 0, n = 16; i < n; i++) { const x0 = TERAS_BAS + ((TERAS_SON - TERAS_BAS) * i) / n, x1 = TERAS_BAS + ((TERAS_SON - TERAS_BAS) * (i + 1)) / n, x = (x0 + x1) / 2; l.push({ tur: 'teras', x, z: (ara(KUZEY, x) + ara(GUNEY, x)) / 2, pay: 14, x0, x1 }); }
  l.push({ tur: 'kule', x: 144.6, z: -303, pay: 5 }, { tur: 'burc', x: 204.5, z: -259.5, pay: 5.5 }, { tur: 'rampa', x: 201.4, z: -272.1, pay: 11 }, { tur: 'muze', x: 196, z: -283.5, pay: 9 }, { tur: 'salon', x: 139.7, z: -273.2, pay: 14 }, { tur: 'kisla', x: 121.6, z: -254.8, pay: 15 });
  return l;
})();

/** Kuzey surunun doğrultusu; kule, müze ve salon da ona koşuttur. */
const DOGRULTU = -Math.atan2(16, 43);

export function kaleKur(kit: YapiKiti, p: KaleParcasi): void {
  const Y = kit.y, yer = (yon: number) => { Y.cerceve.copy(new THREE.Matrix4().makeRotationY(yon)).setPosition(p.x, 0, p.z); };
  switch (p.tur) {
    case 'sur': yer(Math.atan2(p.a[1] - p.b[1], p.b[0] - p.a[0])); surKur(kit, uzak2(p.a, p.b), p.h, p.stil, p.no, !!p.kapi); break;
    case 'teras': Y.cerceve.identity(); terasKur(kit, p.x0, p.x1); break;
    case 'kule': yer(DOGRULTU); kuleKur(kit); break;
    case 'burc': yer(0); burcKur(kit); break;
    case 'rampa': rampaKur(kit); break;
    case 'muze': yer(DOGRULTU); muzeKur(kit); break;
    case 'salon': yer(DOGRULTU + Math.PI); uzunYapi(kit, 26, 6.6, 5.4, 6); break;
    case 'kisla': yer(Math.atan2(-30, -13) ); uzunYapi(kit, 28, 5.2, 4.1, 8); break;
  }
}

/** Sur dilimi: yerel x boyunca, dış yüzü eksi z'de. Üst kenarı yıkıktır. */
function surKur(kit: YapiKiti, l: number, h: number, stil: SurTuru, no: number, kapi: boolean): void {
  const Y = kit.y, r = tohumlu(no), kal = stil === 'alcak' ? 0.9 : 1.5, n = Math.max(1, Math.round(l / 2.1));
  if (stil === 'bazalt') {
    // Düzgün bazalt sıralar, tepede dökülmüş açık renkli moloz
    Y.kutu('bazalt', [0, h * 0.4 - 0.3, 0], [l + 0.5, h * 0.8 + 0.6, kal], { renk: GRI, seviye: 'hep' });
    Y.kutu('bazalt', [0, 0.5, -0.12], [l + 0.4, 1.2, kal], { renk: SIYAH, seviye: 'orta' });
  } else if (stil === 'moloz') {
    // Altta siyah kesme taş, üstte toprak rengi moloz
    Y.kutu('bazalt', [0, 0.75, -0.1], [l + 0.4, 2.1, kal + 0.05], { renk: SIYAH, seviye: 'hep' });
    if (r() > 0.45) for (const y of [2.02, 2.72]) Y.kutu('kumtasi', [(r() - 0.5) * l * 0.4, y, -0.14], [l * (0.3 + r() * 0.3), 0.32, kal], { renk: KREM, seviye: 'orta' });
    for (let i = 0; i < 3; i++) Y.kutu('ahsap', [(r() - 0.5) * l * 0.8, 2.6 + r() * (h - 3.6), -kal / 2 + 0.02], [0.2, 0.22, 0.1], { renk: 0x17130f, seviye: 'orta' });
  }
  for (let i = 0; i < n; i++) {
    const w = l / n, x = -l / 2 + (i + 0.5) * w, tepe = h * (stil === 'bazalt' ? 0.86 + r() * 0.16 : 0.84 + r() * 0.2), alt = stil === 'bazalt' ? h * 0.78 : 0;
    Y.kutu('bazalt', [x, (tepe + alt) / 2 - 0.2, 0], [w + 0.25, tepe - alt + 0.4, kal * (0.86 + r() * 0.16)], { renk: stil === 'bazalt' ? KIRIK.clone().multiplyScalar(2.1) : MOLOZ.clone().multiplyScalar(0.9 + r() * 0.2), donus: [0, (r() - 0.5) * 0.05, 0], seviye: 'hep' });
    for (let k = 0; k < 3; k++) { const b = 0.35 + r() * 0.45; Y.geo('bazalt', KAYA, Y.yerel([x + (r() - 0.5) * w, tepe - 0.05, (r() - 0.5) * kal * 0.7], [r() * 3, r() * 3, 0]).scale(new THREE.Vector3(b, b * 0.6, b * 0.8)), { renk: MOLOZ, seviye: 'orta' }); }
    if (r() > 0.4) Y.geo('ot', KARE, Y.yerel([x, tepe + 0.15, 0], [0, r() * 3, 0]).scale(new THREE.Vector3(0.9, 0.6, 1)), { renk: new THREE.Color(0.95, 0.8, 0.45), tekDoku: true, merkez: [0, -3, 0] });
  }
  if (kapi) {
    // Surun ortasındaki küçük kemerli, kapalı kapı
    Y.cerceve.multiply(Y.yerel([0, 0, -kal / 2 - 0.12]));
    kit.kemer(0, 0, 1.3, 1.75, { mal: 'ahsap', renk: 0x4a3222 }, 0x9aa0a6);
    Y.cerceve.multiply(Y.yerel([0, 0, kal / 2 + 0.12]));
  }
  Y.engel([0, h / 2 - 0.1, 0], [l + 0.3, h + 0.2, kal]);
}
const KAYA = new THREE.IcosahedronGeometry(1, 0), KARE = new THREE.PlaneGeometry(1, 1);

/** İç kalenin yükseltilmiş avlusu: kuru ot, taş döşeli yol. */
function terasKur(kit: YapiKiti, x0: number, x1: number): void {
  const Y = kit.y, x = (x0 + x1) / 2, r = tohumlu(Math.round(x * 10)), n0 = ara(KUZEY, x0), n1 = ara(KUZEY, x1), s0 = ara(GUNEY, x0), s1 = ara(GUNEY, x1), n = ara(KUZEY, x), s = ara(GUNEY, x);
  Y.dortgen('toprak', [[x0, TERAS, s0], [x1, TERAS, s1], [x1, TERAS, n1], [x0, TERAS, n0]], { renk: 0xf0d8a4, seviye: 'hep' });
  Y.engel([x, TERAS / 2 - 0.5, (n + s) / 2], [x1 - x0 + 0.1, TERAS + 1, s - n]);
  // Arnavut kaldırımı yol rampanın başından batıya uzanır.
  const yol = (q: number) => RAMPA.ust[1] - (RAMPA.ust[0] - q) * 0.3;
  if (x0 > 144) {
    Y.dortgen('parke', [[x0, TERAS + 0.02, yol(x0) + 1.3], [x1, TERAS + 0.02, yol(x1) + 1.3], [x1, TERAS + 0.02, yol(x1) - 1.3], [x0, TERAS + 0.02, yol(x0) - 1.3]], { renk: 0xbfb7a8, seviye: 'hep' });
    for (const k of [-1.35, 1.35]) Y.kutu('kumtasi', [x, TERAS + 0.05, yol(x) + k], [Math.hypot(x1 - x0, yol(x1) - yol(x0)) + 0.02, 0.14, 0.2], { renk: KREM, donus: [0, -Math.atan2(yol(x1) - yol(x0), x1 - x0), 0], seviye: 'orta' });
    if (Math.round(x0) % 3 === 0) kaleLamba(kit, x, TERAS, yol(x) - 1.9);
  }
  for (let i = 0; i < 9; i++) { const z = n + 1.6 + r() * (s - n - 3.2), X = x0 + r() * (x1 - x0), t = 0.8 + r() * 0.4; if (Math.abs(z - yol(X)) > 1.8) Y.geo('ot', KARE, Y.yerel([X, TERAS + 0.17, z], [0, r() * 3.14, 0]).scale(new THREE.Vector3(1.1, 0.45 + r() * 0.25, 1)), { renk: new THREE.Color(0.95 * t, 0.78 * t, 0.42 * t), tekDoku: true, merkez: [X, TERAS - 3, z] }); }
  // Kazıda çıkan taşlar yol kenarında dizili durur.
  if (r() > 0.55) { const z = yol(x) + 3 + r() * 1.5; if (z < s - 1.5) { Y.kutu(r() > 0.5 ? 'kumtasi' : 'bazalt', [x, TERAS + 0.25, z], [0.9, 0.5, 0.55], { donus: [0, r(), 0], seviye: 'orta' }); Y.engel([x, TERAS + 0.25, z], [0.8, 0.5, 0.5]); } }
}

function kaleLamba(kit: YapiKiti, x: number, y: number, z: number): void {
  const Y = kit.y;
  Y.cubuk('metal', [x, y, z], [x, y + 3, z], 0.045, { renk: 0x1d1f21, kenar: 6, seviye: 'orta' });
  Y.silindir('plastik', [x, y + 3.1, z], 0.1, 0.24, { renk: 0xf1ebda, kenar: 8, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([x, y + 3.1, z], 'kaleLamba');
  Y.silindir('metal', [x, y + 3.25, z], 0.17, 0.07, { ust: 0.05, renk: 0x1d1f21, kenar: 8, seviye: 'orta' });
  Y.engel([x, y + 1.5, z], [0.14, 3, 0.14]);
}

/** Belek: bir sıra krem kireç taşı, bir sıra siyah bazalt örülü köşe kulesi. Batısı yıkık, içi moloz. */
function kuleKur(kit: YapiKiti): void {
  const Y = kit.y, r = tohumlu(33), E = 6.8, kal = 1.7, sira = 0.35, H = 36;
  for (let i = 0; i < H; i++) {
    const y = (i + 0.5) * sira, krem = i % 2 === 1, mal = krem ? 'kumtasi' : 'bazalt', renk = krem ? KULE_KREM : SIYAH;
    // Tepe düzensiz biter: köşede en yüksek, uçlara doğru alçalır.
    const bitis = (uz: number) => Math.max(0, (i - (H - 9)) * (0.34 + 0.1 * Math.sin(i * 2.3)) * uz), kuzey = E - bitis(0.9), dogu = E - bitis(1.1);
    if (kuzey > 0.6) Y.kutu(mal, [E / 2 - kuzey / 2, y, -E / 2 + kal / 2], [kuzey, sira + 0.004, kal], { renk, seviye: 'hep' });
    if (dogu > 0.6) Y.kutu(mal, [E / 2 - kal / 2 + 0.004, y, -E / 2 + dogu / 2 + 0.004], [kal, sira + 0.004, dogu], { renk, seviye: 'hep' });
    if (i < 32) { const g = E * (0.62 - Math.max(0, i - 20) * 0.03); Y.kutu('bazalt', [E / 2 - g / 2, y, E / 2 - 0.7], [g, sira + 0.01, 1.3 + (i % 3) * 0.12], { renk: i % 5 === 2 ? KIRIK : MOLOZ, seviye: 'hep' }); }
  }
  // Yıkık batı yanında görünen moloz çekirdek
  for (let i = 0; i < 26; i++) { const y = r() * 8.4, b = 0.7 + r() * 0.9; Y.geo('bazalt', KAYA, Y.yerel([-E / 2 + 1 + (y / 8.4) * 2 + r() * 1.4, y, (r() - 0.5) * (E - 3.2)], [r() * 3, r() * 3, r() * 3]).scale(new THREE.Vector3(b, b * 0.8, b)), { renk: MOLOZ.clone().multiplyScalar(0.75 + r() * 0.4), seviye: 'hep' }); }
  Y.kutu('bazalt', [0.7, 3.2, 0.1], [E - 2.6, 6.8, E - 3], { renk: MOLOZ.clone().multiplyScalar(0.6), seviye: 'hep' });
  Y.kutu('bazalt', [-E / 2 + 0.5, 0.7, -0.4], [1.3, 2, E - 2.2], { renk: MOLOZ, seviye: 'hep' });
  for (let i = 0; i < 5; i++) Y.geo('ot', KARE, Y.yerel([-1 + r() * 3, 6.8, (r() - 0.5) * 3], [0, r() * 3, 0]).scale(new THREE.Vector3(1.1, 0.7, 1)), { renk: new THREE.Color(0.95, 0.8, 0.45), tekDoku: true, merkez: [0, 3, 0] });
  Y.engel([0, 6, 0], [E, 13, E]);
}

/** Güneydoğudaki yuvarlak, yukarı doğru hafifçe daralan bazalt burç. */
function burcKur(kit: YapiKiti): void {
  const Y = kit.y, R = 4.7, H = 9.6;
  Y.silindir('bazalt', [0, H / 2 - 0.3, 0], R, H + 0.6, { ust: R - 0.55, kenar: 28, renk: GRI, seviye: 'hep' });
  Y.silindir('bazalt', [0, 0.35, 0], R + 0.28, 0.9, { ust: R + 0.12, kenar: 28, renk: SIYAH, seviye: 'orta' });
  Y.silindir('bazalt', [0, H - 0.02, 0], R - 0.5, 0.3, { kenar: 28, renk: KIRIK.clone().multiplyScalar(2), seviye: 'hep' });
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.5; Y.kutu('ahsap', [Math.sin(a) * (R - 0.32), 6.6, Math.cos(a) * (R - 0.32)], [0.16, 0.95, 0.14], { renk: 0x14110e, donus: [0, a, 0], seviye: 'orta' }); }
  for (let i = 0; i < 4; i++) Y.engel([0, H / 2, 0], [R * 0.4 * 1.02, H, R * 1.95], [0, (i * Math.PI) / 4, 0]);
  Y.engel([0, H / 2, 0], [R * 1.45, H, R * 1.45]);
}

/** Doğudaki girişten terasa çıkan taş döşeli rampa. */
function rampaKur(kit: YapiKiti): void {
  const Y = kit.y, { ust, alt, yari } = RAMPA, dx = alt[0] - ust[0], dz = alt[1] - ust[1], l = Math.hypot(dx, dz), aci = Math.atan2(TERAS, l), L = Math.hypot(l, TERAS);
  // Yerel +z yokuş aşağı
  Y.cerceve.copy(new THREE.Matrix4().makeRotationY(Math.atan2(dx, dz))).setPosition((ust[0] + alt[0]) / 2, 0, (ust[1] + alt[1]) / 2);
  Y.dortgen('parke', [[-yari, 0.02, l / 2], [yari, 0.02, l / 2], [yari, TERAS + 0.02, -l / 2], [-yari, TERAS + 0.02, -l / 2]], { renk: 0xbfb7a8, seviye: 'hep' });
  Y.engel([0, TERAS / 2 - 0.24, 0], [yari * 2 + 0.6, 0.5, L], [aci, 0, 0]);
  for (const s of [-1, 1]) {
    const x = s * (yari + 0.2), n = 9;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, h = TERAS * (1 - t) + 0.62; Y.kutu('bazalt', [x, h / 2 - 0.2, -l / 2 + t * l], [0.45, h + 0.4, l / n + 0.02], { renk: GRI, seviye: 'hep' }); Y.kutu('kumtasi', [x, h + 0.02, -l / 2 + t * l], [0.55, 0.1, l / n + 0.02], { renk: KREM, seviye: 'orta' }); Y.engel([x, h / 2, -l / 2 + t * l], [0.45, h, l / n + 0.02]); }
  }
  for (const t of [0.15, 0.85]) kaleLamba(kit, yari + 0.75, 0, -l / 2 + t * l);
}

/** Siyah ve krem taşların sırayla dizildiği yuvarlak kemer. Cephe z = 0, dışı eksi z. */
function almasikKemer(kit: YapiKiti, x: number, y0: number, en: number, duz: number, c: number, ic: number): void {
  const Y = kit.y, R = en / 2, n = 11, m = Math.max(3, Math.round(duz / 0.36));
  Y.kutu('ahsap', [x, y0 + duz / 2, -0.03], [en, duz, 0.05], { renk: ic, seviye: 'orta' });
  Y.geo('ahsap', new THREE.CircleGeometry(R, 14, 0, Math.PI), Y.yerel([x, y0 + duz, -0.05], [0, Math.PI, 0]), { renk: ic, seviye: 'orta' });
  for (let i = 0; i < n; i++) { const a = (Math.PI * (i + 0.5)) / n, q = R + c / 2; Y.kutu(i % 2 ? 'bazalt' : 'kumtasi', [x + Math.cos(a) * q, y0 + duz + Math.sin(a) * q, -0.06], [c, (Math.PI * q) / n + 0.02, 0.16], { renk: i % 2 ? SIYAH : KREM, donus: [0, 0, a], seviye: 'orta' }); }
  for (const s of [-1, 1]) for (let i = 0; i < m; i++) Y.kutu(i % 2 ? 'kumtasi' : 'bazalt', [x + s * (R + c / 2), y0 + ((i + 0.5) * duz) / m, -0.06], [c, duz / m, 0.16], { renk: i % 2 ? KREM : SIYAH, seviye: 'orta' });
}

/** Kuzeydoğu köşesindeki yüksek salon: siyah bazalt, beyaz kuşaklar, kemerli pencereler, almaşık taşlı kapı. */
function muzeKur(kit: YapiKiti): void {
  const Y = kit.y, w = 7.4, d = 3.5, H = 9;
  Y.kutu('bazalt', [0, H / 2 - 0.2, 0], [w * 2, H + 0.4, d * 2], { renk: SIYAH, seviye: 'hep' });
  Y.engel([0, H / 2 + 1, 0], [w * 2, H + 2, d * 2]);
  for (const y of [1.15, 3.6, 6.05, 7.9]) Y.kutu('kumtasi', [0, y, 0], [w * 2 + 0.05, 0.36, d * 2 + 0.05], { renk: KREM, seviye: 'hep' });
  Y.kutu('kumtasi', [0, H - 0.08, 0], [w * 2 + 0.5, 0.22, d * 2 + 0.5], { renk: KREM, seviye: 'hep' });
  Y.kutu('kumtasi', [0, H - 0.3, 0], [w * 2 + 0.26, 0.22, d * 2 + 0.26], { renk: KREM, seviye: 'orta' });
  // Dış yüzün altındaki açık renkli onarım
  Y.kutu('kumtasi', [2.4, 1.9, -d - 0.02], [3.4, 2.4, 0.1], { renk: KREM, seviye: 'orta' });
  const once = Y.cerceve.clone(), yuz = (yon: number, uz: number, kur: () => void) => { Y.cerceve.copy(once).multiply(Y.yerel([Math.sin(yon) * -uz, 0, Math.cos(yon) * -uz], [0, yon, 0])); kur(); Y.cerceve.copy(once); };
  const pencere = (x: number, y: number) => { almasikKemer(kit, x, y, 0.95, 1.15, 0.26, 0x1d262b); for (const s of [-0.45, 0, 0.45]) Y.kutu('ahsap', [x + s, y + 0.75, -0.08], [0.07, 1.5, 0.05], { renk: 0x7a3a26, seviye: 'orta' }); Y.kutu('ahsap', [x, y + 1.12, -0.08], [0.95, 0.07, 0.05], { renk: 0x7a3a26, seviye: 'orta' }); Y.kutu('kumtasi', [x, y - 0.06, -0.12], [1.4, 0.12, 0.3], { renk: KREM, seviye: 'orta' }); };
  yuz(0, d, () => { for (const x of [-5, -2.4, 0.6, 3.2, 5.6]) pencere(x, 4.3); });
  yuz(Math.PI, d, () => { for (const x of [-5, -1.7, 1.7, 5]) pencere(x, 4.3); for (const x of [-3.4, 0, 3.4]) pencere(x, 1.5); });
  yuz(-Math.PI / 2, w, () => { almasikKemer(kit, 0, 0.15, 1.7, 2.1, 0.42, 0x4a2f1e); Y.kutu('metal', [0, 1.2, -0.08], [0.04, 2.1, 0.04], { renk: 0x1f1a16 }); for (const s of [-1, 1]) { pencere(s * 2.3, 4.3); Y.kutu('metal', [s * 0.35, 1.25, -0.09], [0.05, 0.2, 0.05], { renk: 0xb98a4a }); } Y.kutu('kumtasi', [0, 0.07, -0.6], [3, 0.14, 1.2], { renk: KREM, engel: true }); });
}

/** Alçak, uzun, kemer dizili taş yapı (kışla ve güney salonu). Kemerler eksi z yüzünde. */
function uzunYapi(kit: YapiKiti, boy: number, der: number, h: number, kemer: number): void {
  const Y = kit.y, adim = boy / kemer;
  Y.kutu('bazalt', [0, h / 2 - 0.2, 0], [boy, h + 0.4, der], { renk: GRI, seviye: 'hep' });
  Y.engel([0, h / 2 + 1, 0], [boy, h + 2, der]);
  Y.kutu('kumtasi', [0, h - 0.05, 0], [boy + 0.3, 0.26, der + 0.3], { renk: KREM, seviye: 'hep' });
  Y.kutu('beton', [0, h + 0.1, 0], [boy - 0.4, 0.12, der - 0.4], { renk: 0xbfb29c, seviye: 'hep' });
  for (let i = 0; i < kemer; i++) {
    const x = -boy / 2 + (i + 0.5) * adim, once = Y.cerceve.clone(), kapi = i % 3 === 1;
    Y.cerceve.multiply(Y.yerel([0, 0, -der / 2]));
    kit.kemer(x, 0, Math.min(1.9, adim * 0.56), h * 0.42, kapi ? { mal: 'ahsap', renk: 0x5a3a26 } : { mal: 'cam', renk: 0x222a2e }, 0xe9dcc0);
    if (!kapi) Y.kutu('bazalt', [x, 0.45, -0.03], [Math.min(1.9, adim * 0.56), 0.9, 0.08], { renk: SIYAH, seviye: 'orta' });
    Y.cerceve.copy(once);
  }
  // Önündeki taş döşeme
  const k: [V3, V3, V3, V3] = [[-boy / 2, 0.025, -der / 2 + 0.1], [boy / 2, 0.025, -der / 2 + 0.1], [boy / 2, 0.025, -der / 2 - 3.4], [-boy / 2, 0.025, -der / 2 - 3.4]];
  Y.dortgen('parke', k, { renk: 0xc4bcae, seviye: 'hep' });
}
