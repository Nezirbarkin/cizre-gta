import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { SEYIR, duzY } from './harita';
import { kemerliDuvar, kemerTepesi } from './kemerler';
import { TABELALAR, tabelaUv, type TabelaAdi } from './tabelaDuzeni';
import type { YapiKiti } from './yapiKiti';
import type { Esya } from './yerlesim';
import type { V3, Yigin } from './yigin';

export type SehirEsyaTuru = 'ciftLamba' | 'durak' | 'levha' | 'saha' | 'balya' | 'bariyer' | 'kmTasi' | 'seyirTerasi' | 'lastikYigini' | 'varil' | 'bilgi';
const KOYU = 0x2b2a28, CELIK = 0x9aa0a3;

/** Yeni mahallenin, sanayinin ve şehir dışının eşyaları. Yerel +z eşyanın baktığı yöndür. */
export function sehirEsyasi(kit: YapiKiti, e: Esya, r: () => number): void {
  const Y = kit.y;
  switch (e.tur as SehirEsyaTuru) {
    case 'ciftLamba': ciftLamba(Y); break;
    case 'durak': durak(kit); break;
    case 'levha': levha(Y, e.yazi!); break;
    case 'bilgi': bilgi(Y, e.yazi!); break;
    case 'saha': saha(Y); break;
    case 'balya': balya(Y, r); break;
    case 'bariyer': bariyer(Y, e); break;
    case 'kmTasi': Y.kutu('beton', [0, 0.35, 0], [0.16, 0.8, 0.3], { renk: 0xf2efe6, seviye: 'orta' }); Y.kutu('beton', [0, 0.68, 0], [0.17, 0.16, 0.31], { renk: 0xc0392b, seviye: 'orta' }); Y.engel([0, 0.35, 0], [0.16, 0.8, 0.3]); break;
    case 'seyirTerasi': seyirTerasi(Y); break;
    case 'lastikYigini':
      for (const [x, z, n] of [[0, 0, 5], [0.64, 0.1, 3], [0.25, 0.6, 4]] as const) { for (let i = 0; i < n; i++) kit.model('lastik', [x, i * 0.2, z], i * 0.8); Y.silindir('plastik', [x, n * 0.1, z], 0.29, n * 0.2, { renk: 0x1b1b1b, kenar: 10, seviye: 'orta' }); Y.engel([x, n * 0.1, z], [0.6, n * 0.2, 0.6]); }
      break;
    case 'varil':
      for (const [x, z, c] of [[0, 0, 0x2f5d73], [0.62, 0.1, 0xa5422a], [0.3, 0.58, 0x53603a]] as const) { Y.silindir('metal', [x, 0.44, z], 0.29, 0.88, { renk: c, kenar: 14, engel: true }); for (const h of [0.3, 0.58]) Y.silindir('metal', [x, h, z], 0.302, 0.03, { renk: c, kenar: 14 }); }
      break;
  }
}

/** Yazılı yüzey; yerel +z yönüne bakar. */
export function levhaYuzu(Y: Yigin, k: V3, en: number, ad: TabelaAdi): void {
  const [x, y, z] = k, w = en / 2, h = en / 11.2;
  Y.dortgen('tabela', [[x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z]], { uv: tabelaUv(ad) });
  Y.kutu('plastik', [x, y, z - 0.045], [en + 0.06, h * 2 + 0.06, 0.07], { renk: TABELALAR[ad].zemin, seviye: 'hep' });
}

/** Refüjdeki çift kollu yüksek lamba; kollar yola dik uzanır. */
function ciftLamba(Y: Yigin): void {
  Y.silindir('beton', [0, 0.28, 0], 0.24, 0.56, { renk: 0xc9c4b8, kenar: 8, seviye: 'orta' });
  Y.cubuk('metal', [0, 0.2, 0], [0, 8.4, 0], 0.08, { renk: 0x8a9094, kenar: 7, seviye: 'hep' });
  for (const s of [-1, 1]) {
    Y.cubuk('metal', [0, 8.2, 0], [s * 1.9, 8.75, 0], 0.045, { renk: 0x8a9094, seviye: 'orta' });
    Y.kutu('metal', [s * 2.25, 8.76, 0], [0.8, 0.1, 0.28], { renk: 0x6c7276, seviye: 'orta' });
    Y.kutu('plastik', [s * 2.27, 8.7, 0], [0.62, 0.03, 0.2], { renk: 0xf4efdf, seviye: 'orta', parlak: PARLAK.lamba });
    Y.isik([s * 2.27, 8.66, 0], 'bulvarLamba');
  }
  Y.engel([0, 3, 0], [0.26, 6, 0.26]);
}

