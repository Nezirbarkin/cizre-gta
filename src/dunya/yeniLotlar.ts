import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { dukkanlariKur, KH, klima, yanCepheler, ZEMIN, type Etkilesim } from './lotlar';
import type { YapiKiti } from './yapiKiti';
import type { Lot } from './yerlesim';
import type { V3, Yigin } from './yigin';

/** Yeni mahallelerin binaları ve sanayi sitesinin yapıları. Yerel eksen lotlar.ts ile aynıdır: x cephe boyunca, z yoldan içeri. */

const SERIT = [0x8a5a3c, 0xa8674a, 0x6f6a64, 0x9c7a52, 0x7d8a8c, 0xb08a5c];

/** 4-8 katlı apartman: yatay ya da dikey renk kuşakları, üst üste balkonlar, altta dükkân ve camlı giriş. */
export function apartman(kit: YapiKiti, l: Lot, r: () => number, etk: Etkilesim[]): void {
  const Y = kit.y, W = l.en, D = l.der, kat = l.kat, H = ZEMIN + (kat - 1) * KH + 0.2, serit = SERIT[l.tohum % SERIT.length], tarz = Math.floor(l.tohum / 7) % 3, dukkanli = l.dukkanlar.length > 0 && W > 7, G = 2.7;
  Y.kutu('siva', [0, (H + ZEMIN) / 2, D / 2], [W, H - ZEMIN, D], { renk: l.renk });
  Y.engel([0, H / 2, D / 2], [W, H, D]);
  const gx = dukkanli ? -W / 2 + G / 2 : 0;
  if (dukkanli) {
    const eski = Y.cerceve.clone();
    Y.cerceve.multiply(Y.yerel([G / 2, 0, 0]));
    Y.kutu('siva', [0, ZEMIN / 2, (D + 0.86) / 2], [W - G, ZEMIN, D - 0.86], { renk: l.renk });
    dukkanlariKur(kit, { ...l, en: W - G }, r, etk, serit);
    Y.cerceve.copy(eski);
    Y.kutu('siva', [gx, ZEMIN / 2, D / 2], [G, ZEMIN, D], { renk: l.renk });
  } else {
    Y.kutu('siva', [0, ZEMIN / 2, D / 2], [W, ZEMIN, D], { renk: l.renk });
    Y.cephe = true;
    Y.kutu('kumtasi', [0, 0.5, -0.04], [W, 1, 0.1], { renk: 0xb9aa94, seviye: 'hep' });
    const n = Math.floor((W / 2 - 2) / 2.4);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) kit.pencere(s * (2.6 + i * 2.4), 1.9, 1.4, 1.35, { demir: true });
    Y.cephe = false;
  }
  // Camlı apartman girişi
  Y.kutu('cam', [gx, 1.2, -0.03], [1.9, 2.4, 0.06], { renk: 0x22303a, parlak: PARLAK.pencere + 0.4 });
  for (const x of [-0.97, 0, 0.97]) Y.kutu('metal', [gx + x, 1.2, -0.07], [0.07, 2.4, 0.08], { renk: 0x2f3336, seviye: 'orta' });
  Y.kutu('metal', [gx, 2.44, -0.07], [2, 0.1, 0.08], { renk: 0x2f3336, seviye: 'orta' });
  Y.kutu('beton', [gx, 2.75, -0.55], [2.5, 0.14, 1.1], { renk: serit, seviye: 'hep' });
  kit.esik(gx, 2.3, 0.6, 0.14, 'beton', 0xc2b8a8);

  Y.cephe = true;
  const n = Math.max(2, Math.round((W - 0.6) / 3.1)), b = W / n, balkonlu = new Set<number>();
  if (n === 2) balkonlu.add(l.tohum % 2); else if (tarz === 1) balkonlu.add(n >> 1); else { balkonlu.add(0); balkonlu.add(n - 1); }
  if (tarz === 1 && n > 4) { balkonlu.add(1); balkonlu.add(n - 2); }
  // Kat kuşakları ya da binanın boyunca yükselen renkli dikme
  for (let k = 1; k <= kat; k++) Y.kutu('siva', [0, ZEMIN + (k - 1) * KH + 0.1, -0.06], [W + 0.08, tarz === 0 ? 0.62 : 0.2, 0.14], { renk: tarz === 0 ? serit : 0xf3ede0, seviye: 'hep' });
  if (tarz !== 0) for (let i = 0; i < n; i++) if (!balkonlu.has(i) && (i % 2 === 1 || n < 4)) Y.kutu('siva', [-W / 2 + b * (i + 0.5), (H + ZEMIN) / 2 + 0.5, -0.05], [Math.min(b - 0.5, 2.3), H - ZEMIN + 1, 0.12], { renk: serit, seviye: 'hep' });
  const dolu = l.tohum % 4 === 0;
  for (let k = 1; k < kat; k++) {
    const y0 = ZEMIN + (k - 1) * KH + 0.2;
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + b * (i + 0.5);
      if (balkonlu.has(i)) modernBalkon(kit, x, y0 + 0.03, Math.min(b - 0.2, 2.9), 1.15, l.renk, serit, dolu, k < 4);
      else { kit.pencere(x, y0 + 1.42, 1.55, 1.4, { dograma: 0xf1efe9 }); if (k < 4 && r() > 0.6) klima(kit, x - 0.4, y0 + 0.12); }
    }
  }
  Y.cephe = false;
  yanCepheler(kit, l, H, kat, serit, r);
  if (D > 4.8) kit.dam(-W / 2, W / 2, 0, D, H, l.renk, { korkuluk: 1 });
  if (D > 7) { Y.kutu('siva', [1.2, H + 1.25, D * 0.62], [3, 2.5, 2.8], { renk: serit, seviye: 'hep', engel: true }); Y.kutu('beton', [1.2, H + 2.55, D * 0.62], [3.3, 0.12, 3.1], { renk: 0xd9d0c0, seviye: 'orta' }); }
}

