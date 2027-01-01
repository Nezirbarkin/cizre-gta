import * as THREE from 'three';
import { Kurucu } from '../gorev/nesneler';
import type { SilahAdi } from './silahlar';

/*
 * Silahların hepsi kodla kurulur ve kurgudur; gerçek bir modelin kopyası değildir. Ölçüler metre.
 * Namlu +z'ye, üst +y'ye bakar. Sıfır noktası sağ elin kavradığı kabzanın ortasıdır.
 */
const Y = Math.PI / 2, CELIK = '#34383c', KOYU = '#1b1d1f', ACIK = '#6d7378', POLIMER = '#2a2c2b', HAKI = '#5b5a42', KUM = '#8f7c58', AHSAP = '#7a4a26', CAM = '#4f8f9c', PIRINC = '#c79a3c';

export interface SilahOlcusu { /** Sol elin tuttuğu yer */ destek: [number, number, number]; /** Namlunun ucu */ namlu: [number, number, number]; /** Omza dayanan uzun silah mı? */ uzun: boolean }
export const SILAH_OLCU: Readonly<Record<SilahAdi, SilahOlcusu>> = {
  tabanca: { destek: [0.018, -0.02, 0.006], namlu: [0, 0.062, 0.17], uzun: false },
  seri: { destek: [0, 0.0, 0.235], namlu: [0, 0.056, 0.4], uzun: true },
  pompali: { destek: [0, 0.025, 0.36], namlu: [0, 0.072, 0.7], uzun: true },
  piyade: { destek: [0, 0.03, 0.31], namlu: [0, 0.066, 0.66], uzun: true },
  makineli: { destek: [0, 0.015, 0.3], namlu: [0, 0.07, 0.76], uzun: true },
  keskin: { destek: [0, 0.025, 0.34], namlu: [0, 0.07, 0.9], uzun: true },
};

/** Öne uzanan boru: z0'dan z1'e. */
const namlu = (k: Kurucu, renk: string, x: number, y: number, z0: number, z1: number, r: number, n = 14) => k.boru(renk, [x, y, (z0 + z1) / 2], r, z1 - z0, [Y, 0, 0], r, n);
/** Geriye yatık tabanca kabzası ve tetik korkuluğu. */
function kabza(k: Kurucu, renk: string, boy = 0.105): Kurucu {
  k.kutu(renk, [0, -0.028, -0.008], [0.03, boy, 0.046], [0.24, 0, 0]).kutu(renk, [0, -0.028, -0.008], [0.036, boy * 0.72, 0.034], [0.24, 0, 0]);
  return k.halka(KOYU, [0, 0.012, 0.048], 0.021, 0.0032, [0, Y, 0]).kutu(KOYU, [0, 0.014, 0.04], [0.006, 0.026, 0.006], [0.25, 0, 0]);
}
/** Üst ray: dişli. */
function ray(k: Kurucu, y: number, z0: number, z1: number): Kurucu {
  k.kutu(KOYU, [0, y, (z0 + z1) / 2], [0.02, 0.006, z1 - z0]);
  for (let z = z0 + 0.008; z < z1; z += 0.0165) k.kutu(KOYU, [0, y + 0.005, z], [0.023, 0.005, 0.008]);
  return k;
}
/** Nokta nişangâh. */
const nisangah = (k: Kurucu, y: number, z: number) => k.kutu(KOYU, [0, y + 0.008, z], [0.026, 0.016, 0.06]).halka(KOYU, [0, y + 0.032, z + 0.014], 0.019, 0.004).boru(CAM, [0, y + 0.032, z + 0.014], 0.017, 0.002, [Y, 0, 0]);

