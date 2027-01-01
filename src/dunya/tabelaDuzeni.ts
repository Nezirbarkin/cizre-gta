import dukkanlar from '../veri/dukkanlar.json';
import levhalar from '../veri/levhalar.json';
import type { DukkanAdi } from './yerlesim';

export type LevhaAdi = keyof typeof levhalar;
export type TabelaAdi = DukkanAdi | LevhaAdi;
/** Bütün tabela ve levhaların paylaştığı tek dokunun ızgarası. Hem çizen hem kullanan buradan okur. */
export const TABELA = { en: 2048, boy: 2048, sutun: 3, satir: 16 };
export const TABELALAR = { ...dukkanlar, ...levhalar } as Record<TabelaAdi, { zemin: string; renk: string }>;
export const TABELA_ADLARI = Object.keys(TABELALAR) as TabelaAdi[];

export function tabelaYeri(ad: TabelaAdi): { x: number; y: number; en: number; boy: number } {
  const i = TABELA_ADLARI.indexOf(ad), en = Math.floor(TABELA.en / TABELA.sutun), boy = TABELA.boy / TABELA.satir;
  return { x: (i % TABELA.sutun) * en, y: Math.floor(i / TABELA.sutun) * boy, en, boy };
}

/** Sol alt, sağ alt, sağ üst, sol üst. */
export function tabelaUv(ad: TabelaAdi): number[] {
  const k = tabelaYeri(ad), p = 2, u0 = (k.x + p) / TABELA.en, u1 = (k.x + k.en - p) / TABELA.en, v1 = 1 - (k.y + p) / TABELA.boy, v0 = 1 - (k.y + k.boy - p) / TABELA.boy;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
}
