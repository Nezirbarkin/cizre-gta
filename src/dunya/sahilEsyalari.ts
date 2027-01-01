import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import type { N2 } from './geo2';
import type { YapiKiti } from './yapiKiti';
import type { Esya } from './yerlesimOrtak';
import type { V3, Yigin } from './yigin';

export type SahilEsyaTuru = 'yesilCardak' | 'oturmaDuvari' | 'beyazCit' | 'korkuluk' | 'yesilLamba' | 'fitness' | 'suKulesi' | 'kafe' | 'parkEvi' | 'sekizKosk' | 'kubbeliYapi' | 'semsiyeliMasa' | 'haliSaha' | 'futbolSahasi' | 'tribun' | 'parkCizgisi' | 'kayaCesme' | 'tuglaSaksi' | 'kaplama';
const KREM = 0xeee6d2, YESIL = 0x2f6b45, KOYU = 0x26282b, AHSAP = 0x8f6843, CIZGI = 0xf0ede4, BEJ = 0xe6d5b4;
const TUGLA = new THREE.Color(1.9, 0.62, 0.42), CIM_SAHA = new THREE.Color(0.75, 1.05, 0.62);

/** Haritadaki parkların yapıları ve eşyaları. Yerel +z eşyanın baktığı yöndür. */
export function sahilEsyasi(kit: YapiKiti, e: Esya, r: () => number): void {
  const Y = kit.y, en = e.en ?? 8, der = e.der ?? 6;
  switch (e.tur as SahilEsyaTuru) {
    case 'yesilCardak': yesilCardak(Y); break;
    case 'oturmaDuvari': Y.kutu('bazalt', [0, 0.2, 0], [3.2, 0.4, 0.42], { seviye: 'hep' }); for (const z of [-0.12, 0.08]) Y.kutu('ahsap', [0, 0.43, z], [3, 0.05, 0.17], { renk: 0xa87a4a, seviye: 'orta' }); Y.engel([0, 0.22, 0], [3.2, 0.46, 0.44]); break;
    case 'beyazCit': beyazCit(Y); break;
    case 'korkuluk': korkuluk(Y); break;
    case 'yesilLamba': yesilLamba(Y); break;
    case 'fitness': fitness(Y); break;
    case 'suKulesi': suKulesi(Y); break;
    case 'kafe': kafe(kit, en, der, e.boy, e.renk ?? 0x7a4430, r); break;
    case 'parkEvi': parkEvi(Y, en, der); break;
    case 'sekizKosk': sekizKosk(Y, en / 2); break;
    case 'kubbeliYapi': kubbeliYapi(Y, en / 2); break;
    case 'semsiyeliMasa': semsiyeliMasa(kit, 0, 0, 0xb8322a); break;
    case 'haliSaha': haliSaha(Y, en, der); break;
    case 'futbolSahasi': futbolSahasi(Y, en, der); break;
    case 'tribun': tribun(Y, en, der); break;
    case 'parkCizgisi': Y.kutu('plastik', [0, 0.034, 0], [0.1, 0.012, 4.6], { renk: CIZGI, seviye: 'orta' }); break;
    case 'kayaCesme': kayaCesme(Y, r); break;
    case 'tuglaSaksi': tuglaSaksi(kit, r); break;
    case 'kaplama': kaplama(Y, e.alan!, e); break;
  }
}

/** Düz çokgen döşeme; köşeler dünya düzlemindedir. */
function kaplama(Y: Yigin, alan: readonly N2[], e: Esya): void {
  Y.cerceve.identity();
  const p = alan.map(([x, z]) => new THREE.Vector2(x, z)), h = 0.012 + e.boy * 0.014;
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p, [])) {
    const u: V3[] = [a, b, c].map((i) => [p[i].x, h, p[i].y]), ters = (u[1][2] - u[0][2]) * (u[2][0] - u[0][0]) - (u[1][0] - u[0][0]) * (u[2][2] - u[0][2]) < 0, [A, B, C] = ters ? [u[0], u[2], u[1]] : u;
    Y.dortgen(e.mal!, [A, B, C, C], { renk: e.renk, seviye: 'hep' });
  }
}