/** Camlı ya da metal korkuluklu düz balkon. */
function modernBalkon(kit: YapiKiti, x: number, y: number, en: number, derin: number, renk: number, serit: number, dolu: boolean, ayrinti: boolean): void {
  const Y = kit.y;
  Y.kutu('siva', [x, y - 0.09, -derin / 2], [en, 0.18, derin], { renk: 0xefe9dc, seviye: 'hep' });
  if (dolu) Y.kutu('siva', [x, y + 0.45, -derin + 0.06], [en, 0.9, 0.12], { renk: serit, seviye: 'hep' });
  else {
    Y.kutu('cam', [x, y + 0.5, -derin + 0.04], [en - 0.06, 0.78, 0.03], { renk: 0x6f8890, seviye: 'orta' });
    for (const h of [0.08, 0.95]) Y.kutu('metal', [x, y + h, -derin + 0.04], [en, 0.045, 0.05], { renk: 0x5d6366, seviye: 'orta' });
  }
  for (const s of [-1, 1]) {
    Y.kutu(dolu ? 'siva' : 'cam', [x + s * (en / 2 - 0.05), y + 0.48, -derin / 2], [0.06, 0.82, derin - 0.08], { renk: dolu ? renk : 0x6f8890, seviye: 'orta' });
    Y.engel([x + s * (en / 2 - 0.03), y + 0.48, -derin / 2], [0.06, 0.98, derin]);
  }
  Y.engel([x, y - 0.08, -derin / 2], [en, 0.16, derin]);
  Y.engel([x, y + 0.48, -derin + 0.04], [en, 0.98, 0.06]);
  Y.kutu('cam', [x, y + 1.1, -0.01], [Math.min(2, en - 0.5), 2.15, 0.04], { renk: 0x1f2b33, parlak: kit.pencereIsigi(x, y) });
  if (ayrinti) for (const s of [-1, 0, 1]) Y.kutu('plastik', [x + s * Math.min(1, en / 2 - 0.25), y + 1.1, -0.05], [0.07, 2.15, 0.06], { renk: 0xf1efe9 });
}

