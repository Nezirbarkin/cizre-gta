import type { Esya } from '../dunya/yerlesimOrtak';
import type { Koltuk } from './yayalar';

/** Yerleşimdeki bankların yeri ve yönü (x, z, yön). Harita işçisi hesaplar, oyun yeniden hesaplamaz. */
export const banklariBul = (esyalar: readonly Esya[]): Float32Array => new Float32Array(esyalar.filter((e) => e.tur === 'bank').flatMap((e) => [e.x, e.z, e.yon]));

/** Haritadaki bankların oturulan yerleri; her bankta iki kişilik yer vardır. */
export function bankKoltuklari(banklar: Float32Array): Koltuk[] {
  const l: Koltuk[] = [];
  for (let i = 0; i < banklar.length; i += 3) for (const k of [-0.4, 0.4]) l.push({ x: banklar[i] + Math.cos(banklar[i + 2]) * k, z: banklar[i + 1] - Math.sin(banklar[i + 2]) * k, yon: banklar[i + 2], dolu: null });
  return l;
}
