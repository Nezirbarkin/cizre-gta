import { tohumlu } from '../cekirdek/matematik';

/**
 * Oyundaki bütün sesler burada hesaplanır; hazır kayıt yoktur, bu yüzden telif de yoktur.
 * Her üretici, HZ örnekleme hızında tek kanallı ses döndürür.
 */
export const HZ = 22050;
const TAU = Math.PI * 2;
type Ses = Float32Array;
const bos = (sn: number): Ses => new Float32Array(Math.round(sn * HZ));

/** İkinci dereceden süzgeç; bant, alçak ya da yüksek geçirir. Yerinde çalışır. */
export function suz(s: Ses, tur: 'alcak' | 'yuksek' | 'bant', f: number, q = 0.7): Ses {
  const w = (TAU * Math.min(f, HZ * 0.45)) / HZ, c = Math.cos(w), a = Math.sin(w) / (2 * q), a0 = 1 + a;
  const b0 = (tur === 'alcak' ? (1 - c) / 2 : tur === 'yuksek' ? (1 + c) / 2 : a) / a0, b1 = (tur === 'alcak' ? 1 - c : tur === 'yuksek' ? -(1 + c) : 0) / a0, b2 = tur === 'bant' ? -b0 : b0, a1 = (-2 * c) / a0, a2 = (1 - a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < s.length; i++) { const x = s[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; s[i] = y; }
  return s;
}
export function gurultu(sn: number, r: () => number): Ses { const s = bos(sn); for (let i = 0; i < s.length; i++) s[i] = r() * 2 - 1; return s; }
/** En yüksek noktayı verilen düzeye getirir. */
export function duzeyle(s: Ses, tepe = 0.9): Ses { let m = 1e-9; for (const x of s) m = Math.max(m, Math.abs(x)); const k = tepe / m; for (let i = 0; i < s.length; i++) s[i] *= k; return s; }
const kat = (hedef: Ses, s: Ses, bas: number, k = 1, sar = false): void => { const b = Math.round(bas * HZ); for (let i = 0; i < s.length; i++) { const j = b + i; if (j < hedef.length && j >= 0) hedef[j] += s[i] * k; else if (sar) hedef[((j % hedef.length) + hedef.length) % hedef.length] += s[i] * k; } };
/** Sönen ses zarfı: a sn'de açılır, yarılanma t sn. */
const zarf = (s: Ses, a: number, t: number): Ses => { for (let i = 0; i < s.length; i++) { const z = i / HZ; s[i] *= Math.min(1, z / Math.max(a, 1e-4)) * Math.pow(0.5, z / t); } return s; };
/** Sonunu başına karıştırarak dikişsiz döngü yapar. */
function dongu(s: Ses, sn = 0.4): Ses { const n = Math.round(sn * HZ), c = s.slice(0, s.length - n); for (let i = 0; i < n; i++) { const k = i / n; c[i] = s[i] * Math.sqrt(k) + s[s.length - n + i] * Math.sqrt(1 - k); } return c; }
/** Sönen sinüs; f0'dan f1'e kayar. */
function ton(sn: number, f0: number, f1: number, t: number, a = 0.002): Ses { const s = bos(sn); let p = 0; for (let i = 0; i < s.length; i++) { const k = i / s.length; p += (TAU * (f0 + (f1 - f0) * k)) / HZ; s[i] = Math.sin(p); } return zarf(s, a, t); }
/** Çan: uyumsuz üst seslerin toplamı. */
function can(sn: number, f: number, t: number, ust: readonly [number, number][] = [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.9, 0.12]]): Ses { const s = bos(sn); for (const [k, g] of ust) if (f * k < HZ * 0.46) kat(s, ton(sn, f * k, f * k, t / (1 + k * 0.35)), 0, g); return s; }
const topla = (sn: number, l: readonly [Ses, number, number][]): Ses => { const s = bos(sn); for (const [x, b, k] of l) kat(s, x, b, k); return s; };