/** Kaydırma ya da kepenk kapılı, sac çatılı hol gövdesi: yanlar, arka, kapı üstü ve iki yana eğimli çatı. Ön yüz z0'dadır. */
function hol(Y: Yigin, W: number, z0: number, D: number, H: number, renk: THREE.ColorRepresentation, mal: 'siva' | 'briket' | 'metal'): void {
  const orta = (z0 + D) / 2, der = D - z0, cati = Math.min(1.5, W * 0.1), L = Math.hypot(W / 2 + 0.2, cati), aci = Math.atan2(cati, W / 2 + 0.2);
  for (const s of [-1, 1]) {
    Y.kutu('metal', [(s * (W / 2 + 0.2)) / 2, H + cati / 2 + 0.02, orta + 0.15], [L, 0.08, der - 0.2], { renk: 0x9a6a52, donus: [0, 0, -s * aci], seviye: 'hep' });
    for (let i = 0, n = Math.round(der / 0.9); i < n; i++) Y.kutu('metal', [(s * (W / 2 + 0.2)) / 2, H + cati / 2 + 0.08, z0 + 0.4 + (i * (der - 0.6)) / n], [L, 0.05, 0.05], { renk: 0xa97860, donus: [0, 0, -s * aci], seviye: 'ince' });
  }
  // Çatıyı gizleyen ön alınlık
  Y.kutu(mal, [0, H + cati / 2 + 0.1, z0 + 0.12], [W, cati + 0.4, 0.24], { renk, seviye: 'hep' });
  Y.kutu('beton', [0, H + cati + 0.32, z0 + 0.12], [W + 0.06, 0.08, 0.34], { renk: 0xcfc6b6, seviye: 'orta' });
  Y.engel([0, H + 14, orta], [W, 28, der]);
}

const ATOLYE = [0x9c5a40, 0xb0694a, 0xc9b79a, 0x8c8f8c, 0xa8744e, 0xd2c4a6];
/** Sanayi atölyesi: birkaç kepenkli göz; açık olanların içi görünür ve içine girilebilir. */
export function atolye(kit: YapiKiti, l: Lot, r: () => number): void {
  const Y = kit.y, W = l.en, D = l.der, H = 4.9, n = Math.max(1, Math.floor(W / 5)), g = W / n, ayak = 0.5, kapi = 3.5, derin = Math.min(4.4, D - 3), renk = ATOLYE[l.tohum % ATOLYE.length], mal = l.tohum % 3 === 0 ? 'briket' : 'siva', duvar = mal === 'briket' ? 0xffffff : renk;
  const acik = Array.from({ length: n }, (_, i) => D > 7 && (n === 1 ? l.tohum % 2 === 0 : (l.tohum + i) % 3 !== 0));
  Y.kutu(mal, [0, H / 2, (derin + D) / 2], [W, H, D - derin], { renk: duvar, seviye: 'hep', engel: true });
  Y.kutu(mal, [0, (H + kapi) / 2, derin / 2], [W, H - kapi, derin], { renk: duvar, seviye: 'hep', engel: true });
  for (let i = 0; i <= n; i++) { const uc = i === 0 ? ayak / 2 : i === n ? -ayak / 2 : 0; Y.kutu(mal, [-W / 2 + i * g + uc, kapi / 2, derin / 2], [ayak, kapi, derin], { renk: duvar, seviye: 'hep', engel: true }); Y.kutu('beton', [-W / 2 + i * g + uc, 0.4, -0.02], [ayak + 0.03, 0.8, 0.06], { renk: 0x5c5650, seviye: 'orta' }); }
  hol(Y, W, 0, D, H, duvar, mal);
  Y.kutu('beton', [0, 0.02, derin / 2 - 0.1], [W, 0.06, derin + 0.2], { renk: 0x7d776e, seviye: 'hep' });
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * g, en = g - ayak;
    if (!acik[i]) { kit.kepenk(x, en, kapi - 0.28, 0, [0x3f6a7c, 0x7a7f80, 0x8a4a36, 0x4f6b4e][(l.tohum + i) % 4]); Y.engel([x, kapi / 2, 0.1], [en, kapi, 0.3]); continue; }
    kit.kepenk(x, en, kapi - 0.28, 0.93, 0x7a7f80);
    Y.kutu('siva', [x, kapi / 2, derin - 0.02], [en, kapi, 0.05], { renk: 0x8d8578, seviye: 'hep' });
    atolyeIci(kit, x, en, derin, r);
  }
  const ad = l.dukkanlar[0];
  if (ad) kit.tabela([0, H - 0.32 + 0.75, -0.14], Math.min(6.4, W - 1), Math.min(6.4, W - 1) / 5.6, ad, '#333');
  yagLekesi(Y, (r() - 0.5) * W * 0.6, -1.2, 0.8 + r() * 0.6);
}