/** Yeşil çatılı kamelya: yuvarlak beton taban, ahşap korkuluk, masa ve sıralar. Girişi yola bakar. */
function yesilCardak(Y: Yigin): void {
  const w = 1.7, H = 2.4;
  Y.silindir('beton', [0, 0.05, 0], 3, 0.14, { kenar: 24, renk: 0xcfcabf, seviye: 'hep' });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { Y.kutu('ahsap', [a * w, H / 2, b * w], [0.15, H, 0.15], { renk: AHSAP, seviye: 'hep' }); Y.engel([a * w, H / 2, b * w], [0.18, H, 0.18]); Y.cubuk('ahsap', [a * w, 1.85, b * w], [a * (w - 0.5), H, b * w], 0.04, { renk: AHSAP, kenar: 4, seviye: 'orta' }); }
  for (const [x, z, a, b] of [[0, -w, w * 2, 0.1], [-w, 0, 0.1, w * 2], [w, 0, 0.1, w * 2]] as const) {
    for (const h of [0.35, 0.98]) Y.kutu('ahsap', [x, h, z], [a, 0.08, b], { renk: AHSAP, seviye: 'orta' });
    for (let i = 1; i < 12; i++) { const t = -w + (i * 2 * w) / 12; Y.kutu('ahsap', a > b ? [t, 0.66, z] : [x, 0.66, t], a > b ? [0.07, 0.6, 0.03] : [0.03, 0.6, 0.07], { renk: 0xa27a50, seviye: 'orta' }); }
    Y.engel([x, 0.55, z], [a, 1, b + 0.02]);
  }
  Y.kutu('ahsap', [0, H + 0.02, 0], [w * 2 + 0.25, 0.14, w * 2 + 0.25], { renk: AHSAP, seviye: 'orta', atla: [2, 3] });
  Y.geo('plastik', new THREE.CylinderGeometry(0.62, 3.1, 1, 4), Y.yerel([0, H + 0.55, 0], [0, Math.PI / 4, 0]), { renk: YESIL, seviye: 'hep' });
  Y.geo('plastik', new THREE.CylinderGeometry(0.03, 0.95, 0.55, 4), Y.yerel([0, H + 1.38, 0], [0, Math.PI / 4, 0]), { renk: YESIL, seviye: 'hep' });
  Y.kutu('ahsap', [0, 0.78, -0.1], [2.1, 0.06, 0.8], { renk: 0xa27a50, seviye: 'orta' });
  for (const x of [-0.8, 0.8]) Y.kutu('ahsap', [x, 0.42, -0.1], [0.1, 0.68, 0.6], { renk: AHSAP, seviye: 'orta' });
  Y.engel([0, 0.42, -0.1], [2.1, 0.8, 0.8]);
  for (const z of [-0.95, 0.75]) { Y.kutu('ahsap', [0, 0.48, z], [2.1, 0.06, 0.34], { renk: 0xa27a50, seviye: 'orta' }); Y.engel([0, 0.28, z], [2.1, 0.46, 0.34]); }
}

/** Kıyı boyundaki krem rengi çapraz çit; yerel x boyunca 2,4 metre. */
function beyazCit(Y: Yigin): void {
  Y.kutu('metal', [-1.2, 0.5, 0], [0.09, 1.06, 0.09], { renk: KREM, seviye: 'orta' });
  for (const h of [0.14, 0.95]) Y.kutu('metal', [0, h, 0], [2.4, 0.06, 0.05], { renk: KREM, seviye: h > 0.5 ? 'hep' : 'orta' });
  for (const x of [-0.6, 0.6]) for (const s of [-1, 1]) Y.cubuk('metal', [x - 0.57 * s, 0.17, 0], [x + 0.57 * s, 0.92, 0], 0.022, { renk: KREM, kenar: 4, seviye: 'orta' });
  Y.engel([0, 0.5, 0], [2.4, 1.06, 0.12]);
}

/** Rıhtımın siyah korkuluğu: gri direkler, yatay borular. */
function korkuluk(Y: Yigin): void {
  Y.kutu('beton', [-1.2, 0.5, 0], [0.16, 1.06, 0.16], { renk: 0x9a9da0, seviye: 'orta' });
  for (const h of [0.3, 0.55, 0.8, 1.02]) Y.cubuk('metal', [-1.2, h, 0], [1.2, h, 0], h > 1 ? 0.032 : 0.018, { renk: KOYU, kenar: 5, seviye: h > 1 ? 'hep' : 'orta' });
  Y.engel([0, 0.5, 0], [2.4, 1.06, 0.12]);
}