/** Telli çalgı (Karplus-Strong): f perdesinde, sn uzunluğunda; parlaklik 0–1. Halkanın boyundan ara değer ve süzgeç gecikmesi (1,5 örnek) düşülür. */
export function tel(f: number, sn: number, r: () => number, parlaklik = 0.6, sonum = 0.9965): Ses {
  const s = bos(sn), N = HZ / f - 1.5, n = Math.floor(N), kesir = N - n, d = new Float32Array(n + 2);
  let o = 0;
  for (let i = 0; i < d.length; i++) { const x = r() * 2 - 1; o += (x - o) * (0.25 + parlaklik * 0.75); d[i] = o; }
  let j = 0, eski = 0;
  for (let i = 0; i < s.length; i++) {
    const a = d[j], b = d[(j + 1) % d.length], x = a + (b - a) * (1 - kesir);
    s[i] = x;
    d[j] = (x + eski) * 0.5 * sonum;
    eski = x;
    j = (j + 1) % d.length;
  }
  return s;
}

export type MotorAdi = 'benzin' | 'spor' | 'dizel' | 'tek';
const MOTOR: Record<MotorAdi, { ates: number; ton: [number, number][]; takirti: number; gurultu: number; duzensiz: number }> = {
  benzin: { ates: 4, ton: [[82, 1], [165, 0.6], [330, 0.32], [610, 0.14]], takirti: 0.05, gurultu: 0.22, duzensiz: 0.12 },
  spor: { ates: 6, ton: [[95, 1], [205, 0.75], [420, 0.5], [900, 0.24]], takirti: 0.02, gurultu: 0.25, duzensiz: 0.08 },
  dizel: { ates: 4, ton: [[62, 1], [128, 0.75], [260, 0.4], [1450, 0.16]], takirti: 0.24, gurultu: 0.3, duzensiz: 0.2 },
  tek: { ates: 1, ton: [[74, 1], [148, 0.8], [390, 0.45], [780, 0.2]], takirti: 0.06, gurultu: 0.35, duzensiz: 0.16 },
};
/** Motorun verilen devirdeki döngüsü: silindirlerin ateşlemeleri art arda dizilir. */
export function motor(ad: MotorAdi, devir: number): Ses {
  const M = MOTOR[ad], r = tohumlu(ad.length * 97 + devir), cevrim = 120 / devir, adet = Math.max(6, Math.round(0.9 / cevrim)), s = bos(cevrim * adet), ara = cevrim / M.ates;
  const silindir = Array.from({ length: M.ates }, () => 1 + (r() - 0.5) * M.duzensiz * 2);
  for (let c = 0; c < adet; c++) for (let k = 0; k < M.ates; k++) {
    const g = silindir[k] * (1 + (r() - 0.5) * M.duzensiz), sn = Math.min(0.16, ara * 3.2), v = bos(sn);
    for (const [f, b] of M.ton) kat(v, ton(sn, f * (1 + (r() - 0.5) * 0.02), f * 0.93, Math.min(0.045, ara * 0.9) / (1 + f / 900), 0.0012), 0, b);
    kat(v, zarf(suz(gurultu(sn, r), 'alcak', 1300), 0.001, 0.012), 0, M.gurultu * 2.2);
    if (M.takirti) kat(v, zarf(suz(gurultu(0.02, r), 'bant', 2600, 3), 0.0005, 0.003), 0, M.takirti * 6);
    kat(s, v, (c * M.ates + k) * ara, g, true);
  }
  // Egzozun boğulması
  for (let i = 0; i < s.length; i++) s[i] = Math.tanh(s[i] * 0.9);
  return duzeyle(s, 0.8);
}

/** Korna: iki borunun birlikte çalması. */
function korna(f1: number, f2: number): Ses {
  const s = bos(1);
  for (const f of [f1, f2]) if (f) for (let h = 1; h < 14; h++) { const b = f * h; if (b > HZ * 0.45) break; const g = (1 / Math.pow(h, 0.75)) * (1 + 1.4 * Math.exp(-(((b - 1900) / 900) ** 2))); for (let i = 0; i < s.length; i++) s[i] += Math.sin((TAU * b * i) / HZ + h * 1.3) * g; }
  for (let i = 0; i < s.length; i++) s[i] = Math.tanh(s[i] * 0.55);
  return duzeyle(s, 0.75);
}
function siren(): Ses { const s = bos(2.4); let p = 0; for (let i = 0; i < s.length; i++) { const k = 0.5 - 0.5 * Math.cos((TAU * i) / s.length); p += (TAU * (520 + 330 * k)) / HZ; s[i] = Math.tanh(1.4 * Math.sin(p) + 0.35 * Math.sin(p * 2) + 0.2 * Math.sin(p * 3)); } return duzeyle(dongu(s, 0.05), 0.6); }