const yagLekesi = (Y: Yigin, x: number, z: number, b: number): void => { Y.silindir('plastik', [x, 0.142, z], b, 0.004, { renk: 0x2b2824, kenar: 11, seviye: 'ince' }); };

/** Açık atölye gözünün içi: iki sütunlu lift, takım dolabı, lastikler, tezgâh ve tavan lambası. */
function atolyeIci(kit: YapiKiti, x: number, en: number, derin: number, r: () => number): void {
  const Y = kit.y, q = en / 2;
  Y.kutu('ahsap', [x + q - 0.5, 0.45, derin - 1.1], [0.7, 0.9, 1.9], { renk: 0x6b5138, seviye: 'orta', engel: true });
  Y.kutu('metal', [x + q - 0.5, 0.93, derin - 1.1], [0.76, 0.06, 1.96], { renk: 0x8a8f90, seviye: 'orta' });
  Y.kutu('metal', [x + q - 0.45, 1.05, derin - 0.7], [0.24, 0.2, 0.3], { renk: 0x2f5d73, seviye: 'orta' });
  // Duvardaki takım panosu
  Y.kutu('ahsap', [x - 0.2, 1.95, derin - 0.08], [1.9, 0.95, 0.05], { renk: 0x9c7a4e, seviye: 'orta' });
  for (let i = 0; i < 9; i++) Y.kutu('metal', [x - 1 + i * 0.2, 1.95 + (r() - 0.5) * 0.3, derin - 0.13], [0.05, 0.25 + r() * 0.3, 0.03], { renk: r() > 0.7 ? 0xb03a2a : 0xaab0b2 });
  Y.kutu('metal', [x - q + 0.5, 0.5, derin - 0.5], [0.7, 1, 0.5], { renk: [0xa5322a, 0x2d5674, 0xc98a1e][Math.floor(r() * 3)], seviye: 'orta', engel: true });
  for (let i = 0; i < 4; i++) Y.kutu('metal', [x - q + 0.5, 0.2 + i * 0.22, derin - 0.77], [0.6, 0.17, 0.02], { renk: 0xd9dcdc });
  if (r() > 0.45 && en > 3.6) for (const s of [-1, 1]) {
    Y.kutu('metal', [x + s * 1.35, 1.45, derin * 0.42], [0.22, 2.9, 0.3], { renk: 0xc9a01e, seviye: 'orta', engel: true });
    Y.kutu('metal', [x + s * 0.95, 0.3, derin * 0.42], [0.8, 0.1, 0.16], { renk: 0x8f1f1a, seviye: 'orta' });
  }
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) kit.model('lastik', [x - q + 0.45, i * 0.2 + 0.05, derin - 1.4], i);
  Y.engel([x - q + 0.45, n * 0.1, derin - 1.4], [0.6, n * 0.2, 0.6]);
  Y.kutu('plastik', [x, 3.42, derin * 0.5], [1.3, 0.06, 0.16], { renk: 0xf4f6f2, seviye: 'orta', parlak: PARLAK.dukkan });
  Y.isik([x, 3.3, 0.6], 'dukkan');
}