/** Krem direkli, yeşil konik başlıklı sahil lambası. */
function yesilLamba(Y: Yigin): void {
  Y.silindir('metal', [0, 0.2, 0], 0.13, 0.4, { ust: 0.08, renk: KREM, kenar: 8, seviye: 'orta' });
  Y.cubuk('metal', [0, 0.2, 0], [0, 4, 0], 0.055, { renk: KREM, kenar: 7, seviye: 'hep' });
  Y.silindir('plastik', [0, 4.12, 0], 0.09, 0.3, { ust: 0.17, renk: 0xf6edd4, kenar: 9, seviye: 'orta', parlak: PARLAK.lamba });
  Y.silindir('metal', [0, 4.4, 0], 0.27, 0.26, { ust: 0.05, renk: YESIL, kenar: 10, seviye: 'orta' });
  Y.isik([0, 4.1, 0], 'parkLamba');
  Y.engel([0, 2, 0], [0.16, 4, 0.16]);
}

/** Sarı-gri açık hava spor aletleri. */
function fitness(Y: Yigin): void {
  const S = 0xe3b22c, G = 0x7d8386;
  Y.kutu('beton', [0, 0.03, 0], [8, 0.08, 5], { renk: 0xa7a49c, seviye: 'hep' });
  for (const [x, z, t] of [[-2.8, -1.1, 0], [0, -1.2, 1], [2.8, -1.1, 0], [-1.5, 1.2, 2], [1.7, 1.2, 1]] as const) {
    Y.cubuk('metal', [x, 0, z], [x, t === 1 ? 2.1 : 1.6, z], 0.065, { renk: S, kenar: 8, seviye: 'hep' });
    if (t === 0) { for (const s of [-1, 1]) { Y.cubuk('metal', [x, 1.15, z], [x + s * 0.3, 0.3, z + s * 0.35], 0.03, { renk: G, seviye: 'orta' }); Y.kutu('plastik', [x + s * 0.3, 0.3, z + s * 0.35], [0.16, 0.05, 0.34], { renk: KOYU, seviye: 'orta' }); Y.cubuk('metal', [x, 1.2, z], [x + s * 0.34, 1.45, z - s * 0.3], 0.024, { renk: S, seviye: 'orta' }); } }
    else if (t === 1) { Y.cubuk('metal', [x - 0.6, 2.05, z], [x + 0.6, 2.05, z], 0.035, { renk: S, seviye: 'orta' }); for (const s of [-1, 1]) { Y.kutu('plastik', [x + s * 0.55, 0.5, z + 0.3], [0.36, 0.06, 0.4], { renk: KOYU, seviye: 'orta' }); Y.kutu('plastik', [x + s * 0.55, 0.85, z + 0.05], [0.36, 0.6, 0.06], { renk: KOYU, seviye: 'orta' }); Y.cubuk('metal', [x, 0.45, z], [x + s * 0.55, 0.45, z + 0.3], 0.035, { renk: G, seviye: 'orta' }); } }
    else { Y.silindir('metal', [x, 1.35, z + 0.14], 0.42, 0.04, { renk: G, donus: [Math.PI / 2, 0, 0], kenar: 16, seviye: 'orta' }); Y.silindir('metal', [x, 0.12, z + 0.5], 0.3, 0.08, { renk: S, kenar: 14, seviye: 'orta' }); }
    Y.engel([x, 0.8, z + 0.1], [t === 1 ? 1.5 : 0.7, 1.6, 0.8]);
  }
}

