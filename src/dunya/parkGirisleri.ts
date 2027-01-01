import * as THREE from 'three';
import { Hat, uzak2, type N2 } from './geo2';
import { doguPark, kiyiUzakligi, parkta, PATIKALAR, yoldaki, yolBul, type Yol } from './harita';
import { levhaYuzu } from './sehirEsyalari';
import type { TabelaAdi } from './tabelaDuzeni';
import type { YapiKiti } from './yapiKiti';
import type { Duvar, Esya, EsyaTuru } from './yerlesimOrtak';
import type { V3, Yigin } from './yigin';

/*
 * Park duvarları ve girişleri. Ölçüler, renkler, kapı biçimleri, tabelalar ve taş dokusu kullanıcının önceki Cizre
 * oyunundan (CizreSokaklari) birebir alındı. Yerler o oyunun koordinatından çevrildi; bu haritada geniş olan
 * caddelerin kenarındaki duvarlar kaldırımın dışına çekildi.
 */
export type ParkGirisTuru = 'parkDuvari' | 'memDuvari' | 'demirCit' | 'surDuvari' | 'yolDuvari' | 'kabartma'
  | 'bircaKapi' | 'surKapi' | 'parkKemeri' | 'memKapi' | 'otoKapi' | 'konakKapi' | 'melayeKapi' | 'stadKapi' | 'salincak';

const DEMIR = 0x26282b, SIYAH = 0x1d1e20, GRI = 0x8d8d89, KIZIL = 0x8f4f3d, BRIKET = 0xb3a385;
/** Moloz dokusunu eski oyundaki taş tonlarına çeken çarpanlar. */
const KOYU_TAS = new THREE.Color(0.9, 0.92, 0.96), TAS = new THREE.Color(1.15, 1.13, 1.08), BEJ_TAS = new THREE.Color(2.1, 1.85, 1.4), SUR_TAS = new THREE.Color(2.6, 2.25, 1.7);

/* — Duvar biçimleri — */
interface Bicim {
  t: number; h: number; tas: THREE.ColorRepresentation;
  kapak?: { en: number; kalin: number; renk: number };
  /** Korkuluk yüksekliği; 0 yoksa */ kh: number; sivri?: boolean;
  direk?: { her: number; en: number; h: number; tas?: boolean; renk?: number };
}
const BICIM: readonly Bicim[] = [
  /* 0 taş duvar ve korkuluk */ { t: 0.4, h: 0.52, tas: TAS, kapak: { en: 0.47, kalin: 0.085, renk: 0x8c887c }, kh: 0.6, direk: { her: 2.5, en: 0.055, h: 1.22, renk: DEMIR } },
  /* 1 Atatürk Parkı cadde */ { t: 0.4, h: 0.62, tas: KOYU_TAS, kapak: { en: 0.52, kalin: 0.07, renk: GRI }, kh: 0.95, direk: { her: 9, en: 0.54, h: 1, tas: true } },
  /* 2 Park Caddesi güney */ { t: 0.4, h: 0.75, tas: BEJ_TAS, kapak: { en: 0.52, kalin: 0.07, renk: 0xc9c2b2 }, kh: 0.8, direk: { her: 5, en: 0.08, h: 1.7, renk: SIYAH } },
  /* 3 Park Caddesi doğu */ { t: 0.45, h: 1.1, tas: KOYU_TAS, kapak: { en: 0.58, kalin: 0.07, renk: 0x8d8a84 }, kh: 0.8, direk: { her: 5, en: 0.08, h: 2, renk: SIYAH } },
  /* 4 üçgen oyun parkı */ { t: 0.4, h: 0.7, tas: KOYU_TAS, kapak: { en: 0.52, kalin: 0.07, renk: GRI }, kh: 0.95, direk: { her: 8, en: 0.54, h: 1, tas: true } },
  /* 5 sahil yolu */ { t: 0.36, h: 0.72, tas: KOYU_TAS, kh: 1, sivri: true, direk: { her: 4, en: 0.34, h: 1.95, tas: true } },
  /* 6 Bırca Belek cadde */ { t: 0.42, h: 0.92, tas: TAS, kapak: { en: 0.5, kalin: 0.1, renk: 0x9e9993 }, kh: 0 },
];