/** Çarşının sesi: taşta adımlar, çay bardakları, terazi, sandık, kepenk ve kumaş. İçinde konuşma yoktur; sözleri yayalar söyler. */
function carsi(r: () => number): Ses {
  const sn = 12, s = bos(sn), yer = (pay: number) => r() * (sn - pay);
  // Uzaktan gelen kalabalığın hışırtısı
  const ug = suz(suz(gurultu(sn, r), 'bant', 420, 0.5), 'alcak', 1100);
  for (let i = 0; i < ug.length; i++) ug[i] *= 0.75 + 0.25 * Math.sin((TAU * 2 * i) / ug.length + 1) * Math.sin((TAU * 5 * i) / ug.length);
  kat(s, ug, 0, 0.16);
  // Birkaç kişinin taşta yürüyüşü: her biri kendi adımıyla
  for (let k = 0; k < 7; k++) {
    const ara = 0.48 + r() * 0.14, uzak = 0.12 + r() * 0.22, ton1 = 900 + r() * 700, ilk = r() * 5, son = ilk + 3.5 + r() * 5;
    for (let z = ilk; z < Math.min(son, sn - 0.2); z += ara * (0.97 + r() * 0.06)) { const g = uzak * Math.sin((Math.PI * (z - ilk)) / (son - ilk)); kat(s, zarf(suz(gurultu(0.09, r), 'bant', ton1, 1.2), 0.001, 0.014), z, g * 1.5); kat(s, ton(0.08, 130, 75, 0.018), z, g); }
  }
  // Çay bardakları ve tabağa değen kaşık
  for (let i = 0; i < 12; i++) { const f = 2500 + r() * 1700, z = yer(0.9), n = 1 + Math.floor(r() * 4); for (let j = 0; j < n; j++) kat(s, can(0.3, f * (1 + r() * 0.01), 0.045, [[1, 1], [2.3, 0.45]]), z + j * (0.13 + r() * 0.03), 0.05 + r() * 0.07); }
  // Terazi kefesi
  for (let i = 0; i < 3; i++) kat(s, can(0.7, 1250 + r() * 500, 0.1, [[1, 1], [1.62, 0.6], [2.7, 0.3]]), yer(0.8), 0.1);
  // Yere konan sandıklar
  for (let i = 0; i < 4; i++) { const z = yer(0.5); kat(s, ton(0.16, 170, 95, 0.03), z, 0.34); kat(s, zarf(suz(gurultu(0.12, r), 'bant', 620, 1), 0.001, 0.022), z, 0.5); }
  // Silkelenen kumaş
  for (let i = 0; i < 5; i++) kat(s, zarf(suz(gurultu(0.3, r), 'bant', 1700 + r() * 900, 0.7), 0.05, 0.06), yer(0.4), 0.16);
  // Uzakta inen bir kepenk
  const z = yer(1.6); for (let i = 0; i < 26; i++) kat(s, zarf(suz(gurultu(0.05, r), 'bant', 1500 + r() * 500, 3), 0.0008, 0.009), z + i * 0.045, 0.16 * (1 - i / 40));
  return duzeyle(dongu(s, 0.9), 0.75);
}
function nehir(r: () => number): Ses {
  const sn = 7.6, s = suz(gurultu(sn, r), 'alcak', 520, 0.6), ince = suz(gurultu(sn, r), 'bant', 1700, 0.8);
  for (let i = 0; i < s.length; i++) { const z = i / HZ; s[i] = s[i] * (1 + 0.35 * Math.sin(z * 1.65) + 0.2 * Math.sin(z * 3.9 + 1)) + ince[i] * 0.13 * (1 + 0.6 * Math.sin(z * 2.48 + 2)); }
  for (let i = 0; i < 130; i++) { const f = 280 + r() * 620; kat(s, ton(0.05 + r() * 0.06, f, f * (1.25 + r() * 0.5), 0.018, 0.006), r() * sn, 0.05 + r() * 0.11, true); }
  return duzeyle(dongu(s, 0.8), 0.7);
}
function yagmur(r: () => number): Ses {
  const sn = 5.8, s = suz(suz(gurultu(sn, r), 'yuksek', 900), 'alcak', 6800);
  for (let i = 0; i < s.length; i++) s[i] *= 0.24;
  for (let i = 0; i < 620; i++) { const f = 900 + r() * 3600; kat(s, zarf(suz(gurultu(0.02, r), 'bant', f, 4), 0.0008, 0.0035), r() * sn, 0.35 + r() * 1.1, true); }
  return duzeyle(dongu(s, 0.6), 0.65);
}
function kuslar(r: () => number): Ses {
  const s = bos(13);
  for (const [bas, f, tur] of [[0.6, 3300, 0], [1.9, 4100, 1], [3.6, 3300, 0], [5.1, 2900, 2], [6.8, 4300, 1], [8.7, 3400, 0], [9.6, 2900, 2], [11.4, 4000, 1]] as const) {
    const n = tur === 1 ? 7 : 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { const k = 1 + (r() - 0.5) * 0.1, u = tur === 1 ? 0.045 : 0.09; kat(s, zarf(ton(u, f * k * (tur === 2 ? 0.9 : 1.18), f * k * (tur === 2 ? 1.25 : 0.86), 9, 0.008), 0.006, u * 0.5), bas + i * (tur === 1 ? 0.075 : 0.17), 0.4 + r() * 0.3); }
  }
  return duzeyle(s, 0.5);
}
function cirlaklar(r: () => number): Ses {
  const s = bos(3.2);
  for (const [f, hiz, g, faz] of [[4350, 17, 1, 0], [4720, 14, 0.7, 0.4], [3950, 20, 0.45, 0.7]]) for (let i = 0; i < s.length; i++) { const z = i / HZ, k = Math.max(0, Math.sin(TAU * hiz * z)) ** 2 * (((z / 0.8 + faz) % 1) < 0.62 ? 1 : 0.12); s[i] += Math.sin(TAU * f * z) * k * g; }
  for (let i = 0; i < s.length; i++) s[i] += (r() - 0.5) * 0.02;
  return duzeyle(dongu(s, 0.2), 0.35);
}
/** Lastik ciyaklaması */
function lastik(r: () => number): Ses {
  const sn = 2.3, s = bos(sn), n = gurultu(sn, r);
  for (const [f, g] of [[820, 1], [1180, 0.8], [1730, 0.45], [2450, 0.2]]) { const b = suz(n.slice(), 'bant', f, 14); kat(s, b, 0, g * 3); }
  let p = 0;
  for (let i = 0; i < s.length; i++) { const z = i / HZ; p += (TAU * (880 + 60 * Math.sin(z * 21) + 40 * Math.sin(z * 34.7))) / HZ; s[i] += 0.35 * Math.sin(p) + 0.18 * Math.sin(p * 2.02); }
  return duzeyle(dongu(s, 0.3), 0.6);
}
/** Alçak tınılı, geniş gürültü: yol, rüzgâr ve su çırpıntısı bundan süzülür. */
function pembe(r: () => number): Ses { const s = bos(6.4); let a = 0, b = 0, c = 0; for (let i = 0; i < s.length; i++) { const w = r() * 2 - 1; a = 0.997 * a + 0.03 * w; b = 0.96 * b + 0.09 * w; c = 0.7 * c + 0.18 * w; s[i] = a + b + c; } return duzeyle(dongu(s, 0.8), 0.8); }