/** Betonarme ayaklı su kulesi. */
function suKulesi(Y: Yigin): void {
  const C = 0xcac4b6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, b = ((i + 1) / 6) * Math.PI * 2, P = (t: number, h: number): V3 => [Math.cos(t) * 2.6, h, Math.sin(t) * 2.6], k = P(a, 6.5);
    Y.kutu('beton', k, [0.5, 13, 0.5], { renk: C, donus: [0, -a, 0], seviye: 'hep' });
    Y.engel(k, [0.55, 13, 0.55], [0, -a, 0]);
    for (const h of [3.3, 6.6, 9.9]) Y.cubuk('beton', P(a, h), P(b, h), 0.17, { renk: C, kenar: 4, seviye: 'orta' });
  }
  Y.silindir('beton', [0, 13.4, 0], 2.9, 1, { ust: 3.7, renk: C, kenar: 20, seviye: 'hep' });
  Y.silindir('beton', [0, 15.7, 0], 3.7, 3.6, { renk: 0xd8d3c6, kenar: 20, seviye: 'hep' });
  Y.silindir('beton', [0, 17.9, 0], 3.8, 0.8, { ust: 0.6, renk: C, kenar: 20, seviye: 'hep' });
  Y.cubuk('metal', [0, 0, 0], [0, 13, 0], 0.16, { renk: 0x7d8386, kenar: 8, seviye: 'orta' });
  Y.engel([0, 0.6, 0], [0.5, 1.2, 0.5]);
}

/** Şemsiyeli, dört sandalyeli masa. */
function semsiyeliMasa(kit: YapiKiti, x: number, z: number, renk: number): void {
  const Y = kit.y;
  Y.silindir('plastik', [x, 0.74, z], 0.5, 0.04, { renk: 0xf4f2ea, kenar: 14, seviye: 'orta' });
  Y.cubuk('metal', [x, 0, z], [x, 2.45, z], 0.03, { renk: 0xd9d6cf, seviye: 'orta' });
  Y.silindir('kumas', [x, 2.45, z], 1.35, 0.5, { ust: 0.04, renk, kenar: 8, seviye: 'hep' });
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; kit.model('sandalye', [x + Math.cos(a) * 0.85, 0, z + Math.sin(a) * 0.85], Math.atan2(-Math.cos(a), -Math.sin(a))); }
  Y.engel([x, 0.45, z], [0.9, 0.9, 0.9]);
}