/** Dolmuş durağı: camlı, oturaklı küçük gölgelik ve direkte levha. */
function durak(kit: YapiKiti): void {
  const Y = kit.y, w = 1.6, d = 1.05, h = 2.35, y = 0.13;
  for (const s of [-1, 1]) for (const z of [-d / 2, d / 2]) { Y.kutu('metal', [s * w, y + h / 2, z], [0.07, h, 0.07], { renk: 0x3c4a52, seviye: 'orta' }); Y.engel([s * w, y + h / 2, z], [0.1, h, 0.1]); }
  Y.kutu('metal', [0, y + h + 0.05, 0.08], [w * 2 + 0.5, 0.1, d + 0.55], { renk: 0x2f5f73, seviye: 'hep' });
  Y.kutu('cam', [0, y + 1.25, -d / 2], [w * 2 - 0.1, 1.7, 0.03], { renk: 0x8fb0b8, seviye: 'orta' });
  Y.kutu('cam', [-w, y + 1.25, 0], [0.03, 1.7, d - 0.1], { renk: 0x8fb0b8, seviye: 'orta' });
  Y.engel([0, y + 1.2, -d / 2], [w * 2, 2.4, 0.08]);
  Y.kutu('ahsap', [0, y + 0.46, -d / 2 + 0.26], [w * 2 - 0.5, 0.06, 0.36], { renk: 0x9a6b3c, seviye: 'orta' });
  for (const s of [-1, 1]) Y.kutu('metal', [s * (w - 0.5), y + 0.22, -d / 2 + 0.26], [0.05, 0.44, 0.3], { renk: KOYU });
  Y.engel([0, y + 0.24, -d / 2 + 0.26], [w * 2 - 0.5, 0.5, 0.36]);
  levhaYuzu(Y, [0, y + h + 0.3, d / 2 + 0.36], 2.3, 'durak');
  Y.kutu('plastik', [0, y + h - 0.03, 0], [1.1, 0.04, 0.14], { renk: 0xf4efdf, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([0, y + h - 0.1, 0.2], 'parkLamba');
}

/** Yol kenarındaki iki ayaklı yer levhası. */
function levha(Y: Yigin, ad: TabelaAdi): void {
  for (const s of [-1, 1]) { Y.cubuk('metal', [s * 0.8, 0, -0.06], [s * 0.8, 2.5, -0.06], 0.035, { renk: CELIK, kenar: 6, seviye: 'orta' }); Y.engel([s * 0.8, 1.2, -0.06], [0.08, 2.4, 0.08]); }
  levhaYuzu(Y, [0, 2.25, 0], 2.7, ad);
}

/** Simge yapıların önündeki alçak tanıtım levhası. */
function bilgi(Y: Yigin, ad: TabelaAdi): void {
  for (const s of [-1, 1]) Y.kutu('ahsap', [s * 0.86, 0.75, -0.06], [0.09, 1.5, 0.09], { renk: 0x5a3f28, seviye: 'orta' });
  levhaYuzu(Y, [0, 1.3, 0], 1.7, ad);
  Y.kutu('ahsap', [0, 1.52, -0.05], [2, 0.06, 0.22], { renk: 0x5a3f28, seviye: 'orta' });
  Y.engel([0, 0.75, -0.05], [1.9, 1.5, 0.12]);
}

/** Tel örgülü basketbol sahası; uzun ekseni yerel z boyunca. */
function saha(Y: Yigin): void {
  const w = 7.5, d = 13, h = 3.2;
  Y.dortgen('beton', [[-w, 0.03, d], [w, 0.03, d], [w, 0.03, -d], [-w, 0.03, -d]], { renk: new THREE.Color(0.32, 0.62, 0.42), seviye: 'hep' });
  Y.dortgen('beton', [[-w + 1, 0.036, d - 1], [w - 1, 0.036, d - 1], [w - 1, 0.036, -d + 1], [-w + 1, 0.036, -d + 1]], { renk: new THREE.Color(1.1, 0.42, 0.24), seviye: 'hep' });
  const cizgi = (x: number, z: number, en: number, boy: number) => Y.kutu('plastik', [x, 0.04, z], [en, 0.012, boy], { renk: 0xf0ede4, seviye: 'orta' });
  for (const s of [-1, 1]) { cizgi(s * (w - 1), 0, 0.07, (d - 1) * 2); cizgi(0, s * (d - 1), (w - 1) * 2, 0.07); cizgi(s * 1.8, d - 3.9, 0.07, 5.8); cizgi(s * 1.8, -d + 3.9, 0.07, 5.8); cizgi(0, s * (d - 6.8), 3.6, 0.07); }
  cizgi(0, 0, (w - 1) * 2, 0.07);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, b = a + 0.393; Y.cubuk('plastik', [Math.cos(a) * 1.8, 0.042, Math.sin(a) * 1.8], [Math.cos(b) * 1.8, 0.042, Math.sin(b) * 1.8], 0.035, { renk: 0xf0ede4, kenar: 3, seviye: 'orta' }); }
  for (const s of [-1, 1]) {
    const z = s * (d - 0.9);
    Y.cubuk('metal', [0, 0, z], [0, 3.3, z - s * 0.2], 0.08, { renk: 0x2d4a6b, kenar: 7, seviye: 'hep' });
    Y.cubuk('metal', [0, 3.2, z - s * 0.2], [0, 3.4, z - s * 1.2], 0.05, { renk: 0x2d4a6b, seviye: 'orta' });
    Y.kutu('plastik', [0, 3.45, z - s * 1.25], [1.8, 1.05, 0.05], { renk: 0xf4f2ea, seviye: 'hep' });
    Y.kutu('plastik', [0, 3.25, z - s * 1.285], [0.6, 0.45, 0.02], { renk: 0xc0392b, seviye: 'orta' });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = a + 0.628, R = 0.23, P = (t: number): V3 => [Math.cos(t) * R, 3.05, z - s * 1.54 + Math.sin(t) * R]; Y.cubuk('metal', P(a), P(b), 0.014, { renk: 0xd9531e, seviye: 'orta' }); if (i % 2) Y.cubuk('kumas', P(a), [Math.cos(a) * 0.13, 2.65, z - s * 1.54 + Math.sin(a) * 0.13], 0.006, { renk: 0xf0ede4 }); }
    Y.engel([0, 1.7, z], [0.2, 3.4, 0.2]);
  }
  // Tel örgü: yan ortalarında geçit
  const tel = (a: V3, b: V3) => {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / 2.4)), x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2, boyuna = Math.abs(b[2] - a[2]) > 1;
    for (let i = 0; i <= n; i++) Y.cubuk('metal', [a[0] + ((b[0] - a[0]) * i) / n, 0, a[2] + ((b[2] - a[2]) * i) / n], [a[0] + ((b[0] - a[0]) * i) / n, h, a[2] + ((b[2] - a[2]) * i) / n], 0.03, { renk: 0x3d6b52, seviye: 'orta' });
    for (const y of [0.1, h / 2, h]) Y.cubuk('metal', [a[0], y, a[2]], [b[0], y, b[2]], 0.022, { renk: 0x3d6b52, seviye: 'orta' });
    for (let i = 0, k = Math.round(l / 0.34); i < k; i++) for (const s of [-1, 1]) { const t = (i + 0.5) / k, c: V3 = [a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t], q = (h / 2) * 0.32; Y.cubuk('metal', [c[0] - (boyuna ? 0 : q * s), 0.1, c[2] - (boyuna ? q * s : 0)], [c[0] + (boyuna ? 0 : q * s), h, c[2] + (boyuna ? q * s : 0)], 0.004, { renk: 0x6b8f7c, kenar: 3, seviye: 'ince' }); }
    Y.engel([x, h / 2, z], [boyuna ? 0.08 : l, h, boyuna ? l : 0.08]);
  };
  for (const s of [-1, 1]) { tel([-w, 0, s * d], [w, 0, s * d]); tel([s * w, 0, -d], [s * w, 0, -1.4]); tel([s * w, 0, 1.4], [s * w, 0, d]); }
}