/** Taş duvarın x boyunca l metrelik parçası. direk: parçanın başında ayak var mı? */
export function duvarGovde(Y: Yigin, l: number, no: number, direk: boolean): void {
  const b = BICIM[no];
  Y.kutu('moloz', [0, (b.h - 0.4) / 2, 0], [l + 0.06, b.h + 0.4, b.t], { renk: b.tas, seviye: 'hep' });
  let ust = b.h;
  if (b.kapak) { Y.kutu('beton', [0, b.h + b.kapak.kalin / 2, 0], [l + 0.08, b.kapak.kalin, b.kapak.en], { renk: b.kapak.renk, seviye: 'orta' }); ust = b.h + b.kapak.kalin; }
  if (b.kh) {
    for (const h of [ust + 0.12, ust + b.kh - (b.sivri ? 0.12 : 0.02)]) Y.kutu('metal', [0, h, 0], [l, 0.034, 0.034], { renk: DEMIR, seviye: h > ust + 0.3 ? 'hep' : 'orta' });
    const n = Math.max(1, Math.round(l / 0.15));
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + ((i + 0.5) * l) / n;
      Y.kutu('metal', [x, ust + b.kh / 2, 0], [0.018, b.kh, 0.018], { renk: DEMIR, seviye: i % 3 ? 'ince' : 'orta' });
      if (b.sivri) Y.silindir('metal', [x, ust + b.kh + 0.05, 0], 0.028, 0.1, { ust: 0.002, kenar: 4, renk: DEMIR, seviye: 'ince' });
    }
  }
  const d = b.direk;
  if (d && direk) {
    if (d.tas) {
      Y.kutu('moloz', [-l / 2, (d.h - 0.4) / 2, 0], [d.en, d.h + 0.4, d.en], { renk: b.tas, seviye: 'hep' });
      Y.kutu('beton', [-l / 2, d.h + 0.05, 0], [d.en + 0.1, 0.1, d.en + 0.1], { renk: b.kapak?.renk ?? 0x4a4b4e, seviye: 'orta' });
    } else Y.kutu('metal', [-l / 2, (d.h + b.h) / 2, 0], [d.en, d.h - b.h, d.en], { renk: d.renk, seviye: 'orta' });
  }
  Y.engel([0, (ust + b.kh) / 2, 0], [l + 0.06, ust + b.kh, b.t]);
}

/** Demir süslü pano; x boyunca, iki yüzü görünür. */
function pano(Y: Yigin, l: number, y0: number, y1: number): void {
  const u = Math.max(1, Math.round((l / 1.85) * 2)) / 2;
  Y.dortgen('ferforje', [[-l / 2, y0, 0], [l / 2, y0, 0], [l / 2, y1, 0], [-l / 2, y1, 0]], { uv: [0, 0, u, 0, u, 1, 0, 1], renk: 0x8d9199, seviye: 'orta' });
}

/** Mem û Zîn Parkı'nın cadde duvarı: alçak moloz taş, gri başlık, demir dikmeler ve süslü korkuluk. */
function memDuvari(Y: Yigin, l: number): void {
  Y.kutu('moloz', [0, -0.07, 0], [l + 0.08, 1.22, 0.54], { renk: TAS, seviye: 'hep' });
  Y.kutu('beton', [0, 0.57, 0], [l + 0.08, 0.12, 0.64], { renk: 0xb9b6ae, seviye: 'hep' });
  Y.cubuk('metal', [-l / 2, 0.6, 0], [-l / 2, 1.24, 0], 0.043, { renk: 0x2f3a4a, kenar: 6, seviye: 'orta' });
  pano(Y, l, 0.66, 1.18);
  for (const h of [0.65, 1.18]) Y.kutu('metal', [0, h, 0], [l, 0.052, 0.055], { renk: 0x2f3a4a, seviye: h > 1 ? 'hep' : 'orta' });
  Y.engel([0, 0.62, 0], [l + 0.05, 1.24, 0.54]);
}

/** Taş kaide üstünde dikmeli, panolu demir çit. */
function demirCit(Y: Yigin, l: number): void {
  Y.kutu('moloz', [0, -0.085, 0], [l + 0.03, 0.53, 0.31], { renk: TAS, seviye: 'hep' });
  Y.cubuk('metal', [-l / 2, 0.15, 0], [-l / 2, 1.2, 0], 0.052, { renk: DEMIR, kenar: 6, seviye: 'orta' });
  Y.silindir('metal', [-l / 2, 1.22, 0], 0.08, 0.055, { renk: DEMIR, kenar: 6, seviye: 'orta' });
  for (const h of [0.24, 1.11]) Y.kutu('metal', [0, h, 0], [l, 0.05, 0.05], { renk: DEMIR, seviye: h > 1 ? 'hep' : 'orta' });
  pano(Y, l, 0.26, 1.09);
  Y.engel([0, 0.6, 0], [l, 1.25, 0.16]);
}

/** Sur Dibi'nin iki yana uzanan dalgalı üstlü taş duvarı; h bu parçanın yüksekliği. */
function surDuvari(Y: Yigin, l: number, h: number): void {
  Y.kutu('moloz', [0, (h - 0.35) / 2, 0], [l + 0.08, h + 0.35, 0.51], { renk: SUR_TAS, seviye: 'hep' });
  Y.kutu('beton', [0, h + 0.02, 0], [l + 0.08, 0.13, 0.61], { renk: 0xc2ad8d, seviye: 'hep' });
  Y.engel([0, h / 2, 0], [l + 0.06, h, 0.51]);
}

/** Banehane'ye inen park yolunun yüksek istinat duvarı; yüzü yerel +z'de. */
function yolDuvari(Y: Yigin, l: number, h: number, ayak: boolean): void {
  Y.kutu('moloz', [0, (h - 0.6) / 2, 0], [l + 0.06, h + 0.6, 0.5], { renk: TAS, seviye: 'hep' });
  Y.kutu('beton', [0, h + 0.1, 0], [l + 0.08, 0.3, 0.64], { renk: KIZIL, seviye: 'hep' });
  if (ayak) Y.kutu('beton', [-l / 2, (h + 0.28) / 2 - 0.25, 0.3], [0.5, h + 0.78, 0.2], { renk: KIZIL, seviye: 'hep' });
  Y.engel([0, h / 2, 0], [l + 0.06, h + 0.3, 0.5]);
}