export type Zemin = 'tas' | 'toprak' | 'cimen' | 'ahsap' | 'su';
function adim(z: Zemin, r: () => number): Ses {
  const k = 0.9 + r() * 0.2;
  if (z === 'tas') return duzeyle(topla(0.16, [[ton(0.1, 150 * k, 80, 0.018), 0, 0.8], [zarf(suz(gurultu(0.08, r), 'bant', 1900 * k, 1.2), 0.001, 0.009), 0, 1.6], [zarf(suz(gurultu(0.1, r), 'bant', 900 * k, 1), 0.002, 0.012), 0.045, 0.8]]), 0.7);
  if (z === 'ahsap') return duzeyle(topla(0.2, [[ton(0.18, 185 * k, 160, 0.03), 0, 1], [ton(0.12, 340 * k, 320, 0.018), 0, 0.6], [zarf(suz(gurultu(0.04, r), 'bant', 1500, 1), 0.001, 0.006), 0, 0.8]]), 0.7);
  if (z === 'su') { const s = zarf(suz(gurultu(0.34, r), 'bant', 1100 * k, 0.7), 0.012, 0.07); for (let i = 0; i < 6; i++) { const f = 420 + r() * 500; kat(s, ton(0.05, f, f * 1.5, 0.015, 0.004), 0.03 + r() * 0.2, 0.3); } return duzeyle(s, 0.6); }
  const s = zarf(suz(gurultu(0.22, r), z === 'cimen' ? 'bant' : 'alcak', (z === 'cimen' ? 2600 : 850) * k, 0.7), 0.012, z === 'cimen' ? 0.035 : 0.028);
  // Kum ve çakıl taneleri
  for (let i = 0; i < (z === 'toprak' ? 16 : 7); i++) kat(s, zarf(suz(gurultu(0.012, r), 'bant', 1800 + r() * 2600, 3), 0.0005, 0.002), r() * 0.12, z === 'toprak' ? 0.8 : 0.35);
  return duzeyle(s, z === 'cimen' ? 0.45 : 0.6);
}
function carpma(r: () => number): Ses {
  const s = topla(0.9, [[ton(0.4, 95, 42, 0.07), 0, 1.2], [zarf(suz(gurultu(0.5, r), 'alcak', 1500), 0.001, 0.05), 0, 1.4], [zarf(suz(gurultu(0.3, r), 'bant', 2900, 1), 0.001, 0.02), 0.004, 0.7]]);
  for (const f of [310, 497, 743, 1180, 1660]) kat(s, ton(0.5, f, f * 0.985, 0.05 + r() * 0.05), 0.003, 0.16);
  for (let i = 0; i < 7; i++) kat(s, zarf(suz(gurultu(0.05, r), 'bant', 2400 + r() * 2500, 5), 0.0005, 0.008), 0.08 + r() * 0.45, 0.5 * r());
  return duzeyle(s, 0.95);
}
const kapi = (r: () => number, kapanir: boolean): Ses => duzeyle(topla(0.4, kapanir
  ? [[ton(0.25, 120, 60, 0.035), 0, 1.2], [zarf(suz(gurultu(0.2, r), 'alcak', 900), 0.001, 0.025), 0, 1.3], [zarf(suz(gurultu(0.03, r), 'bant', 2300, 2), 0.0005, 0.005), 0.012, 0.9]]
  : [[zarf(suz(gurultu(0.03, r), 'bant', 2600, 2), 0.0005, 0.004), 0, 0.9], [zarf(suz(gurultu(0.04, r), 'bant', 1400, 2), 0.0005, 0.006), 0.06, 0.8], [ton(0.2, 240, 210, 0.03), 0.06, 0.4]]), kapanir ? 0.8 : 0.5);
