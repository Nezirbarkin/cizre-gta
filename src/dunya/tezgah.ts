import * as THREE from 'three';
import type { V3 } from './yigin';
import type { YapiKiti } from './yapiKiti';

const MEYVE = [0xc8412b, 0xe08a26, 0x6f9a35, 0xd9b83a, 0x7b2b45, 0x4f7d2c, 0xd8d3a0, 0xb52a2a];
const BAHARAT = [0xb5341c, 0xd48a1f, 0x7a2d14, 0xc9a13a, 0x5d6b2c, 0x3b1d12, 0xd9c7a0, 0x9c4a1c];
const KUMAS = [0x8d2f5a, 0x2f5f8f, 0xc9a23a, 0x2f7a5c, 0xb8402f, 0x5a3a86, 0xe6d9c0, 0x1f3354, 0xd97a9a, 0x3f8f98];
const YARIM_KURE = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);

/**
 * Dükkânın açık nişine ve önündeki kaldırıma mal dizer.
 * x: dükkân ortası, g: açıklık. Niş z = 0..0.85 arasında, tezgâh z = -0.75..0 arasındadır.
 */
export function tezgahKur(kit: YapiKiti, tip: string, x: number, g: number, r: () => number): void {
  const Y = kit.y, sec = <T>(l: T[]): T => l[Math.floor(r() * l.length)], q = g / 2;
  if (tip === 'meyve') {
    // Basamaklı manav tezgâhı
    for (let k = 0; k < 3; k++) {
      const z = 0.25 - k * 0.42, h = 0.95 - k * 0.27, n = Math.floor(g / 0.6);
      Y.kutu('ahsap', [x, h / 2, z], [g - 0.1, h, 0.42], { renk: 0x7d5a35 });
      for (let i = 0; i < n; i++) kit.kasa(x - ((n - 1) * 0.6) / 2 + i * 0.6, z, sec(MEYVE), h - 0.16);
    }
    Y.engel([x, 0.5, -0.4], [g, 1, 0.7]);
    raf(kit, x, g, r, [0xb8402f, 0x2f6d70, 0xe0b04a, 0xe8e0cc], 1.35, 2);
  } else if (tip === 'cuval') {
    const n = Math.floor(g / 0.52);
    for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) {
      const X = x - ((n - 1) * 0.52) / 2 + i * 0.52, z = 0.05 - s * 0.48, h = 0.78 - s * 0.3, renk = sec(BAHARAT);
      if (s === 0) Y.kutu('ahsap', [X, 0.18, z], [0.5, 0.36, 0.46], { renk: 0x6b4c2c });
      Y.silindir('kumas', [X, (s === 0 ? 0.36 : 0) + 0.21, z], 0.21, 0.42, { ust: 0.24, renk: 0xcdb892, kenar: 9 });
      Y.geo('toprak', YARIM_KURE, Y.yerel([X, h - 0.02, z]).scale(new THREE.Vector3(0.21, 0.13, 0.21)), { renk: new THREE.Color(renk).multiplyScalar(2.4), seviye: 'orta' });
    }
    Y.engel([x, 0.4, -0.3], [g, 0.8, 0.85]);
    raf(kit, x, g, r, BAHARAT, 1.25, 3);
    // Asılı kuru biber ve patlıcan dizileri
    for (let i = 0; i < Math.floor(g / 0.4); i++) {
      const X = x - q + 0.25 + i * 0.4, renk = i % 2 ? 0x8f1f12 : 0x3a1a22;
      for (let k = 0; k < 5; k++) Y.kutu('plastik', [X + (r() - 0.5) * 0.05, 2.28 - k * 0.11, -0.1], [0.07, 0.12, 0.07], { renk, donus: [r(), r(), r()], seviye: 'ince' });
      Y.kutu('plastik', [X, 2.06, -0.1], [0.09, 0.55, 0.06], { renk, seviye: 'orta' });
    }
  } else if (tip === 'kumas') {
    for (let k = 0; k < 6; k++) for (let i = 0; i < Math.floor(g / 0.3); i++) Y.kutu('kumas', [x - q + 0.2 + i * 0.3, 0.28 + k * 0.36, 0.6], [0.26, 0.3, 0.42], { renk: sec(KUMAS) });
    Y.kutu('ahsap', [x, 0.42, -0.25], [g - 0.5, 0.84, 0.6], { renk: 0x8a6237 });
    for (let i = 0; i < Math.floor((g - 0.6) / 0.24); i++) Y.silindir('kumas', [x - q + 0.42 + i * 0.24, 0.94, -0.25], 0.1, 0.62, { renk: sec(KUMAS), donus: [Math.PI / 2, 0, 0], kenar: 9 });
    Y.engel([x, 0.5, -0.25], [g - 0.4, 1.05, 0.65]);
    for (const s of [-1, 1]) Y.kutu('kumas', [x + s * (q - 0.15), 1.5, -0.12], [0.34, 1.5, 0.03], { renk: sec(KUMAS) });
  } else if (tip === 'hali') {
    for (const [i, s] of [-1, 0, 1].entries()) if (g > 2.6 || s) Y.kutu('kilim', [x + s * (g / 3.1), 1.28, i === 1 ? 0.5 : 0.1], [Math.min(1.15, g / 3.3), 1.9, 0.03], { tekDoku: true, renk: [0xffffff, 0xd8e4ff, 0xffe2c4][Math.floor(r() * 3)] });
    for (let i = 0; i < 4; i++) Y.silindir('kilim', [x - q + 0.4 + i * 0.27, 0.62, -0.32 + (i % 2) * 0.1], 0.12, 1.24, { tekDoku: true, renk: sec([0xffffff, 0xcfd8ff, 0xffd0b8]), kenar: 9, donus: [0.08, 0, 0] });
    Y.kutu('kilim', [x + q * 0.45, 0.12, -0.35], [q * 0.9, 0.24, 0.62], { tekDoku: true });
    Y.engel([x, 0.5, -0.3], [g - 0.3, 1, 0.6]);
  } else if (tip === 'bakir') {
    raf(kit, x, g, r, [0xb5622f, 0xc98246, 0x9a4f26, 0xd8b070], 0.3, 5, 'metal');
    Y.kutu('ahsap', [x, 0.36, -0.35], [g - 0.4, 0.72, 0.55], { renk: 0x5b4029 });
    for (let i = 0; i < Math.floor((g - 0.5) / 0.36); i++) {
      const X = x - q + 0.45 + i * 0.36, h = 0.18 + r() * 0.2;
      Y.silindir('metal', [X, 0.72 + h / 2, -0.35], 0.09, h, { ust: 0.14, renk: 0xc47a45, kenar: 10 });
      Y.silindir('metal', [X, 0.72 + h + 0.03, -0.35], 0.05, 0.06, { ust: 0.09, renk: 0xb56a38, kenar: 10 });
    }
    for (let i = 0; i < 5; i++) Y.silindir('metal', [x - q + 0.35 + (i * (g - 0.7)) / 4, 2.05, 0.02], 0.2 + (i % 2) * 0.05, 0.03, { renk: 0xcd8a52, donus: [Math.PI / 2, 0, 0], kenar: 14, seviye: 'orta' });
    Y.engel([x, 0.5, -0.35], [g - 0.4, 1, 0.6]);
  } else if (tip === 'aski') {
    for (const [z, h] of [[0.45, 1.95], [-0.38, 1.42]] as const) {
      Y.cubuk('metal', [x - q + 0.15, h, z], [x + q - 0.15, h, z], 0.02, { renk: 0xb9b5ac, seviye: 'orta' });
      for (let i = 0; i < Math.floor((g - 0.4) / 0.13); i++) Y.kutu('kumas', [x - q + 0.25 + i * 0.13, h - 0.42, z], [0.07, 0.75 + r() * 0.15, 0.42], { renk: sec(KUMAS), donus: [0, (r() - 0.5) * 0.2, 0], seviye: 'orta' });
    }
    for (const s of [-1, 1]) Y.cubuk('metal', [x + s * (q - 0.2), 0, -0.38], [x + s * (q - 0.2), 1.42, -0.38], 0.02, { renk: 0xb9b5ac });
    Y.engel([x, 0.7, -0.38], [g - 0.3, 1.4, 0.4]);
  } else if (tip === 'ekmek') {
    raf(kit, x, g, r, [0xdba761, 0xc98f4d, 0xe8c48a], 0.3, 5);
    Y.kutu('ahsap', [x, 0.42, -0.42], [Math.min(2.2, g - 0.5), 0.84, 0.5], { renk: 0x8a6237, engel: true });
    for (let i = 0; i < 18; i++) Y.silindir('kumas', [x - 0.85 + (i % 6) * 0.34, 0.86 + Math.floor(i / 6) * 0.045, -0.42 + (r() - 0.5) * 0.12], 0.17, 0.035, { renk: [0xdba761, 0xcf9550, 0xe4b877][i % 3], kenar: 12, seviye: 'orta' });
  } else if (tip === 'tepsi') {
    Y.kutu('ahsap', [x, 0.45, -0.3], [g - 0.4, 0.9, 0.62], { renk: 0xe6dcc8 });
    Y.kutu('ahsap', [x, 0.45, -0.62], [g - 0.6, 0.6, 0.03], { renk: 0x9a5a2a });
    for (let i = 0; i < Math.floor((g - 0.5) / 0.52); i++) {
      const X = x - q + 0.5 + i * 0.52, renk = sec([0xc07a24, 0xd69a3a, 0x7a3a14, 0x9fae4a, 0xf0e0bd]);
      Y.silindir('metal', [X, 0.93, -0.3], 0.24, 0.04, { renk: 0xc9c4b8, kenar: 14, seviye: 'orta' });
      for (let k = 0; k < 9; k++) Y.kutu('plastik', [X - 0.12 + (k % 3) * 0.12, 0.98, -0.42 + Math.floor(k / 3) * 0.12], [0.09, 0.06, 0.09], { renk, seviye: 'ince' });
      Y.silindir('plastik', [X, 0.96, -0.3], 0.2, 0.03, { renk, kenar: 10, seviye: 'orta' });
    }
    raf(kit, x, g, r, [0xe8d2a4, 0xa3522a, 0xd98f9a, 0xf4ead6], 1.1, 3);
    Y.engel([x, 0.5, -0.3], [g - 0.4, 1, 0.65]);
  } else if (tip === 'peynir') {
    Y.kutu('ahsap', [x, 0.42, -0.28], [g - 0.4, 0.84, 0.6], { renk: 0xdfe4dc });
    for (let i = 0; i < Math.floor((g - 0.5) / 0.36); i++) {
      const X = x - q + 0.42 + i * 0.36;
      if (i % 3 === 2) Y.silindir('plastik', [X, 1.0, -0.28], 0.13, 0.32, { renk: 0x3f6f8a, kenar: 12 });
      else Y.kutu('plastik', [X, 0.91, -0.28], [0.27, 0.14, 0.34], { renk: i % 3 ? 0xf3ecd6 : 0xe6c56a, seviye: 'orta' });
    }
    raf(kit, x, g, r, [0xefe6cc, 0xd9a83c, 0x4f6b2f, 0xf6f2e4], 1.1, 3);
    Y.engel([x, 0.5, -0.28], [g - 0.4, 1, 0.65]);
  } else if (tip === 'altin') {
    // Kadife yastıklar üstünde bilezik ve kolyeler
    for (let k = 0; k < 3; k++) Y.kutu('kumas', [x, 0.95 + k * 0.42, 0.18 + k * 0.17], [g - 0.2, 0.36, 0.05], { renk: 0x3b0f16, donus: [0.45, 0, 0], seviye: 'orta' });
    const g2 = new THREE.TorusGeometry(0.055, 0.012, 4, 9);
    for (let k = 0; k < 3; k++) for (let i = 0; i < Math.floor((g - 0.4) / 0.17); i++) Y.geo('metal', g2, Y.yerel([x - q + 0.28 + i * 0.17, 0.95 + k * 0.42 + (i % 2) * 0.08, 0.13 + k * 0.17], [0.45, 0, 0]), { renk: 0xffc23c, seviye: i % 2 ? 'ince' : 'orta' });
    Y.kutu('ahsap', [x, 0.36, 0.02], [g, 0.72, 0.1], { renk: 0x24332c });
    cerceve(kit, x, g, 0xb8923f);
  } else if (tip === 'vitrin') {
    cerceve(kit, x, g, 0x8f8b82);
    Y.kutu('ahsap', [x, 0.3, 0.06], [g, 0.6, 0.12], { renk: 0x7c776d });
    Y.kutu('plastik', [x - q * 0.35, 1.35, 0.7], [q * 0.9, 0.9, 0.04], { renk: 0xb9d0d6 });
    for (const s of [-0.4, 0.45]) { Y.kutu('kumas', [x + s * q, 0.62, 0.4], [0.55, 0.5, 0.5], { renk: 0x8a2b26 }); Y.kutu('kumas', [x + s * q, 1.05, 0.6], [0.55, 0.6, 0.12], { renk: 0x8a2b26 }); }
  } else if (tip === 'nalbur') {
    raf(kit, x, g, r, [0xa5322a, 0x2f5d73, 0xe9b34d, 0x6a6a66, 0xd8d3c6], 0.3, 5);
    for (let i = 0; i < 4; i++) Y.silindir('plastik', [x - q + 0.35 + (i % 2) * 0.42, 0.19 + Math.floor(i / 2) * 0.34, -0.3], 0.16, 0.34, { ust: 0.19, renk: sec([0xc8412b, 0x2f6fa0, 0x3f8a4a, 0x2b2b2b]), kenar: 11 });
    for (let i = 0; i < 6; i++) Y.cubuk(i % 2 ? 'ahsap' : 'metal', [x + q - 0.2 - i * 0.12, 0, -0.42], [x + q - 0.25 - i * 0.12, 1.45, -0.05], 0.018, { renk: i % 2 ? 0xa9814f : 0x8b8f92, seviye: 'orta' });
    Y.engel([x, 0.4, -0.25], [g - 0.3, 0.8, 0.5]);
  } else if (tip === 'masa') {
    raf(kit, x, g, r, [0xb23a2a, 0xd8b04a, 0x5f7f8a], 0.95, 3);
    Y.kutu('ahsap', [x, 0.5, 0.35], [g - 0.5, 1, 0.45], { renk: 0x6b4a2e });
    Y.silindir('metal', [x + q * 0.45, 1.2, 0.35], 0.13, 0.4, { renk: 0xc9c4b8, kenar: 12 });
  } else if (tip === 'raf') {
    const renk = [0xb8402f, 0x2f6d70, 0xe0b04a, 0xe8e0cc, 0x6d8a3a, 0x7a3a5a, 0x2b3f66];
    raf(kit, x, g, r, renk, 0.3, 5);
    Y.kutu('ahsap', [x, 0.3, -0.3], [g - 0.6, 0.6, 0.5], { renk: 0x7d5a35 });
    for (let i = 0; i < Math.floor((g - 0.7) / 0.22); i++) Y.kutu('plastik', [x - q + 0.48 + i * 0.22, 0.6 + 0.08 + r() * 0.06, -0.3], [0.15, 0.18 + r() * 0.12, 0.34], { renk: sec(renk), seviye: 'orta' });
    Y.engel([x, 0.45, -0.3], [g - 0.5, 0.9, 0.55]);
  }
}

