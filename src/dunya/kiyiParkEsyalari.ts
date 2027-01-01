import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { SU_Y, duzY } from './harita';
import type { YapiKiti } from './yapiKiti';
import type { Esya } from './yerlesimOrtak';
import type { V3, Yigin } from './yigin';

/*
 * Nehir boyu parklarının kapıları, basamakları, sahaları ve kıyı ayrıntıları. Yerleri ve ölçüleri kullanıcının
 * önceki Cizre oyunundan (CizreSokaklari) alındı; çizimleri bu oyunun hafif örgüsüyle yeniden yapıldı.
 */
export type KiyiEsyaTuru = 'demirKapi' | 'kemerKapi' | 'demirKemer' | 'ferforje' | 'tasSerit' | 'basamak' | 'basketSahasi' | 'voleybolSahasi' | 'havuzKademe' | 'golgelik' | 'ahsapCop' | 'hazne' | 'cizreYazi' | 'cicekTuneli' | 'dikeyDuvar' | 'kayaDolgu' | 'sazlik' | 'tasMerdiven';

const DEMIR = 0x262b29, TAS_BASLIK = 0x9a968c, KREM = 0xe6ddc6, AHSAP = 0x80522f, ACIK_AHSAP = 0xc99360, CIZGI = 0xefe9d4;
const KAYA = new THREE.IcosahedronGeometry(1, 0), TOP = new THREE.SphereGeometry(1, 6, 4), KARE = new THREE.PlaneGeometry(1, 1);
const KAYA_RENGI = [0xa89e90, 0x8d857a, 0xb4a48c, 0x7d776e, 0x9c8a74], SAZ = [new THREE.Color(1.75, 1.18, 0.55), new THREE.Color(1.45, 1.05, 0.48), new THREE.Color(1.15, 1.08, 0.55)];

export function kiyiEsyasi(kit: YapiKiti, e: Esya, r: () => number): void {
  const Y = kit.y, en = e.en ?? 4;
  switch (e.tur as KiyiEsyaTuru) {
    case 'demirKapi': demirKapi(Y, en); break;
    case 'kemerKapi': kemerKapi(Y, en); break;
    case 'demirKemer': demirKemer(Y, en); break;
    case 'ferforje': ferforje(Y, en); break;
    case 'tasSerit': Y.kutu('beton', [0, 0.085, 0], [en, 0.02, e.der ?? 0.22], { renk: e.renk ?? KREM, seviye: 'orta' }); break;
    case 'basamak': basamak(Y); break;
    case 'basketSahasi': basketSahasi(Y); break;
    case 'voleybolSahasi': voleybolSahasi(Y); break;
    case 'havuzKademe': havuzKademe(Y); break;
    case 'golgelik': golgelik(Y, e.boy > 1); break;
    case 'ahsapCop': ahsapCop(Y); break;
    case 'hazne': hazne(Y); break;
    case 'cizreYazi': cizreYazi(Y); break;
    case 'cicekTuneli': cicekTuneli(Y, en, r); break;
    case 'dikeyDuvar': dikeyDuvar(Y, en, e.der ?? 3, r); break;
    case 'kayaDolgu': kayaDolgu(Y, e, r); break;
    case 'sazlik': sazlik(Y, e, r); break;
    case 'tasMerdiven': tasMerdiven(Y, e); break;
  }
}

/** Kesme taş kapı ayağı ve şapkası. */
function baba(Y: Yigin, x: number, h: number): void {
  Y.kutu('bazalt', [x, (h - 0.2) / 2, 0], [0.62, h + 0.2, 0.62], { seviye: 'hep' });
  Y.kutu('beton', [x, h + 0.06, 0], [0.76, 0.12, 0.76], { renk: TAS_BASLIK, seviye: 'orta' });
  Y.engel([x, h / 2, 0], [0.64, h + 0.2, 0.64]);
}

