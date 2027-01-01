import * as THREE from 'three';
import { karistir, sinirla } from '../cekirdek/matematik';
import { Montaj, yer, type AracMalzemesi, type V2, type V3 } from './montaj';

/*
 * Saç gövdeli araçlar tek bir üreteçten çıkar; her aracın biçimi aşağıdaki ölçülerle belirlenir.
 * Hepsi kurgudur, hiçbir gerçek modelin kopyası değildir. Ölçüler metre. İleri +z, sol +x.
 * Sıfır noktası iki dingilin ortasında, yer hizasındadır.
 */
export interface KaportaTarifi {
  /** Gövdenin ön ve arka ucu, yarı genişliği, köşe yuvarlaklıkları */
  zOn: number; zArka: number; en: number; kose: number; koseArka: number;
  /** Dingiller, teker yarıçapı, teker kemeri ve eşik yüksekliği */
  on: number; arka: number; r: number; kemer: number; esik: number;
  /** Ön camın dibi, tavanın önü ve arkası, arka camın dibi (z); tavan ve cam altı yüksekliği; tavanın yarı eni */
  camOn: number; tavanOn: number; tavanArka: number; camArka: number; tavanY: number; bel: number; tavanEn: number;
  /** Kaputun öne doğru alçalması */
  kaputDus: number;
  kapiOn: number; kapiArka: number;
  /** Ön kapının arkasındaki camlar: ön kenar, üst arka köşe, alt arka köşe (z) */
  camlar: V3[];
  /** Arka kapının sac aralığı; iki kapılı araçta yok */
  arkaKapi?: V2[];
  tamponY: number; tamponBoya?: boolean; krom?: boolean;
  farY: number; far: 'kare' | 'yuvarlak' | 'ince'; stop: 'yatay' | 'dikey' | 'ince';
  /** Ön ızgaranın eni ve boyu */
  izgara: V2;
  /** Açık yük kasası (pikap) */
  kasa?: boolean;
  camurluk?: boolean; basamak?: boolean; tavanCitasi?: boolean; stepne?: boolean; spoiler?: boolean;
  /** Tepedeki yanıp sönen ışık ve yanlardaki almaşık renkli kuşak */
  tepe?: boolean; kusak?: readonly number[];
  tabela?: boolean;
  /** Arkadaki oturma sıraları (z) */
  siralar: number[];
}

const SUV: KaportaTarifi = {
  zOn: 2.15, zArka: -2.2, en: 0.92, kose: 0.16, koseArka: 0.09, on: 1.36, arka: -1.34, r: 0.37, kemer: 0.445, esik: 0.38, camOn: 0.98, tavanOn: 0.46, tavanArka: -1.9, camArka: -2.1, tavanY: 1.74, bel: 1.14, tavanEn: 0.74, kaputDus: 0.055,
  kapiOn: 0.9, kapiArka: -0.14, camlar: [[-0.21, -0.98, -0.98], [-1.1, -1.74, -1.88]], arkaKapi: [[-1.04, 1.12], [-1.04, 0.86], [-0.94, 0.62], [-0.9, 0.452]],
  tamponY: 0.6, farY: 0.9, far: 'yuvarlak', stop: 'dikey', izgara: [0.66, 0.17], camurluk: true, basamak: true, tavanCitasi: true, stepne: true, siralar: [-0.78],
};
export const TARIFLER = {
  sedan: {
    zOn: 2.03, zArka: -2.28, en: 0.83, kose: 0.2, koseArka: 0.2, on: 1.275, arka: -1.275, r: 0.3, kemer: 0.365, esik: 0.22, camOn: 0.8, tavanOn: 0.22, tavanArka: -0.95, camArka: -1.45, tavanY: 1.345, bel: 0.9, tavanEn: 0.612, kaputDus: 0.125,
    kapiOn: 0.72, kapiArka: -0.22, camlar: [[-0.29, -0.87, -1.05]], arkaKapi: [[-1.0, 0.885], [-0.985, 0.62], [-0.9, 0.42], [-0.875, 0.292]],
    tamponY: 0.44, krom: true, farY: 0.635, far: 'kare', stop: 'yatay', izgara: [0.62, 0.15], siralar: [-0.86],
  },
  hatchback: {
    zOn: 1.78, zArka: -1.72, en: 0.79, kose: 0.2, koseArka: 0.12, on: 1.18, arka: -1.16, r: 0.28, kemer: 0.34, esik: 0.22, camOn: 0.82, tavanOn: 0.26, tavanArka: -1.2, camArka: -1.6, tavanY: 1.375, bel: 0.91, tavanEn: 0.59, kaputDus: 0.12,
    kapiOn: 0.74, kapiArka: -0.34, camlar: [[-0.41, -1.02, -1.26]], tamponY: 0.43, farY: 0.64, far: 'yuvarlak', stop: 'dikey', izgara: [0.5, 0.1], siralar: [-0.82],
  },
  spor: {
    zOn: 2.12, zArka: -2.02, en: 0.9, kose: 0.32, koseArka: 0.2, on: 1.28, arka: -1.25, r: 0.32, kemer: 0.385, esik: 0.18, camOn: 0.68, tavanOn: -0.1, tavanArka: -0.74, camArka: -1.5, tavanY: 1.165, bel: 0.79, tavanEn: 0.58, kaputDus: 0.17,
    kapiOn: 0.6, kapiArka: -0.6, camlar: [[-0.67, -0.78, -1.12]], tamponY: 0.4, tamponBoya: true, farY: 0.565, far: 'ince', stop: 'ince', izgara: [0.8, 0.1], spoiler: true, siralar: [],
  },
  suv: SUV,
  pikap: {
    zOn: 2.3, zArka: -2.6, en: 0.9, kose: 0.17, koseArka: 0.06, on: 1.5, arka: -1.5, r: 0.36, kemer: 0.435, esik: 0.38, camOn: 1.02, tavanOn: 0.5, tavanArka: -0.68, camArka: -0.82, tavanY: 1.67, bel: 1.08, tavanEn: 0.71, kaputDus: 0.07,
    kapiOn: 0.94, kapiArka: -0.12, camlar: [[-0.19, -0.52, -0.6]], tamponY: 0.58, farY: 0.86, far: 'kare', stop: 'dikey', izgara: [0.7, 0.18], kasa: true, camurluk: true, siralar: [],
  },
  dolmus: {
    zOn: 2.5, zArka: -2.75, en: 0.95, kose: 0.2, koseArka: 0.08, on: 1.62, arka: -1.5, r: 0.35, kemer: 0.42, esik: 0.32, camOn: 2.08, tavanOn: 1.36, tavanArka: -2.62, camArka: -2.7, tavanY: 2.28, bel: 1.2, tavanEn: 0.81, kaputDus: 0.16,
    kapiOn: 1.15, kapiArka: 0.24, camlar: [[0.17, -0.66, -0.66], [-0.76, -1.6, -1.6], [-1.7, -2.5, -2.56]], arkaKapi: [[-0.71, 1.18], [-0.71, 0.394]],
    tamponY: 0.54, farY: 0.82, far: 'kare', stop: 'dikey', izgara: [0.8, 0.14], kusak: [0x1f7f80], tabela: true, siralar: [-0.35, -1.2, -2.05],
  },
  klasik: {
    zOn: 2.25, zArka: -2.35, en: 0.88, kose: 0.14, koseArka: 0.14, on: 1.4, arka: -1.3, r: 0.33, kemer: 0.385, esik: 0.25, camOn: 0.66, tavanOn: 0.3, tavanArka: -0.85, camArka: -1.35, tavanY: 1.36, bel: 0.93, tavanEn: 0.62, kaputDus: 0.05,
    kapiOn: 0.58, kapiArka: -0.52, camlar: [[-0.59, -0.76, -1.0]], tamponY: 0.45, krom: true, farY: 0.7, far: 'yuvarlak', stop: 'dikey', izgara: [0.9, 0.16], siralar: [-0.82],
  },
  luks: {
    zOn: 2.3, zArka: -2.5, en: 0.92, kose: 0.24, koseArka: 0.2, on: 1.5, arka: -1.46, r: 0.34, kemer: 0.4, esik: 0.22, camOn: 0.92, tavanOn: 0.3, tavanArka: -1.05, camArka: -1.68, tavanY: 1.4, bel: 0.93, tavanEn: 0.65, kaputDus: 0.11,
    kapiOn: 0.84, kapiArka: -0.2, camlar: [[-0.27, -0.96, -1.2]], arkaKapi: [[-1.14, 0.915], [-1.13, 0.66], [-1.07, 0.45], [-1.04, 0.31]],
    tamponY: 0.46, tamponBoya: true, krom: true, farY: 0.67, far: 'ince', stop: 'ince', izgara: [0.86, 0.2], siralar: [-0.95],
  },
  arazi: {
    ...SUV, zOn: 2.35, zArka: -2.5, en: 0.99, on: 1.5, arka: -1.5, r: 0.42, kemer: 0.5, esik: 0.42, camOn: 1.06, tavanOn: 0.56, tavanArka: -2.2, camArka: -2.4, tavanY: 1.88, bel: 1.24, tavanEn: 0.8, kaputDus: 0.05,
    kapiOn: 0.98, kapiArka: -0.1, camlar: [[-0.17, -1.02, -1.02], [-1.14, -2.0, -2.16]], arkaKapi: [[-1.1, 1.22], [-1.1, 0.94], [-1.04, 0.7], [-1.0, 0.5]],
    tamponY: 0.66, tamponBoya: true, farY: 0.98, far: 'ince', izgara: [0.95, 0.2], stepne: false, siralar: [-0.85, -1.6],
  },
  super: {
    zOn: 2.2, zArka: -2.05, en: 0.96, kose: 0.38, koseArka: 0.18, on: 1.34, arka: -1.26, r: 0.33, kemer: 0.385, esik: 0.16, camOn: 0.84, tavanOn: 0.0, tavanArka: -0.52, camArka: -1.38, tavanY: 1.15, bel: 0.8, tavanEn: 0.56, kaputDus: 0.2,
    kapiOn: 0.66, kapiArka: -0.5, camlar: [[-0.57, -0.6, -0.98]], tamponY: 0.37, tamponBoya: true, farY: 0.56, far: 'ince', stop: 'ince', izgara: [0.95, 0.09], spoiler: true, siralar: [],
  },
  guvenlik: { ...SUV, stepne: false, tavanCitasi: false, far: 'kare', tepe: true, kusak: [0x1d8c86, 0xf3f1ea] },
} satisfies Record<string, KaportaTarifi>;
export type KaportaAdi = keyof typeof TARIFLER;