/** Nişin arka duvarındaki raflar ve mallar. */
function raf(kit: YapiKiti, x: number, g: number, r: () => number, renkler: number[], alt: number, kat: number, mal: 'plastik' | 'metal' = 'plastik'): void {
  const Y = kit.y;
  for (let k = 0; k < kat; k++) {
    const y = alt + k * 0.4;
    Y.kutu('ahsap', [x, y, 0.68], [g - 0.06, 0.03, 0.3], { renk: 0x8a6a45, seviye: 'orta' });
    // Uzaktan mallar yerine bu renkli şeritler görünür.
    for (let i = 0; i < 4; i++) Y.kutu('plastik', [x + ((i - 1.5) * (g - 0.2)) / 4, y + 0.1, 0.74], [(g - 0.2) / 4, 0.18, 0.14], { renk: renkler[(i + k * 2) % renkler.length], seviye: 'orta' });
    for (let p = -g / 2 + 0.1; p < g / 2 - 0.24;) {
      const w = 0.12 + r() * 0.15, h = 0.13 + r() * 0.19, renk = renkler[Math.floor(r() * renkler.length)];
      if (r() > 0.12) {
        const k2: V3 = [x + p + w / 2, y + 0.015 + h / 2, 0.66];
        if (mal === 'metal') Y.silindir('metal', k2, w * 0.45, h, { renk, kenar: 8, seviye: 'ince' });
        else Y.kutu('plastik', k2, [w * 0.92, h, 0.2], { renk, seviye: 'ince', atla: [3, 4] });
      }
      p += w;
    }
  }
}

/** Camlı dükkânların kapı ve pencere çerçevesi. */
function cerceve(kit: YapiKiti, x: number, g: number, renk: number): void {
  const Y = kit.y, q = g / 2;
  for (const X of [-q, q - 0.95, q]) Y.kutu('metal', [x + X, 1.22, 0.03], [0.07, 2.44, 0.07], { renk, seviye: 'orta' });
  for (const h of [0.72, 2.4]) Y.kutu('metal', [x, h, 0.03], [g, 0.07, 0.07], { renk, seviye: 'orta' });
}
