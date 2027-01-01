import * as THREE from 'three';
import { ARACLAR, type AracAdi } from './arac';
import { Montaj, type AracMalzemesi, type V2 } from './montaj';

const LASTIK = 0x1b1a19, KROM = 0xd9d6cf, KOYU = 0x0f0e0d;
/** Garajda seçilebilen jantlar. */
export const JANTLAR = ['sac', 'bes', 'cok', 'yildiz', 'siyah'] as const;
export type JantAdi = (typeof JANTLAR)[number];

/** Dönme ekseni x olan teker; dış yüzü +x'e bakar. */
export function tekerUret(ad: AracAdi, jant: JantAdi, arka: boolean, sade = false): Montaj {
  const T = ARACLAR[ad].teker, R = arka ? T.yaricapArka ?? T.yaricap : T.yaricap;
  if (ad === 'motosiklet') return telli(R, jant, sade);
  if (ad === 'traktor') return traktorTekeri(R, arka, jant, sade);
  const M = new Montaj(), arazi = ARACLAR[ad].lastik.arazi > 0.5, d = donel(M, sade ? 18 : 32);
  const g = ad === 'spor' ? 0.115 : arazi ? 0.115 : ad === 'dolmus' ? 0.1 : 0.09, r = R * (ad === 'spor' ? 0.72 : arazi ? 0.6 : 0.635), k = R - r;
  // Lastik
  d('mat', LASTIK, [[r, -g * 0.83], [r + k * 0.32, -g * 0.98], [r + k * 0.72, -g], [r + k * 0.93, -g * 0.87], [R, -g * 0.67], [R, g * 0.67], [r + k * 0.93, g * 0.87], [r + k * 0.72, g], [r + k * 0.32, g * 0.98], [r, g * 0.83]]);
  if (!sade) {
    for (const x of [-0.38, 0, 0.38]) d('mat', 0x0d0c0c, [[R + 0.0008, x * g - 0.004], [R + 0.0008, x * g + 0.004]]);
    const n = arazi ? 22 : 32;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (arazi) for (const s of [1, -1]) M.kutu('mat', 0x151413, [s * g * 0.7, Math.cos(a + s * 0.07) * (R - 0.004), Math.sin(a + s * 0.07) * (R - 0.004)], [g * 0.62, 0.024, R * 0.15], { donus: [a + s * 0.07, 0, 0] });
      else M.kutu('mat', KOYU, [g * 0.73, Math.cos(a) * (R - 0.006), Math.sin(a) * (R - 0.006)], [g * 0.29, 0.014, 0.005], { donus: [a, 0, 0] });
    }
  }
  const renk = jant === 'siyah' ? 0x24231f : 0xaeaaa2, disk = jant === 'siyah' ? 0x1c1b18 : 0x9c978e;
  // Jant çemberi ve arkadaki fren diski
  d('parlak', renk, [[r + 0.002, -g * 0.78], [r - 0.012, -g * 0.55], [r - 0.018, g * 0.22], [r - 0.004, g * 0.69], [r + 0.006, g * 0.82], [r + 0.01, g * 0.78]]);
  const dolu = jant === 'sac' || jant === 'siyah';
  if (dolu) d('parlak', disk, [[0, 0.58 * g], [0.26 * r, 0.6 * g], [0.33 * r, 0.49 * g], [0.53 * r, 0.56 * g], [0.74 * r, 0.47 * g], [r - 0.016, 0.33 * g]]);
  else {
    d('parlak', 0x6f6b65, [[0.18 * r, -g * 0.1], [0.72 * r, -g * 0.1]]);
    d('mat', 0x16130f, [[0, -g * 0.3], [r - 0.012, -g * 0.3]]);
    M.kutu('mat', 0x8d2a20, [-g * 0.08, r * 0.1, -r * 0.62], [g * 0.5, r * 0.5, r * 0.22], { yuvarlak: 0.01 });
  }
  const daire = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i); };
  if (dolu) daire(jant === 'siyah' ? 8 : 10, (a) => M.kutu('mat', KOYU, [0.462 * g, Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68], [0.02, r * 0.16, r * 0.24], { donus: [a, 0, 0], yuvarlak: 0.009 }));
  if (jant === 'bes') daire(5, (a) => { for (const s of [-0.11, 0.11]) kolEkle(M, a + s, r, g, 0.17, renk); });
  if (jant === 'cok') daire(sade ? 9 : 14, (a) => kolEkle(M, a, r, g, 0.085, renk));
  // Taş işçiliğindeki sekiz köşeli yıldızdan esinlenen jant
  if (jant === 'yildiz') for (const don of [0, Math.PI / 4]) daire(4, (a) => { const x = a + don + Math.PI / 4, y = r * 0.665; M.kutu('parlak', renk, [g * 0.52, Math.cos(x) * y, Math.sin(x) * y], [g * 0.24, r * 0.1, r * 1.33], { donus: [x, 0, 0], yuvarlak: 0.006 }); });
  if (jant === 'yildiz') d('parlak', disk, [[0, g * 0.5], [r * 0.3, g * 0.46], [r * 0.34, g * 0.2]]);
  d('parlak', jant === 'siyah' ? 0x55514b : KROM, [[0, 0.86 * g], [0.126 * r, 0.85 * g], [0.19 * r, 0.73 * g], [0.21 * r, 0.5 * g]], 16);
  if (!sade) daire(5, (a) => M.silindir('parlak', 0x6f6b65, [0.6 * g, Math.cos(a + 0.4) * r * 0.3, Math.sin(a + 0.4) * r * 0.3], 0.009, 0.014, [0, 0, Math.PI / 2], 6));
  M.silindir('mat', 0x2a2725, [-g * 0.22, 0, 0], r * 0.68, 0.03, [0, 0, Math.PI / 2], 20);
  return M;
}