const ARALIK = 0.004;
const SIYAH = 0x141312, KROM = 0xd9d6cf, KUMAS = 0x6b5a45, KUMAS2 = 0x4c4136, PLASTIK = 0x26221f, BOSLUK = 0x0d0c0b;

export interface AracParcalari { govde: Montaj; kapilar: { sol: Montaj; sag: Montaj } | null; direksiyon: Montaj }

/** Tarifin yüzeylerini veren işlevler. */
function yuzeyler(T: KaportaTarifi) {
  const orta = T.esik + (T.bel - T.esik) * 0.485;
  /** Üstten bakışta gövdenin yarı genişliği; uçlarda köşeler yuvarlanır. */
  const yariEn = (z: number): number => {
    const taban = T.en - 0.011 * z * z, uc = z > 0 ? T.zOn - z : z - T.zArka, K = z > 0 ? T.kose : T.koseArka;
    if (uc >= K) return taban;
    const t = sinirla(1 - uc / K, 0, 1);
    return taban - K + K * Math.sqrt(Math.max(0, 1 - t * t));
  };
  /** Yan sacın yüksekliğe göre şişkinliği. */
  const kesit = (y: number): number => (y < orta ? 1 - 0.045 * ((orta - y) / (orta - T.esik)) ** 2 : 1 - 0.075 * ((y - orta) / (T.bel - orta)) ** 2.2);
  const yanX = (z: number, y: number): number => yariEn(z) * kesit(y);
  /** Yan sacın üst kenarı: kaput öne doğru alçalır, bagaj hafif yükselir. */
  const ustY = (z: number): number => {
    if (z > T.camOn) { const t = (z - T.camOn) / (T.zOn - T.camOn); return T.bel - T.kaputDus * t ** 1.4 - 0.03 * sinirla((t - 0.93) / 0.07, 0, 1) ** 2; }
    if (z < T.camArka && !T.kasa) { const t = (T.camArka - z) / (T.camArka - T.zArka); return T.bel + 0.02 * Math.sin(Math.min(1, t * 2.5) * 1.57) - 0.035 * sinirla((t - 0.9) / 0.1, 0, 1) ** 2; }
    return T.bel;
  };
  /** Yan sacın alt kenarı; tekerin üstünde kemer açar. */
  const altY = (z: number): number => {
    for (const c of [T.on, T.arka]) { const d = Math.abs(z - c); if (d < T.kemer) return T.r + Math.sqrt(T.kemer ** 2 - d * d); }
    return T.esik;
  };
  const oran = (y: number) => (y - T.bel) / (T.tavanY - T.bel);
  /** Kabinin içe yatan yan yüzeyi. */
  const kabinX = (y: number): number => karistir(T.en * kesit(T.bel), T.tavanEn, oran(y));
  const direkZ = (y: number): number => karistir(T.camOn - 0.06, T.tavanOn - 0.065, oran(y));
  /** Sacı bükülen yerlerde sık, düz yerlerde seyrek böler. */
  const istasyonlar = (a: number, b: number): number[] => {
    const s = new Set<number>([a, b]);
    for (let z = a; z < b; z += 0.09) s.add(z);
    for (const c of [T.on, T.arka]) for (let i = 0; i <= 18; i++) s.add(c + T.kemer * Math.cos((i / 18) * Math.PI) * (i % 18 ? 1 : 1.0001));
    for (let i = 1; i <= 7; i++) { const u = 1 - Math.sin((i / 7) * 1.5708); s.add(T.zOn - T.kose * u); s.add(T.zArka + T.koseArka * u); }
    const l = [...s].filter((z) => z >= a && z <= b).sort((x, y) => x - y);
    return l.filter((z, i) => i === 0 || z - l[i - 1] > 1e-4);
  };
  return { orta, yariEn, kesit, yanX, ustY, altY, kabinX, direkZ, istasyonlar };
}

