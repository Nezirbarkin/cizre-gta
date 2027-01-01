export const sinirla = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const karistir = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Kare hızından bağımsız yumuşatma katsayısı. */
export const yumusat = (hiz: number, dt: number): number => 1 - Math.exp(-hiz * dt);
export const yumusakAdim = (a: number, b: number, x: number): number => {
  const t = sinirla((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** İki açı arasındaki en kısa fark (-π..π). */
export const aciFarki = (hedef: number, simdi: number): number => {
  const f = (hedef - simdi) % (Math.PI * 2);
  return f > Math.PI ? f - Math.PI * 2 : f < -Math.PI ? f + Math.PI * 2 : f;
};
/** Aynı tohumla hep aynı sonucu veren rastgele sayı üreteci; sokak her açılışta aynı kurulur. */
export function tohumlu(tohum: number): () => number {
  let s = tohum >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let z = Math.imul(s ^ (s >>> 15), 1 | s);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}