/** Sac kaplı depo: önünde yükleme avlusu, park etmiş kamyon ve paletler. */
export function depo(kit: YapiKiti, l: Lot, r: () => number): void {
  const Y = kit.y, W = l.en, D = 14, z0 = 7, H = 5.8, renk = [0x7f8f96, 0x9c6a52, 0x8a9a84, 0xb7ac98][l.tohum % 4], kx = l.tohum % 2 ? -1 : 1;
  Y.kutu('metal', [0, H / 2, (z0 + D) / 2], [W, H, D - z0], { renk, seviye: 'hep', engel: true });
  for (let i = 0, n = Math.round(W / 0.55); i < n; i++) Y.kutu('metal', [-W / 2 + ((i + 0.5) * W) / n, H / 2, z0 - 0.03], [0.09, H, 0.07], { renk: new THREE.Color(renk).multiplyScalar(0.86), seviye: 'orta' });
  hol(Y, W, z0, D, H, renk, 'metal');
  // Sürgülü büyük kapı ve yükleme rampası
  Y.kutu('metal', [kx * W * 0.2, 2.1, z0 - 0.12], [4, 4.2, 0.1], { renk: 0x4c5c63, seviye: 'hep' });
  for (const s of [-1, 0, 1]) Y.kutu('metal', [kx * W * 0.2 + s * 1.95, 2.1, z0 - 0.18], [0.1, 4.2, 0.05], { renk: 0x39464c, seviye: 'orta' });
  Y.kutu('metal', [kx * W * 0.2, 4.28, z0 - 0.16], [W * 0.5, 0.12, 0.14], { renk: 0x39464c, seviye: 'orta' });
  Y.kutu('beton', [0, 0.01, z0 / 2], [W, 0.06, z0], { renk: 0x8d867b, seviye: 'hep' });
  for (const s of [-1, 1]) { Y.kutu('briket', [s * (W / 2 - 0.1), 1.2, z0 / 2], [0.2, 2.4, z0], { seviye: 'hep', engel: true }); Y.kutu('beton', [s * (W / 2 - 0.1), 2.43, z0 / 2], [0.3, 0.08, z0], { renk: 0xd5cab8, seviye: 'orta' }); Y.engel([s * (W / 2 - 0.1), 15, z0 / 2], [0.24, 26, z0]); }
  // Bahçe kapısı: açık duran demir kanatlar
  const g = 3;
  for (const s of [-1, 1]) {
    const en = W / 2 - g; if (en > 0.3) { Y.kutu('briket', [s * (g + en / 2), 1.2, 0.1], [en, 2.4, 0.2], { seviye: 'hep', engel: true }); Y.engel([s * (g + en / 2), 15, 0.1], [en, 26, 0.24]); }
    Y.kutu('metal', [s * (g - 0.05), 1.15, 1.6], [0.07, 2.1, 2.9], { renk: 0x2d5674, seviye: 'hep', engel: true });
  }
  kamyon(Y, -kx * (W / 2 - 2.6), 3.6, l.tohum);
  for (let i = 0; i < 3; i++) { const x = kx * (W * 0.42) - kx * i * 1.25, h = 1 + Math.floor(r() * 2); if (Math.abs(x) < 1.6 && h > 1) continue; for (let k = 0; k < h; k++) { Y.kutu('ahsap', [x, 0.08 + k * 0.95, z0 - 1.1], [1.1, 0.14, 1], { renk: 0xa27a4c, seviye: 'orta' }); Y.kutu(i % 2 ? 'kumas' : 'ahsap', [x, 0.52 + k * 0.95, z0 - 1.1], [1, 0.74, 0.92], { renk: i % 2 ? 0xcdb892 : 0xb58a55, seviye: 'orta' }); } Y.engel([x, h * 0.47, z0 - 1.1], [1.1, h * 0.95, 1]); }
}

