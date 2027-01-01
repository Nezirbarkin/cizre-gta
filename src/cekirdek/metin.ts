import tr from '../metin/tr.json';
import ku from '../metin/ku.json';

export type MetinAnahtari = keyof typeof tr;

/** Yeni dil eklemek için src/metin altına bir dosya koyup buraya eklemek yeterli. ku.json'da şimdilik yalnızca konuşmalar var. */
const diller: Record<string, Partial<Record<MetinAnahtari, string>>> = { tr, ku };
let etkin = diller.tr;

export function dilSec(kod: string): void {
  etkin = diller[kod] ?? diller.tr;
}

export function t(anahtar: MetinAnahtari, degerler: Record<string, string | number> = {}): string {
  return doldur(etkin[anahtar] ?? tr[anahtar], degerler);
}
const doldur = (ham: string, degerler: Record<string, string | number>): string => ham.replace(/\{(\w+)\}/g, (_, k: string) => String(degerler[k] ?? ''));

/** Bir kişinin sözü: menülerin dilinden bağımsız, istenen dilde. */
export const soz = (anahtar: MetinAnahtari, degerler: Record<string, string | number>, dil: string): string => doldur(diller[dil]?.[anahtar] ?? tr[anahtar], degerler);
