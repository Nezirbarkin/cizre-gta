import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import type { V3, Yigin } from './yigin';
import type { YapiKiti } from './yapiKiti';

const KARE = new THREE.PlaneGeometry(1, 1);
const KAHVE = 0x6d4a2f, KOYU_KAHVE = 0x4c3222, KIZIL = 0x74412c, ARDUVAZ = 0x3b3f45, DEMIR = 0x26282b;
/** Gri briket dokusunu kırmızı tuğlaya çevirir. */
const TUGLA = new THREE.Color(1.9, 0.62, 0.42);

export type ParkEsyaTuru = 'cardak' | 'caprazCit' | 'susluLamba' | 'sekizCardak' | 'mangal' | 'piknikMasa' | 'kilim' | 'sogut' | 'projektor' | 'bufe' | 'oyunAlani';

/** Parkların kendi eşyaları. boy: mangalda 1'den büyükse ateş yanıyordur. */
export function parkEsyasi(kit: YapiKiti, tur: ParkEsyaTuru, boy: number, r: () => number, en = 17, renk = 0xa5503a): void {
  const Y = kit.y;
  switch (tur) {
    case 'cardak': cardak(Y); break;
    case 'caprazCit': caprazCit(Y); break;
    case 'susluLamba': susluLamba(Y); break;
    case 'sekizCardak': sekizCardak(Y, renk === 0xa5503a ? KIZIL : renk); break;
    case 'mangal': mangal(Y, boy > 1, r); break;
    case 'piknikMasa': piknikMasa(Y); break;
    case 'kilim': kilim(Y, r); break;
    case 'sogut': sogut(kit, boy, r); break;
    case 'projektor': projektor(Y); break;
    case 'bufe': bufe(kit); break;
    case 'oyunAlani': oyunAlani(Y, en / 2, renk); break;
  }
}