/** İki taş ayak arasında, içeri doğru açık duran demir kanatlar. */
function demirKapi(Y: Yigin, en: number): void {
  const w = en / 2;
  for (const s of [-1, 1]) {
    baba(Y, s * w, 1.45);
    Y.cubuk('metal', [s * w, 1.45, 0], [s * w, 2.35, 0], 0.05, { renk: DEMIR, kenar: 6, seviye: 'orta' });
    const a = 1.25, kx = s * (w - 0.34), boy = w - 0.4, ux = -s * Math.cos(a), uz = -Math.sin(a), P = (t: number, h: number): V3 => [kx + ux * t * boy, h, uz * t * boy];
    for (const h of [0.18, 0.62, 1.6]) Y.cubuk('metal', P(0, h), P(1, h), 0.03, { renk: DEMIR, seviye: 'orta' });
    let o = P(0, 1.85);
    for (let j = 0; j <= 10; j++) { const t = j / 10, h = 1.85 + 0.24 * Math.sin(Math.PI * t), p = P(t, h); Y.cubuk('metal', P(t, 0.1), p, 0.018, { renk: DEMIR, seviye: 'orta' }); Y.cubuk('metal', o, p, 0.028, { renk: DEMIR, seviye: 'orta' }); o = p; }
    Y.engel([kx + (ux * boy) / 2, 0.9, (uz * boy) / 2], [boy, 1.8, 0.12], [0, Math.atan2(-uz, ux), 0]);
  }
}

/** Park girişi: taş ayaklar, çelik direkler ve üstte kavisli ahşap kemer ile küçük kiremit şapka. */
function kemerKapi(Y: Yigin, en: number): void {
  const w = en / 2, P = (i: number, n: number, alt: number): V3 => { const k = (i / n) * 2 - 1; return [k * w, alt + 0.9 * (1 - k * k), 0]; };
  for (const s of [-1, 1]) {
    baba(Y, s * w, 1.26);
    Y.kutu('metal', [s * w, 2.05, 0], [0.18, 1.5, 0.18], { renk: DEMIR, seviye: 'hep' });
  }
  for (let i = 0; i < 12; i++) {
    Y.cubuk('ahsap', P(i, 12, 2.7), P(i + 1, 12, 2.7), 0.09, { renk: AHSAP, kenar: 4, seviye: 'hep' });
    Y.cubuk('ahsap', P(i, 12, 2.35), P(i + 1, 12, 2.35), 0.055, { renk: AHSAP, kenar: 4, seviye: 'orta' });
    if (i % 2) Y.cubuk('ahsap', P(i, 12, 2.35), P(i, 12, 2.7), 0.03, { renk: ACIK_AHSAP, seviye: 'orta' });
  }
  for (const s of [-1, 1]) Y.kutu('briket', [s * 0.45, 3.78, 0], [1.05, 0.07, 0.6], { renk: 0x9a4a33, donus: [0, 0, -s * 0.28], seviye: 'orta' });
}

/** Taş ayakların üstünde kavisli demir kemer. */
function demirKemer(Y: Yigin, en: number): void {
  const w = en / 2, P = (i: number, ek: number): V3 => { const a = (i / 16) * Math.PI; return [-Math.cos(a) * w, 2.2 + Math.sin(a) * (0.95 + ek), 0]; };
  for (const s of [-1, 1]) { baba(Y, s * w, 1.5); for (const z of [-0.11, 0.11]) Y.cubuk('metal', [s * w, 1.5, z], [s * w, 2.2, z], 0.035, { renk: DEMIR, seviye: 'orta' }); }
  for (let i = 0; i < 16; i++) {
    for (const ek of [0, 0.42]) Y.cubuk('metal', P(i, ek), P(i + 1, ek), 0.045, { renk: DEMIR, kenar: 5, seviye: ek ? 'hep' : 'orta' });
    if (i % 2) Y.cubuk('metal', P(i, 0), P(i, 0.42), 0.018, { renk: DEMIR, seviye: 'orta' });
  }
}