/** Yol duvarındaki renkli kabartmalar: 1 Nuh'un gemisi, 2 fil, 3 zürafa, 4 baklava pano. */
function kabartma(Y: Yigin, no: number): void {
  const Z = 0.3;
  const k = (u: number, y: number, w: number, h: number, renk: number, on = 0) => Y.kutu('plastik', [u, y + h / 2, Z + on], [w, h, 0.1], { renk, seviye: 'hep' });
  const c = (p: readonly N2[], renk: number, on = 0) => Y.dortgen('plastik', p.map(([x, y]): V3 => [x, y, Z + 0.06 + on]) as [V3, V3, V3, V3], { renk, seviye: 'hep' });
  if (no === 1) {
    const tahta = 0xad8047, koyu = 0x4d331f;
    c([[-3.4, 0.55], [3.4, 0.55], [4.9, 2.05], [-4.7, 2.05]], tahta);
    for (const y of [0.95, 1.38, 1.8]) c([[-4, y], [4.1, y], [4.1, y + 0.05], [-4, y + 0.05]], koyu, 0.012);
    k(-0.2, 2.05, 6.6, 0.62, 0xc09055); k(-0.2, 2.67, 7, 0.16, koyu);
    for (let i = 0; i < 7; i++) k(-3 + i * 0.95, 2.2, 0.34, 0.32, koyu, 0.06);
  } else if (no === 2) {
    const r = 0xa89475;
    k(0, 0.95, 1.35, 0.78, r); k(0.82, 1.2, 0.58, 0.66, r, 0.02); k(0.56, 1.28, 0.34, 0.5, 0x8a7960, 0.05); k(1.14, 0.58, 0.16, 0.82, r, 0.02);
    for (const u of [-0.52, -0.22, 0.22, 0.52]) k(u, 0.45, 0.2, 0.52, 0x9b886c);
  } else if (no === 3) {
    const r = 0xcc9e52;
    for (const u of [-0.5, -0.28, 0.24, 0.46]) k(u, 0.45, 0.12, 1.4, 0xb38a48);
    k(0, 1.8, 1.15, 0.62, r); k(0.44, 2.35, 0.3, 1.5, r, 0.02); k(0.62, 3.72, 0.6, 0.3, r, 0.03);
  } else {
    const kahve = 0x73452e;
    c([[0, 0.8], [1.25, 2.15], [0, 3.5], [-1.25, 2.15]], kahve);
    c([[0, 1.45], [0.65, 2.15], [0, 2.85], [-0.65, 2.15]], 0xccad7a, 0.02);
    k(0, 2, 0.34, 0.34, 0x5c3725, 0.08);
  }
}

/** Kesme taş kapı ayağı ve şapkası. */
function baba(Y: Yigin, x: number, h: number, en = 0.62, renk: THREE.ColorRepresentation = TAS, kapak = 0x8c887c): void {
  Y.kutu('moloz', [x, (h - 0.2) / 2, 0], [en, h + 0.2, en], { renk, seviye: 'hep' });
  Y.kutu('beton', [x, h + 0.06, 0], [en + 0.12, 0.12, en + 0.12], { renk: kapak, seviye: 'hep' });
  Y.engel([x, h / 2, 0], [en + 0.02, h + 0.2, en + 0.02]);
}

/** Tabelayı iki yüzden de okunur biçimde asar. */
function ikiYuz(Y: Yigin, y: number, z: number, en: number, ad: TabelaAdi, x = 0): void {
  levhaYuzu(Y, [x, y, z], en, ad);
  const once = Y.cerceve.clone();
  Y.cerceve.multiply(Y.yerel([x, 0, 0], [0, Math.PI, 0]));
  levhaYuzu(Y, [0, y, z], en, ad);
  Y.cerceve.copy(once);
}