/** Park etmiş, yüksek kasalı eski kamyon; yalnızca süs. Önü yerel -z'ye bakar. */
export function kamyon(Y: Yigin, x: number, z: number, tohum: number): void {
  const once = Y.cerceve.clone(), renk = [0xb23a2a, 0x2f6d8c, 0xd9a326, 0x3f7a4c][tohum % 4], koyu = 0x23211f;
  Y.cerceve.multiply(Y.yerel([x, 0, z]));
  Y.kutu('metal', [0, 0.72, 0.4], [0.9, 0.24, 5.6], { renk: koyu, seviye: 'orta' });
  Y.kutu('plastik', [0, 1.3, -2.35], [2.1, 1.25, 1.5], { renk, seviye: 'hep' });
  Y.kutu('plastik', [0, 2.15, -2.2], [2, 0.75, 1.2], { renk, seviye: 'hep' });
  Y.kutu('cam', [0, 2.15, -2.79], [1.75, 0.62, 0.06], { renk: 0x1a2428, donus: [0.12, 0, 0], seviye: 'orta' });
  for (const s of [-1, 1]) { Y.kutu('cam', [s * 1.01, 2.12, -2.2], [0.03, 0.55, 0.8], { renk: 0x1a2428, seviye: 'orta' }); Y.silindir('cam', [s * 0.78, 1.05, -3.12], 0.15, 0.06, { renk: 0xe8e4d4, donus: [Math.PI / 2, 0, 0], kenar: 10, seviye: 'orta' }); }
  Y.kutu('metal', [0, 0.78, -3.14], [2.15, 0.26, 0.14], { renk: 0xdedbd2, seviye: 'orta' });
  for (let i = 0; i < 4; i++) Y.kutu('metal', [0, 1.12 + i * 0.12, -3.11], [1.1, 0.05, 0.04], { renk: koyu });
  // Ahşap kasa
  Y.kutu('ahsap', [0, 0.98, 1.15], [2.3, 0.14, 4.6], { renk: 0x7d5a35, seviye: 'hep' });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) Y.kutu('ahsap', [s * 1.13, 1.25 + i * 0.3, 1.15], [0.06, 0.24, 4.6], { renk: i % 2 ? 0xa8763f : renk, seviye: i % 3 ? 'orta' : 'hep' });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) Y.kutu('ahsap', [0, 1.25 + i * 0.3, 1.15 + s * 2.28], [2.3, 0.24, 0.06], { renk: i % 2 ? 0xa8763f : renk, seviye: i % 3 ? 'orta' : 'hep' });
  for (const [wz, cift] of [[-2.1, 0], [2.2, 1]] as const) for (const s of [-1, 1]) { Y.silindir('plastik', [s * 0.95, 0.46, wz], 0.46, cift ? 0.5 : 0.28, { renk: 0x1a1918, donus: [0, 0, Math.PI / 2], kenar: 14, seviye: 'hep' }); Y.silindir('metal', [s * (cift ? 1.2 : 1.09), 0.46, wz], 0.2, 0.04, { renk: 0xb9b4a8, donus: [0, 0, Math.PI / 2], kenar: 10, seviye: 'orta' }); }
  Y.engel([0, 1.35, 0.15], [2.3, 2.5, 6.6]);
  Y.cerceve.copy(once);
}