/** Kıyı yolunun süslü demir korkuluğu; yerel x boyunca. */
function ferforje(Y: Yigin, en: number): void {
  Y.kutu('bazalt', [0, 0.04, 0], [en + 0.02, 0.24, 0.3], { renk: 0xd9d0c0, seviye: 'hep' });
  Y.kutu('metal', [-en / 2, 0.7, 0], [0.09, 1.08, 0.09], { renk: DEMIR, seviye: 'orta' });
  for (const h of [0.28, 1.14]) Y.kutu('metal', [0, h, 0], [en, 0.05, 0.05], { renk: DEMIR, seviye: h > 1 ? 'hep' : 'orta' });
  const n = Math.max(2, Math.round(en / 0.42)), a = en / n;
  for (let i = 0; i < n; i++) {
    const x = -en / 2 + (i + 0.5) * a;
    Y.cubuk('metal', [x, 0.28, 0], [x, 1.14, 0], 0.014, { renk: DEMIR, seviye: 'orta' });
    for (const s of [-1, 1]) Y.cubuk('metal', [x, 0.5, 0], [x + s * a * 0.42, 0.72, 0], 0.01, { renk: DEMIR }), Y.cubuk('metal', [x + s * a * 0.42, 0.72, 0], [x, 0.94, 0], 0.01, { renk: DEMIR });
  }
  Y.engel([0, 0.6, 0], [en, 1.15, 0.14]);
}

/** Yarım daire basamaklı oturma yeri; yerel +z yönünde yükselir, oturanlar -z'ye (nehre) bakar. */
function basamak(Y: Yigin): void {
  const N = 11, aci = (160 * Math.PI) / 180, r0 = 4.2, der = 1.25, h = 0.36;
  Y.kutu('parke', [0, 0.05, 0], [5.4, 0.12, 5.4], { renk: 0xcfcac0, seviye: 'hep' });
  for (const s of [-1, 1]) Y.kutu('bazalt', [s * 2.8, 0.08, 0], [0.2, 0.18, 5.8], { seviye: 'orta' });
  for (let i = 0; i < N; i++) {
    const phi = -aci / 2 + (aci * (i + 0.5)) / N, sx = Math.sin(phi), sz = Math.cos(phi), P = (q: number, y: number): V3 => [sx * q, y, sz * q];
    for (let k = 0; k < 4; k++) {
      const q = r0 + der * k, ust = h * (k + 1), en = 2 * (q + der) * Math.tan(aci / N / 2) + 0.04;
      Y.kutu('bazalt', P(q + der / 2, ust / 2 - 0.15), [en, ust + 0.3, der], { donus: [0, phi, 0], seviye: 'hep', atla: [3] });
      Y.kutu('beton', P(q + der / 2 - 0.05, ust + 0.035), [en + 0.02, 0.07, der + 0.1], { renk: 0x8f8d86, donus: [0, phi, 0], seviye: 'orta' });
    }
    // En üstün arkasında çim set
    Y.kutu('cimen', P(r0 + der * 4 + 0.9, h * 2), [2 * (r0 + der * 4 + 1.7) * Math.tan(aci / N / 2), h * 4 + 0.3, 1.8], { renk: 0x9fbb78, donus: [0, phi, 0], seviye: 'hep', atla: [3] });
    // Yürünen eğik yüzey basamakların altındadır.
    const L = Math.hypot(der * 4, h * 4), egim = Math.atan2(h * 4, der * 4);
    const yer = new THREE.Matrix4().makeRotationY(phi).multiply(Y.yerel([0, h * 2 + 0.03, r0 + der * 2], [-egim, 0, 0]));
    const p = new THREE.Vector3().setFromMatrixPosition(yer), d = new THREE.Euler().setFromRotationMatrix(yer);
    Y.engel([p.x, p.y - 0.12, p.z], [2 * (r0 + der * 2) * Math.tan(aci / N / 2) + 0.2, 0.26, L], [d.x, d.y, d.z]);
  }
}

