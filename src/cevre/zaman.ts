import * as THREE from 'three';
import veri from '../veri/cevre.json';
import { karistir, yumusakAdim } from '../cekirdek/matematik';

export const SAAT_HIZI = 24 / (veri.gunDakika * 60);
/** Saati 0–24 arasına sarar. */
export const saatSar = (s: number): number => ((s % 24) + 24) % 24;
export const saatYaz = (s: number): string => { const d = Math.floor(saatSar(s) * 60 + 1e-6); return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`; };

const FI = (veri.enlem * Math.PI) / 180, EGIM = (veri.egim * Math.PI) / 180;
/** Güneşin o saatteki yönü: x doğu, y yukarı, z güney. Cizre'nin enlemine göre, bahar sonu. */
export function gunesYonu(saat: number, hedef = new THREE.Vector3()): THREE.Vector3 {
  const H = ((saat - veri.ogle) * Math.PI) / 12;
  return hedef.set(-Math.cos(EGIM) * Math.sin(H), Math.sin(FI) * Math.sin(EGIM) + Math.cos(FI) * Math.cos(EGIM) * Math.cos(H), Math.cos(EGIM) * Math.sin(FI) * Math.cos(H) - Math.sin(EGIM) * Math.cos(FI)).normalize();
}
/** Ay, güneşin tam karşı saatinde aynı yolu izler: akşam doğudan doğar, gece yarısı tepededir. */
export const ayYonu = (saat: number, hedef = new THREE.Vector3()): THREE.Vector3 => gunesYonu(saat + 12, hedef);

const RENKLER = ['ust', 'ufuk', 'parilti', 'isik', 'yUst', 'yAlt'] as const, SAYILAR = ['guc', 'yGuc', 'pozlama', 'yildiz', 'pencere'] as const;
export type GunIsigi = Record<(typeof RENKLER)[number], THREE.Color> & Record<(typeof SAYILAR)[number], number> & { ortam: [number, number, number]; /** Sokak lambaları: 0 kapalı, 1 açık */ lamba: number; /** Ana ışığın geldiği yön: gündüz güneş, gece ay */ yon: THREE.Vector3; gunes: THREE.Vector3; ay: THREE.Vector3 };
const ANLAR = veri.anlar.map((a) => ({ ...a, renk: Object.fromEntries(RENKLER.map((r) => [r, new THREE.Color(`#${a[r]}`)])) as Record<(typeof RENKLER)[number], THREE.Color> }));

export const bosIsik = (): GunIsigi => ({
  ...(Object.fromEntries(RENKLER.map((r) => [r, new THREE.Color()])) as Record<(typeof RENKLER)[number], THREE.Color>),
  guc: 0, yGuc: 0, pozlama: 1, yildiz: 0, pencere: 0, ortam: [1, 1, 1], lamba: 0, yon: new THREE.Vector3(), gunes: new THREE.Vector3(), ay: new THREE.Vector3(),
});

/** Günün saatine göre gökyüzü ve ışık değerleri; iki an arasında yumuşak geçer. */
export function gunIsigi(saat: number, h: GunIsigi): GunIsigi {
  const s = saatSar(saat);
  let i = ANLAR.length - 1;
  while (i > 0 && ANLAR[i].saat > s) i--;
  const a = ANLAR[i], b = ANLAR[(i + 1) % ANLAR.length], t = (s - a.saat) / (((b.saat - a.saat + 24) % 24) || 24);
  for (const r of RENKLER) h[r].copy(a.renk[r]).lerp(b.renk[r], t);
  for (const n of SAYILAR) h[n] = karistir(a[n], b[n], t);
  for (let k = 0; k < 3; k++) h.ortam[k] = karistir(a.ortam[k], b.ortam[k], t);
  gunesYonu(s, h.gunes);
  ayYonu(s, h.ay);
  // Güneş ufka inince ana ışık söner, sonra aya geçer; yön değişimi ışık sıfırken olduğu için görünmez.
  const g = yumusakAdim(-0.01, 0.09, h.gunes.y);
  if (h.gunes.y > -0.01) { h.yon.copy(h.gunes); h.guc *= g; }
  else { h.yon.copy(h.ay); h.guc *= yumusakAdim(-0.01, -0.1, h.gunes.y); h.isik.set(0xa9c2ee); }
  h.lamba = 1 - yumusakAdim(0.02, 0.1, h.gunes.y);
  return h;
}