/** Açık demir kanat: iki nokta arasında yatay borular ve dikey çubuklar. */
function kanat(Y: Yigin, a: N2, b: N2, h: number, renk: number): void {
  const l = uzak2(a, b), n = Math.max(3, Math.round(l / 0.16)), P = (t: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
  for (const y of [0.12, h - 0.25, h - 0.06]) Y.cubuk('metal', P(0, y), P(1, y), 0.028, { renk, seviye: 'orta' });
  for (let i = 0; i <= n; i++) Y.cubuk('metal', P(i / n, 0.06), P(i / n, h + (i % 2 ? 0.08 : 0)), 0.014, { renk, seviye: 'orta' });
  Y.engel([(a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2], [l, h, 0.1], [0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0]);
}

/** Bırca Belek girişi. no 1: yalnızca taş ayaklar; 2 ve 4: demir kemerli; 3: tabelalı ana giriş ve ahşap kulübe. Yerel +z cadde. */
function bircaKapi(Y: Yigin, en: number, no: number): void {
  const w = en / 2, h = no === 1 ? 0.84 : 1.26;
  for (const s of [-1, 1]) { baba(Y, s * w, h); if (no !== 1) Y.kutu('metal', [s * w, 1.88, 0], [0.18, 1.65, 0.18], { renk: DEMIR, seviye: 'hep' }); }
  if (no === 1) return;
  const P = (i: number, ek: number): V3 => { const k = i / 8 - 1; return [k * w, 2.64 + 0.94 * (1 - k * k) + ek, 0]; };
  for (let i = 0; i < 17; i++) {
    if (i) for (const ek of [0, 0.24]) Y.cubuk('metal', P(i - 1, ek), P(i, ek), 0.06, { renk: DEMIR, kenar: 4, seviye: 'hep' });
    Y.cubuk('metal', P(i, 0), P(i, 0.24), 0.019, { renk: DEMIR, seviye: 'orta' });
  }
  if (no !== 3) return;
  Y.kutu('metal', [0, 3.13, 0], [4.55, 0.65, 0.18], { renk: DEMIR, seviye: 'hep' });
  ikiYuz(Y, 3.13, 0.14, 3.4, 'bircaBelekParki');
  // Girişin yanında ahşap kulübe
  const x = -w - 2.9, z = -2.4;
  Y.kutu('ahsap', [x, 1.03, z], [2.85, 2.45, 2.35], { renk: 0x80472c, seviye: 'hep' });
  Y.kutu('cam', [x, 1.48, z + 1.19], [2.35, 0.92, 0.045], { renk: 0x2b3a42, seviye: 'orta' });
  Y.kutu('briket', [x, 2.31, z], [3.36, 0.19, 2.91], { renk: new THREE.Color(1.6, 0.55, 0.36), seviye: 'hep' });
  Y.engel([x, 1, z], [2.85, 2.5, 2.35]);
}

/** Sur Dibi Aile Parkı'nın ahşap tomruklu, tabelalı kapısı. Yerel +z caddeye bakar. */
function surKapi(Y: Yigin): void {
  const TOMRUK = 0x885e47, CITA = 0xc99360;
  for (const s of [-1, 1]) {
    for (const z of [-0.56, 0.56]) {
      Y.silindir('ahsap', [3.25 * s, 2, z], 0.22, 4.5, { renk: TOMRUK, kenar: 10, seviye: 'hep' });
      Y.silindir('moloz', [3.25 * s, 0.29, z], 0.34, 0.85, { renk: SUR_TAS, kenar: 10, seviye: 'hep' });
      Y.engel([3.25 * s, 2.1, z], [0.48, 4.2, 0.48]);
      Y.cubuk('ahsap', [3.25 * s, 2.37, z], [(3.25 - 1.1) * s, 3.48, 0], 0.1, { renk: CITA, kenar: 4, seviye: 'orta' });
    }
    Y.kutu('ahsap', [0, 3.27, s * 0.57], [8.4, 0.33, 0.34], { renk: TOMRUK, seviye: 'hep' });
    // İçeri açılan demir kanat
    kanat(Y, [2.92 * s, -0.53], [2.39 * s, -3.11], 1.54, 0x313735);
  }
  Y.kutu('ahsap', [0, 3.88, 0], [6.59, 0.97, 0.35], { renk: TOMRUK, seviye: 'hep' });
  for (const y of [3.4, 4.36]) for (const z of [-0.2, 0.2]) Y.kutu('ahsap', [0, y, z], [6.66, 0.08, 0.1], { renk: CITA, seviye: 'orta' });
  ikiYuz(Y, 4.07, 0.23, 2.5, 'sahilCafe');
  ikiYuz(Y, 3.65, 0.235, 2.6, 'surDibiParki');
}

/** Taş ayaklı, basık kemerli demir kapı. yazili: kemerin altında "Atatürk Parkı". Yerel +z caddeye bakar. */
function parkKemeri(Y: Yigin, en: number, yazili: boolean): void {
  const w = en / 2, ro = w + 0.1, ri = ro - 0.42;
  for (const s of [-1, 1]) {
    Y.kutu('moloz', [s * w, 1.15, 0], [0.55, 2.9, 0.55], { renk: KOYU_TAS, seviye: 'hep' });
    Y.kutu('beton', [s * w, 2.64, 0], [0.66, 0.1, 0.66], { renk: GRI, seviye: 'orta' });
    Y.engel([s * w, 1.3, 0], [0.57, 2.9, 0.57]);
    kanat(Y, [s * (w - 0.3), 0], [s * (w - 0.3), -en * 0.42], 1.85, SIYAH);
  }
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * i) / 14, b = (Math.PI * (i + 1)) / 14, P = (t: number, r: number, z: number): V3 => [Math.cos(t) * r, 2.55 + Math.sin(t) * r * 0.62, z];
    Y.dortgen('metal', [P(a, ro, 0.09), P(b, ro, 0.09), P(b, ri, 0.09), P(a, ri, 0.09)], { renk: SIYAH, seviye: 'hep' });
    Y.dortgen('metal', [P(b, ro, -0.09), P(a, ro, -0.09), P(a, ri, -0.09), P(b, ri, -0.09)], { renk: SIYAH, seviye: 'hep' });
    Y.dortgen('metal', [P(a, ro, -0.09), P(b, ro, -0.09), P(b, ro, 0.09), P(a, ro, 0.09)], { renk: SIYAH, seviye: 'hep' });
  }
  if (yazili) { const y = 2.55 + ro * 0.62 - 0.72; ikiYuz(Y, y, 0.16, Math.min(3, en * 0.6), 'ataturkParki'); for (const s of [-1, 1]) Y.cubuk('metal', [s * 1, y + 0.2, 0], [s * 1, 2.55 + ri * 0.62 - 0.05, 0], 0.02, { renk: SIYAH, seviye: 'orta' }); }
}