/** Saha zemini ve çevre çizgisi; w ve d yarı ölçüler. */
function sahaZemini(Y: Yigin, w: number, d: number, renk: number, W: number, D: number): void {
  Y.kutu('beton', [0, 0, 0], [w * 2, 0.08, d * 2], { renk, seviye: 'hep' });
  const c = (x: number, z: number, a: number, b: number) => Y.kutu('plastik', [x, 0.046, z], [a, 0.012, b], { renk: CIZGI, seviye: 'orta' });
  for (const s of [-1, 1]) { c(s * W, 0, 0.08, D * 2); c(0, s * D, W * 2, 0.08); }
  c(0, 0, W * 2, 0.08);
}

function basketSahasi(Y: Yigin): void {
  sahaZemini(Y, 8.5, 15, 0xc59a7c, 7.5, 14);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, b = a + 0.3142; Y.cubuk('plastik', [Math.cos(a) * 1.8, 0.05, Math.sin(a) * 1.8], [Math.cos(b) * 1.8, 0.05, Math.sin(b) * 1.8], 0.035, { renk: CIZGI, kenar: 3, seviye: 'orta' }); }
  for (const s of [-1, 1]) {
    for (const [x, z, a, b] of [[0, 8.2, 4.9, 0.08], [-2.45, 11.1, 0.08, 5.8], [2.45, 11.1, 0.08, 5.8]]) Y.kutu('plastik', [x, 0.047, s * z], [a, 0.012, b], { renk: CIZGI, seviye: 'orta' });
    Y.cubuk('metal', [0, 0, s * 14.6], [0, 3.35, s * 14.6], 0.09, { renk: 0x55605f, kenar: 8, seviye: 'hep' });
    Y.cubuk('metal', [0, 3.35, s * 14.6], [0, 3.35, s * 13.65], 0.05, { renk: 0x55605f, seviye: 'orta' });
    Y.kutu('plastik', [0, 3.45, s * 13.6], [1.8, 1.05, 0.06], { renk: 0xeef0ee, seviye: 'hep' });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = a + 0.628, P = (t: number): V3 => [Math.cos(t) * 0.23, 3.05, s * 13.32 + Math.sin(t) * 0.23]; Y.cubuk('metal', P(a), P(b), 0.018, { renk: 0xd8602a, seviye: 'orta' }); }
    Y.engel([0, 1.7, s * 14.6], [0.22, 3.4, 0.22]);
  }
}

function voleybolSahasi(Y: Yigin): void {
  sahaZemini(Y, 5.6, 10.2, 0xc9b08c, 4.5, 9);
  for (const s of [-1, 1]) {
    for (const z of [-3, 3]) Y.kutu('plastik', [0, 0.047, z], [9, 0.012, 0.08], { renk: CIZGI, seviye: 'orta' });
    Y.cubuk('metal', [s * 5.15, 0, 0], [s * 5.15, 2.5, 0], 0.06, { renk: 0x55605f, kenar: 7, seviye: 'hep' });
    Y.engel([s * 5.15, 1.25, 0], [0.16, 2.5, 0.16]);
  }
  Y.kutu('plastik', [0, 2.38, 0], [10.3, 0.07, 0.03], { renk: CIZGI, seviye: 'hep' });
  for (let i = 0; i <= 34; i++) Y.cubuk('kumas', [-5.1 + i * 0.3, 1.38, 0], [-5.1 + i * 0.3, 2.36, 0], 0.005, { renk: 0x353d38, kenar: 3, seviye: 'ince' });
  for (let h = 1.4; h < 2.3; h += 0.22) Y.cubuk('kumas', [-5.15, h, 0], [5.15, h, 0], 0.005, { renk: 0x353d38, kenar: 3, seviye: 'ince' });
  Y.engel([0, 1.9, 0], [10.3, 1.05, 0.06]);
}