/** Beşik çatılı ahşap çardak: alınlığı (yerel +z) yola bakar, içinde masa ve iki sıra. */
function cardak(Y: Yigin): void {
  const w = 1.55, d = 1.45, sacak = 2.35, mahya = 3.3, tas = 2.05;
  Y.kutu('beton', [0, 0.03, 0], [w * 2 + 0.6, 0.1, d * 2 + 0.6], { renk: 0xcfcac0, seviye: 'hep' });
  for (const s of [-1, 1]) {
    for (const z of [-d, d]) { Y.kutu('ahsap', [s * w, sacak / 2, z], [0.13, sacak, 0.13], { renk: KAHVE, seviye: 'hep' }); Y.engel([s * w, sacak / 2, z], [0.16, sacak, 0.16]); Y.cubuk('ahsap', [s * w, 1.75, z], [s * (w - 0.55), sacak, z], 0.045, { renk: KAHVE, kenar: 4, seviye: 'orta' }); }
    Y.kutu('ahsap', [s * w, sacak, 0], [0.12, 0.14, d * 2 + 0.7], { renk: KAHVE, seviye: 'orta' });
    // Yanlarda dikey çıtalı korkuluk
    for (const h of [0.32, 1.06]) Y.kutu('ahsap', [s * w, h, 0], [0.06, 0.08, d * 2], { renk: KAHVE, seviye: 'orta' });
    for (let i = 1; i < 14; i++) Y.kutu('ahsap', [s * w, 0.69, -d + (i * 2 * d) / 14], [0.03, 0.68, 0.075], { renk: 0x7d573a, seviye: 'orta' });
    Y.engel([s * w, 0.6, 0], [0.12, 1.1, d * 2]);
    // Koyu gri kiremitli çatının iki yüzü
    const L = Math.hypot(tas, mahya - sacak + 0.24), aci = Math.atan2(mahya - sacak + 0.24, tas);
    Y.kutu('briket', [(s * tas) / 2, (mahya + sacak - 0.2) / 2 + 0.06, 0], [L, 0.07, d * 2 + 1.1], { renk: ARDUVAZ, donus: [0, 0, -s * aci], seviye: 'hep' });
    for (const z of [-d - 0.5, d + 0.5]) Y.kutu('ahsap', [(s * tas) / 2, (mahya + sacak - 0.2) / 2, z], [L, 0.13, 0.05], { renk: KOYU_KAHVE, donus: [0, 0, -s * aci], seviye: 'orta' });
    // Çapraz ayaklı sıra
    Y.kutu('ahsap', [s * 1.02, 0.46, 0], [0.36, 0.05, 2.3], { renk: 0x8f6843, seviye: 'orta' });
    for (const z of [-0.8, 0.8]) for (const k of [-1, 1]) Y.cubuk('ahsap', [s * 1.02 - 0.16 * k, 0.08, z], [s * 1.02 + 0.16 * k, 0.44, z], 0.025, { renk: KOYU_KAHVE, kenar: 4 });
    Y.engel([s * 1.02, 0.25, 0], [0.36, 0.5, 2.3]);
  }
  for (const z of [-d, d]) {
    Y.kutu('ahsap', [0, sacak + 0.04, z], [w * 2 + 0.2, 0.14, 0.1], { renk: KAHVE, seviye: 'orta' });
    for (let i = -4; i <= 4; i++) { const h = (mahya - sacak) * (1 - Math.abs(i) / 5.2); Y.kutu('ahsap', [i * 0.3, sacak + 0.05 + h / 2, z], [0.2, h, 0.03], { renk: 0x7d573a, seviye: 'orta' }); }
  }
  Y.kutu('ahsap', [0, 0.78, 0], [0.86, 0.055, 2.1], { renk: 0x8f6843, seviye: 'orta' });
  for (const z of [-0.75, 0.75]) for (const k of [-1, 1]) Y.cubuk('ahsap', [-0.32 * k, 0.08, z], [0.32 * k, 0.76, z], 0.035, { renk: KOYU_KAHVE, kenar: 4, seviye: 'orta' });
  Y.engel([0, 0.42, 0], [0.86, 0.8, 2.1]);
  Y.engel([0, 2.75, 0], [tas * 1.5, 0.5, d * 2 + 0.9]);
}

/** Nehir kenarındaki alçak kahverengi çit; yerel x boyunca 2,4 metre. */
function caprazCit(Y: Yigin): void {
  for (const s of [-1, 1]) Y.kutu('ahsap', [s * 1.2, 0.52, 0], [0.12, 1.04, 0.12], { renk: KAHVE, seviye: 'orta' });
  for (const h of [0.16, 0.92]) Y.kutu('ahsap', [0, h, 0], [2.4, 0.08, 0.07], { renk: KAHVE, seviye: h > 0.5 ? 'hep' : 'orta' });
  for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) Y.cubuk('ahsap', [x - 0.56 * s, 0.2, 0], [x + 0.56 * s, 0.88, 0], 0.03, { renk: 0x7d573a, kenar: 4, seviye: 'orta' });
  Y.kutu('ahsap', [0, 0.54, 0], [0.09, 0.8, 0.08], { renk: KAHVE, seviye: 'orta' });
  Y.engel([0, 0.5, 0], [2.4, 1.05, 0.14]);
}

