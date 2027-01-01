import veri from '../veri/tuslar.json';
import type { MetinAnahtari } from '../cekirdek/metin';

/** Klavyede değiştirilebilen tuşların adları. Esc ve F3 sabittir; yön okları her zaman yürütür ve sürer. */
export type TusAdi = 'ileri' | 'geri' | 'sol' | 'sag' | 'etkilesim' | 'bin' | 'kos' | 'zipla' | 'egil' | 'it' | 'elFreni' | 'korna' | 'radyo' | 'far' | 'duzelt' | 'kamera' | 'harita' | 'gunluk' | 'silah' | 'doldur';
export interface TusBilgisi { ad: TusAdi; kod: string; /** Tuşun geçerli olduğu yer; farklı yerlerdeki iki iş aynı tuşu paylaşabilir. */ yer: 'her' | 'yaya' | 'arac'; metin: MetinAnahtari }
export type TusDuzeni = Record<TusAdi, string>;

export const TUS_LISTESI = veri as TusBilgisi[];
export const TUS_VARSAYILAN = Object.fromEntries(TUS_LISTESI.map((t) => [t.ad, t.kod])) as TusDuzeni;
/** Oyunun ve tarayıcının kendine ayırdığı tuşlar başka işe verilemez. */
const YASAK = /^(Escape|F\d+|Tab|Meta|ContextMenu|Arrow|Enter|Numpad(Add|Subtract)|Equal|Minus|$)/;
export const tusUygun = (kod: string): boolean => !YASAK.test(kod);

const cakisir = (a: TusBilgisi, b: TusBilgisi) => a.yer === 'her' || b.yer === 'her' || a.yer === b.yer;

/** Tuşu verir; aynı yerde bu tuşu kullanan başka iş varsa eski tuşu ona geçer (hiçbir iş tuşsuz kalmaz). */
export function tusAta(d: TusDuzeni, ad: TusAdi, kod: string): TusDuzeni {
  if (!tusUygun(kod)) return d;
  const y = { ...d }, ben = TUS_LISTESI.find((t) => t.ad === ad)!;
  for (const t of TUS_LISTESI) if (t.ad !== ad && y[t.ad] === kod && cakisir(ben, t)) y[t.ad] = d[ad];
  y[ad] = kod;
  // Yer değiştirme başka bir çakışma doğurduysa ata işlemi yapılmaz.
  return tusCakismasi(y) ? d : y;
}

export const tusCakismasi = (d: TusDuzeni): boolean => TUS_LISTESI.some((a, i) => TUS_LISTESI.some((b, j) => j > i && d[a.ad] === d[b.ad] && cakisir(a, b)));

/** Kayıttan gelen düzen: eksik, bozuk ya da çakışan her şeyde varsayılana döner. */
export function tusTemizle(ham: unknown): TusDuzeni {
  const h = (typeof ham === 'object' && ham !== null ? ham : {}) as Record<string, unknown>, y = { ...TUS_VARSAYILAN };
  for (const t of TUS_LISTESI) { const k = h[t.ad]; if (typeof k === 'string' && k.length < 20 && tusUygun(k)) y[t.ad] = k; }
  return tusCakismasi(y) ? { ...TUS_VARSAYILAN } : y;
}

const ADLAR: Record<string, string> = { Space: 'Boşluk', ShiftLeft: 'Shift', ShiftRight: 'Sağ Shift', ControlLeft: 'Ctrl', ControlRight: 'Sağ Ctrl', AltLeft: 'Alt', AltRight: 'Alt Gr', CapsLock: 'Caps', Backspace: 'Sil', Comma: ',', Period: '.', Semicolon: ';', Quote: '"', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Backquote: '`', IntlBackslash: '<', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn' };
/** Tuşun ekranda görünen adı. */
export const tusYaz = (kod: string): string => ADLAR[kod] ?? kod.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
