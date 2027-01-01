import type { AracAdi } from '../arac/arac';
import type { YarisAdi } from '../kayit/kayit';
import type { SilahAdi } from '../silah/silahlar';
import type { KisiAdi } from './kisiler';

/** Görev ve yan işlerdeki bir adımın yapıldığı iş. */
export type AdimTuru = 'arac' | 'konus' | 'git' | 'topla' | 'cek' | 'foto' | 'takip' | 'it' | 'kac' | 'yaris' | 'yolcu' | 'ara' | 'teslim' | 'catisma';
export type NesneAdi = 'kagit' | 'sandik' | 'canta' | 'saat' | 'anahtar' | 'kitap';
/** Aracın üstünde ya da kasasında görünen yük. */
export type KasaAdi = 'cam' | 'ayna' | 'cicek' | 'cay' | 'ekmek' | 'sandik';
type Yer2 = [number, number];
interface AdimAraci { tur: AracAdi; renk?: string }

export interface Adim {
  tur: AdimTuru;
  /** Hedef panosundaki yazı (metin anahtarı); hedef2 işin ikinci yarısında geçer. */
  hedef: string; hedef2?: string;
  /** Verilirse bu sürede bitmelidir (sn). */
  sure?: number;
  /** Yükün ya da yolcunun dayanacağı toplam sarsıntı (m/sn). */
  yuk?: number;
  kisi?: string; konusma?: string[][];
  /** Bu adımdan başlayarak kullanılan emanet araç; görev bitince geri verilir. */
  odunc?: AdimAraci & { yer?: Yer2 };
  kasa?: KasaAdi;
  /** Oyuncunun peşinden gelen araç sayısı. */
  konvoy?: number;
  yer?: Yer2; r?: number; nasil?: 'arac' | 'yaya' | 'her';
  noktalar?: Yer2[]; nesne?: NesneAdi;
  cekilen?: AdimAraci & { yer: Yer2 };
  konular?: string[];
  takip?: AdimAraci & { bas: Yer2; son: Yer2 };
  kademe?: number;
  yaris?: string; sira?: number;
  /** Binecek ve inecek yolcu sayısı. */
  al?: number; indir?: number; gelin?: boolean;
  /** Bu adımda bütün tanıdıklar tamirhanede toplanır. */
  toplan?: boolean;
  /** Çatışma: her dalgada gelen hasım sayısı ve içlerindeki ağır silahlılar; siper: yola çekilmiş kamyonetler. */
  dalgalar?: number[]; agir?: number[]; siper?: Yer2[];
  /** Adım başlarken eline verilen silah ve en az mermi; mermisiz kalıp adımda sıkışmasın. */
  silah?: SilahAdi; mermi?: number;
  /** Konuşulacak kişi bu adımda burada bekler: x, z, yön. */
  kisiYeri?: number[];
  /** Hedef yazısındaki {yer}: semt ya da durak adı (metin anahtarı). */
  yerAdi?: string;
}

export type Basarisizlik = 'sure' | 'baygin' | 'yuk' | 'yolcu' | 'kacti' | 'farkedildi' | 'yakalandi' | 'sira' | 'halat';
export const kisiNo = (a: Adim): KisiAdi | null => (a.tur === 'konus' ? (a.kisi as KisiAdi) : null);
export const yarisNo = (a: Adim): YarisAdi => a.yaris as YarisAdi;