/** Mem û Zîn Parkı'nın cadde kapısı: taş ayaklar, demir dikmeler ve tek kemer. */
function memKapi(Y: Yigin): void {
  const w = 1.77;
  for (const s of [-1, 1]) {
    baba(Y, s * w, 1.15, 0.52, TAS, 0xb9b6ae);
    Y.kutu('metal', [s * w, 1.9, 0], [0.12, 1.4, 0.2], { renk: SIYAH, seviye: 'hep' });
  }
  const P = (i: number): V3 => { const a = (Math.PI * i) / 16; return [Math.cos(a) * w, 2.52 + Math.sin(a) * 1.53, 0]; };
  for (let i = 0; i < 16; i++) Y.cubuk('metal', P(i), P(i + 1), 0.06, { renk: SIYAH, kenar: 4, seviye: 'hep' });
}

/** Mem û Zîn otoparkından parka inen araç yolunun açık demir kapısı. */
function otoKapi(Y: Yigin): void {
  for (const s of [-1, 1]) {
    Y.kutu('moloz', [s * 2.7, 0.7, 0], [0.62, 2.5, 0.62], { renk: TAS, seviye: 'hep' });
    Y.kutu('beton', [s * 2.7, 2, 0], [0.74, 0.12, 0.74], { renk: 0xb9b6ae, seviye: 'hep' });
    Y.engel([s * 2.7, 1, 0], [0.64, 2.2, 0.64]);
    kanat(Y, [s * 2.5, -0.3], [s * 2.75, -2.45], 1.55, 0x8a3f2a);
  }
}

/** Banehane'nin Konak girişi: açık iki kanat, tek pencereli küçük kulübe. Yerel +z caddeye bakar. */
function konakKapi(Y: Yigin): void {
  const M = 0x343b3b;
  for (const s of [-1, 1]) {
    const o: N2 = [2.45 * s, 0], u: N2 = [1.7 * s, -2.26];
    Y.cubuk('metal', [o[0], -0.26, 0], [o[0], 2.23, 0], 0.099, { renk: M, kenar: 8, seviye: 'hep' });
    const P = (t: number, y: number): V3 => [o[0] + (u[0] - o[0]) * t, y, o[1] + (u[1] - o[1]) * t];
    for (const y of [0.17, 0.61, 1.57]) Y.cubuk('metal', P(0, y), P(1, y), 0.032, { renk: M, seviye: 'orta' });
    let once = P(0, 1.82);
    for (let j = 1; j <= 16; j++) { const t = j / 16, p = P(t, 1.82 + 0.21 * Math.sin(Math.PI * t)); Y.cubuk('metal', P(t, 0.1), p, 0.019, { renk: M, seviye: 'orta' }); Y.cubuk('metal', once, p, 0.026, { renk: M, seviye: 'hep' }); once = p; }
    const a = P(0, 0.39), b = P(1, 0.39);
    Y.kutu('metal', [(a[0] + b[0]) / 2, 0.39, (a[2] + b[2]) / 2], [uzak2(o, u), 0.44, 0.042], { renk: M, donus: [0, Math.atan2(-(u[1] - o[1]), u[0] - o[0]), 0], seviye: 'orta' });
    Y.engel([(o[0] + u[0]) / 2, 0.96, u[1] / 2], [uzak2(o, u), 2.1, 0.14], [0, Math.atan2(-(u[1] - o[1]), u[0] - o[0]), 0]);
  }
  const x = 4.29, z = -3.75;
  Y.kutu('ahsap', [x, 1.02, z], [2.18, 2.49, 2.18], { renk: 0xb98c65, seviye: 'hep' });
  Y.engel([x, 1, z], [2.18, 2.57, 2.18]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) Y.kutu('ahsap', [x + a * 1.08, 1.12, z + b * 1.08], [0.1, 2.32, 0.1], { renk: 0x506344, seviye: 'orta' });
  Y.kutu('ahsap', [x, 1.36, z + 1.11], [1.36, 1.07, 0.07], { renk: 0x506344, seviye: 'orta' });
  Y.kutu('cam', [x, 1.36, z + 1.16], [1.18, 0.9, 0.04], { renk: 0x394d4d, seviye: 'orta' });
  Y.kutu('ahsap', [x, 1.36, z + 1.19], [0.06, 0.97, 0.04], { renk: 0x506344, seviye: 'orta' });
  Y.kutu('ahsap', [x - 1.12, 1, z], [0.07, 2.05, 0.94], { renk: 0x80522f, seviye: 'orta' });
  for (let j = 0; j < 8; j++) { const e = 2.78 - j * 0.34; Y.kutu('ahsap', [x, 2.3 + j * 0.078, z], [e, 0.093, e], { renk: 0x506344, seviye: 'hep' }); }
}

/** Melayê Cizîrî Parkı girişi: briket ayaklar, içeri açık iki demir kanat ve tabela direği. Yerel +z parkın içi. */
function melayeKapi(Y: Yigin): void {
  for (const s of [-1, 1]) {
    Y.kutu('briket', [s * 2.6, 0.85, 0], [0.44, 2.3, 0.44], { renk: BRIKET, seviye: 'hep' });
    Y.engel([s * 2.6, 0.9, 0], [0.46, 2.2, 0.46]);
    kanat(Y, [s * 2.4, 0.05], [s * 1.9, 2.7], 1.85, SIYAH);
    Y.kutu('briket', [s * 4.2, 0.28, 0], [2.8, 1.36, 0.3], { renk: BRIKET, seviye: 'hep' });
    Y.engel([s * 4.2, 0.5, 0], [2.8, 1.0, 0.3]);
  }
  const x = -3.4, z = 1.1;
  Y.kutu('metal', [x, 2.0, z], [0.14, 4.4, 0.14], { renk: 0x5c6166, seviye: 'hep' });
  Y.kutu('plastik', [x, 4.78, z], [3, 1.35, 0.1], { renk: 0xe6e6e0, seviye: 'hep' });
  for (const y of [4.1, 5.45]) Y.kutu('metal', [x, y, z], [3.12, 0.08, 0.14], { renk: 0x1a2133, seviye: 'orta' });
  ikiYuz(Y, 4.78, z + 0.11, 2.85, 'melayeParki', x);
  Y.engel([x, 2, z], [0.16, 4, 0.16]);
}