const MODEL: Record<SilahAdi, () => THREE.BufferGeometry> = {
  tabanca: () => {
    const k = kabza(new Kurucu(), POLIMER, 0.11).kutu(POLIMER, [0, 0.033, 0.055], [0.027, 0.022, 0.18]).kutu(CELIK, [0, 0.058, 0.06], [0.029, 0.03, 0.2]).kutu(CELIK, [0, 0.074, 0.06], [0.02, 0.006, 0.196]);
    for (let i = 0; i < 6; i++) k.kutu(KOYU, [0, 0.058, -0.03 + i * 0.008], [0.0305, 0.024, 0.003]);
    namlu(k, ACIK, 0, 0.06, 0.15, 0.169, 0.0075);
    return k.kutu(KOYU, [0, 0.08, 0.148], [0.004, 0.008, 0.007]).kutu(KOYU, [0, 0.08, -0.03], [0.016, 0.008, 0.007]).kutu(ACIK, [-0.0152, 0.06, 0.055], [0.001, 0.012, 0.03]).kutu(KOYU, [0, -0.083, -0.021], [0.033, 0.008, 0.05], [0.24, 0, 0]).bitir();
  },
  seri: () => {
    const k = kabza(new Kurucu(), POLIMER).kutu(CELIK, [0, 0.052, 0.07], [0.042, 0.052, 0.27]).kutu(POLIMER, [0, 0.03, 0.235], [0.044, 0.05, 0.13]).kutu(POLIMER, [0, 0.02, 0.1], [0.036, 0.03, 0.1]);
    namlu(k, KOYU, 0, 0.056, 0.29, 0.4, 0.013); namlu(k, ACIK, 0, 0.056, 0.395, 0.402, 0.007);
    for (let i = 0; i < 5; i++) for (const y of [-1, 1]) k.kutu(KOYU, [y * 0.0225, 0.04, 0.19 + i * 0.022], [0.002, 0.018, 0.011]);
    k.kutu(KOYU, [0, -0.045, 0.115], [0.026, 0.16, 0.04], [-0.1, 0, 0]).kutu(KOYU, [0, -0.128, 0.126], [0.03, 0.01, 0.046], [-0.1, 0, 0]);
    for (const y of [-0.016, 0.016]) namlu(k, CELIK, y, 0.056, -0.25, -0.06, 0.0055, 8);
    k.kutu(POLIMER, [0, 0.03, -0.255], [0.034, 0.12, 0.018]);
    return nisangah(ray(k, 0.081, -0.04, 0.2), 0.086, 0.05).bitir();
  },
  pompali: () => {
    const k = kabza(new Kurucu(), AHSAP).kutu(CELIK, [0, 0.055, 0.07], [0.04, 0.066, 0.24]).kutu(KOYU, [-0.0205, 0.06, 0.1], [0.002, 0.024, 0.075]);
    namlu(k, CELIK, 0, 0.072, 0.18, 0.7, 0.0125); namlu(k, KOYU, 0, 0.042, 0.18, 0.6, 0.0125);
    k.boru(CELIK, [0, 0.057, 0.585], 0.017, 0.02, [Y, 0, 0]);
    k.kutu(AHSAP, [0, 0.036, 0.36], [0.042, 0.042, 0.17]);
    for (let i = 0; i < 8; i++) k.kutu('#5d3719', [0, 0.034, 0.295 + i * 0.019], [0.045, 0.04, 0.006]);
    k.kutu(AHSAP, [0, 0.028, -0.13], [0.034, 0.07, 0.2], [0.16, 0, 0]).kutu(AHSAP, [0, 0.0, -0.26], [0.036, 0.115, 0.1], [0.1, 0, 0]).kutu(KOYU, [0, -0.006, -0.315], [0.037, 0.12, 0.016], [0.1, 0, 0]);
    for (let i = 0; i < 4; i++) k.boru('#a33324', [-0.027, 0.056 - 0.004, 0.0 + i * 0.027], 0.0095, 0.045).boru(PIRINC, [-0.027, 0.03, 0.0 + i * 0.027], 0.0098, 0.01);
    return k.kutu(PIRINC, [0, 0.088, 0.692], [0.005, 0.007, 0.005]).bitir();
  },
  piyade: () => {
    const k = kabza(new Kurucu(), KUM).kutu(CELIK, [0, 0.062, 0.06], [0.042, 0.042, 0.28]).kutu(KUM, [0, 0.036, 0.065], [0.038, 0.032, 0.2]).kutu(KUM, [0, 0.06, 0.32], [0.046, 0.052, 0.25]);
    for (let i = 0; i < 6; i++) for (const y of [-1, 1]) k.kutu(KOYU, [y * 0.0235, 0.062, 0.225 + i * 0.038], [0.002, 0.014, 0.024]);
    namlu(k, KOYU, 0, 0.066, 0.44, 0.61, 0.0095); namlu(k, CELIK, 0, 0.066, 0.6, 0.66, 0.0145);
    k.kutu(KOYU, [0, -0.03, 0.115], [0.026, 0.1, 0.062], [-0.12, 0, 0]).kutu(KOYU, [0, -0.1, 0.132], [0.026, 0.07, 0.062], [-0.36, 0, 0]);
    namlu(k, CELIK, 0, 0.06, -0.2, -0.07, 0.014, 12);
    k.kutu(KUM, [0, 0.045, -0.19], [0.036, 0.075, 0.13]).kutu(KUM, [0, 0.012, -0.235], [0.036, 0.07, 0.045]).kutu(KOYU, [0, 0.03, -0.262], [0.038, 0.118, 0.014]);
    k.kutu(KOYU, [0, 0.108, 0.42], [0.008, 0.04, 0.012]);
    return nisangah(ray(k, 0.088, -0.06, 0.44), 0.093, 0.07).bitir();
  },
  makineli: () => {
    const k = kabza(new Kurucu(), POLIMER).kutu(HAKI, [0, 0.06, 0.08], [0.056, 0.074, 0.36]).kutu(CELIK, [0, 0.1, 0.06], [0.058, 0.014, 0.24]).kutu(HAKI, [0, 0.045, 0.34], [0.054, 0.05, 0.18]);
    namlu(k, KOYU, 0, 0.07, 0.42, 0.72, 0.014); namlu(k, CELIK, 0, 0.07, 0.7, 0.765, 0.02);
    for (let i = 0; i < 7; i++) k.boru(CELIK, [0, 0.07, 0.45 + i * 0.03], 0.019, 0.009, [Y, 0, 0]);
    k.kutu(HAKI, [0.016, -0.05, 0.12], [0.09, 0.13, 0.14]).kutu(KOYU, [0.016, 0.018, 0.12], [0.094, 0.012, 0.146]);
    for (let i = 0; i < 6; i++) namlu(k, PIRINC, 0.03, 0.095 - i * 0.012, 0.095, 0.145, 0.005, 8);
    for (const y of [-1, 1]) k.boru(CELIK, [y * 0.045, -0.0, 0.52], 0.006, 0.2, [0.5, 0, y * 0.42]);
    k.kutu(POLIMER, [0, 0.05, -0.2], [0.04, 0.08, 0.2]).kutu(POLIMER, [0, 0.01, -0.27], [0.04, 0.08, 0.06]).kutu(KOYU, [0, 0.035, -0.308], [0.042, 0.14, 0.016]);
    k.kutu(KOYU, [0, 0.14, 0.22], [0.016, 0.014, 0.12]).kutu(KOYU, [0, 0.12, 0.17], [0.014, 0.04, 0.012]).kutu(KOYU, [0, 0.12, 0.27], [0.014, 0.04, 0.012]);
    return nisangah(k, 0.107, 0.02).bitir();
  },
  keskin: () => {
    const k = kabza(new Kurucu(), HAKI, 0.115).kutu(CELIK, [0, 0.065, 0.08], [0.038, 0.04, 0.27]).kutu(HAKI, [0, 0.036, 0.19], [0.046, 0.042, 0.48]).kutu(KOYU, [0, 0.0, 0.11], [0.028, 0.05, 0.07]);
    namlu(k, KOYU, 0, 0.07, 0.2, 0.84, 0.0115); namlu(k, CELIK, 0, 0.07, 0.83, 0.905, 0.018);
    for (let i = 0; i < 3; i++) k.kutu(KOYU, [0, 0.07, 0.85 + i * 0.018], [0.038, 0.012, 0.006]);
    namlu(k, KOYU, 0, 0.128, -0.06, 0.16, 0.0155, 18); namlu(k, KOYU, 0, 0.128, 0.13, 0.22, 0.025, 20); namlu(k, KOYU, 0, 0.128, -0.1, -0.04, 0.021, 20); namlu(k, CAM, 0, 0.128, 0.216, 0.222, 0.022, 18); namlu(k, CAM, 0, 0.128, -0.103, -0.098, 0.018, 18);
    k.boru(KOYU, [0, 0.15, 0.06], 0.009, 0.02).boru(KOYU, [-0.022, 0.128, 0.06], 0.009, 0.02, [0, 0, Y]);
    for (const z of [-0.01, 0.12]) k.kutu(CELIK, [0, 0.1, z], [0.018, 0.034, 0.018]);
    k.boru(ACIK, [-0.036, 0.055, -0.005], 0.005, 0.05, [0, 0, 1.1]).kure(KOYU, [-0.06, 0.043, -0.005], 0.011);
    k.kutu(HAKI, [0, 0.04, -0.2], [0.036, 0.07, 0.24]).kutu(HAKI, [0, 0.084, -0.17], [0.032, 0.022, 0.13]).kutu(HAKI, [0, 0.0, -0.285], [0.036, 0.1, 0.06]).kutu(KOYU, [0, 0.022, -0.325], [0.038, 0.14, 0.018]);
    for (const y of [-1, 1]) k.boru(CELIK, [y * 0.03, -0.0, 0.47], 0.006, 0.14, [-0.95, 0, y * 0.3]);
    return k.bitir();
  },
};