/** Parktaki tek katlı ahşap kafe: camlı cephe, saçak, önünde taş teras, masalar ve çiçek saksıları. İçine girilmez. */
function kafe(kit: YapiKiti, en: number, der: number, teras: number, renk: number, r: () => number): void {
  const Y = kit.y, H = 3, on = der / 2, w = en / 2;
  Y.kutu('beton', [0, 0.06, teras / 2], [en + 1.4, 0.14, der + teras], { renk: 0xcfcabf, seviye: 'hep' });
  Y.kutu('ahsap', [0, H / 2 + 0.1, 0], [en, H, der], { renk, seviye: 'hep' });
  Y.engel([0, 5, 0], [en, 10, der]);
  for (let i = 1; i < 7; i++) Y.kutu('ahsap', [0, 0.1 + (i * H) / 7, on + 0.005], [en + 0.02, 0.02, 0.03], { renk: KOYU, seviye: 'ince' });
  const n = Math.max(3, Math.round(en / 2.4)), a = en / n;
  for (let i = 0; i < n; i++) {
    const x = -w + (i + 0.5) * a, kapi = i === Math.floor(n / 2);
    Y.kutu('cam', [x, kapi ? 1.22 : 1.65, on + 0.03], [a - 0.55, kapi ? 2.1 : 1.3, 0.05], { renk: 0x2a3a40, seviye: 'orta' });
    for (const s of [-1, 1]) Y.kutu('ahsap', [x + s * (a / 2 - 0.25), kapi ? 1.25 : 1.65, on + 0.05], [0.08, kapi ? 2.2 : 1.4, 0.08], { renk: 0xe9dfca, seviye: 'orta' });
    if (!kapi) Y.kutu('ahsap', [x, 0.95, on + 0.12], [a - 0.4, 0.07, 0.26], { renk: 0xe9dfca, seviye: 'orta' });
  }
  // Öne doğru uzayan eğimli çatı
  Y.kutu('briket', [0, H + 0.45, 0.75], [en + 1.2, 0.1, der + 2.6], { renk: 0x54595c, donus: [0.1, 0, 0], seviye: 'hep' });
  for (const s of [-1, 0, 1]) { Y.kutu('ahsap', [s * (w - 0.1), H / 2 - 0.05, on + 1.9], [0.13, H - 0.1, 0.13], { renk, seviye: 'orta' }); Y.engel([s * (w - 0.1), 1.4, on + 1.9], [0.16, 2.8, 0.16]); }
  Y.kutu('plastik', [0, H - 0.22, on + 0.9], [en * 0.5, 0.05, 0.12], { renk: 0xf4efdf, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([0, H - 0.3, on + 1.2], 'parkLamba');
  for (let i = 0; i < 3; i++) { const x = (i - 1) * (en / 3); if (i !== 1 && teras > 4) semsiyeliMasa(kit, x, on + 4, i ? 0xb8322a : 0xe9dfca); }
  for (const s of [-1, 1]) for (const z of [on + 2.6, on + teras - 0.5]) kit.saksi(s * (w + 0.35), z + (r() - 0.5) * 0.3, 0.5, 0.12);
}

/** Bej taş kaplı küçük park binası (bekçi, tuvalet, depo). */
function parkEvi(Y: Yigin, en: number, der: number): void {
  const H = 2.9, on = der / 2;
  Y.kutu('beton', [0, 0.05, 0], [en + 0.8, 0.14, der + 0.8], { renk: 0xc4beb1, seviye: 'hep' });
  Y.kutu('kumtasi', [0, H / 2, 0], [en, H, der], { renk: BEJ, seviye: 'hep' });
  Y.engel([0, 5, 0], [en, 10, der]);
  Y.kutu('beton', [0, H + 0.1, 0], [en + 0.7, 0.2, der + 0.7], { renk: 0xb9b2a4, seviye: 'hep' });
  Y.kutu('metal', [-en * 0.22, 1.1, on + 0.02], [0.95, 2.1, 0.06], { renk: 0x5a6468, seviye: 'orta' });
  for (const x of en > 6 ? [en * 0.1, en * 0.32] : [en * 0.22]) { Y.kutu('cam', [x, 1.75, on + 0.02], [1, 0.8, 0.05], { renk: 0x2b3a42, seviye: 'orta' }); Y.kutu('kumtasi', [x, 1.3, on + 0.06], [1.2, 0.08, 0.18], { renk: 0xf0e2c4, seviye: 'orta' }); }
  Y.kutu('plastik', [-en * 0.22, 2.4, on + 0.08], [0.3, 0.1, 0.12], { renk: 0xf4efdf, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([-en * 0.22, 2.35, on + 0.25], 'parkLamba');
}

/** Kıyıdaki sekizgen köşk: her yanı açık, geniş kırma çatı, ortada yuvarlak sedir. */
function sekizKosk(Y: Yigin, R: number): void {
  const H = 3, n = 8, q = R - 0.7;
  Y.silindir('beton', [0, 0.06, 0], R, 0.16, { kenar: 8, renk: 0xd6d0c2, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, b = ((i + 1.5) / n) * Math.PI * 2, A: V3 = [Math.sin(a) * q, H, Math.cos(a) * q], B: V3 = [Math.sin(b) * q, H, Math.cos(b) * q];
    Y.silindir('ahsap', [A[0], H / 2, A[2]], 0.13, H, { renk: AHSAP, kenar: 8, seviye: 'hep' });
    Y.engel([A[0], H / 2, A[2]], [0.24, H, 0.24]);
    Y.cubuk('ahsap', A, B, 0.09, { renk: AHSAP, kenar: 4, seviye: 'orta' });
    if (i % 2) { const m = (a + b) / 2, o = q * Math.cos(Math.PI / n) - 0.25, l = 2 * q * Math.sin(Math.PI / n) - 0.5; Y.kutu('ahsap', [Math.sin(m) * o, 0.48, Math.cos(m) * o], [l, 0.07, 0.42], { renk: 0xa27a50, donus: [0, m, 0], seviye: 'orta' }); Y.engel([Math.sin(m) * o, 0.3, Math.cos(m) * o], [l, 0.42, 0.42], [0, m, 0]); }
  }
  Y.silindir('plastik', [0, H + 0.75, 0], R + 0.3, 1.5, { ust: 1.1, kenar: 8, renk: YESIL, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  Y.silindir('plastik', [0, H + 1.9, 0], 1.35, 0.9, { ust: 0.05, kenar: 8, renk: YESIL, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  Y.isik([0, H - 0.1, 0], 'parkLamba');
  Y.silindir('plastik', [0, H - 0.05, 0], 0.18, 0.1, { renk: 0xf4efdf, kenar: 10, seviye: 'orta', parlak: PARLAK.lamba });
}

/** Banehane'deki sekizgen, mavi-beyaz kubbeli yapı. İçine girilmez. */
function kubbeliYapi(Y: Yigin, R: number): void {
  const H = 4.2, n = 8, ap = R * Math.cos(Math.PI / n), l = 2 * R * Math.sin(Math.PI / n);
  Y.silindir('beton', [0, 0.08, 0], R + 0.9, 0.2, { kenar: 8, renk: 0xcfcabf, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  Y.silindir('siva', [0, H / 2, 0], R, H, { kenar: 8, renk: 0xf2f0ea, donus: [0, Math.PI / 8, 0], seviye: 'hep' });
  for (const t of [0, Math.PI / 4]) for (const u of [0, Math.PI / 2]) Y.engel([0, 6, 0], [ap * 2, 12, l], [0, t + u, 0]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, P = (q: number, h: number): V3 => [Math.sin(a) * q, h, Math.cos(a) * q];
    Y.kutu('siva', P(ap, H - 0.35), [l, 0.5, 0.14], { renk: 0x3f7fb0, donus: [0, a, 0], seviye: 'hep' });
    if (i === 0) Y.kutu('cam', P(ap + 0.02, 1.35), [2.6, 2.6, 0.08], { renk: 0x2b3a42, donus: [0, a, 0], seviye: 'orta' });
    else for (const s of [-1, 1]) Y.kutu('cam', [Math.sin(a) * (ap + 0.02) + Math.cos(a) * s * l * 0.23, 2, Math.cos(a) * (ap + 0.02) - Math.sin(a) * s * l * 0.23], [l * 0.32, 1.6, 0.08], { renk: 0x2b3a42, donus: [0, a, 0], seviye: 'orta' });
  }
  // Dilimli kubbe: beyaz ve mavi kuşaklar sırayla
  const yay = (t: number): [number, number] => [Math.cos(t * Math.PI * 0.5) * (R - 0.25), H + Math.sin(t * Math.PI * 0.5) * R * 0.52];
  for (let d = 0; d < 16; d++) for (let k = 0; k < 5; k++) {
    const a = (d / 16) * Math.PI * 2, b = ((d + 1) / 16) * Math.PI * 2, [r0, h0] = yay(k / 5), [r1, h1] = yay((k + 1) / 5), P = (t: number, q: number, h: number): V3 => [Math.sin(t) * q, h, Math.cos(t) * q];
    Y.dortgen('plastik', [P(a, r0, h0), P(b, r0, h0), P(b, Math.max(0.02, r1), h1), P(a, Math.max(0.02, r1), h1)], { renk: d % 2 ? 0x3f7fb0 : 0xf2f0ea, seviye: 'hep' });
  }
}

/** Beyaz direkli kale; ağzı yerel z yönünde. */
function kale(Y: Yigin, z: number, en: number, h: number, don: 1 | -1): void {
  const b = en / 2, d = don * 1.1;
  for (const s of [-1, 1]) { Y.cubuk('metal', [s * b, 0, z], [s * b, h, z], 0.05, { renk: CIZGI, kenar: 7, seviye: 'hep' }); Y.cubuk('metal', [s * b, h, z], [s * b, 0, z + d], 0.03, { renk: CIZGI, seviye: 'orta' }); Y.engel([s * b, h / 2, z], [0.12, h, 0.12]); }
  Y.cubuk('metal', [-b, h, z], [b, h, z], 0.05, { renk: CIZGI, kenar: 7, seviye: 'hep' });
  for (let i = 1; i < en / 0.4; i++) { const x = -b + i * 0.4; Y.cubuk('kumas', [x, h, z], [x, 0, z + d], 0.007, { renk: CIZGI, kenar: 3, seviye: 'ince' }); }
  for (let i = 1; i < 6; i++) Y.cubuk('kumas', [-b, h * (1 - i / 6), z + (d * i) / 6], [b, h * (1 - i / 6), z + (d * i) / 6], 0.007, { renk: CIZGI, kenar: 3, seviye: 'ince' });
}

/** Saha çizgileri; w ve d yarı ölçüler. */
function sahaCizgileri(Y: Yigin, w: number, d: number, daire: number, ceza: [number, number]): void {
  const c = (x: number, z: number, a: number, b: number) => Y.kutu('plastik', [x, 0.055, z], [a, 0.012, b], { renk: CIZGI, seviye: 'orta' });
  for (const s of [-1, 1]) { c(s * w, 0, 0.1, d * 2); c(0, s * d, w * 2, 0.1); c(0, s * (d - ceza[1]), ceza[0] * 2, 0.1); for (const x of [-1, 1]) c(x * ceza[0], s * (d - ceza[1] / 2), 0.1, ceza[1]); }
  c(0, 0, w * 2, 0.1);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, b = a + 0.262; Y.cubuk('plastik', [Math.cos(a) * daire, 0.055, Math.sin(a) * daire], [Math.cos(b) * daire, 0.055, Math.sin(b) * daire], 0.045, { renk: CIZGI, kenar: 3, seviye: 'orta' }); }
}

/** Çim şeritleri: açık ve koyu yeşil sırayla. */
function cimSaha(Y: Yigin, w: number, d: number, dilim: number, ton: number): void {
  for (let i = 0; i < dilim; i++) { const a = -d + (i * 2 * d) / dilim, b = -d + ((i + 1) * 2 * d) / dilim; Y.dortgen('cimen', [[-w, 0.045, b], [w, 0.045, b], [w, 0.045, a], [-w, 0.045, a]], { renk: CIM_SAHA.clone().multiplyScalar(ton * (i % 2 ? 1 : 0.84)), seviye: 'hep' }); }
}

/** Yüksek yeşil fileyle çevrili halı saha; uzun ekseni yerel z boyunca, girişi kuzey ucunda. */
function haliSaha(Y: Yigin, en: number, der: number): void {
  const w = en / 2, d = der / 2, h = 4.6;
  cimSaha(Y, w, d, 6, 0.95);
  sahaCizgileri(Y, w - 0.7, d - 0.7, 2, [2.6, 3]);
  kale(Y, -d + 0.95, 3, 2, -1); kale(Y, d - 0.95, 3, 2, 1);
  const tel = (a: N2, b: N2) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)), boyuna = Math.abs(b[1] - a[1]) > 1, P = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i <= n; i++) Y.cubuk('metal', P(i / n, 0), P(i / n, h), 0.045, { renk: 0x3d6b52, seviye: 'hep' });
    for (const y of [0.1, 1.2, h]) Y.cubuk('metal', P(0, y), P(1, y), 0.022, { renk: 0x3d6b52, seviye: 'orta' });
    for (let i = 1, k = Math.round(l / 0.5); i < k; i++) Y.cubuk('kumas', P(i / k, 0.1), P(i / k, h), 0.005, { renk: 0x4f8f6c, kenar: 3, seviye: 'ince' });
    for (let y = 0.6; y < h; y += 0.5) Y.cubuk('kumas', P(0, y), P(1, y), 0.005, { renk: 0x4f8f6c, kenar: 3, seviye: 'ince' });
    Y.engel(P(0.5, h / 2), [boyuna ? 0.08 : l, h, boyuna ? l : 0.08]);
  };
  for (const s of [-1, 1]) tel([s * w, -d], [s * w, d]);
  tel([-w, d], [w, d]); tel([-w, -d], [-1, -d]); tel([1, -d], [w, -d]);
  for (const s of [-1, 1]) { Y.cubuk('metal', [s * w, 0, 0], [s * w, 7, 0], 0.07, { renk: 0xb4b8ba, seviye: 'hep' }); Y.kutu('plastik', [s * (w - 0.2), 7, 0], [0.14, 0.32, 0.6], { renk: 0xe6e8e4, seviye: 'orta', parlak: PARLAK.lamba }); Y.isik([s * (w - 1.2), 6.8, 0], 'projektor'); }
}

/** İlçe stadyumunun çim sahası. */
function futbolSahasi(Y: Yigin, en: number, der: number): void {
  const w = en / 2, d = der / 2;
  cimSaha(Y, w + 1.5, d + 2, 12, 1);
  sahaCizgileri(Y, w, d, 5.6, [11, 9.5]);
  kale(Y, -d, 5, 2.3, -1); kale(Y, d, 5, 2.3, 1);
}

/** Basamaklı, üstü örtülü tribün; yerel +z sahaya bakar. */
function tribun(Y: Yigin, en: number, der: number): void {
  const n = 6, a = der / n, C = 0xc9c4b8;
  for (let i = 0; i < n; i++) {
    const h = 0.42 * (n - i), z = -der / 2 + (i + 0.5) * a;
    Y.kutu('beton', [0, h / 2, z], [en, h, a], { renk: C, seviye: 'hep', engel: true });
    for (let k = 0, m = Math.floor(en / 0.62); k < m; k++) if (Math.abs(((k + 0.5) / m - 0.5) * en) % 10.6 > 0.7) Y.kutu('plastik', [((k + 0.5) / m - 0.5) * en, h + 0.16, z - a * 0.2], [0.42, 0.3, 0.36], { renk: (Math.floor(k / 7) + i) % 3 ? 0x2f6b8f : 0xe8e2d4, seviye: 'orta' });
  }
  Y.kutu('siva', [0, 2.6, -der / 2 - 0.15], [en, 5.2, 0.3], { renk: 0xe8e2d4, seviye: 'hep', engel: true });
  for (let i = 0; i <= 5; i++) { const x = -en / 2 + 0.2 + (i * (en - 0.4)) / 5; Y.cubuk('metal', [x, 2.4, -der / 2 + 0.2], [x, 5.4, -der / 2 + 0.2], 0.09, { renk: 0x7d8386, seviye: 'orta' }); Y.cubuk('metal', [x, 5.2, -der / 2 + 0.2], [x, 5.9, der / 2 - 0.6], 0.07, { renk: 0x7d8386, seviye: 'orta' }); }
  Y.kutu('metal', [0, 5.62, -0.2], [en + 0.6, 0.08, der + 0.4], { renk: 0x9db4b8, donus: [-0.11, 0, 0], seviye: 'hep' });
}

/** Üst üste yığılmış kayalardan akan küçük çeşme. */
function kayaCesme(Y: Yigin, r: () => number): void {
  Y.silindir('bazalt', [0, 0.18, 0], 1.45, 0.36, { kenar: 14, seviye: 'hep' });
  Y.silindir('cam', [0, 0.37, 0], 1.25, 0.02, { kenar: 14, renk: 0x5f94a0, seviye: 'orta' });
  for (let i = 0; i < 13; i++) { const t = i / 13, a = i * 2.4, q = 0.75 * (1 - t), b = 0.5 - t * 0.22; Y.geo('kumtasi', new THREE.IcosahedronGeometry(1, 0), Y.yerel([Math.cos(a) * q, 0.4 + t * 1.15, Math.sin(a) * q], [r() * 3, r() * 3, 0]).scale(new THREE.Vector3(b, b * 0.7, b)), { renk: i % 3 ? 0xd9c7a4 : 0xb8a88c, seviye: 'hep' }); }
  Y.cubuk('cam', [0.1, 1.55, 0.2], [0.35, 0.4, 0.95], 0.05, { renk: 0xbfd9de, seviye: 'orta' });
  Y.engel([0, 0.7, 0], [2.5, 1.4, 2.5]);
}

/** Alçak tuğla saksı: kenarına oturulur, içinde genç ağaç ve çalı. */
function tuglaSaksi(kit: YapiKiti, r: () => number): void {
  const Y = kit.y, w = 1.6, d = 0.9;
  for (const s of [-1, 1]) { Y.kutu('briket', [0, 0.22, s * d], [w * 2 + 0.24, 0.44, 0.24], { renk: TUGLA, seviye: 'hep' }); Y.kutu('briket', [s * w, 0.22, 0], [0.24, 0.44, d * 2], { renk: TUGLA, seviye: 'hep' }); Y.kutu('ahsap', [0, 0.47, s * d], [w * 2 + 0.24, 0.06, 0.34], { renk: 0xa87a4a, seviye: 'orta' }); }
  Y.kutu('toprak', [0, 0.3, 0], [w * 2 - 0.2, 0.1, d * 2 - 0.2], { renk: 0x9a7f62, seviye: 'orta' });
  Y.engel([0, 0.24, 0], [w * 2 + 0.24, 0.5, d * 2 + 0.24]);
  const m = Y.cerceve.clone(), k = Y.dunyaNoktasi(-0.6, 0.3, 0), c = Y.dunyaNoktasi(0.7, 0.35, 0);
  Y.cerceve.identity();
  kit.agac(k.x, k.z, 3.2 + r() * 0.6, k.y);
  kit.cali(c.x, c.z, 0.9, c.y, true);
  Y.cerceve.copy(m);
}