/** Hurdalık: briket duvarlı avluda sac yığınları, lastikler, variller. */
export function hurda(kit: YapiKiti, l: Lot, r: () => number): void {
  const Y = kit.y, W = l.en, D = l.der, h = 2.5, g = 2.6;
  const duvar = (k: V3, b: V3) => { Y.kutu('briket', k, b, { seviye: 'hep', engel: true }); Y.kutu('beton', [k[0], h + 0.03, k[2]], [b[0] + 0.1, 0.08, b[2] + 0.1], { renk: 0xc9bfae, seviye: 'orta' }); Y.engel([k[0], 15, k[2]], [b[0], 26, b[2]]); };
  duvar([0, h / 2, D - 0.1], [W, h, 0.2]);
  for (const s of [-1, 1]) { duvar([s * (W / 2 - 0.1), h / 2, D / 2], [0.2, h, D - 0.4]); const en = W / 2 - g; duvar([s * (g + en / 2), h / 2, 0.1], [en, h, 0.2]); }
  Y.kutu('toprak', [0, 0.0, D / 2], [W, 0.06, D], { renk: 0x9c8468, seviye: 'hep' });
  const RENK = [0x8a4a30, 0x5f6a6e, 0x9c6a42, 0x3f5a6b, 0xa58a5a, 0x6e2f24, 0xc9c4b8, 0x4a5f4a];
  for (const [cx, cz, R] of [[-W * 0.26, D * 0.66, W * 0.18], [W * 0.25, D * 0.7, W * 0.17], [0, D * 0.84, W * 0.12]] as const) {
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, u = Math.sqrt(r()) * R, y = (1 - u / R) * 1.7 + 0.2; Y.kutu('metal', [cx + Math.cos(a) * u, y, cz + Math.sin(a) * u], [0.5 + r() * 1.3, 0.12 + r() * 0.5, 0.4 + r() * 0.9], { renk: RENK[Math.floor(r() * RENK.length)], donus: [(r() - 0.5) * 0.9, r() * 3, (r() - 0.5) * 0.9], seviye: i % 3 ? 'orta' : 'hep' }); }
    Y.engel([cx, 0.8, cz], [R * 1.5, 1.6, R * 1.5]);
  }
  for (let k = 0; k < 3; k++) { const x = -W / 2 + 0.9 + k * 0.7; for (let i = 0; i < 5 - k; i++) kit.model('lastik', [x, 0.05 + i * 0.2, 1.1], i + k); Y.engel([x, (5 - k) * 0.1, 1.1], [0.62, (5 - k) * 0.2, 0.62]); }
  Y.kutu('siva', [W / 2 - 1.7, 1.25, 1.9], [2.6, 2.5, 3], { renk: 0x6f8f9c, seviye: 'hep', engel: true });
  Y.kutu('metal', [W / 2 - 1.7, 2.56, 1.9], [3, 0.1, 3.4], { renk: 0x9a6a52, seviye: 'hep' });
  Y.kutu('cam', [W / 2 - 3.02, 1.5, 2.2], [0.04, 0.9, 1.2], { renk: 0x1f2b33, seviye: 'orta' });
}