/** Küçük parkın kırmızı salıncağı. */
function salincak(Y: Yigin): void {
  const R = 0xb5382c;
  for (const x of [-1.7, 1.7]) for (const z of [-0.75, 0.75]) Y.cubuk('metal', [x, 0, z], [x, 2.35, 0], 0.06, { renk: R, kenar: 6, seviye: 'hep' });
  Y.cubuk('metal', [-1.75, 2.35, 0], [1.75, 2.35, 0], 0.065, { renk: R, kenar: 6, seviye: 'hep' });
  for (const x of [-0.75, 0.75]) { for (const s of [-0.24, 0.24]) Y.cubuk('metal', [x + s, 2.33, 0], [x + s, 0.55, 0], 0.01, { renk: 0x8a8d8f, seviye: 'orta' }); Y.kutu('plastik', [x, 0.54, 0], [0.56, 0.05, 0.24], { renk: R, seviye: 'orta' }); }
  for (const x of [-1.7, 1.7]) Y.engel([x, 1.1, 0], [0.2, 2.2, 1.4]);
}

export function parkGirisEsyasi(kit: YapiKiti, e: Esya): void {
  const Y = kit.y, en = e.en ?? 3;
  switch (e.tur as ParkGirisTuru) {
    case 'parkDuvari': duvarGovde(Y, en, e.boy, e.der === 1); break;
    case 'memDuvari': memDuvari(Y, en); break;
    case 'demirCit': demirCit(Y, en); break;
    case 'surDuvari': surDuvari(Y, en, e.boy); break;
    case 'yolDuvari': yolDuvari(Y, en, e.boy, e.der === 1); break;
    case 'kabartma': kabartma(Y, e.boy); break;
    case 'bircaKapi': bircaKapi(Y, en, e.boy); break;
    case 'surKapi': surKapi(Y); break;
    case 'parkKemeri': parkKemeri(Y, en, e.boy === 2); break;
    case 'memKapi': memKapi(Y); break;
    case 'otoKapi': otoKapi(Y); break;
    case 'konakKapi': konakKapi(Y); break;
    case 'melayeKapi': melayeKapi(Y); break;
    case 'stadKapi': for (const s of [-1, 1]) baba(Y, s * 2.55, 1.28, 0.7); break;
    case 'salincak': salincak(Y); break;
  }
}

/* — Yerleşim — */
type Koy = (tur: EsyaTuru, x: number, z: number, yon?: number, boy?: number, ek?: Partial<Esya>) => void;
const boyunca = (dx: number, dz: number): number => Math.atan2(-dz, dx);
/** Yerel +z verilen yöne bakan dönüş. */
const bakan = (dx: number, dz: number): number => Math.atan2(dx, dz);
/** Boşluk: merkez ve yarıçap. */
type Bosluk = readonly [number, number, number];

/** Duvarın bu parçasını bir yaya yolu keserek geçiyor mu? Yanından koşan yollar sayılmaz. */
function keser(x: number, z: number, sx: number, sz: number): boolean {
  return PATIKALAR.some((p) => {
    if (!p.hat.yakin(x, z, p.en / 2 + 0.35)) return false;
    const n = p.hat.nokta(p.hat.enYakin(x, z).s);
    return Math.abs(n.yx * sx + n.yz * sz) < 0.8;
  });
}

/** Çizgi boyunca duvar parçaları dizer; kapıların, yaya yollarının ve taşıt yollarının yeri boş kalır. */
function diz(noktalar: readonly N2[], parca: (x: number, z: number, yon: number, l: number, direk: boolean, s: number) => void, bosluk: readonly Bosluk[] = [], her = 2.5, yuz?: N2): void {
  const h = new Hat(noktalar), n = Math.max(1, Math.round(h.boy / 2.4)), adim = h.boy / n, kac = Math.max(1, Math.round(her / adim));
  const P = (i: number): N2 => { const p = h.nokta(i * adim); return [p.x, p.z]; };
  for (let i = 0; i < n; i++) {
    let a = P(i), b = P(i + 1);
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = uzak2(a, b);
    if (l < 0.3 || bosluk.some(([gx, gz, r]) => Math.hypot(x - gx, z - gz) < r + l / 2 - 0.4) || yoldaki(x, z, 0.1) || keser(x, z, (b[0] - a[0]) / l, (b[1] - a[1]) / l)) continue;
    // Yüzü istenen yana baksın diye gerekirse parça ters çevrilir.
    if (yuz && -(b[1] - a[1]) * (yuz[0] - x) + (b[0] - a[0]) * (yuz[1] - z) < 0) [a, b] = [b, a];
    parca(x, z, boyunca(b[0] - a[0], b[1] - a[1]), l, i % kac === 0, i * adim);
  }
}