const onbellek = new Map<SilahAdi, THREE.BufferGeometry>();
export function silahGeometrisi(ad: SilahAdi): THREE.BufferGeometry {
  let g = onbellek.get(ad);
  if (!g) onbellek.set(ad, (g = MODEL[ad]()));
  return g;
}
let malzeme: THREE.MeshStandardMaterial | undefined;
export function silahModeli(ad: SilahAdi): THREE.Mesh {
  const m = new THREE.Mesh(silahGeometrisi(ad), (malzeme ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 })));
  m.castShadow = true;
  return m;
}

/** Kalabalıktaki silahlıların taşıdığı sade tüfek; kabzası sağ ele bağlanır. */
export function sadeTufek(): THREE.BufferGeometry {
  const k = new Kurucu().kutu(KOYU, [0, -0.03, -0.01], [0.032, 0.1, 0.044], [0.24, 0, 0]).kutu(KOYU, [0, 0.056, 0.06], [0.044, 0.054, 0.28]).kutu(KOYU, [0, 0.056, 0.3], [0.046, 0.05, 0.22]).kutu(KOYU, [0, -0.045, 0.12], [0.028, 0.15, 0.055], [-0.18, 0, 0]).kutu(KOYU, [0, 0.04, -0.19], [0.036, 0.09, 0.15]);
  return k.boru(KOYU, [0, 0.064, 0.5], 0.012, 0.22, [Y, 0, 0], 0.012, 6).kutu(KOYU, [0, 0.105, 0.06], [0.026, 0.036, 0.06]).bitir();
}