function mars(r: () => number): Ses {
  const s = bos(1);
  // Marş dişlisi: hızla titreyen vızıltı, sonra motorun tutması.
  let p = 0;
  for (let i = 0; i < s.length * 0.62; i++) { const z = i / HZ; p += (TAU * (190 + 26 * Math.sin(TAU * 7.5 * z))) / HZ; s[i] = (Math.tanh(2 * Math.sin(p)) * 0.4 + Math.sin(p * 5.1) * 0.14 + (r() - 0.5) * 0.25) * (0.72 + 0.28 * Math.sin(TAU * 15 * z)) * Math.min(1, z * 30) * Math.min(1, (0.62 - z) * 20); }
  kat(s, zarf(suz(gurultu(0.38, r), 'alcak', 420), 0.02, 0.14), 0.58, 2.2);
  return duzeyle(suz(s, 'alcak', 3200), 0.6);
}

/** Silah sesi: kısa ve keskin patlama, göğüste duyulan tok vuruş, duvarlardan dönen uğultu. */
function patlama(r: () => number, P: { tok: number; tiz: number; sure: number; kuyruk: number; agir: number }): Ses {
  const s = topla(P.sure, [[ton(0.3, P.tok, P.tok * 0.42, 0.035 + P.agir * 0.03), 0, 1.3 + P.agir], [zarf(suz(gurultu(0.12, r), 'bant', P.tiz, 0.7), 0.0004, 0.01), 0, 2.4], [zarf(suz(gurultu(0.3, r), 'alcak', 2400 - P.agir * 700), 0.0008, 0.03 + P.agir * 0.02), 0, 2.2]]);
  const k = suz(gurultu(P.sure, r), 'alcak', 900);
  for (const [b, g] of [[0.004, 0.9], [0.085, 0.4], [0.19, 0.26]] as const) { const y = zarf(k.slice(0, Math.max(1, Math.floor((P.sure - b) * HZ))), 0.004, P.kuyruk); kat(s, y, b, g); }
  for (let i = 0; i < s.length; i++) s[i] = Math.tanh(s[i] * 1.5);
  return duzeyle(s, 0.95);
}
/** Helikopter: saniyede on üç kez vuran pal, üstünde türbin ıslığı. 1 sn'lik döngü. */
function pervane(r: () => number): Ses {
  const s = bos(1.3), g = suz(gurultu(1.3, r), 'alcak', 520), t = suz(gurultu(1.3, r), 'bant', 2300, 3);
  for (let i = 0; i < s.length; i++) { const z = i / HZ, f = (z * 13) % 1, v = Math.exp(-f * 7); s[i] = g[i] * (0.35 + 2.6 * v) + Math.sin(TAU * 62 * z) * v * 0.55 + t[i] * 0.3 + Math.sin(TAU * 1180 * z) * 0.025; }
  return duzeyle(dongu(s, 0.3), 0.8);
}