/** Üç katlı, kızıl taşlı süs havuzu. */
function havuzKademe(Y: Yigin): void {
  const TAS = 0xd9a184, SU = 0x57a9bd;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283, p: V3 = [Math.sin(a) * 2.17, 0.16, Math.cos(a) * 2.17];
    Y.kutu('kumtasi', p, [0.78, 0.52, 0.3], { renk: TAS, donus: [0, a, 0], seviye: 'hep' });
    Y.kutu('beton', [p[0], 0.46, p[2]], [0.8, 0.1, 0.42], { renk: KREM, donus: [0, a, 0], seviye: 'orta' });
    Y.engel([p[0], 0.25, p[2]], [0.78, 0.55, 0.36], [0, a, 0]);
  }
  Y.silindir('cam', [0, 0.32, 0], 2.1, 0.08, { kenar: 24, renk: SU, seviye: 'hep' });
  Y.silindir('kumtasi', [0, 1, 0], 0.27, 2, { renk: TAS, kenar: 10, seviye: 'hep' });
  for (let j = 0; j < 3; j++) {
    const h = 0.9 + j * 0.54, q = 0.98 - j * 0.28;
    Y.silindir('kumtasi', [0, h, 0], q, 0.17, { ust: q + 0.06, renk: TAS, kenar: 18, seviye: 'hep' });
    Y.silindir('cam', [0, h + 0.1, 0], q * 0.91, 0.03, { renk: SU, kenar: 18, seviye: 'orta' });
    for (let n = 0; n < 8; n++) { const a = (n / 8) * 6.283; Y.cubuk('cam', [Math.sin(a) * q * 0.9, h + 0.12, Math.cos(a) * q * 0.9], [Math.sin(a) * q * 1.18, h - 0.52, Math.cos(a) * q * 1.18], 0.016, { renk: 0xcfe6ea, seviye: 'orta' }); }
  }
  Y.engel([0, 0.9, 0], [1.1, 1.8, 1.1]);
}

/** Ahşap çardak (pergola): uzun kenarı yerel x boyunca, oturanlar -z'ye bakar. piknik: ortada masa, iki yanda sıra. */
function golgelik(Y: Yigin, piknik: boolean): void {
  Y.kutu('beton', [0, -0.02, 0], [4.4, 0.16, 2.5], { renk: KREM, seviye: 'hep' });
  for (const x of [-1.88, 1.88]) for (const z of [-0.92, 0.92]) {
    Y.kutu('ahsap', [x, 1.25, z], [0.14, 2.5, 0.14], { renk: ACIK_AHSAP, seviye: 'hep' });
    Y.cubuk('ahsap', [x, 1.88, z], [x - Math.sign(x) * 0.55, 2.46, z], 0.045, { renk: AHSAP, kenar: 4, seviye: 'orta' });
    Y.engel([x, 1.2, z], [0.18, 2.5, 0.18]);
  }
  for (const z of [-0.92, 0.92]) Y.kutu('ahsap', [0, 2.48, z], [4.45, 0.17, 0.13], { renk: AHSAP, seviye: 'hep' });
  for (let i = 0; i < 13; i++) Y.kutu('ahsap', [(i - 6) * 0.35, 2.62, 0], [0.16, 0.12, 2.72], { renk: AHSAP, seviye: i % 2 ? 'orta' : 'hep' });
  if (piknik) {
    Y.kutu('ahsap', [0, 0.79, 0], [2.58, 0.07, 0.82], { renk: AHSAP, seviye: 'orta' });
    for (const s of [-1, 1]) {
      for (const x of [-0.96, 0.96]) Y.kutu('ahsap', [x, 0.4, s * 0.29], [0.11, 0.76, 0.11], { renk: AHSAP, seviye: 'orta' });
      Y.kutu('ahsap', [0, 0.51, s * 0.83], [2.62, 0.065, 0.4], { renk: ACIK_AHSAP, seviye: 'orta' });
      Y.kutu('ahsap', [0, 0.9, s * 1.03], [2.62, 0.3, 0.06], { renk: AHSAP, seviye: 'orta' });
      Y.engel([0, 0.49, s * 0.86], [2.62, 1, 0.47]);
    }
    Y.engel([0, 0.4, 0], [2.58, 0.8, 0.83]);
  } else {
    for (const x of [-1.6, 0, 1.6]) Y.kutu('metal', [x, 0.5, 0.72], [0.07, 1, 0.07], { renk: DEMIR, seviye: 'orta' });
    Y.kutu('ahsap', [0, 0.51, 0.45], [3.6, 0.07, 0.55], { renk: ACIK_AHSAP, seviye: 'orta' });
    for (const h of [0.78, 0.98]) Y.kutu('ahsap', [0, h, 0.76], [3.6, 0.15, 0.06], { renk: ACIK_AHSAP, seviye: 'orta' });
    Y.engel([0, 0.31, 0.5], [3.6, 0.56, 0.6]);
  }
}