/** Yolun kenarında, kaldırımın hemen dışından giden çizgi. */
function kenar(y: Yol, s0: number, s1: number, yan: number, pay = 0.35): N2[] {
  const n = Math.max(2, Math.round(Math.abs(s1 - s0) / 3));
  return Array.from({ length: n + 1 }, (_, i) => y.hat.yan(s0 + ((s1 - s0) * i) / n, yan * (y.yari + y.kaldirim + pay)));
}
const yolS = (y: Yol, x: number, z: number): number => y.hat.enYakin(x, z).s;

export function parkGirisleriDose(koy: Koy, duvarlar: Duvar[]): void {
  const yeni: N2[] = [];
  const kapi = (tur: ParkGirisTuru, x: number, z: number, yon: number, boy = 1, en?: number) => { koy(tur, x, z, yon, boy, en ? { en } : {}); yeni.push([x, z]); };
  const tas = (noktalar: readonly N2[], bicim: number, bosluk: readonly Bosluk[] = []) => diz(noktalar, (x, z, yon, l, direk) => { koy('parkDuvari', x, z, yon, bicim, { en: l, der: direk ? 1 : 0 }); yeni.push([x, z]); }, bosluk, BICIM[bicim].direk?.her ?? 99);
  const cit = (tur: 'memDuvari' | 'demirCit', noktalar: readonly N2[], bosluk: readonly Bosluk[] = []) => diz(noktalar, (x, z, yon, l) => { koy(tur, x, z, yon, 1, { en: l }); yeni.push([x, z]); }, bosluk);

  // — Bırca Belek: cadde duvarı ve dört giriş
  {
    const y = yolBul('sahilSokak'), yan = kiyiUzakligi(...y.hat.yan(yolS(y, 98, -351), 6)).d < kiyiUzakligi(...y.hat.yan(yolS(y, 98, -351), -6)).d ? 1 : -1;
    const kapilar = ([[136, -334.2, 1, 5.5], [72.9, -391.5, 2, 4], [94.2, -353.4, 3, 5.5], [85.9, -439.4, 4, 4]] as const).map(([jx, jz, no, en]) => {
      const s = yolS(y, jx, jz), [x, z] = y.hat.yan(s, yan * (y.yari + y.kaldirim + 0.35)), n = y.hat.nokta(s), disari = bakan(n.x - x, n.z - z);
      kapi('bircaKapi', x, z, disari, no, en);
      return [x, z, en / 2 + 0.3] as const;
    });
    tas(kenar(y, yolS(y, 136, -334.2) + 4, yolS(y, 99.5, -463), yan), 6, kapilar);
  }

  // — Atatürk Parkı: İmam Hatip Caddesi duvarı ve iki kemerli kapı
  tas([[275, -99.4], [275.3, -88.7], [275.6, -78], [275.9, -63.8], [276.2, -53.2], [276.5, -39], [276.7, -31.8]], 1, [[276.1, -56, 2.5], [275.6, -77.8, 3.1]]);
  kapi('parkKemeri', 276.1, -56, bakan(-1, 0), 1, 4.4);
  kapi('parkKemeri', 275.6, -77.8, bakan(-1, 0), 2, 5.6);

  // — Park Caddesi: Atatürk Parkı'nın güney ve doğu duvarları
  {
    const y = yolBul('parkCadde'), parkYani = (s: number): 1 | -1 => (parkta(...y.hat.yan(s, y.yari + y.kaldirim + 3)) ? 1 : -1);
    const g0 = yolS(y, 299, -3), g1 = yolS(y, 343, -3), d0 = yolS(y, 353, 9), d1 = yolS(y, 357, 100);
    tas(kenar(y, g0, g1, parkYani((g0 + g1) / 2)), 2);
    tas(kenar(y, d0, d1, parkYani((d0 + d1) / 2)), 3);
  }

  // — Üçgen oyun parkı (İmam Hatip'in güneyi): duvar, kemerli kapı, salıncaklar
  tas([[225, -147], [235.6, -143], [247.8, -134.2], [257.4, -126.4], [256.8, -119.3], [223.2, -119.3], [225, -147]], 4, [[228.2, -145.8, 2.6]]);
  kapi('parkKemeri', 228.2, -145.8, bakan(0.36, -0.93), 1, 4.4);
  for (const [x, z] of [[242.4, -131.8], [246.4, -128.8], [250.2, -125.8], [237.6, -125.8]] as const) koy('salincak', x, z, 0.62);

  // — Cudi Parkı: sahil yolunun bazalt duvarı, sivri uçlu parmaklık ve kemerli kapılar
  {
    const h = new Hat([[421, 71], [434, 86], [447, 118], [468, 168], [481, 191], [501, 212], [539, 247], [567, 271], [598, 297]]);
    const kapilar: Bosluk[] = [];
    for (let s = 24; s < h.boy - 8; s += 35) { const n = h.nokta(s); kapi('parkKemeri', n.x, n.z, bakan(-n.yz, n.yx), 1, 3.2); kapilar.push([n.x, n.z, 2]); }
    tas(h.n, 5, kapilar);
  }

  // — Mem û Zîn ve Dicle Fırat: Deniz Caddesi boyunca süslü korkuluklu duvar ve kapı
  cit('memDuvari', [[101, -829], [99, -794], [94, -766], [88, -738], [84.8, -717], [81, -694], [80.7, -665], [80.7, -650], [81.4, -620], [83, -576], [83.8, -566], [84.5, -555], [86.2, -548], [99, -525]], [[83.5, -570, 2], [82.5, -616, 1.6], [94, -766, 2.6]]);
  kapi('memKapi', 83.5, -570, boyunca(0.08, 1));
  // Otoparkın kuzeyindeki açık araç kapısı ve nehir yanındaki korkuluk
  kapi('otoKapi', 104, -522, 0);
  tas([[99, -525], [101.2, -522]], 0);
  tas([[106.8, -522], [120, -519], [120, -502]], 0);
  // Kıyı yolunun nehir yanı
  {
    const mem = PATIKALAR.find((p) => uzak2(p.hat.n[0], [117.4, -532.4]) < 1.5);
    if (mem) {
      const h = mem.hat, n = Math.round((h.boy - 3) / 2.4), yan = (s: number) => h.yan(s, (kiyiUzakligi(...h.yan(s, 4)).d < kiyiUzakligi(...h.yan(s, -4)).d ? 1 : -1) * (mem.en / 2 + 0.45));
      cit('demirCit', Array.from({ length: n + 1 }, (_, i) => yan(2 + ((h.boy - 3) * i) / n)));
    }
  }

  // — Sur Dibi: tabelalı ahşap kapı ve iki yana uzanan taş duvar
  kapi('surKapi', 234.5, -157, bakan(-0.56, 0.83));
  for (const l of [[[231.8, -158.8], [229.8, -153.7], [221.4, -153.1], [211.8, -156.1], [196.8, -159.7]], [[237.2, -155.2], [242.4, -149.5], [252.6, -142.3], [262.2, -137.6], [273.5, -132.2]]] as N2[][]) {
    diz(l, (x, z, yon, len) => { koy('surDuvari', x, z, yon, 0.85 + 0.2 * Math.cos(x * 1.5 + z), { en: len }); yeni.push([x, z]); });
  }

  // — Stadyum yanındaki giriş
  kapi('stadKapi', 430.5, 74.8, Math.PI / 2);

  // — Banehane: Konak girişi, iki yanında demir çit ve kilit taşlı yol
  {
    const q: N2 = [397, -380.5], yon = bakan(0.58, -0.81), ex = Math.cos(yon), ez = -Math.sin(yon);
    kapi('konakKapi', ...q, yon);
    for (const [s, son] of [[1, 5.75], [-1, 8]] as const) cit('demirCit', [[q[0] + ex * s * 2.5, q[1] + ez * s * 2.5], [q[0] + ex * s * son, q[1] + ez * s * son]]);
    koy('kaplama', 393.4, -375.2, 0, 1, { alan: [[400.8, -382.5], [397.8, -384.6], [386, -368], [389, -365.9]], mal: 'parke', renk: 0xdbd0bb });
  }

  // — Melayê Cizîrî Parkı girişi ve park yolunun kabartmalı istinat duvarı
  {
    const y = yolBul('banehaneYolu'), s = yolS(y, 380.3, -398), park = doguPark(...y.hat.yan(s, 9)) ? 1 : -1;
    const [x, z] = y.hat.yan(s, park * (y.yari + 0.8)), n = y.hat.nokta(s);
    kapi('melayeKapi', x, z, bakan(x - n.x, z - n.z));
    const H: readonly (readonly [number, number])[] = [[6, 1.5], [15, 2.6], [24, 3.6], [54, 4.4], [81, 4.2], [108, 3], [120, 2]];
    const yuk = (t: number): number => { let i = 0; while (i + 2 < H.length && H[i + 1][0] < t) i++; const [a, ha] = H[i], [b, hb] = H[i + 1]; return ha + (hb - ha) * Math.min(1, Math.max(0, (t - a) / (b - a))); };
    const pay = y.yari + 0.9, n2 = 50, cizgi = Array.from({ length: n2 + 1 }, (_, i) => y.hat.yan(6 + (114 * i) / n2, -park * pay));
    const orta = y.hat.nokta(60);
    diz(cizgi, (px, pz, yon, l, direk, t) => { koy('yolDuvari', px, pz, yon, yuk(6 + t), { en: l, der: direk ? 1 : 0 }); yeni.push([px, pz]); }, [], 4.8, [orta.x, orta.z]);
    for (const [t, no] of [[52, 3], [59.4, 1], [65.4, 2], [67.6, 2], [69.8, 2], [82, 4]] as const) {
      const [kx, kz] = y.hat.yan(t, -park * pay), m = y.hat.nokta(t);
      koy('kabartma', kx, kz, bakan(m.x - kx, m.z - kz), no);
    }
  }

  // Kendiliğinden gelen park çitleri bu duvarların yerine denk gelmesin.
  for (let i = duvarlar.length - 1; i >= 0; i--) {
    const d = duvarlar[i], o: N2 = [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2];
    if (d.tip === 'park' && yeni.some((p) => uzak2(p, o) < 3)) duvarlar.splice(i, 1);
  }
}

/** Duvarların geçtiği yerde ağaç ve bank çıkmasın diye taban ölçüleri (üçgen park, sur kapısı). */
export const GIRIS_ENGEL = [{ x: 240, z: -133, yon: 0, en: 36, der: 30 }, { x: 234.5, z: -157, yon: -0.59, en: 8.5, der: 3 }] as const;