/** Modifiye atölyesi: koyu cephe, ışıklı şeritler ve içine araçla girilen geniş hol. */
export function modifiye(kit: YapiKiti, l: Lot): void {
  const Y = kit.y, W = l.en, D = l.der, H = 5.4, kapi = 4, koyu = 0x23262e, turuncu = new THREE.Color(2.4, 1.25, 0.32), mavi = new THREE.Color(0.35, 1.3, 2.4), t = 0.35, q = 3.4;
  Y.kutu('beton', [0, 0.01, D / 2 - 0.4], [W, 0.06, D + 0.8], { renk: 0x6d7076, seviye: 'hep' });
  for (const s of [-1, 1]) Y.kutu('siva', [s * (W / 2 - t / 2), H / 2, D / 2], [t, H, D], { renk: 0x8f949c, seviye: 'hep', engel: true });
  Y.kutu('siva', [0, H / 2, D - t / 2], [W, H, t], { renk: 0x8f949c, seviye: 'hep', engel: true });
  Y.kutu('beton', [0, H + 0.1, D / 2], [W, 0.2, D], { renk: 0x7c7f86, seviye: 'hep' });
  Y.engel([0, H + 14, D / 2], [W, 28, D]);
  // Ön cephe: iki geniş kapı, arada ve yanlarda koyu paneller
  const ayak: [number, number][] = [[-W / 2, -q * 2 - 0.4], [-0.4, 0.4], [q * 2 + 0.4, W / 2]];
  for (const [a, b] of ayak) Y.kutu('siva', [(a + b) / 2, kapi / 2, t / 2], [b - a, kapi, t], { renk: koyu, seviye: 'hep', engel: true });
  Y.kutu('siva', [0, (H + 1 + kapi) / 2, t / 2], [W, H + 1 - kapi, t], { renk: koyu, seviye: 'hep', engel: true });
  for (const [a, b] of ayak) for (const x of [a + 0.12, b - 0.12]) Y.kutu('plastik', [x, kapi / 2, -0.03], [0.06, kapi, 0.06], { renk: turuncu, seviye: 'orta', parlak: PARLAK.dukkan });
  Y.kutu('plastik', [0, kapi + 0.08, -0.03], [W - 0.4, 0.07, 0.06], { renk: turuncu, seviye: 'orta', parlak: PARLAK.dukkan });
  Y.kutu('plastik', [0, H + 0.95, -0.03], [W - 0.4, 0.06, 0.06], { renk: mavi, seviye: 'orta', parlak: PARLAK.dukkan });
  kit.tabela([0, kapi + 1.18, -0.16], 7.6, 7.6 / 5.6, 'modifiye', '#14161c');
  for (const x of [-q - 0.4, q + 0.4]) {
    kit.kepenk(x, q * 2 - 0.1, kapi - 0.28, 0.94, 0x3a3f49, false);
    // Zeminde araç yeri çizgileri ve iki sütunlu lift
    for (const s of [-1, 1]) { Y.kutu('plastik', [x + s * 1.7, 0.045, 5.2], [0.1, 0.012, 5.6], { renk: 0xf0b030, seviye: 'orta' }); Y.kutu('metal', [x + s * 2.1, 1.6, 6.4], [0.28, 3.2, 0.36], { renk: 0xc4382a, seviye: 'orta', engel: true }); }
    Y.kutu('plastik', [x, 0.045, 8], [3.5, 0.012, 0.1], { renk: 0xf0b030, seviye: 'orta' });
    for (const z of [3, 7, 11]) Y.kutu('plastik', [x, H - 0.1, z], [2.6, 0.08, 0.2], { renk: 0xf4f8ff, seviye: 'orta', parlak: PARLAK.dukkan });
    Y.isik([x, 3.6, 1], 'projektor');
  }
  // Arka duvar: jant rafları, takım dolapları, boya kabini
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) { const x = -W / 2 + 1.4 + i * 0.85; Y.silindir('plastik', [x, 0.9 + k * 0.85, D - 0.62], 0.34, 0.24, { renk: 0x1a1a1b, donus: [Math.PI / 2, 0, 0], kenar: 14, seviye: 'orta' }); Y.silindir('metal', [x, 0.9 + k * 0.85, D - 0.76], 0.22, 0.03, { renk: [0xd9dcde, 0xc9a13a, 0x3a3f45][(i + k) % 3], donus: [Math.PI / 2, 0, 0], kenar: 10, seviye: 'orta' }); }
  for (let k = 0; k < 3; k++) Y.kutu('metal', [-W / 2 + 3.5, 0.5 + k * 0.85, D - 0.6], [5.4, 0.06, 0.6], { renk: 0x4a4f57, seviye: 'orta' });
  Y.engel([-W / 2 + 3.5, 1.3, D - 0.65], [5.4, 2.6, 0.7]);
  for (let i = 0; i < 4; i++) { Y.kutu('metal', [1.2 + i * 0.95, 0.6, D - 0.7], [0.9, 1.2, 0.6], { renk: i % 2 ? 0x2a2d34 : 0xc4382a, seviye: 'orta' }); for (let k = 0; k < 5; k++) Y.kutu('metal', [1.2 + i * 0.95, 0.16 + k * 0.23, D - 1.01], [0.8, 0.18, 0.02], { renk: 0xc9cdd2 }); }
  Y.engel([2.6, 0.6, D - 0.7], [3.8, 1.2, 0.6]);
  Y.kutu('cam', [W / 2 - 2.6, 1.6, D - 2.4], [3.8, 3.2, 0.08], { renk: 0x7fa6b4, seviye: 'orta' });
  Y.kutu('cam', [W / 2 - 4.5, 1.6, D - 1.3], [0.08, 3.2, 2.2], { renk: 0x7fa6b4, seviye: 'orta' });
  Y.engel([W / 2 - 2.6, 1.6, D - 1.3], [3.9, 3.2, 2.3]);
}