/** Ahşap çıtalı park çöp kutusu. */
function ahsapCop(Y: Yigin): void {
  Y.silindir('metal', [0, 0.39, 0], 0.22, 0.78, { renk: DEMIR, kenar: 8, seviye: 'orta' });
  for (let j = 0; j < 10; j++) { const a = (j / 10) * 6.283; Y.kutu('ahsap', [Math.sin(a) * 0.245, 0.41, Math.cos(a) * 0.245], [0.09, 0.64, 0.03], { renk: AHSAP, donus: [0, a, 0], seviye: 'orta' }); }
  Y.silindir('metal', [0, 0.8, 0], 0.27, 0.05, { renk: DEMIR, kenar: 10, seviye: 'orta' });
  Y.engel([0, 0.4, 0], [0.48, 0.8, 0.48]);
}

/** Sur Dibi'nin kemer kapaklı açık taş çöp haznesi. */
function hazne(Y: Yigin): void {
  Y.kutu('toprak', [0, 0.38, 0], [0.44, 0.76, 0.39], { renk: 0x7a382f, seviye: 'orta' });
  for (const s of [-1, 1]) Y.kutu('kumtasi', [s * 0.26, 0.48, 0], [0.09, 1.02, 0.48], { renk: 0xdaac88, seviye: 'hep' });
  for (let j = 0; j < 7; j++) { const a = (j - 3) * 0.28; Y.kutu('kumtasi', [-Math.sin(a) * 0.3, 0.9 + Math.cos(a) * 0.26, 0], [0.1, 0.08, 0.5], { renk: 0xdaac88, donus: [0, 0, a], seviye: 'orta' }); }
  Y.engel([0, 0.55, 0], [0.62, 1.15, 0.5]);
}

/** Yerde duran büyük kırmızı CİZRE harfleri; yüzü yerel +z'ye bakar. Harfler 5×7 karelik kalıplardan kurulur. */
function cizreYazi(Y: Yigin): void {
  const HARF = [
    ['0111', '1000', '1000', '1000', '1000', '1000', '0111'], // C
    ['111', '010', '010', '010', '010', '010', '111'], // İ (noktası ayrıca)
    ['1111', '0001', '0010', '0100', '1000', '1000', '1111'], // Z
    ['1110', '1001', '1001', '1110', '1010', '1001', '1001'], // R
    ['1111', '1000', '1000', '1110', '1000', '1000', '1111'], // E
  ];
  const k = 0.27, genis = HARF.reduce((a, h) => a + h[0].length + 1, -1) * k;
  let x = -genis / 2;
  HARF.forEach((h, n) => {
    h.forEach((satir, j) => { for (let i = 0; i < satir.length; i++) if (satir[i] === '1') Y.kutu('plastik', [x + (i + 0.5) * k, 0.06 + (6.5 - j) * k, 0], [k + 0.005, k + 0.005, 0.3], { renk: 0xc4171a, seviye: 'hep' }); });
    if (n === 1) Y.kutu('plastik', [x + 1.5 * k, 0.06 + 8.1 * k, 0], [k, k, 0.3], { renk: 0xc4171a, seviye: 'hep' });
    Y.engel([x + (h[0].length * k) / 2, 1, 0], [h[0].length * k, 2, 0.34]);
    x += (h[0].length + 1) * k;
  });
  Y.kutu('beton', [0, 0.03, 0], [genis + 0.6, 0.1, 0.9], { renk: 0xbdb8ac, seviye: 'orta' });
}

