import yarislar from '../veri/yarislar.json';
import type { AracAdi } from '../arac/arac';
import type { MetinAnahtari } from '../cekirdek/metin';
import { Hat, type N2 } from '../dunya/geo2';
import { yolBul, type YolAdi } from '../dunya/harita';
import type { YarisAdi } from '../kayit/kayit';

export type YarisBicimi = 'tur' | 'noktadan' | 'zaman' | 'drift' | 'eleme';
export interface RakipVerisi { ad: string; renk: string; arac: AracAdi; beceri: number }
export interface YarisVerisi {
  ad: MetinAnahtari; bicim: YarisBicimi; zorluk: number;
  /** Yol parçaları: ad, başladığı ve bittiği metre. Son ilkten küçükse yol tersine gidilir. */
  yol: [YolAdi, number, number][]; kapali: boolean;
  /** Başlangıç çizgisi; açık parkurda bitiş, sondan geriye eksi metre. */
  baslangic: number; bitis?: number; tur: number; kapi: number; /** Eleme: ilki kaçıncı saniyede, sonrakiler kaç saniyede bir. */ elemeIlk?: number; elemeArasi?: number;
  /** Drift yarışında tanınan süre (sn); dolunca yarış o anki puanla biter. */
  sureSiniri?: number;
  oduller: number[];
  /** Altın, gümüş, bronz: süre (sn) ya da drift puanı */
  hedefler?: number[]; rakipler: RakipVerisi[];
}
export const YARISLAR = yarislar as unknown as Record<YarisAdi, YarisVerisi>;
export const YARIS_ADLARI = Object.keys(yarislar) as YarisAdi[];

/** Birkaç yolun kavşaklarda yumuşakça birleştirilmiş hâli. yari: o noktada yolun yarı eni. */
export interface Parkur { hat: Hat; yari: (s: number) => number; kapali: boolean }

const ADIM = 3, KESIK = 11;
interface P { x: number; z: number; yari: number }

/** Yol parçasını örnekler; ortasında yeşillik olan yolda gidiş yönünün sağ tarafı kullanılır. */
function parca([ad, a, b]: [YolAdi, number, number], bas: number, son: number): P[] {
  const y = yolBul(ad), yon = b >= a ? 1 : -1, boy = Math.abs(b - a), n = Math.max(2, Math.round((boy - bas - son) / ADIM));
  const kay = y.refuj ? (y.refuj + y.yari) / 2 + 0.1 : 0, yari = y.refuj ? (y.yari - y.refuj) / 2 : y.yari;
  return Array.from({ length: n + 1 }, (_, i) => { const [x, z] = y.hat.yan(a + yon * (bas + ((boy - bas - son) * i) / n), kay * yon); return { x, z, yari }; });
}

/** İki parça arasındaki dönüş: uçların doğrultularının kesiştiği yere doğru çekilen eğri. */
function donus(A: P[], B: P[]): P[] {
  const a = A[A.length - 1], a0 = A[A.length - 2], b = B[0], b1 = B[1], ux = a.x - a0.x, uz = a.z - a0.z, vx = b1.x - b.x, vz = b1.z - b.z, c = ux * vz - uz * vx, uz2 = Math.hypot(b.x - a.x, b.z - a.z);
  let kx = (a.x + b.x) / 2, kz = (a.z + b.z) / 2;
  if (Math.abs(c) > 0.15 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) {
    const t = ((b.x - a.x) * vz - (b.z - a.z) * vx) / c, x = a.x + ux * t, z = a.z + uz * t;
    // Kesişme iki ucun da önünde değilse eğri geri dönerdi; o zaman düz birleştirilir.
    if (t > 0 && (b.x - x) * vx + (b.z - z) * vz > 0 && Math.hypot(x - a.x, z - a.z) < uz2 * 1.4) { kx = x; kz = z; }
  }
  const n = Math.max(3, Math.round(uz2 / ADIM)), yari = Math.min(a.yari, b.yari) - 0.2;
  // İç köşe: iki yolun iç kenarlarının kesiştiği yer. Eğri oraya yaklaştıkça yol dar sayılır ki araç köşedeki duvara sürtmesin.
  const u = Math.hypot(ux, uz) || 1, v = Math.hypot(vx, vz) || 1, s = Math.sign(c), ax = a.x - (uz / u) * a.yari * s, az = a.z + (ux / u) * a.yari * s, bx = b.x - (vz / v) * b.yari * s, bz = b.z + (vx / v) * b.yari * s, w = c ? ((bx - ax) * vz - (bz - az) * vx) / c : 0, ix = ax + ux * w, iz = az + uz * w, viraj = kx !== (a.x + b.x) / 2;
  return Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n, q = 1 - t, x = q * q * a.x + 2 * q * t * kx + t * t * b.x, z = q * q * a.z + 2 * q * t * kz + t * t * b.z; return { x, z, yari: viraj ? Math.max(1.8, Math.min(yari, Math.hypot(x - ix, z - iz))) : yari }; });
}

const kurulan = new Map<YarisAdi, Parkur>();
export function parkurKur(ad: YarisAdi): Parkur {
  let p = kurulan.get(ad);
  if (p) return p;
  const V = YARISLAR[ad], ilk = yolBul(V.yol[0][0]);
  if (V.yol.length === 1 && V.kapali) p = { hat: ilk.hat, yari: () => ilk.yari, kapali: true };
  else {
    const son = V.yol.length - 1, l: P[] = [], parcalar = V.yol.map((y, i) => parca(y, i || V.kapali ? KESIK : 0, i < son || V.kapali ? KESIK : 0));
    parcalar.forEach((q, i) => { l.push(...q); if (i < son || V.kapali) l.push(...donus(q, parcalar[(i + 1) % parcalar.length])); });
    if (V.kapali) l.push(l[0]);
    const hat = new Hat(l.map((q): N2 => [q.x, q.z]));
    // Noktalar eşit aralıklı değildir; yarı en, çizgi boyunca en yakın noktadan okunur.
    const yer: number[] = [0];
    for (let i = 1; i < l.length; i++) yer.push(yer[i - 1] + Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z));
    p = { hat, kapali: V.kapali, yari: (s) => { let a = 0, b = yer.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (yer[m] <= s) a = m; else b = m - 1; } return Math.min(l[a].yari, l[Math.min(l.length - 1, a + 1)].yari); } };
  }
  kurulan.set(ad, p);
  return p;
}