/** İki fenerli, kıvrımlı kollu koyu döküm lamba. */
function susluLamba(Y: Yigin): void {
  Y.silindir('metal', [0, 0.3, 0], 0.17, 0.6, { ust: 0.09, renk: DEMIR, kenar: 8, seviye: 'orta' });
  Y.cubuk('metal', [0, 0.5, 0], [0, 3.7, 0], 0.05, { renk: DEMIR, kenar: 8, seviye: 'hep' });
  for (const h of [0.95, 3.0]) Y.silindir('metal', [0, h, 0], 0.085, 0.09, { renk: DEMIR, kenar: 8 });
  Y.silindir('metal', [0, 3.82, 0], 0.07, 0.24, { ust: 0.005, renk: DEMIR, kenar: 6, seviye: 'orta' });
  for (const s of [-1, 1]) {
    // Kolun S kıvrımı
    let o: V3 = [0, 3.05, 0];
    for (const p of [[s * 0.22, 2.98, 0], [s * 0.42, 3.1, 0], [s * 0.52, 3.32, 0], [s * 0.62, 3.42, 0]] as V3[]) { Y.cubuk('metal', o, p, 0.022, { renk: DEMIR, seviye: 'orta' }); o = p; }
    for (let i = 0; i < 7; i++) { const a = i * 0.85, b = a + 0.85, R = (t: number) => 0.13 - t * 0.017, P = (t: number): V3 => [s * (0.24 + Math.cos(t) * R(t)), 3.24 + Math.sin(t) * R(t), 0]; Y.cubuk('metal', P(a), P(b), 0.012, { renk: DEMIR }); }
    Y.silindir('metal', [s * 0.62, 3.36, 0], 0.09, 0.05, { renk: DEMIR, kenar: 6, seviye: 'orta' });
    Y.silindir('plastik', [s * 0.62, 3.54, 0], 0.08, 0.3, { ust: 0.13, renk: 0xf6edd4, kenar: 6, seviye: 'orta', parlak: PARLAK.lamba });
    Y.isik([s * 0.62, 3.54, 0], 'susluLamba');
    Y.silindir('metal', [s * 0.62, 3.75, 0], 0.18, 0.14, { ust: 0.02, renk: DEMIR, kenar: 6, seviye: 'orta' });
  }
  Y.engel([0, 1.8, 0], [0.2, 3.6, 0.2]);
}