/** Yolun üstünde çiçekli tünel; uzunluk yerel z boyunca. */
function cicekTuneli(Y: Yigin, boy: number, r: () => number): void {
  const R = 1.45, H = 1.35, n = Math.max(3, Math.round(boy / 1.4)), yay = (i: number, z: number): V3 => { const a = (i / 8) * Math.PI; return [-Math.cos(a) * R, H + Math.sin(a) * R, z]; };
  for (let k = 0; k <= n; k++) {
    const z = -boy / 2 + (k * boy) / n;
    for (const s of [-1, 1]) { Y.cubuk('metal', [s * R, 0, z], [s * R, H, z], 0.04, { renk: 0xeee8da, seviye: 'hep' }); Y.engel([s * R, H / 2, z], [0.1, H, 0.1]); }
    for (let i = 0; i < 8; i++) Y.cubuk('metal', yay(i, z), yay(i + 1, z), 0.035, { renk: 0xeee8da, seviye: 'hep' });
  }
  for (const i of [1, 2.6, 4, 5.4, 7]) Y.cubuk('metal', yay(i, -boy / 2), yay(i, boy / 2), 0.02, { renk: 0xeee8da, seviye: 'orta' });
  const adet = Math.round(boy * 9);
  for (let i = 0; i < adet; i++) {
    const p = yay(0.4 + r() * 7.2, (r() - 0.5) * boy), q = 0.09 + r() * 0.12, cicek = r() > 0.45;
    Y.geo('ot', TOP, Y.yerel(p, [r(), r() * 3, 0]).scale(new THREE.Vector3(q * 1.5, q, q * 1.5)), { renk: cicek ? [0xe0567a, 0xf2f0f2, 0xd83a52, 0xe88ab0][i % 4] : 0x4f7a2e, seviye: i % 3 ? 'orta' : 'hep' });
  }
}

/** Dikey Bahçe'nin istinat duvarı: kiremit renkli dikmeler arasında yeşil bitki panoları, üstünde mavi tel parmaklık. Yüzü yerel +z'ye bakar. */
function dikeyDuvar(Y: Yigin, en: number, h: number, r: () => number): void {
  Y.kutu('beton', [0, h / 2 - 0.4, -0.22], [en + 0.04, h + 0.8, 0.4], { renk: 0x9c8f7e, seviye: 'hep' });
  Y.kutu('plastik', [0, h / 2 + 0.06, -0.005], [en - 0.32, h - 0.42, 0.04], { renk: 0x35482a, seviye: 'hep' });
  Y.kutu('briket', [-en / 2, h / 2, 0.02], [0.24, h, 0.12], { renk: new THREE.Color(2.1, 0.86, 0.4), seviye: 'hep' });
  Y.kutu('beton', [0, h + 0.05, -0.18], [en + 0.04, 0.14, 0.56], { renk: 0xc9c2b2, seviye: 'hep' });
  for (let i = 0; i < 22; i++) {
    const x = (r() - 0.5) * (en - 0.5), y = 0.3 + r() * (h - 0.55), q = 0.1 + r() * 0.16;
    Y.geo('ot', TOP, Y.yerel([x, y, 0.03], [0, 0, r() * 3]).scale(new THREE.Vector3(q * 1.3, q, q * 0.4)), { renk: [0x4f7a32, 0x6d8f3a, 0x8a7a3c, 0x3f6630][i % 4], seviye: 'orta' });
  }
  // Ortadaki baklava süsü
  Y.kutu('plastik', [0, h * 0.5, 0.035], [0.44, 0.44, 0.03], { renk: 0xb8622f, donus: [0, 0, Math.PI / 4], seviye: 'orta' });
  for (const x of [-en / 2, 0]) Y.kutu('metal', [x, h + 0.62, -0.08], [0.06, 1, 0.06], { renk: 0x2f6fb0, seviye: 'orta' });
  for (const y of [0.35, 0.72, 1.1]) Y.kutu('metal', [0, h + y, -0.08], [en, 0.035, 0.035], { renk: 0x2f6fb0, seviye: y > 1 ? 'hep' : 'orta' });
  Y.engel([0, h / 2 + 0.3, -0.2], [en + 0.04, h + 1.4, 0.42]);
}