/** Yatık yuvarlak saman balyası. */
function balya(Y: Yigin, r: () => number): void {
  const R = 0.62 + r() * 0.08;
  Y.silindir('kumas', [0, R - 0.03, 0], R, 1.25, { renk: new THREE.Color(0.62, 0.45, 0.17), donus: [0, 0, Math.PI / 2], kenar: 14, seviye: 'hep' });
  for (const s of [-1, 1]) for (const [q, t] of [[0.8, 0.48], [0.5, 0.36], [0.22, 0.5]] as const) Y.silindir('kumas', [s * 0.628, R - 0.03, 0], R * q, 0.02, { renk: new THREE.Color(0.66 * t * 2, 0.5 * t * 2, 0.2 * t * 2), donus: [0, 0, Math.PI / 2], kenar: 14, seviye: 'orta' });
  for (const x of [-0.35, 0, 0.35]) Y.silindir('kumas', [x, R - 0.03, 0], R + 0.008, 0.03, { renk: 0x8a6a34, donus: [0, 0, Math.PI / 2], kenar: 14 });
  Y.engel([0, R - 0.03, 0], [1.25, R * 1.75, R * 1.75]);
}

/** Dağ yolunun çelik bariyeri; zeminin eğimini izler. */
function bariyer(Y: Yigin, e: Esya): void {
  const a: V3 = [e.x, duzY(e.x, e.z), e.z], b: V3 = [e.uc![0], duzY(...e.uc!), e.uc![1]], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  Y.cerceve.identity();
  const yon = Math.atan2(dx, dz), aci = -Math.asin(dy / l), orta = (h: number): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h, (a[2] + b[2]) / 2];
  Y.cerceve.copy(new THREE.Matrix4().makeRotationY(yon).multiply(new THREE.Matrix4().makeRotationX(aci))).setPosition(...orta(0));
  Y.kutu('metal', [0, 0.62, 0], [0.05, 0.3, l + 0.08], { renk: 0xb9bfc2, seviye: 'hep' });
  for (const h of [0.55, 0.69]) Y.kutu('metal', [0, h, 0], [0.1, 0.07, l + 0.06], { renk: 0xcfd4d6, seviye: 'orta' });
  Y.kutu('metal', [0, 0.3, -l / 2 + 0.05], [0.11, 0.9, 0.11], { renk: 0x8b9194, seviye: 'orta' });
  Y.kutu('plastik', [0, 0.62, -l / 2 + 0.05], [0.13, 0.06, 0.04], { renk: 0xe0a526, seviye: 'orta' });
  Y.engel([0, 0.45, 0], [0.14, 1.1, l + 0.1]);
}