/** Kızıl kahve sekizgen çardak: iki katlı çatı, dilimli saçak, çıtalı korkuluk. Girişi yerel +z yönünde. */
function sekizCardak(Y: Yigin, KIZIL: number): void {
  const R = 2.3, n = 8, H = 2.35, k = (i: number, q = R): [number, number] => { const a = ((i + 0.5) / n) * Math.PI * 2; return [Math.sin(a) * q, Math.cos(a) * q]; };
  Y.silindir('beton', [0, 0.04, 0], R + 0.35, 0.12, { kenar: 8, renk: 0xc9c4ba, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  for (let i = 0; i < n; i++) {
    const [x, z] = k(i), [x2, z2] = k(i + 1), mx = (x + x2) / 2, mz = (z + z2) / 2, yon = Math.atan2(mx, mz), l = Math.hypot(x2 - x, z2 - z), giris = i === n - 1;
    Y.kutu('ahsap', [x, H / 2, z], [0.13, H, 0.13], { renk: KIZIL, donus: [0, ((i + 0.5) / n) * Math.PI * 2, 0], seviye: 'hep' });
    Y.engel([x, H / 2, z], [0.17, H, 0.17]);
    Y.kutu('ahsap', [mx, H, mz], [l + 0.05, 0.14, 0.11], { renk: KIZIL, donus: [0, yon, 0], seviye: 'orta' });
    // Köşe payandaları ve dilimli saçak
    for (const t of [0.24, 0.76]) { const px = x + (x2 - x) * t, pz = z + (z2 - z) * t, [kx, kz] = t < 0.5 ? [x, z] : [x2, z2]; Y.cubuk('ahsap', [kx, 1.8, kz], [px, H - 0.05, pz], 0.035, { renk: KIZIL, kenar: 4, seviye: 'orta' }); }
    const [ex, ez] = k(i, R + 0.62), [fx, fz] = k(i + 1, R + 0.62);
    for (let j = 0; j < 7; j++) { const t = (j + 0.5) / 7; Y.kutu('ahsap', [ex + (fx - ex) * t, H - 0.17, ez + (fz - ez) * t], [0.24, j % 2 ? 0.2 : 0.27, 0.025], { renk: 0x82492f, donus: [0, yon, 0], seviye: 'orta' }); }
    if (giris) continue;
    for (const h of [0.3, 0.98]) Y.kutu('ahsap', [mx, h, mz], [l, 0.07, 0.06], { renk: KIZIL, donus: [0, yon, 0], seviye: 'orta' });
    for (let j = 1; j < 9; j++) { const t = j / 9; Y.kutu('ahsap', [x + (x2 - x) * t, 0.64, z + (z2 - z) * t], [0.075, 0.64, 0.025], { renk: 0x82492f, donus: [0, yon, 0], seviye: 'orta' }); }
    Y.engel([mx, 0.55, mz], [l, 1.05, 0.12], [0, yon, 0]);
    // Korkuluğun iç yanında dolanan sıra
    const o = 1 - 0.3 / R;
    Y.kutu('ahsap', [mx * o, 0.46, mz * o], [l * 0.88, 0.05, 0.38], { renk: 0xa0623c, donus: [0, yon, 0], seviye: 'orta' });
    Y.engel([mx * o, 0.27, mz * o], [l * 0.86, 0.42, 0.36], [0, yon, 0]);
  }
  const cati = (r0: number, r1: number, y0: number, y1: number) => Y.silindir('ahsap', [0, (y0 + y1) / 2, 0], r0, y1 - y0, { ust: r1, kenar: 8, renk: 0x6b3a28, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  cati(R + 0.72, 0.95, H - 0.02, 3.2);
  cati(0.86, 0.86, 3.15, 3.5);
  cati(1.25, 0.03, 3.46, 4.15);
  Y.silindir('ahsap', [0, 4.2, 0], 0.06, 0.26, { ust: 0.02, kenar: 6, renk: KIZIL });
  Y.engel([0, 2.9, 0], [R * 1.7, 0.6, R * 1.7]);
  // Yuvarlak tahta masa
  Y.silindir('ahsap', [0, 0.75, 0], 0.78, 0.06, { kenar: 16, renk: 0xb07a4c, seviye: 'orta' });
  Y.silindir('ahsap', [0, 0.4, 0], 0.13, 0.66, { ust: 0.1, kenar: 8, renk: KIZIL, seviye: 'orta' });
  Y.engel([0, 0.4, 0], [1.2, 0.8, 1.2]);
}

/** Kırmızı tuğla mangal: basamaklı davlumbaz, metal baca. Ateşin ağzı yerel +z yönünde. */
function mangal(Y: Yigin, yaniyor: boolean, r: () => number): void {
  const t = (x: number, y: number, z: number, a: number, b: number, c: number) => Y.kutu('briket', [x, y, z], [a, b, c], { renk: TUGLA, seviye: 'hep' });
  t(-0.52, 0.42, 0, 0.18, 0.84, 0.8); t(0.52, 0.42, 0, 0.18, 0.84, 0.8); t(0, 0.42, -0.34, 0.9, 0.84, 0.14);
  Y.kutu('beton', [0, 0.86, 0.03], [1.32, 0.08, 0.92], { renk: 0xb9b3a8, seviye: 'orta' });
  t(-0.5, 1.2, 0, 0.18, 0.62, 0.76); t(0.5, 1.2, 0, 0.18, 0.62, 0.76); t(0, 1.2, -0.33, 0.86, 0.62, 0.12);
  // Basamak basamak daralan davlumbaz
  [[1.2, 0.8], [1.0, 0.68], [0.8, 0.56], [0.6, 0.46]].forEach(([a, c], i) => t(0, 1.6 + i * 0.19, -0.02 - i * 0.03, a, 0.19, c));
  Y.silindir('metal', [0, 2.65, -0.1], 0.1, 0.9, { renk: 0x8f9294, kenar: 10, seviye: 'hep' });
  Y.silindir('metal', [0, 3.2, -0.1], 0.2, 0.12, { ust: 0.02, renk: 0x7d8082, kenar: 10, seviye: 'orta' });
  for (const s of [-1, 1]) Y.cubuk('metal', [s * 0.09, 3.05, -0.1], [s * 0.09, 3.16, -0.1], 0.01, { renk: 0x7d8082 });
  Y.kutu('ahsap', [0, 0.925, 0.03], [0.8, 0.05, 0.5], { renk: 0x1c1816, seviye: 'orta' });
  for (let i = 0; i < 9; i++) Y.cubuk('metal', [-0.38 + i * 0.095, 1.0, -0.2], [-0.38 + i * 0.095, 1.0, 0.3], 0.006, { renk: 0x55585a });
  if (yaniyor) {
    for (let i = 0; i < 22; i++) Y.kutu('ahsap', [(r() - 0.5) * 0.7, 0.955, 0.03 + (r() - 0.5) * 0.4], [0.07, 0.04, 0.06], { renk: i % 3 ? new THREE.Color(2.6, 0.5, 0.08) : 0x2a2522, donus: [r(), r() * 3, r()], seviye: 'orta' });
    // Şişte et ve domates, biber
    for (let i = 0; i < 5; i++) {
      const x = -0.3 + i * 0.15;
      Y.cubuk('metal', [x, 1.03, -0.22], [x, 1.03, 0.46], 0.005, { renk: 0xb9bcbe });
      for (let j = 0; j < 7; j++) Y.kutu('kumas', [x, 1.035, -0.18 + j * 0.065], [0.05, 0.04, 0.05], { renk: i === 4 ? (j % 2 ? 0xb8321e : 0x4f7a2c) : [0x6e3520, 0x7f4126, 0x5a2a19][j % 3], donus: [0, r(), r()], seviye: 'orta' });
    }
    // Tezgâhta tepsi ve ekmek
    Y.kutu('metal', [0.85, 0.72, 0.1], [0.5, 0.04, 0.5], { renk: 0x8a6237, seviye: 'orta' });
    for (const a of [-1, 1]) for (const b of [-1, 1]) Y.cubuk('ahsap', [0.85 + a * 0.2, 0, 0.1 + b * 0.2], [0.85 + a * 0.2, 0.7, 0.1 + b * 0.2], 0.02, { renk: KAHVE, seviye: 'orta' });
    for (let i = 0; i < 4; i++) Y.silindir('kumas', [0.85, 0.76 + i * 0.025, 0.1], 0.18, 0.025, { renk: 0xd9a866, kenar: 14, seviye: 'orta' });
    Y.engel([0.85, 0.4, 0.1], [0.5, 0.8, 0.5]);
  } else for (let i = 0; i < 12; i++) Y.kutu('ahsap', [(r() - 0.5) * 0.7, 0.95, 0.03 + (r() - 0.5) * 0.4], [0.08, 0.03, 0.06], { renk: 0x6a6560, donus: [r(), r() * 3, 0] });
  Y.engel([0, 1.05, 0], [1.25, 2.1, 0.85]);
}

function piknikMasa(Y: Yigin): void {
  Y.kutu('ahsap', [0, 0.75, 0], [1.9, 0.06, 0.8], { renk: KOYU_KAHVE, seviye: 'orta' });
  for (const s of [-1, 1]) {
    Y.kutu('ahsap', [0, 0.45, s * 0.78], [1.9, 0.05, 0.28], { renk: KOYU_KAHVE, seviye: 'orta' });
    for (const x of [-0.7, 0.7]) Y.cubuk('ahsap', [x, 0, s * 0.72], [x, 0.74, s * 0.22], 0.04, { renk: KOYU_KAHVE, kenar: 4, seviye: 'orta' });
    Y.kutu('ahsap', [s * 0.7, 0.42, 0], [0.07, 0.08, 1.7], { renk: KOYU_KAHVE, seviye: 'orta' });
  }
  Y.engel([0, 0.38, 0], [1.9, 0.76, 0.8]);
  Y.engel([0, 0.24, 0], [1.9, 0.48, 1.84]);
}

/** Çime serilmiş kilim; üstünde semaver, bardaklar, karpuz ve ekmek. */
function kilim(Y: Yigin, r: () => number): void {
  Y.kutu('kilim', [0, 0.05, 0], [2.6, 0.03, 1.9], { tekDoku: true, seviye: 'hep' });
  const sx = 0.05, sz = -0.12;
  Y.silindir('metal', [sx, 0.14, sz], 0.1, 0.14, { ust: 0.075, renk: 0xc79a3e, kenar: 14, seviye: 'orta' });
  Y.silindir('metal', [sx, 0.32, sz], 0.12, 0.24, { ust: 0.13, renk: 0xd8ab4b, kenar: 14, seviye: 'orta' });
  Y.silindir('metal', [sx, 0.47, sz], 0.13, 0.05, { ust: 0.06, renk: 0xc79a3e, kenar: 14, seviye: 'orta' });
  Y.silindir('plastik', [sx, 0.56, sz], 0.07, 0.11, { ust: 0.05, renk: 0xe9e4da, kenar: 12, seviye: 'orta' });
  Y.cubuk('metal', [sx, 0.28, sz + 0.12], [sx, 0.26, sz + 0.2], 0.012, { renk: 0xc79a3e });
  for (const [x, z] of [[-0.35, 0.05], [0.42, 0.08], [0.12, 0.42]]) { Y.silindir('plastik', [x, 0.075, z], 0.05, 0.012, { renk: 0xf1ede4, kenar: 12 }); Y.silindir('cam', [x, 0.12, z], 0.024, 0.08, { ust: 0.03, renk: 0x9c3d12, kenar: 10 }); }
  Y.silindir('plastik', [-0.42, 0.075, 0.42], 0.17, 0.02, { renk: 0xf1ede4, kenar: 16, seviye: 'orta' });
  for (let i = 0; i < 5; i++) { const a = i * 1.25; Y.kutu('kumas', [-0.42 + Math.cos(a) * 0.08, 0.12, 0.42 + Math.sin(a) * 0.08], [0.13, 0.07, 0.035], { renk: 0xc93426, donus: [0, -a, 0], seviye: 'orta' }); Y.kutu('kumas', [-0.42 + Math.cos(a) * 0.08, 0.085, 0.42 + Math.sin(a) * 0.08], [0.14, 0.015, 0.045], { renk: 0x2f6b34, donus: [0, -a, 0] }); }
  Y.geo('kumas', new THREE.SphereGeometry(0.15, 14, 10), Y.yerel([0.75, 0.2, -0.45], [0, r(), 0]), { renk: 0x2c5e30, seviye: 'orta' });
  for (let i = 0; i < 3; i++) Y.silindir('kumas', [0.62, 0.08 + i * 0.025, 0.42], 0.17, 0.025, { renk: 0xd9a866, kenar: 14, seviye: 'orta' });
  Y.engel([sx, 0.28, sz], [0.24, 0.5, 0.24]);
}

/** Dalları aşağı sarkan salkım söğüt. */
function sogut(kit: YapiKiti, h: number, r: () => number): void {
  const Y = kit.y, merkez: V3 = [0, h * 0.55, 0], R = h * 0.36;
  Y.silindir('ahsap', [0, h * 0.27, 0], h * 0.04, h * 0.54, { ust: h * 0.026, renk: 0x6f5f4c, kenar: 7, seviye: 'hep' });
  Y.engel([0, h * 0.27, 0], [h * 0.07, h * 0.54, h * 0.07]);
  const adet = Math.round(54 * kit.yaprakOrani) + 14;
  for (let i = 0; i < adet; i++) {
    const a = r() * 6.28, q = R * Math.sqrt(0.12 + 0.88 * r()), x = Math.cos(a) * q, z = Math.sin(a) * q, ust = h * (0.98 - 0.26 * (q / R) ** 2), boy = h * (0.3 + 0.24 * (q / R)) * (0.8 + r() * 0.4), t = 0.7 + r() * 0.35;
    if (i % 4 === 0) Y.cubuk('ahsap', [0, h * 0.5, 0], [x * 0.9, ust - 0.15, z * 0.9], 0.03, { renk: 0x6f5f4c, seviye: 'orta' });
    for (const d of [0, 1.4]) Y.geo('yaprak', KARE, Y.yerel([x, ust - boy / 2, z], [0, a + d, 0]).scale(new THREE.Vector3(h * 0.17, boy, 1)), { renk: new THREE.Color(0.86 * t, 1.02 * t, 0.5 * t), tekDoku: true, merkez, seviye: i % 5 < 4 ? 'orta' : 'ince' });
    kit.yaprakKumesi(x * 0.8, ust - 0.05, z * 0.8, h * 0.16, false, { merkez, renk: new THREE.Color(0.86 * t, 1.02 * t, 0.5 * t), seviye: 'orta' });
  }
  Y.geo('yaprak', new THREE.SphereGeometry(1, 9, 6), Y.yerel([0, h * 0.62, 0]).scale(new THREE.Vector3(R * 1.05, h * 0.34, R * 1.05)), { renk: new THREE.Color(0.8, 0.95, 0.5), seviye: 'uzak' });
}

/** Parkın yüksek aydınlatma direği. */
function projektor(Y: Yigin): void {
  Y.cubuk('metal', [0, 0, 0], [0, 9, 0], 0.09, { renk: 0xb4b8ba, kenar: 8, seviye: 'hep' });
  Y.kutu('beton', [0, 0.1, 0], [0.6, 0.24, 0.6], { renk: 0xb9b4aa });
  Y.kutu('metal', [0, 8.9, 0], [1.5, 0.08, 0.08], { renk: 0xb4b8ba, seviye: 'orta' });
  for (const s of [-1, 0, 1]) Y.kutu('plastik', [s * 0.6, 9, 0.14], [0.42, 0.32, 0.14], { renk: 0xe6e8e4, donus: [0.5, s * 0.4, 0], seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([0, 9, 0.5], 'projektor');
  Y.engel([0, 4, 0], [0.26, 8, 0.26]);
}

/** Parktaki küçük beyaz büfe; yazısı yoktur. */
function bufe(kit: YapiKiti): void {
  const Y = kit.y;
  Y.kutu('siva', [0, 1.45, -1.5], [4.4, 2.9, 3], { renk: 0xf4f2ec, seviye: 'hep' });
  Y.engel([0, 5, -1.5], [4.4, 10, 3]);
  Y.kutu('beton', [0, 2.98, -1.5], [4.9, 0.16, 3.5], { renk: 0xd9d6cf, seviye: 'hep' });
  Y.cerceve.multiply(Y.yerel([0, 0, 0], [0, Math.PI, 0]));
  Y.kutu('cam', [0.5, 1.65, -0.01], [2.3, 1.1, 0.04], { renk: 0x25323a, seviye: 'orta' });
  Y.kutu('metal', [0.5, 1.05, -0.2], [2.5, 0.07, 0.5], { renk: 0xb9bcbe, seviye: 'orta' });
  kit.tente(0.5, 2.6, 2.8, 1.1, 0x2f6d70, 0xefe4cd);
  Y.kutu('metal', [-1.55, 1.05, -0.02], [0.8, 2.05, 0.05], { renk: 0x7d8a90, seviye: 'orta' });
}

/** Kauçuk zeminli çocuk oyun alanı: kuleli kaydırak, salıncak ve tahterevalli. */
function oyunAlani(Y: Yigin, R: number, zemin: number): void {
  Y.silindir('beton', [0, 0.03, 0], R, 0.08, { kenar: 28, renk: zemin, seviye: 'hep' });
  Y.silindir('beton', [0, 0.075, 0], R * 0.5, 0.012, { kenar: 24, renk: zemin === 0x3f7f8a ? 0xa5503a : 0x3f7f8a, seviye: 'orta' });
  const RENK = [0xd8402f, 0xf0b92e, 0x2f8fc4, 0x4aa84e];
  // Kule ve kaydırak
  for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) { Y.cubuk('metal', [-3 + a, 0, b], [-3 + a, 2.9, b], 0.06, { renk: RENK[2], kenar: 8, seviye: 'hep' }); Y.engel([-3 + a, 1.4, b], [0.14, 2.8, 0.14]); }
  Y.kutu('plastik', [-3, 1.4, 0], [1.75, 0.1, 1.75], { renk: RENK[1], seviye: 'hep' });
  Y.engel([-3, 1.4, 0], [1.7, 0.12, 1.7]);
  Y.geo('plastik', new THREE.ConeGeometry(1.5, 0.9, 4), Y.yerel([-3, 3.3, 0], [0, Math.PI / 4, 0]), { renk: RENK[0], seviye: 'hep' });
  for (const z of [-0.8, 0.8]) for (const h of [1.75, 2.1]) Y.cubuk('metal', [-3.8, h, z], [-2.2, h, z], 0.03, { renk: RENK[3], seviye: 'orta' });
  for (let i = 0; i < 5; i++) Y.cubuk('metal', [-3.85, 0.28 * (i + 1), -0.35], [-3.85, 0.28 * (i + 1), 0.35], 0.03, { renk: RENK[0], seviye: 'orta' });
  const L = Math.hypot(2.6, 1.2), aci = Math.atan2(1.2, 2.6);
  Y.kutu('plastik', [-0.95, 0.82, 0], [L, 0.05, 0.66], { renk: RENK[0], donus: [0, 0, -aci], seviye: 'hep' });
  for (const z of [-0.36, 0.36]) Y.kutu('plastik', [-0.95, 0.93, z], [L, 0.22, 0.05], { renk: RENK[0], donus: [0, 0, -aci], seviye: 'orta' });
  Y.engel([-0.95, 0.8, 0], [L, 0.1, 0.75], [0, 0, -aci]);
  // Salıncak
  for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) Y.cubuk('metal', [3 + s * 1.9, 0, z], [3 + s * 1.7, 2.3, 0], 0.045, { renk: RENK[3], kenar: 7, seviye: 'hep' });
  Y.cubuk('metal', [1.3, 2.3, 0], [4.7, 2.3, 0], 0.05, { renk: RENK[1], kenar: 7, seviye: 'hep' });
  for (const x of [2.2, 3.8]) { for (const s of [-0.22, 0.22]) Y.cubuk('metal', [x + s, 2.28, 0], [x + s, 0.55, 0], 0.01, { renk: 0x8a8d8f, seviye: 'orta' }); Y.kutu('plastik', [x, 0.54, 0], [0.5, 0.05, 0.22], { renk: RENK[0], seviye: 'orta' }); Y.engel([x, 0.5, 0], [0.5, 0.2, 0.25]); }
  for (const s of [-1, 1]) Y.engel([3 + s * 1.8, 1.15, 0], [0.3, 2.3, 1.2]);
  // Tahterevalli
  Y.kutu('metal', [0.6, 0.3, 4], [0.2, 0.6, 0.3], { renk: RENK[2], seviye: 'orta' });
  Y.kutu('plastik', [0.6, 0.62, 4], [3, 0.08, 0.26], { renk: RENK[1], donus: [0, 0, 0.16], seviye: 'orta' });
  Y.engel([0.6, 0.45, 4], [3, 0.7, 0.3]);
}