function kolEkle(M: Montaj, a: number, r: number, g: number, en: number, renk: number): void {
  M.kutu('parlak', renk, [g * 0.44, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], [g * 0.3, r * 0.92, r * en], { donus: [a, 0, 0], yuvarlak: 0.008 });
}

const donel = (M: Montaj, dilim: number) => (mal: AracMalzemesi, renk: number, p: V2[], n = dilim) => M.ekle(mal, new THREE.LatheGeometry(p.map((x) => new THREE.Vector2(...x)), n), renk, new THREE.Matrix4().makeRotationZ(-Math.PI / 2));

/** Motosikletin ince, telli tekeri. */
function telli(R: number, jant: JantAdi, sade: boolean): Montaj {
  const M = new Montaj(), d = donel(M, sade ? 18 : 32), g = 0.045, r = R - 0.065, renk = jant === 'siyah' ? 0x24231f : KROM;
  d('mat', LASTIK, [[r, -g * 0.7], [r + 0.025, -g], [R - 0.012, -g * 0.8], [R, -g * 0.3], [R, g * 0.3], [R - 0.012, g * 0.8], [r + 0.025, g], [r, g * 0.7]]);
  d('parlak', renk, [[r + 0.004, -g * 0.74], [r - 0.012, -g * 0.5], [r - 0.014, g * 0.5], [r + 0.004, g * 0.74]]);
  const n = jant === 'sac' || jant === 'cok' ? (sade ? 12 : 28) : jant === 'yildiz' ? 8 : 5, kalin = n < 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (kalin) M.kutu('parlak', renk, [0, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], [0.03, r * 0.9, 0.034], { donus: [a, 0, 0], yuvarlak: 0.006 });
    else M.kutu('parlak', 0xb9b6ae, [(i % 2 ? 1 : -1) * 0.018, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], [0.003, r * 0.9, 0.004], { donus: [a, 0, (i % 2 ? 1 : -1) * 0.12] });
  }
  M.silindir('parlak', 0x8d8a83, [0, 0, 0], 0.055, 0.1, [0, 0, Math.PI / 2], 16);
  M.silindir('parlak', 0x6f6b65, [0.055, 0, 0], 0.1, 0.005, [0, 0, Math.PI / 2], 18);
  return M;
}

/** Traktör tekeri: arkada derin dişli, önde boydan çizgili. */
function traktorTekeri(R: number, arka: boolean, jant: JantAdi, sade: boolean): Montaj {
  const M = new Montaj(), d = donel(M, sade ? 20 : 30), g = arka ? 0.18 : 0.085, r = R * (arka ? 0.6 : 0.56), k = R - r, renk = jant === 'siyah' ? 0x24231f : jant === 'sac' ? 0xd9a521 : 0xcac6bc;
  d('mat', LASTIK, [[r, -g * 0.75], [r + k * 0.4, -g], [R - 0.05, -g * 0.95], [R - 0.02, -g * 0.7], [R - 0.02, g * 0.7], [R - 0.05, g * 0.95], [r + k * 0.4, g], [r, g * 0.75]]);
  if (arka) {
    const n = sade ? 14 : 18;
    for (let i = 0; i < n; i++) for (const s of [1, -1]) { const a = ((i + (s > 0 ? 0 : 0.5)) / n) * Math.PI * 2; M.kutu('mat', 0x161514, [s * g * 0.5, Math.cos(a) * (R - 0.018), Math.sin(a) * (R - 0.018)], [g * 1.12, 0.05, 0.055], { donus: [a, s * 0.62, 0] }); }
  } else for (const x of [-0.6, 0, 0.6]) d('mat', 0x161514, [[R - 0.03, x * g - 0.016], [R, x * g - 0.011], [R, x * g + 0.011], [R - 0.03, x * g + 0.016]]);
  d('mat', renk, [[r + 0.006, -g * 0.72], [r - 0.02, -g * 0.5], [r - 0.03, g * 0.1], [r - 0.01, g * 0.6], [r + 0.012, g * 0.74]]);
  d('mat', renk, [[0, g * 0.1], [r * 0.4, g * 0.12], [r * 0.55, -g * 0.12], [r * 0.85, -g * 0.1], [r - 0.02, g * 0.06]]);
  d('mat', 0x55514b, [[0, g * 0.42], [r * 0.2, g * 0.4], [r * 0.24, g * 0.1]], 14);
  const n = arka ? 8 : 5;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; M.silindir('parlak', 0x77736c, [g * 0.13, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36], 0.016, 0.03, [0, 0, Math.PI / 2], 6); }
  return M;
}