/** Kısa ve sürekli bütün efektler; önce en çok gerekenler. Üretilen hemen kullanılsın diye tek tek verilir. */
export function* efektler(): Generator<[string, Ses]> {
  const r = tohumlu(7), D = 146.83, nota = (k: number) => D * 2 * Math.pow(2, k / 12), saz = (k: number, sn = 1.1) => tel(nota(k), sn, r, 0.55);
  yield ['tik', duzeyle(topla(0.06, [[ton(0.05, 620, 500, 0.009), 0, 1], [zarf(suz(gurultu(0.02, r), 'bant', 2400, 2), 0.0005, 0.002), 0, 0.6]]), 0.35)];
  yield ['pembe', pembe(r)];
  for (const z of ['tas', 'toprak', 'cimen', 'ahsap', 'su'] as const) for (let i = 0; i < 4; i++) yield [`adim-${z}-${i}`, adim(z, r)];
  for (const m of Object.keys(MOTOR) as MotorAdi[]) { yield [`motor-${m}-0`, motor(m, 1000)]; yield [`motor-${m}-1`, motor(m, 3000)]; }
  yield ['kapi', kapi(r, false)]; yield ['kapiKapan', kapi(r, true)]; yield ['mars', mars(r)]; yield ['carpma', carpma(r)]; yield ['lastik', lastik(r)];
  yield ['kornaOto', korna(392, 494)]; yield ['kornaBuyuk', korna(294, 370)]; yield ['kornaMotor', korna(587, 0)];
  yield* Object.entries({
    al: duzeyle(topla(0.9, [[can(0.6, 1175, 0.12), 0, 0.8], [can(0.8, 1760, 0.16), 0.09, 1]]), 0.6),
    cinla: duzeyle(topla(1.1, [[can(1, 2093, 0.2), 0, 1], [can(0.7, 2637, 0.14), 0.12, 0.6]]), 0.5),
    sinyal: duzeyle(ton(0.09, 1568, 1568, 0.03, 0.004), 0.4),
    basari: duzeyle(topla(2.4, [[saz(0), 0, 1], [saz(4), 0.12, 1], [saz(7), 0.24, 1], [saz(12, 1.9), 0.38, 1.2], [saz(7, 1.9), 0.4, 0.6]]), 0.8),
    olmadi: duzeyle(topla(1.6, [[saz(5), 0, 1], [saz(3), 0.2, 1], [saz(1, 1.2), 0.4, 1], [saz(0, 1.2), 0.46, 0.7]]), 0.7),
    adim: duzeyle(topla(0.8, [[saz(7, 0.5), 0, 1], [saz(12, 0.7), 0.1, 1]]), 0.45),
    it: duzeyle(topla(0.35, [[zarf(suz(gurultu(0.25, r), 'bant', 700, 0.8), 0.05, 0.04), 0, 1], [ton(0.15, 130, 70, 0.03), 0.09, 1.2]]), 0.55),
    halat: duzeyle(topla(0.6, [[zarf(suz(gurultu(0.4, r), 'bant', 480, 6), 0.05, 0.09), 0, 3], [can(0.4, 880, 0.05), 0.16, 0.5], [ton(0.2, 110, 80, 0.03), 0.16, 0.8]]), 0.6),
    deklansor: duzeyle(topla(0.22, [[zarf(suz(gurultu(0.03, r), 'bant', 3100, 1.5), 0.0005, 0.004), 0, 1], [zarf(suz(gurultu(0.04, r), 'bant', 1900, 1.5), 0.0005, 0.006), 0.075, 0.9]]), 0.7),
    dovme: duzeyle(topla(0.8, [[can(0.7, 930, 0.09, [[1, 1], [1.51, 0.7], [2.35, 0.55], [3.7, 0.3]]), 0, 1], [zarf(suz(gurultu(0.03, r), 'bant', 2500, 1), 0.0005, 0.004), 0, 0.8]]), 0.5),
  });
  yield ['nehir', nehir(r)]; yield ['yagmur', yagmur(r)]; yield ['kuslar', kuslar(r)]; yield ['cirlaklar', cirlaklar(r)]; yield ['siren', siren()]; yield ['carsi', carsi(r)];
  // Çatışma: her silahın kendi sesi, şarjör, boş tetik, merminin çarpması ve geçişi.
  yield ['ates-tabanca', patlama(r, { tok: 210, tiz: 2600, sure: 0.6, kuyruk: 0.07, agir: 0.1 })]; yield ['ates-seri', patlama(r, { tok: 240, tiz: 3000, sure: 0.5, kuyruk: 0.05, agir: 0 })];
  yield ['ates-pompali', patlama(r, { tok: 130, tiz: 1700, sure: 0.95, kuyruk: 0.13, agir: 1 })]; yield ['ates-piyade', patlama(r, { tok: 175, tiz: 2300, sure: 0.75, kuyruk: 0.09, agir: 0.4 })];
  yield ['ates-makineli', patlama(r, { tok: 150, tiz: 2000, sure: 0.75, kuyruk: 0.1, agir: 0.6 })]; yield ['ates-keskin', patlama(r, { tok: 115, tiz: 2100, sure: 1.3, kuyruk: 0.2, agir: 1 })];
  const mandal = (f: number, k = 1): Ses => zarf(suz(gurultu(0.05, r), 'bant', f, 2.5), 0.0005, 0.006 * k);
  yield ['sarjor', duzeyle(topla(1, [[mandal(1900), 0, 1], [mandal(900, 2), 0.05, 0.8], [mandal(1500, 1.5), 0.55, 1.1], [ton(0.1, 190, 150, 0.02), 0.56, 0.5], [mandal(2700), 0.82, 1], [mandal(2100), 0.9, 1.1]]), 0.6)];
  yield ['bosTetik', duzeyle(topla(0.1, [[mandal(3100, 0.7), 0, 1], [ton(0.05, 420, 400, 0.006), 0, 0.4]]), 0.5)];
  yield ['mermiDuvar', duzeyle(topla(0.3, [[zarf(suz(gurultu(0.2, r), 'bant', 1700, 0.8), 0.0005, 0.018), 0, 1.4], [ton(0.1, 260, 120, 0.014), 0, 0.5], [zarf(suz(gurultu(0.15, r), 'bant', 3400, 2), 0.01, 0.03), 0.02, 0.6]]), 0.6)];
  yield ['mermiMadeni', duzeyle(topla(0.5, [[can(0.4, 1480, 0.06, [[1, 1], [1.7, 0.7], [2.6, 0.5]]), 0, 1], [zarf(suz(gurultu(0.04, r), 'bant', 3000, 1.2), 0.0004, 0.005), 0, 1.3]]), 0.6)];
  yield ['mermiGecis', duzeyle(topla(0.3, [[zarf(suz(gurultu(0.25, r), 'bant', 2800, 5), 0.03, 0.03), 0, 2.4], [ton(0.2, 2100, 900, 0.03, 0.02), 0.01, 0.35]]), 0.45)];
  yield ['isabet', duzeyle(topla(0.2, [[ton(0.12, 170, 85, 0.02), 0, 1.2], [zarf(suz(gurultu(0.08, r), 'alcak', 1100), 0.0006, 0.012), 0, 1.1]]), 0.6)];
  yield ['pervane', pervane(r)];
}