/** Kıyı şevindeki iri yuvarlak kaya dolgu; yerel x kıyı boyunca. */
function kayaDolgu(Y: Yigin, e: Esya, r: () => number): void {
  const yx = Math.cos(e.yon), yz = -Math.sin(e.yon);
  Y.cerceve.identity();
  for (let i = 0; i < 6; i++) {
    const s = (i % 3 - 1) * 1.05 + (r() - 0.5) * 0.5, t = (i < 3 ? -0.55 : 0.55) + (r() - 0.5) * 0.5, x = e.x + yx * s - yz * t, z = e.z + yz * s + yx * t, b = (0.36 + r() * 0.34) * e.boy;
    Y.geo('bazalt', KAYA, Y.yerel([x, duzY(x, z) + b * 0.22, z], [r() * 3, r() * 3, r()]).scale(new THREE.Vector3(b * 1.2, b * 0.72, b)), { renk: new THREE.Color(KAYA_RENGI[(i + e.tohum) % 5]).multiplyScalar(1.9), seviye: i < 2 ? 'hep' : 'orta' });
  }
}

/** Sığ suda ve kıyıda altın rengi sazlık. */
function sazlik(Y: Yigin, e: Esya, r: () => number): void {
  Y.cerceve.identity();
  for (let i = 0; i < 7; i++) {
    const x = e.x + (r() - 0.5) * 2.4, z = e.z + (r() - 0.5) * 2.4, h = (1.3 + r() * 0.9) * e.boy, alt = Math.max(duzY(x, z), SU_Y - 0.45);
    for (const a of [0, 1.57]) Y.geo('ot', KARE, Y.yerel([x, alt + h / 2 - 0.08, z], [0, a + r(), (r() - 0.5) * 0.16]).scale(new THREE.Vector3(1.1, h, 1)), { renk: SAZ[(i + e.tohum) % 3], seviye: i < 3 ? 'hep' : 'orta' });
  }
}

/** Taş merdiven: kendi yerinden 'uc' noktasına; boy başlangıcın, der bitişin yüksekliği. */
function tasMerdiven(Y: Yigin, e: Esya): void {
  const [bx, bz] = e.uc!, y0 = e.boy, y1 = e.der!, dx = bx - e.x, dz = bz - e.z, l = Math.hypot(dx, dz), yon = Math.atan2(dx, dz), n = Math.max(2, Math.round(Math.max(l / 0.45, Math.abs(y1 - y0) / 0.17)));
  Y.cerceve.copy(Y.yerel([e.x, 0, e.z], [0, yon, 0]));
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * (i + 0.5)) / n, z = (l * (i + 0.5)) / n;
    Y.kutu('beton', [0, y - 0.3, z], [2.2, 0.62, l / n + 0.02], { renk: i % 2 ? 0xb4b0a6 : 0xc4c0b6, seviye: 'hep' });
  }
  const L = Math.hypot(l, y1 - y0), egim = -Math.atan2(y1 - y0, l);
  Y.engel([0, (y0 + y1) / 2 - 0.22, l / 2], [2.2, 0.44, L], [egim, 0, 0]);
  for (const s of [-1.16, 1.16]) {
    for (let i = 0; i <= 4; i++) Y.cubuk('metal', [s, y0 + ((y1 - y0) * i) / 4, (l * i) / 4], [s, y0 + ((y1 - y0) * i) / 4 + 1, (l * i) / 4], 0.03, { renk: DEMIR, seviye: 'orta' });
    Y.cubuk('metal', [s, y0 + 1, 0], [s, y1 + 1, l], 0.04, { renk: DEMIR, seviye: 'hep' });
  }
}

/** Fener başlığı olmayan ince park direği; ışığı gece haritasına yazılır. */
export function inceLamba(Y: Yigin): void {
  Y.cubuk('metal', [0, 0, 0], [0, 3.6, 0], 0.05, { renk: DEMIR, kenar: 6, seviye: 'hep' });
  Y.kutu('plastik', [0, 3.68, 0], [0.34, 0.16, 0.34], { renk: 0xf6edd4, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([0, 3.6, 0], 'parkLamba');
}