/** Cudi'ye bakan yarım daire teras: taş döşeme, doğuda taş korkuluk, dürbün. Doğu yerel +x yönüdür. */
function seyirTerasi(Y: Yigin): void {
  const R = SEYIR.r + 0.6, n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (t: number, q: number, h: number): V3 => [Math.cos(t) * q, h, Math.sin(t) * q];
    Y.dortgen('parke', [P(b, 0.01, 0.05), P(b, R, 0.05), P(a, R, 0.05), P(a, 0.01, 0.05)], { renk: 0xe9dcc4, seviye: 'hep' });
    if (Math.cos((a + b) / 2) > -0.28) {
      const m = (a + b) / 2, l = 2 * R * Math.sin(Math.PI / n), k: V3 = [Math.cos(m) * R, 0.45, Math.sin(m) * R];
      Y.kutu('bazalt', k, [0.4, 1.1, l + 0.12], { renk: new THREE.Color(1.5, 1.4, 1.2), donus: [0, -m, 0], seviye: 'hep' });
      Y.kutu('kumtasi', [k[0], 1.03, k[2]], [0.52, 0.1, l + 0.14], { renk: 0xe8d7b4, donus: [0, -m, 0], seviye: 'orta' });
      Y.engel([k[0], 0.4, k[2]], [0.44, 1.4, l + 0.12], [0, -m, 0]);
    }
  }
  // Seyir dürbünü
  Y.silindir('metal', [R - 1.3, 0.6, 0], 0.09, 1.2, { renk: 0x3d5a4a, kenar: 8, seviye: 'orta', engel: true });
  Y.kutu('metal', [R - 1.25, 1.35, 0], [0.55, 0.26, 0.34], { renk: 0x3d5a4a, donus: [0, 0, 0.1], seviye: 'orta' });
  for (const z of [-0.09, 0.09]) Y.silindir('metal', [R - 0.92, 1.385, z], 0.07, 0.22, { renk: 0x22302a, donus: [0, 0, -Math.PI / 2 + 0.1], kenar: 10, seviye: 'orta' });
}

/** Eski mahallenin güney ucundaki kemerli taş geçit; araç da geçer. */
export function kemerliGecit(Y: Yigin): void {
  const kalin = 0.9, h = 6;
  Y.cerceve.multiply(Y.yerel([0, 0, -kalin / 2]));
  kemerliDuvar(Y, { x0: -4.1, x1: 4.1, h, kalin, aciklik: [{ x: 0, en: 4.5, duz: 2.5 }], mal: 'bazalt', cerceve: { mal: 'kumtasi', renk: 0xe8d7b4, en: 0.34 } });
  Y.kutu('kumtasi', [0, h + 0.08, kalin / 2], [8.4, 0.18, kalin + 0.24], { renk: 0xe8d7b4, seviye: 'hep' });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) Y.kutu('kumtasi', [s * 2.42, 0.15 + i * 0.29, -0.02], [0.34 + (i % 2) * 0.12, 0.27, 0.08], { renk: 0xe8d7b4, seviye: 'orta' });
  Y.kutu('kumtasi', [0, kemerTepesi(4.5, 2.5) + 0.55, -0.03], [1.9, 0.42, 0.08], { renk: 0xf0e2c4, seviye: 'orta' });
  Y.engel([0, 18, kalin / 2], [8.2, 24, kalin]);
}