/** icsiz: trafikteki ve yarıştaki araçlar için; koyu camların ardında iç mekân üretilmez. koltuk: sürücünün oturduğu yer. */
export function kaportaUret(T: KaportaTarifi, boya: number, icsiz: boolean, koltuk: readonly [number, number, number]): AracParcalari {
  const Y = yuzeyler(T), { orta, yariEn, yanX, ustY, altY, kabinX, direkZ, kesit } = Y;
  const kir = (p: THREE.Vector3): number => {
    const d = Math.sin(p.z * 7.3 + p.x * 3) * Math.sin(p.y * 11 + p.z * 2.1);
    return sinirla(0.3 - (p.y - T.esik + 0.02) * 0.9 + d * 0.05, 0.02, 0.3);
  };
  const kabinPanel = (s: number, ice = 0) => (z: number, y: number): V3 => [s * (kabinX(y) - ice), y, z];
  const yanSac = (M: Montaj, renk: number, s: number, a: number, b: number, alt: (z: number) => number, ust: (z: number) => number, ice = 0, mal: AracMalzemesi = 'boya') => {
    const z = Y.istasyonlar(a, b), n = z.length - 1;
    M.izgara(mal, renk, n, 9, (u, v) => { const zz = z[Math.round(u * n)], y = karistir(alt(zz), ust(zz), v); return [s * (yanX(zz, y) - ice), y, zz]; });
  };
  /** Yan yüzeyi izleyen ince şerit (fitil, çıta, kuşak). */
  const serit = (M: Montaj, mal: AracMalzemesi, renk: number, s: number, a: number, b: number, y: number, h: number, cik: number) => {
    const n = Math.max(2, Math.ceil((b - a) / 0.07));
    M.izgara(mal, renk, n, 4, (u, v) => { const z = karistir(a, b, u), yy = y + (v - 0.5) * h; return [s * (yanX(z, yy) + cik * Math.sin(v * Math.PI) ** 0.5), yy, z]; });
  };
  /** Sac aralığını gösteren ince koyu çizgi. */
  const cizgi = (M: Montaj, s: number, noktalar: V2[], en = 0.007) => {
    for (let i = 0; i + 1 < noktalar.length; i++) {
      const [z0, y0] = noktalar[i], [z1, y1] = noktalar[i + 1], l = Math.hypot(z1 - z0, y1 - y0) || 1, nz = (-(y1 - y0) / l) * en * 0.5, ny = ((z1 - z0) / l) * en * 0.5;
      M.izgara('mat', SIYAH, 4, 1, (u, v) => { const w = v * 2 - 1, z = karistir(z0, z1, u) + nz * w, y = karistir(y0, y1, u) + ny * w; return [s * (yanX(z, y) + 0.0025), y, z]; });
    }
  };
  /** Pencere çevresindeki lastik fitil. */
  const cerceve = (M: Montaj, s: number, n: V2[]) => n.forEach((a, i) => { const b = n[(i + 1) % n.length]; M.cubuk('mat', SIYAH, [[s * kabinX(a[1]), a[1], a[0]], [s * kabinX((a[1] + b[1]) / 2), (a[1] + b[1]) / 2, (a[0] + b[0]) / 2], [s * kabinX(b[1]), b[1], b[0]]], 0.009, 5); });
  const kol = (M: Montaj, s: number, z: number) => {
    const y = T.bel - 0.11, x = yanX(z, y);
    M.kutu('mat', SIYAH, [s * (x + 0.001), y, z + 0.03], [0.012, 0.05, 0.13], { yuvarlak: 0.005 });
    M.kutu(T.krom ? 'parlak' : 'mat', T.krom ? KROM : SIYAH, [s * (x + 0.02), y + 0.007, z + 0.03], [0.014, 0.022, 0.125], { yuvarlak: 0.006 });
  };
  /** Kapıların ve yan sacın üstünden kesintisiz geçen renkli kuşak. */
  const kusak = (M: Montaj, s: number, a: number, b: number) => {
    const K = T.kusak!, h = K.length > 1 ? 0.2 : 0.13, y = orta + (K.length > 1 ? 0.12 : 0.2), n = K.length > 1 ? Math.max(1, Math.round((b - a) / 0.2)) : 1;
    for (let i = 0; i < n; i++) { const z0 = karistir(a, b, i / n), k = Math.round(z0 / 0.2); if (K.length > 1) for (const [v, e] of [[0.25, 0], [-0.25, 1]]) serit(M, 'mat', K[(((k + e) % 2) + 2) % 2], s, z0, karistir(a, b, (i + 1) / n), y + v * h, h / 2, 0.004); else serit(M, 'mat', K[0], s, a, b, y, h, 0.004); }
  };
  const kapiAlt = T.esik + 0.08, ustCam = T.tavanY - 0.045, altCam = T.bel + 0.04, fitilY = orta - 0.02;
  const pencere = ([on, ust, alt]: V3): V2[] => [[on, altCam], [on, ustCam], [ust, ustCam], [alt, altCam]];
  const G = new Montaj(kir);
  kabuk(G);
  onArka(G);
  ekler(G);
  if (!icsiz) icMekan(G);
  return { govde: G, kapilar: { sol: kapi(1), sag: kapi(-1) }, direksiyon: direksiyonSimidi() };

  function kabuk(M: Montaj): void {
    const deck = (z: number, u: number, bombe: number): V3 => { const w = yanX(z, ustY(z)); return [u * w, ustY(z) + bombe * (1 - u * u) + 0.006 * Math.max(0, 1 - Math.abs(Math.abs(u) - 0.62) * 14), z]; };
    const onKemer = T.on + T.kemer + 0.03, arkaKemer = T.arka - T.kemer - 0.03, etekY = T.tamponY - 0.06, ic = T.en - 0.33;
    for (const s of [1, -1]) {
      yanSac(M, boya, s, T.kapiOn + ARALIK, T.zOn, altY, ustY);
      yanSac(M, boya, s, T.zArka, T.kapiArka - ARALIK, altY, ustY);
      yanSac(M, boya, s, T.kapiArka - ARALIK, T.kapiOn + ARALIK, () => T.esik, () => kapiAlt - 0.008);
      // Tampon altındaki siyah etek, köşelerde yan sacı da örter.
      if (T.zOn - onKemer > 0.1) yanSac(M, PLASTIK, s, onKemer, T.zOn, altY, () => etekY, -0.004, 'mat');
      if (arkaKemer - T.zArka > 0.1) yanSac(M, PLASTIK, s, T.zArka, arkaKemer, altY, () => etekY, -0.004, 'mat');
      // Teker kemeri: dudak ve iç boşluk
      for (const c of [T.on, T.arka]) {
        const [mal, renk, en, cik] = T.camurluk ? (['mat', PLASTIK, 0.07, 0.03] as const) : (['boya', boya, 0.026, 0.012] as const);
        M.izgara(mal, renk, 22, 2, (u, v) => { const a = (u * 1.06 - 0.03) * Math.PI, r = T.kemer + en * v, y = T.r + r * Math.sin(a), z = c + r * Math.cos(a); return [s * (yanX(z, Math.max(y, T.esik)) + (v === 0.5 ? cik : v ? 0.001 : cik * 0.8)), y, z]; });
        M.izgara('mat', BOSLUK, 18, 1, (u, v) => { const a = u * Math.PI, y = T.r + T.kemer * Math.sin(a), z = c + T.kemer * Math.cos(a); return [s * karistir(yanX(z, y) + (T.camurluk ? 0.02 : 0), ic, v), y, z]; });
        M.kutu('mat', BOSLUK, [s * (ic - 0.01), T.r + 0.14, c], [0.02, T.kemer + 0.115, T.kemer * 2]);
      }
      // Arka kapının çizgileri, fitil ve kapı kolu
      if (T.arkaKapi) { cizgi(M, s, T.arkaKapi); const [z, y] = T.arkaKapi[T.arkaKapi.length - 1]; cizgi(M, s, [[z, y], [T.kapiArka, y]]); kol(M, s, T.arkaKapi[0][0] + 0.14); }
      const parca = [[T.kapiOn + 0.03, T.on - T.kemer - 0.005], [onKemer - 0.02, T.zOn - T.kose - 0.11], [T.arka + T.kemer + 0.01, T.kapiArka - 0.012], [T.zArka + T.koseArka + 0.2, arkaKemer + 0.015]];
      if (!T.kusak) for (const [a, b] of parca) if (b - a > 0.05) serit(M, 'mat', SIYAH, s, a, b, fitilY, 0.045, 0.012);
      if (T.kusak) for (const [a, b] of [[T.kapiOn + 0.01, T.zOn - T.kose - 0.04], [T.zArka + T.koseArka + 0.03, T.kapiArka - 0.01]]) kusak(M, s, a, b);
      serit(M, T.krom ? 'parlak' : 'mat', T.krom ? KROM : SIYAH, s, T.camArka + 0.03, T.kapiArka - 0.01, T.bel - 0.004, 0.014, 0.006);
      if (s < 0) { const z = T.arka - T.kemer * 0.6, y = T.bel - 0.14; cizgi(M, s, [[z - 0.14, y], [z, y], [z, y - 0.13], [z - 0.14, y - 0.13], [z - 0.14, y]], 0.005); }
      // Ön cam direği ya da ön üçgen camlı sabit bölüm
      const P = kabinPanel(s), sabit = T.kapiOn < T.tavanOn - 0.1;
      if (sabit) {
        const a = T.kapiOn + ARALIK, delik: V2[] = [[a + 0.06, altCam], [a + 0.06, ustCam], [T.tavanOn - 0.13, ustCam], [T.camOn - 0.2, altCam]];
        M.levha('boya', boya, [[T.camOn + 0.015, T.bel - 0.008], [a, T.bel - 0.008], [a, T.tavanY], [T.tavanOn + 0.01, T.tavanY]], P, [delik]);
        M.levha('cam', 0xffffff, delik, kabinPanel(s, 0.012));
        cerceve(M, s, delik);
      } else M.levha('boya', boya, [[T.camOn + 0.015, T.bel - 0.008], [T.camOn - 0.06, T.bel - 0.008], [T.tavanOn - 0.065, T.tavanY], [T.tavanOn + 0.01, T.tavanY]], P);
      // Arka yan ve tavan kenarı
      const delikler = T.camlar.map(pencere);
      M.levha('boya', boya, [[T.kapiArka - ARALIK, T.bel - 0.01], [T.kapiArka - ARALIK, T.tavanY], [T.tavanArka, T.tavanY], [T.camArka, T.bel + 0.004]], P, delikler);
      for (const d of delikler) { M.levha('cam', 0xffffff, d, kabinPanel(s, 0.012)); cerceve(M, s, d); }
      const onUst = sabit ? T.tavanOn - 0.02 : T.tavanOn - 0.05;
      M.izgara('boya', boya, 14, 1, (u, v) => { const y = T.tavanY - 0.011 + 0.014 * v; return [s * (kabinX(Math.min(y, T.tavanY)) + 0.001), y, karistir(T.tavanArka, onUst, u)]; });
      M.cubuk(T.krom ? 'parlak' : 'mat', T.krom ? KROM : SIYAH, [[s * (T.tavanEn + 0.01), T.tavanY - 0.004, T.tavanOn - 0.03], [s * (T.tavanEn + 0.012), T.tavanY + 0.004, (T.tavanOn + T.tavanArka) / 2], [s * (T.tavanEn + 0.01), T.tavanY - 0.004, T.tavanArka + 0.01]], 0.009, 5);
    }
    // Kapı aralıklarının arkasındaki koyu fitil; aralıktan ışık sızmaz.
    if (!icsiz) for (const s of [1, -1]) {
      const sac = (z: number, y: number, ice: number): V3 => [s * ((y > T.bel ? kabinX(y) : yanX(z, y)) - ice), y, z], onZ = (y: number) => Math.min(direkZ(y), T.kapiOn);
      for (const z of [T.kapiOn, T.kapiArka]) M.izgara('mat', SIYAH, 10, 1, (u, v) => sac(z + (v - 0.5) * 0.05, karistir(kapiAlt - 0.02, T.bel, u), 0.022));
      M.izgara('mat', SIYAH, 8, 1, (u, v) => sac(T.kapiArka + (v - 0.5) * 0.045, karistir(T.bel - 0.02, T.tavanY - 0.005, u), 0.014));
      M.izgara('mat', SIYAH, 8, 1, (u, v) => { const y = karistir(T.bel - 0.02, T.tavanY - 0.005, u); return sac(onZ(y) - 0.005 + (v - 0.5) * 0.05, y, 0.014); });
      M.izgara('mat', SIYAH, 8, 1, (u, v) => sac(karistir(T.kapiArka, onZ(T.tavanY) + 0.015, u), T.tavanY - 0.027 + v * 0.03, 0.014));
      M.izgara('mat', SIYAH, 10, 1, (u, v) => sac(karistir(T.kapiArka, T.kapiOn, u), kapiAlt - 0.022 + v * 0.04, 0.022));
      M.kutu('mat', PLASTIK, [s * (T.en - 0.115), (kapiAlt + T.bel) / 2 - 0.02, T.kapiOn + 0.08], [0.03, T.bel - kapiAlt, 0.18]);
      const son = T.kasa ? T.camArka + 0.04 : T.camArka + 0.15;
      M.izgara('mat', KUMAS, 14, 3, (u, v) => { const z = karistir(son, T.kapiArka - 0.03, u); return sac(z, karistir(Math.max(kapiAlt, altY(z) + 0.02), T.bel - 0.012, v), 0.03); });
    }
    // Tavan
    const om = (T.tavanOn + T.tavanArka) / 2, oy = (T.tavanOn - T.tavanArka) / 2;
    const tavan = (u: number, z: number): number => T.tavanY + (0.05 + 0.014 * (1 - ((z - om) / oy) ** 2)) * (1 - u ** 4 * 0.6 - u * u * 0.4);
    M.izgara('boya', boya, 14, 18, (a, b) => { const z = karistir(T.tavanArka, T.tavanOn, a), u = b * 2 - 1; return [u * T.tavanEn, tavan(u, z), z]; });
    if (!icsiz) M.izgara('mat', 0xb7a98f, 4, 6, (a, b) => { const z = karistir(T.tavanArka + 0.02, T.tavanOn - 0.02, a), u = b * 2 - 1; return [u * (T.tavanEn - 0.022), tavan(u, z) - 0.03, z]; });
    // Kaput ve bagaj kapağı
    const ustCizgi = (z0: number, z1: number, u0: number, u1: number, bombe: number) => M.izgara('mat', SIYAH, 16, 1, (a, b) => {
      const dz = z1 === z0, z = karistir(z0, z1, a) + (dz ? (b - 0.5) * 0.008 : 0), p = deck(z, karistir(u0, u1, a), bombe);
      return [p[0] + (dz ? 0 : (b - 0.5) * 0.007), p[1] + 0.003, p[2]];
    });
    M.izgara('boya', boya, 26, 22, (a, b) => deck(karistir(T.camOn, T.zOn, a), b * 2 - 1, 0.035));
    const kaput = T.zOn - T.camOn > 0.6;
    if (kaput) { for (const s of [1, -1]) ustCizgi(T.camOn + 0.13, T.zOn - 0.06, s * 0.9, s * 0.9, 0.035); ustCizgi(T.camOn + 0.13, T.camOn + 0.13, -0.9, 0.9, 0.035); }
    if (T.kasa) kasa(M);
    else {
      M.izgara('boya', boya, 20, 22, (a, b) => deck(karistir(T.zArka, T.camArka, a), b * 2 - 1, 0.03));
      if (T.camArka - T.zArka > 0.4) { for (const s of [1, -1]) ustCizgi(T.camArka - 0.08, T.zArka + 0.06, s * 0.9, s * 0.9, 0.03); ustCizgi(T.camArka - 0.08, T.camArka - 0.08, -0.9, 0.9, 0.03); }
    }
    // Ön ve arka cam: hafif bombeli, siyah fitilli
    const camEn = T.en * kesit(T.bel) - 0.006;
    const camYuzey = (zA: number, zU: number, bombeA: number, kabar: number, ice: number) => (a: number, b: number): V3 => {
      const u = (b * 2 - 1) * (1 - ice), v = karistir(ice * 1.6, 1 - ice * 1.6, a);
      return [u * karistir(camEn, T.tavanEn - 0.002, v), karistir(T.bel + bombeA * (1 - u * u), tavan(u, zU) - 0.002, v), karistir(zA, zU, v) + kabar * (1 - u * u) * (0.6 + 0.4 * Math.sin(v * Math.PI))];
    };
    for (const [zA, zU, b, k] of [[T.camOn, T.tavanOn, 0.033, 0.035], [T.camArka, T.tavanArka, T.kasa ? 0 : 0.03, -0.03]] as const) {
      M.izgara('cam', 0xffffff, 6, 14, camYuzey(zA, zU, b, k, 0.045));
      const f = camYuzey(zA, zU, b, k + Math.sign(k) * 0.003, 0);
      for (const [a0, a1, b0, b1] of [[0, 0.085, 0, 1], [0.915, 1, 0, 1], [0, 1, 0, 0.026], [0, 1, 0.974, 1]]) M.izgara('mat', SIYAH, 10, 14, (a, c) => f(karistir(a0, a1, a), karistir(b0, b1, c)));
    }
    for (const x of [-0.42, 0.12]) M.cubuk('mat', 0x0c0c0c, [[x, T.bel + 0.055, T.camOn + 0.06], [x + 0.2, T.bel + 0.085, T.camOn - 0.02], [x + 0.47, T.bel + 0.1, T.camOn - 0.04]], 0.007, 5);
  }

  /** Pikabın üstü açık yük kasası. */
  function kasa(M: Montaj): void {
    const z0 = T.zArka + 0.05, z1 = T.camArka - 0.05, taban = T.bel - 0.42, d = 0.065, ic = (z: number) => yanX(z, T.bel) - d;
    for (const s of [1, -1]) {
      M.izgara('boya', boya, 16, 1, (u, v) => { const z = karistir(T.zArka, T.camArka, u); return [s * (yanX(z, T.bel) - d * v), T.bel + 0.012 * Math.sin(v * Math.PI), z]; });
      M.izgara('boya', boya, 12, 1, (u, v) => { const z = karistir(z0, z1, u); return [s * ic(z), karistir(taban, T.bel, v), z]; });
      M.kutu('mat', PLASTIK, [s * (ic(T.arka) - 0.09), taban + 0.12, T.arka], [0.2, 0.24, T.kemer * 1.9], { yuvarlak: 0.03 });
    }
    const w = ic(z0);
    M.kutu('mat', 0x2b2926, [0, taban - 0.01, (z0 + z1) / 2], [w * 2, 0.03, z1 - z0]);
    for (let i = -4; i <= 4; i++) M.kutu('mat', 0x3a3733, [i * 0.17, taban + 0.012, (z0 + z1) / 2], [0.05, 0.02, z1 - z0 - 0.06]);
    M.kutu('boya', boya, [0, (taban + T.bel) / 2, z1 + 0.01], [w * 2, T.bel - taban, 0.03]);
    M.kutu('boya', boya, [0, (taban + T.bel) / 2, z0 - 0.01], [w * 2, T.bel - taban, 0.05]);
    // Kabinin arkasındaki koruma demiri
    M.cubuk('mat', SIYAH, [[-T.tavanEn - 0.04, T.bel, z1 - 0.05], [-T.tavanEn - 0.01, T.tavanY - 0.03, z1 - 0.05], [-T.tavanEn + 0.1, T.tavanY + 0.06, z1 - 0.05], [0, T.tavanY + 0.08, z1 - 0.05], [T.tavanEn - 0.1, T.tavanY + 0.06, z1 - 0.05], [T.tavanEn + 0.01, T.tavanY - 0.03, z1 - 0.05], [T.tavanEn + 0.04, T.bel, z1 - 0.05]], 0.024, 7);
  }

  function onArka(M: Montaj): void {
    const tY = T.tamponY;
    for (const [zu, yon] of [[T.zOn, 1], [T.zArka, -1]] as const) {
      const w = yariEn(zu), bombe = yon > 0 ? 0.035 : T.kasa ? 0 : 0.03;
      M.izgara('boya', boya, 12, 8, (a, b) => { const u = a * 2 - 1, y = karistir(tY - 0.08, ustY(zu) + bombe * (1 - u * u), b); return [u * w * kesit(Math.min(y, ustY(zu))), y, zu + yon * 0.012 * (1 - u * u)]; });
      M.izgara('mat', PLASTIK, 12, 1, (a, b) => [(a * 2 - 1) * w * 0.965, karistir(T.esik - 0.02, tY - 0.07, b), zu + yon * (0.012 - 0.03 * (1 - b))]);
      // Tampon: gövdenin köşesini sarar
      const n = 40, basZ = yon > 0 ? T.on + T.kemer + 0.03 : T.arka - T.kemer - 0.03, dis = (t: number): [number, number] => {
        const u = Math.abs(t) * 1.5, k = Math.sign(t) || 1;
        if (u < 0.5) return [k * (u / 0.5) * w * 0.97, zu + yon * 0.012];
        const z = karistir(zu, basZ, (u - 0.5) ** 1.6);
        return [k * yanX(z, tY + 0.01), z];
      };
      const nok = Array.from({ length: n + 1 }, (_, i) => dis((i / n) * 2 - 1));
      const nor = nok.map((_, i) => { const a = nok[Math.max(0, i - 1)], b = nok[Math.min(n, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [(-dz / l) * yon, (dx / l) * yon]; });
      const profil: V2[] = [[0, -0.095], [0.05, -0.09], [0.072, -0.055], [0.075, 0.03], [0.055, 0.07], [0, 0.078]];
      M.izgara(T.tamponBoya ? 'boya' : 'mat', T.tamponBoya ? boya : PLASTIK, n, profil.length - 1, (a, b) => { const i = Math.round(a * n), [o, y] = profil[Math.round(b * (profil.length - 1))]; return [nok[i][0] + nor[i][0] * o, tY + y, nok[i][1] + nor[i][1] * o]; });
      if (T.krom) M.izgara('parlak', KROM, n, 3, (a, b) => { const i = Math.round(a * n), o = 0.074 + 0.006 * Math.sin(b * Math.PI); return [nok[i][0] + nor[i][0] * o, tY + 0.005 + b * 0.022, nok[i][1] + nor[i][1] * o]; });
    }
    onYuz(M);
    arkaYuz(M);
    // Alt taban; alttan bakınca içi görünmesin
    const uz = T.zOn - T.zArka;
    M.kutu('mat', 0x12100f, [0, T.esik + 0.03, 0], [T.en * 1.8, 0.05, (T.on - T.arka) - T.kemer * 2 - 0.04]);
    M.kutu('mat', 0x12100f, [0, T.esik + 0.05, (T.zOn + T.zArka) / 2], [T.en * 1.18, 0.05, uz - 0.12]);
    for (const c of [T.on, T.arka]) M.silindir('mat', 0x1d1b19, [0, T.r, c], 0.035, T.en * 1.45, [0, 0, Math.PI / 2], 8);
  }

  /** Izgara, farlar ve sinyaller. */
  function onYuz(M: Montaj): void {
    const z = T.zOn + 0.012, y = T.farY, w = yariEn(T.zOn), [ie, ib] = T.izgara;
    M.kutu('mat', 0x0e0d0c, [0, y, z - 0.005], [ie, ib, 0.03]);
    const dilim = Math.round(ib / 0.025);
    for (let i = 0; i < dilim; i++) M.kutu(T.krom ? 'parlak' : 'mat', T.krom ? 0x8f8b84 : 0x2c2926, [0, y - ib / 2 + (i + 0.72) * (ib / dilim), z + 0.014], [ie - 0.02, 0.007, 0.014]);
    if (T.krom) for (const dy of [-0.077, 0.077]) M.kutu('parlak', KROM, [0, y + dy, z + 0.008], [1.24, 0.012, 0.024], { yuvarlak: 0.004 });
    // Kurgusal arma: taş işçiliğindeki eşkenar dörtgen
    M.kutu('parlak', KROM, [0, y, z + 0.026], [0.062, 0.062, 0.012], { donus: [0, 0, Math.PI / 4] });
    M.kutu('mat', 0x7a2018, [0, y, z + 0.031], [0.038, 0.038, 0.01], { donus: [0, 0, Math.PI / 4] });
    for (const s of [1, -1]) {
      if (T.far === 'kare') {
        const x = s * (w - 0.123);
        M.kutu('mat', 0x1a1918, [x, y, z - 0.004], [0.3, 0.145, 0.03], { yuvarlak: 0.01 });
        M.kutu('far', 0xffffff, [x, y, z + 0.009], [0.272, 0.122, 0.024], { yuvarlak: 0.014 });
        for (let i = -4; i <= 4; i++) M.kutu('parlak', 0xc9ccce, [x + i * 0.029, y, z + 0.0212], [0.002, 0.11, 0.002]);
      } else if (T.far === 'yuvarlak') {
        const x = s * (w - 0.115), R = 0.1;
        M.silindir('mat', 0x1a1918, [x, y, z - 0.004], R + 0.022, 0.03, [Math.PI / 2, 0, 0], 24);
        M.ekle('parlak', new THREE.TorusGeometry(R + 0.008, 0.011, 6, 26), KROM, yer([x, y, z + 0.012]));
        M.ekle('far', new THREE.SphereGeometry(R, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).rotateX(Math.PI / 2), 0xffffff, yer([x, y, z + 0.008]));
      } else {
        // Köşeyi dönen ince far
        M.izgara('mat', 0x121110, 16, 2, (a, b) => { const t = a * 1.25, u = Math.min(1, t), zz = T.zOn - Math.max(0, t - 1) * 1.1 - 0.05 * u, yy = y + 0.035 * t + (b - 0.5) * (0.075 + 0.02 * t); return t <= 1 ? [s * karistir(w * 0.42, w * 1.0, u), yy, T.zOn + 0.016 - 0.02 * u] : [s * (yanX(zz, yy) + 0.006), yy, zz]; });
        for (let i = 0; i < 3; i++) M.kutu('far', 0xffffff, [s * karistir(w * 0.55, w * 0.95, i / 2), y + 0.018 + i * 0.012, z + 0.006], [0.1, 0.045, 0.02], { yuvarlak: 0.01 });
      }
      // Köşedeki sinyal gövdenin yuvarlağını izler.
      const z0 = T.zOn - T.kose * 0.78, dy = T.far === 'ince' ? -0.075 : 0;
      M.izgara('mat', 0xd9791c, 8, 3, (a, b) => { const zz = karistir(z0, T.zOn - 0.012, a), yy = y + dy + karistir(-0.057, 0.06, b) * (dy ? 0.4 : 1); return [s * (yanX(zz, yy) + 0.006), yy, zz]; });
      M.kutu('mat', SIYAH, [s * (w - 0.135), T.tamponY - 0.155, T.zOn + 0.012], [0.2, 0.05, 0.02], { yuvarlak: 0.008 });
    }
  }

  /** Stoplar, plaka yuvası, bagaj kilidi, egzoz. */
  function arkaYuz(M: Montaj): void {
    const r = T.zArka - 0.012, w = yariEn(T.zArka), py = plakaY(T);
    M.kutu('mat', 0x1c1a18, [T.stepne ? -0.52 : 0, py, r + 0.006], [T.stepne ? 0.46 : 0.56, 0.17, 0.02], { yuvarlak: 0.006 });
    M.kutu(T.krom ? 'parlak' : 'mat', T.krom ? KROM : SIYAH, [T.stepne ? -0.52 : 0, py + 0.1, r - 0.004], [T.stepne ? 0.46 : 0.56, 0.014, 0.018], { yuvarlak: 0.005 });
    for (const s of [1, -1]) {
      if (T.stop === 'yatay') {
        const x = w - 0.123, y = py;
        M.kutu('mat', 0x161514, [s * x, y, r + 0.004], [0.33, 0.175, 0.026], { yuvarlak: 0.008 });
        M.kutu('stop', 0xffffff, [s * (x + 0.038), y, r - 0.008], [0.225, 0.152, 0.024], { yuvarlak: 0.01 });
        M.kutu('mat', 0xc96a18, [s * (x - 0.117), y + 0.037, r - 0.008], [0.07, 0.076, 0.022], { yuvarlak: 0.008 });
        M.kutu('geri', 0xffffff, [s * (x - 0.117), y - 0.041, r - 0.008], [0.07, 0.07, 0.022], { yuvarlak: 0.008 });
        for (const dy of [-0.03, 0.03]) M.kutu('mat', 0x2a0a08, [s * (x + 0.038), y + dy, r - 0.0205], [0.22, 0.004, 0.002]);
      } else if (T.stop === 'dikey') {
        const x = w - 0.07, y = T.kasa ? T.bel - 0.2 : T.bel - 0.17;
        M.kutu('mat', 0x161514, [s * x, y, r + 0.004], [0.13, 0.36, 0.026], { yuvarlak: 0.008 });
        M.kutu('stop', 0xffffff, [s * x, y + 0.085, r - 0.008], [0.108, 0.165, 0.024], { yuvarlak: 0.01 });
        M.kutu('mat', 0xc96a18, [s * x, y - 0.045, r - 0.008], [0.108, 0.075, 0.022], { yuvarlak: 0.008 });
        M.kutu('geri', 0xffffff, [s * x, y - 0.125, r - 0.008], [0.108, 0.07, 0.022], { yuvarlak: 0.008 });
      } else {
        M.kutu('mat', 0x121110, [s * (w * 0.68), T.bel - 0.12, r + 0.002], [w * 0.62, 0.1, 0.026], { yuvarlak: 0.02 });
        M.kutu('stop', 0xffffff, [s * (w * 0.68), T.bel - 0.105, r - 0.01], [w * 0.56, 0.03, 0.02], { yuvarlak: 0.01 });
        M.kutu('geri', 0xffffff, [s * (w * 0.5), T.bel - 0.145, r - 0.01], [0.1, 0.022, 0.02], { yuvarlak: 0.008 });
      }
    }
    for (const x of T.far === 'ince' ? [0.42, -0.42, 0.33, -0.33] : [0.42]) {
      M.silindir('parlak', 0x77736c, [x, T.esik + 0.015, T.zArka + 0.02], T.far === 'ince' ? 0.034 : 0.022, 0.2, [Math.PI / 2, 0, 0], 12);
      M.silindir('mat', 0x080808, [x, T.esik + 0.015, T.zArka - 0.081], T.far === 'ince' ? 0.028 : 0.018, 0.002, [Math.PI / 2, 0, 0], 12);
    }
  }

  function ekler(M: Montaj): void {
    const ty = T.tavanY;
    if (T.tavanCitasi) for (const s of [1, -1]) { M.cubuk('mat', SIYAH, [[s * (T.tavanEn - 0.05), ty + 0.02, T.tavanOn - 0.2], [s * (T.tavanEn - 0.05), ty + 0.085, T.tavanOn - 0.32], [s * (T.tavanEn - 0.05), ty + 0.085, T.tavanArka + 0.3], [s * (T.tavanEn - 0.05), ty + 0.02, T.tavanArka + 0.16]], 0.017, 6); }
    if (T.basamak) for (const s of [1, -1]) M.kutu('mat', PLASTIK, [s * (T.en + 0.03), T.esik - 0.02, (T.on + T.arka) / 2], [0.14, 0.045, T.on - T.arka - T.kemer * 2 - 0.1], { yuvarlak: 0.015 });
    if (T.stepne) { const z = T.zArka - 0.13; M.silindir('mat', 0x1b1a19, [0.02, T.bel - 0.06, z], T.r * 0.92, 0.2, [Math.PI / 2, 0, 0], 28); M.silindir('parlak', 0x9c978e, [0.02, T.bel - 0.06, z - 0.102], T.r * 0.52, 0.012, [Math.PI / 2, 0, 0], 20); M.silindir('mat', PLASTIK, [0.02, T.bel - 0.06, z - 0.11], 0.06, 0.012, [Math.PI / 2, 0, 0], 12); }
    if (T.spoiler) {
      const z = T.zArka + 0.12, y = T.bel + 0.17, w = yariEn(T.zArka + 0.3) - 0.06;
      M.izgara('boya', boya, 20, 8, (a, b) => { const u = a * 2 - 1, t = b * Math.PI * 2; return [u * w, y + 0.014 * Math.sin(t) * (1 + 0.6 * Math.cos(t)) + 0.05 * (1 - u ** 4) - 0.05, z + 0.12 * Math.cos(t)]; });
      for (const s of [1, -1]) { M.kutu('boya', boya, [s * w, y - 0.045, z], [0.022, 0.1, 0.26], { yuvarlak: 0.008 }); M.kutu('mat', SIYAH, [s * w * 0.55, y - 0.07, z + 0.02], [0.03, 0.15, 0.1], { donus: [0.25, 0, 0] }); }
      // Kaputtaki hava yarıkları ve yan etek
      for (const s of [1, -1]) { for (let i = 0; i < 3; i++) M.kutu('mat', 0x0e0d0c, [s * 0.3, ustY(1.2 + i * 0.09) + 0.036, 1.2 + i * 0.09], [0.22, 0.008, 0.03]); M.kutu('mat', 0x121110, [s * (T.en - 0.035), T.esik - 0.005, (T.on + T.arka) / 2], [0.05, 0.05, 1.66], { yuvarlak: 0.012 }); }
    }
    if (T.tepe) {
      const z = (T.tavanOn + T.tavanArka) / 2 + 0.55;
      M.kutu('mat', PLASTIK, [0, ty + 0.085, z], [1.1, 0.05, 0.24], { yuvarlak: 0.015 });
      for (const s of [1, -1]) M.kutu('tepe', s > 0 ? 0xffa52a : 0x25d0c4, [s * 0.33, ty + 0.155, z], [0.4, 0.1, 0.2], { yuvarlak: 0.03 });
      M.kutu('mat', 0xe9e7df, [0, ty + 0.15, z], [0.22, 0.09, 0.19], { yuvarlak: 0.02 });
      // Ön koruma demiri
      M.cubuk('mat', SIYAH, [[-0.5, T.tamponY - 0.05, T.zOn + 0.1], [-0.48, T.farY + 0.05, T.zOn + 0.14], [-0.36, T.farY + 0.14, T.zOn + 0.14], [0.36, T.farY + 0.14, T.zOn + 0.14], [0.48, T.farY + 0.05, T.zOn + 0.14], [0.5, T.tamponY - 0.05, T.zOn + 0.1]], 0.026, 7);
    }
    if (T.tabela) { const z = T.tavanOn - 0.16; M.kutu('mat', 0xf2c230, [0, ty + 0.15, z], [0.98, 0.2, 0.12], { yuvarlak: 0.02 }); M.kutu('mat', SIYAH, [0, ty + 0.15, z + 0.061], [0.86, 0.028, 0.004]); M.kutu('mat', SIYAH, [0, ty + 0.15, z - 0.061], [0.86, 0.028, 0.004]); }
  }

  /** İç mekân sedanın ölçülerine göre yazılır; öbür araçlarda koltuğun yerine göre kaydırılır. */
  function icMekan(M: Montaj): void {
    // Konsol, eğik ön camın o yükseklikteki yerine kadar uzanır; dışarı taşmaz.
    const camZ = (y: number) => karistir(T.camOn, T.tavanOn, sinirla((y - T.bel) / (T.tavanY - T.bel), 0, 1));
    const gen = T.en / 0.83, dy = koltuk[1] - 0.45, dz = koltuk[2] + 0.1, on = camZ(0.89 + dy) - 0.92 - dz;
    M.taban = new THREE.Matrix4().makeTranslation(0, dy, dz).scale(new THREE.Vector3(gen, 1, 1));
    const icArka = T.camArka + 0.1 - dz;
    M.kutu('mat', 0x2b2621, [0, 0.285, (0.85 + icArka) / 2], [1.44, 0.03, 0.85 - icArka]);
    M.kutu('mat', PLASTIK, [0, 0.58, 0.84], [1.42, 0.6, 0.04]);
    // Ön konsol ve göstergeler; ön cam uzaktaysa üstü cama kadar uzar.
    M.kutu('mat', PLASTIK, [0, 0.862, 0.76 + on / 2], [1.42, 0.05, Math.max(0.06, 0.2 + on)], { yuvarlak: 0.02 });
    M.kutu('mat', PLASTIK, [0, 0.79, 0.68], [1.42, 0.17, 0.32], { yuvarlak: 0.05 });
    M.kutu('mat', 0x1d1a18, [0.37, 0.885, 0.62], [0.42, 0.09, 0.2], { yuvarlak: 0.03 });
    for (const x of [0.29, 0.45]) { M.silindir('mat', 0x0a0a0a, [x, 0.875, 0.519], 0.055, 0.006, [Math.PI / 2 - 0.2, 0, 0]); M.kutu('mat', 0xe9e2d0, [x, 0.89, 0.515], [0.004, 0.04, 0.003], { donus: [0, 0, 0.6] }); }
    M.kutu('mat', 0x3a352f, [0, 0.79, 0.515], [0.24, 0.1, 0.01]);
    for (const x of [-0.35, -0.12, 0.12, 0.62]) M.kutu('mat', 0x0f0e0d, [x, 0.835, 0.516], [0.12, 0.035, 0.012]);
    M.kutu('mat', 0x2b2621, [0, 0.36, 0.1], [0.2, 0.12, 0.9], { yuvarlak: 0.03 });
    M.cubuk('parlak', 0x55514b, [[0, 0.4, 0.27], [0, 0.5, 0.25], [0, 0.6, 0.21]], 0.009);
    M.ekle('mat', new THREE.SphereGeometry(0.028, 10, 7), 0x171412, yer([0, 0.62, 0.2]));
    M.cubuk('mat', 0x1a1715, [[0.06, 0.41, -0.1], [0.06, 0.47, 0.06]], 0.013);
    for (const [x, w] of [[0.47, 0.05], [0.37, 0.07], [0.26, 0.07]]) M.kutu('mat', 0x101010, [x, 0.4, 0.72], [w, 0.09, 0.015], { donus: [-0.5, 0, 0], yuvarlak: 0.005 });
    // Koltuklar
    const koltukYap = (x: number, z: number, en: number) => {
      M.kutu('mat', KUMAS2, [x, 0.365, z], [en, 0.15, 0.52], { yuvarlak: 0.055, donus: [-0.07, 0, 0] });
      M.kutu('mat', KUMAS, [x, 0.395, z + 0.01], [en * 0.62, 0.13, 0.5], { yuvarlak: 0.05, donus: [-0.07, 0, 0] });
      M.kutu('mat', KUMAS2, [x, 0.685, z - 0.3], [en, 0.58, 0.13], { yuvarlak: 0.055, donus: [-0.24, 0, 0] });
      M.kutu('mat', KUMAS, [x, 0.695, z - 0.287], [en * 0.62, 0.54, 0.13], { yuvarlak: 0.05, donus: [-0.24, 0, 0] });
    };
    for (const s of [1, -1]) {
      koltukYap(s * 0.37, -0.03, 0.5);
      M.kutu('mat', KUMAS2, [s * 0.37, 1.05, -0.435], [0.27, 0.15, 0.09], { yuvarlak: 0.04, donus: [-0.2, 0, 0] });
      for (const e of [-0.05, 0.05]) M.cubuk('parlak', 0x77736c, [[s * 0.37 + e, 0.93, -0.405], [s * 0.37 + e, 1.02, -0.425]], 0.006);
    }
    for (const z of T.siralar) koltukYap(0, z - dz, 1.28);
    if (T.krom) {
      M.kutu('mat', PLASTIK, [0, 0.9, -1.36], [1.36, 0.03, 0.36]);
      // Arka camın önünde kilim desenli örtü
      M.kutu('mat', 0x7a2a22, [0, 0.919, -1.33], [1.0, 0.008, 0.26]);
      for (let i = -4; i <= 4; i++) M.kutu('mat', i % 2 ? 0xe0c48c : 0x2f5f5a, [i * 0.11, 0.924, -1.33], [0.062, 0.004, 0.062], { donus: [0, Math.PI / 4, 0] });
    }
    // Dikiz aynası ve ucunda nazar boncuğu, ön camın üst kenarında
    M.taban = new THREE.Matrix4().makeTranslation(0, T.tavanY - 1.345, T.tavanOn - 0.22);
    M.kutu('mat', 0x151413, [0, 1.285, 0.21], [0.21, 0.055, 0.022], { yuvarlak: 0.01, donus: [0.12, 0, 0] });
    M.kutu('parlak', 0xaeb6ba, [0, 1.285, 0.197], [0.19, 0.042, 0.003], { donus: [0.12, 0, 0] });
    M.cubuk('mat', 0x151413, [[0, 1.3, 0.22], [0, 1.35, 0.23]], 0.007);
    M.cubuk('mat', 0x1d3a78, [[0.03, 1.26, 0.215], [0.03, 1.17, 0.215]], 0.0022, 4);
    for (const [r, h, c] of [[0.021, 0.006, 0x1c3f9c], [0.013, 0.008, 0xf2f2ee], [0.0085, 0.0095, 0x55a5d8], [0.0045, 0.011, 0x0b0d14]] as const) M.silindir('mat', c, [0.03, 1.152, 0.215], r, h, [Math.PI / 2, 0, 0], 16);
    M.taban = null;
  }

  /** Ön kapı; parçalar menteşeye göre değil araç merkezine göre yazılır, sonra menteşeye taşınır. */
  function kapi(s: number): Montaj {
    const M = new Montaj(kir), a = T.kapiArka + ARALIK, b = T.kapiOn - ARALIK, alt = () => kapiAlt, ust = () => T.bel - 0.004;
    yanSac(M, boya, s, a, b, alt, ust);
    if (!icsiz) {
      yanSac(M, KUMAS, s, a + 0.02, b - 0.02, () => kapiAlt + 0.04, () => T.bel - 0.03, 0.065, 'mat');
      const kenar = (f: (v: number, i: number) => V3) => M.izgara('boya', boya, 10, 1, (u, v) => f(u, v));
      for (const z of [a, b]) kenar((u, v) => { const y = karistir(kapiAlt, T.bel - 0.004, u); return [s * (yanX(z, y) - 0.065 * v), y, z]; });
      for (const y of [kapiAlt, T.bel - 0.004]) kenar((u, v) => { const z = karistir(a, b, u); return [s * (yanX(z, y) - 0.065 * v), y, z]; });
      const oz = (a + b) / 2 - 0.05;
      M.kutu('mat', PLASTIK, [s * (yanX(oz, orta + 0.07) - 0.09), orta + 0.07, oz], [0.05, 0.05, 0.42], { yuvarlak: 0.02 });
      M.kutu('parlak', 0x9a958c, [s * (yanX(oz + 0.2, orta + 0.2) - 0.078), orta + 0.2, oz + 0.22], [0.012, 0.02, 0.09], { yuvarlak: 0.005 });
    }
    if (T.kusak) kusak(M, s, a + 0.004, b - 0.004); else serit(M, 'mat', SIYAH, s, a + 0.008, b - 0.008, fitilY, 0.045, 0.012);
    serit(M, T.krom ? 'parlak' : 'mat', T.krom ? KROM : SIYAH, s, a + 0.004, b - 0.004, T.bel - 0.006, 0.014, 0.006);
    kol(M, s, a + 0.076);
    // Cam çerçevesi
    const on = (y: number, i: number) => Math.min(direkZ(y) - 0.01, b) - i, P = kabinPanel(s), t = T.tavanY - 0.013;
    const delik: V2[] = [[a + 0.04, altCam], [a + 0.04, ustCam], [on(ustCam, 0.045), ustCam], [on(altCam, 0.06), altCam]];
    M.levha('boya', boya, [[a, T.bel - 0.006], [a, t], [on(t, 0), t], [on(T.bel, 0), T.bel - 0.006]], P, [delik]);
    M.levha('cam', 0xffffff, delik, kabinPanel(s, 0.012));
    cerceve(M, s, delik);
    // Dış ayna
    const mz = Math.min(b, direkZ(T.bel)) - 0.12, mx = T.en + 0.015, buyuk = T.tavanY > 1.5 ? 1.45 : 1;
    M.kutu('mat', SIYAH, [s * mx, T.bel + 0.055 * buyuk, mz], [0.19, 0.115 * buyuk, 0.07], { yuvarlak: 0.028, donus: [0, s * 0.14, 0] });
    M.kutu('parlak', 0xaeb6ba, [s * (mx + 0.003), T.bel + 0.057 * buyuk, mz - 0.037], [0.15, 0.085 * buyuk, 0.004], { donus: [0, s * 0.14, 0] });
    return M;
  }
}

/** Arka plakanın yüksekliği. */
export const plakaY = (T: KaportaTarifi): number => (T.stop === 'yatay' ? T.farY + 0.05 : T.stepne || T.kasa || T.stop === 'ince' ? T.tamponY + 0.17 : T.tamponY + 0.2);

/** Merkezi sıfırda, +z eksenine bakan direksiyon simidi. */
export function direksiyonSimidi(R = 0.185): Montaj {
  const M = new Montaj();
  M.ekle('mat', new THREE.TorusGeometry(R, 0.0145, 7, 30), 0x1a1715);
  M.silindir('mat', 0x1a1715, [0, 0, 0.012], 0.055, 0.04, [Math.PI / 2, 0, 0]);
  for (const a of [0, Math.PI, -Math.PI / 2]) M.kutu('mat', 0x24201d, [Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, 0.008], [R * 0.81, 0.03, 0.012], { donus: [0, 0, a], yuvarlak: 0.005 });
  M.kutu('parlak', KROM, [0, 0, -0.01], [0.03, 0.03, 0.004], { donus: [0, 0, Math.PI / 4] });
  M.silindir('mat', 0x12100f, [0, 0, 0.17], 0.024, 0.32, [Math.PI / 2, 0, 0], 12);
  return M;
}
