import veri from '../veri/yukseklik.json';

/*
 * Cizre'nin gerçek yükseklikleri (tools/yukseklik-uret.ts üretir). Oyunda her şey 0,6 ölçektedir: uzaklıklar gibi yükseklikler de
 * 0,6 ile küçülür, böylece yokuşların eğimi gerçekteki gibi kalır. y = 0, denizden 368,6 m yukarıdadır; Dicle'nin yüzeyi (SU_Y) 365 m'ye denk gelir.
 */
export const DATUM = 368.6, DUSEY_OLCEK = 0.6;
/** Oyundaki yüksekliğin gerçekteki karşılığı (denizden metre). */
export const gercekRakim = (y: number): number => DATUM + y / DUSEY_OLCEK;

interface Izgara { x0: number; z0: number; adim: number; nx: number; nz: number; y: Float32Array }
function ac(d: { x0: number; z0: number; adim: number; nx: number; nz: number; birim: number; veri: string }): Izgara {
  const s = atob(d.veri), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return { x0: d.x0, z0: d.z0, adim: d.adim, nx: d.nx, nz: d.nz, y: Float32Array.from(new Int16Array(b.buffer), (v) => v * d.birim) };
}
const yakin = ac(veri.yakin), uzak = ac(veri.uzak);

/** Izgaranın üçgen yüzeyindeki yükseklik; köşegen sol üstten sağ alta gider (zeminin örgüsüyle aynı). */
function oku(g: Izgara, x: number, z: number): number {
  const a = Math.min(g.nx - 1.000001, Math.max(0, (x - g.x0) / g.adim)), b = Math.min(g.nz - 1.000001, Math.max(0, (z - g.z0) / g.adim));
  const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * g.nx + i, h0 = g.y[k], h3 = g.y[k + g.nx + 1];
  if (u > v) { const h1 = g.y[k + 1]; return h0 + u * (h1 - h0) + v * (h3 - h1); }
  const h2 = g.y[k + g.nx];
  return h0 + v * (h2 - h0) + u * (h3 - h2);
}

/** Yakın ızgaranın kare boyu (metre); şehrin zemini bu aralıkla örülür. */
export const ARAZI_ADIMI = veri.yakin.adim;
/** Arazinin bu noktadaki yükseltmesi. Nehirde ve kıyısında 0'dır. */
export const kaldirma = (x: number, z: number): number =>
  x >= yakin.x0 && z >= yakin.z0 && x <= yakin.x0 + (yakin.nx - 1) * yakin.adim && z <= yakin.z0 + (yakin.nz - 1) * yakin.adim ? oku(yakin, x, z) : oku(uzak, x, z);
/** Arazinin eğimi: doğuya ve güneye doğru, metre başına yükselme. */
export function egim(x: number, z: number): [number, number] {
  return [(kaldirma(x + 2, z) - kaldirma(x - 2, z)) / 4, (kaldirma(x, z + 2) - kaldirma(x, z - 2)) / 4];
}
