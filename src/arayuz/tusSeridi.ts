import { dosyaYolu } from '../cekirdek/dosya';
import type { KarakterAdi } from '../cekirdek/ayarlar';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import type { Girdi } from '../girdi/girdi';
import { tusYaz, type TusAdi } from '../girdi/tuslar';
import type { AletBicimi } from '../gorev/nesneler';
import type { SilahAdi } from '../silah/silahlar';
import { el } from './dom';

/** Düğme görselleri: tools/dugme-gorselleri.js ile üretilir. */
export type DugmeResmi = 'gaz' | 'fren' | 'sol' | 'sag' | 'elFreni' | 'korna' | 'kapi' | 'ates' | 'nisan' | 'doldur' | `silah-${SilahAdi}` | `karakter-${KarakterAdi}` | `alet-${AletBicimi}`;
export const dugmeResmi = (ad: DugmeResmi): HTMLImageElement => {
  const r = el('img');
  r.src = dosyaYolu(`dugmeler/${ad}.webp`);
  r.alt = '';
  r.draggable = false;
  return r;
};
/** Direksiyonun döndüğü yönü gösteren eğri ok. */
export const DONUS_OKU = { sol: '<svg viewBox="0 0 48 48"><path d="M37 15A17 17 0 0 0 9 19"/><path d="M8 9l1 11 10-2"/></svg>', sag: '<svg viewBox="0 0 48 48"><path d="M11 15a17 17 0 0 1 28 4"/><path d="M40 9l-1 11-10-2"/></svg>' };

interface Oge { resim?: DugmeResmi; tus: TusAdi; /** Klavye yerine fareyle yapılan iş */ fare?: MetinAnahtari; pad: string; metin: MetinAnahtari; basili: (g: Girdi) => boolean }
const ARAC: Oge[] = [
  { resim: 'sol', tus: 'sol', pad: 'L ←', metin: 'dugme.sol', basili: (g) => g.surus.direksiyon < -0.3 },
  { resim: 'sag', tus: 'sag', pad: 'L →', metin: 'dugme.sag', basili: (g) => g.surus.direksiyon > 0.3 },
  { resim: 'gaz', tus: 'ileri', pad: 'RT', metin: 'dugme.gaz', basili: (g) => g.surus.gaz > 0.1 },
  { resim: 'fren', tus: 'geri', pad: 'LT', metin: 'dugme.fren', basili: (g) => g.surus.fren > 0.1 },
  { resim: 'elFreni', tus: 'elFreni', pad: 'A', metin: 'dugme.elFreni', basili: (g) => g.surus.elFreni },
  { resim: 'korna', tus: 'korna', pad: 'R3', metin: 'dugme.korna', basili: (g) => g.korna },
  { resim: 'kapi', tus: 'bin', pad: 'Y', metin: 'dokunma.in', basili: () => false },
];
const YAYA: Oge[] = [
  { tus: 'kos', pad: 'RT', metin: 'dokunma.kos', basili: (g) => g.kos },
  { tus: 'zipla', pad: 'A', metin: 'dokunma.zipla', basili: () => false },
  { tus: 'egil', pad: 'B', metin: 'dokunma.egil', basili: () => false },
];
/** Elinde silah varken. */
const SILAHLI: Oge[] = [
  { resim: 'ates', tus: 'silah', fare: 'tus.solTik', pad: 'RT', metin: 'dugme.ates', basili: (g) => g.ates },
  { resim: 'nisan', tus: 'silah', fare: 'tus.sagTik', pad: 'LT', metin: 'dugme.nisan', basili: (g) => g.nisan },
  { resim: 'doldur', tus: 'doldur', pad: '↓', metin: 'dugme.doldur', basili: () => false },
  { resim: 'silah-tabanca', tus: 'silah', pad: 'LB', metin: 'dugme.silah', basili: () => false },
];
/** Yalnız itmenin gerektiği görev adımında gösterilir. */
const ITME: Oge = { tus: 'it', pad: 'RB', metin: 'dokunma.it', basili: () => false };

/** Klavye ve gamepad ile oynarken, basılacak tuşları resimleriyle gösteren şerit. Basılan tuş parlar. */
export class TusSeridi {
  readonly kok = el('div', 'tus-seridi');
  acik = true;
  private ogeler: { o: Oge; e: HTMLElement; basili: boolean }[] = [];
  private son = '';

  /** silahi: oyuncunun silahı var; egik: eğilmiş, aynı tuş kaldırır. */
  guncelle(aracta: boolean, g: Girdi, itme = false, silahi = false, egik = false): void {
    const goster = this.acik && g.tur !== 'dokunma';
    if (this.kok.hidden === goster) this.kok.hidden = !goster;
    if (!goster) return;
    const secilen = aracta ? ARAC : g.silahli ? SILAHLI : itme ? [ITME, ...YAYA] : silahi ? [...YAYA, SILAHLI[3]] : YAYA, liste = egik ? secilen.map((o): Oge => (o.tus === 'egil' ? { ...o, metin: 'dokunma.kalk' } : o)) : secilen, yazi = (o: Oge) => (g.tur === 'gamepad' ? o.pad : o.fare ? t(o.fare) : tusYaz(g.tuslar[o.tus])), no = `${aracta}${liste.map((o) => o.metin + yazi(o)).join()}`;
    if (no !== this.son) {
      this.son = no;
      this.ogeler = liste.map((o) => {
        const e = el('div', `ts ts-${o.resim ?? 'yazi'}`);
        if (o.resim) {
          const r = el('span', 'ts-r');
          r.append(dugmeResmi(o.resim));
          if (o.resim === 'sol' || o.resim === 'sag') r.insertAdjacentHTML('beforeend', DONUS_OKU[o.resim]);
          e.append(r);
        }
        e.append(el('kbd', '', yazi(o)), el('small', '', t(o.metin)));
        return { o, e, basili: false };
      });
      this.kok.replaceChildren(...this.ogeler.map((x) => x.e));
    }
    for (const x of this.ogeler) { const b = x.o.basili(g); if (b !== x.basili) { x.basili = b; x.e.classList.toggle('basili', b); } }
  }
}
