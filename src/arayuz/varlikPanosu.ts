import type { AracAdi } from '../arac/arac';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { parca } from '../garaj/kiyafet';
import type { Gorunum } from '../oyun/acilisSahnesi';
import type { VarlikBilgisi, VarlikSecimi } from '../oyun/varlik';
import { dugme, el } from './dom';
import { giysiKutusu } from './kiyafetEkrani';
import { dugmeResmi } from './tusSeridi';

export const SEKMELER = ['silah', 'giysi', 'arac', 'alet'] as const;
export type VarlikSekmesi = (typeof SEKMELER)[number];
interface PanoOlaylari {
  /** Araç resmini tuvale çizer. */
  aracResmi: (tur: AracAdi, renk: string, tuval: HTMLCanvasElement) => void;
  sec: (s: VarlikSecimi) => void; bak: (g: Gorunum) => void; sekmeSec: (s: VarlikSekmesi) => void;
}

/** Açılışın sağı: oyuncunun nesi var? Karta dokununca silah ele alınır, giysi giyilir, araç seçilir. */
export function varlikPanosu(kok: HTMLElement, v: VarlikBilgisi, ilk: VarlikSekmesi, olay: PanoOlaylari): void {
  const p = el('section', 'varlik'), sekmeler = el('div', 'v-sekme'), ic = el('div', 'v-ic'), sayilar: Record<VarlikSekmesi, number> = { silah: v.silahlar.length, giysi: v.giysiler.length, arac: v.araclar.length, alet: v.aletler.length };
  /** is null: yalnız gösterilir. */
  const kart = (k: string, resim: HTMLElement, ad: string, alt: string, secili: boolean, is: (() => void) | null): HTMLElement => {
    const d = is ? dugme('', is, 'v-kart') : el('div', 'v-kart'), r = el('span', 'v-resim');
    d.classList.toggle('secili', secili);
    if (is) { d.setAttribute('aria-pressed', String(secili)); d.dataset.k = k; }
    r.append(resim);
    d.append(r, el('strong', '', ad), ...(alt ? [el('small', '', alt)] : []));
    return d;
  };
  const isaretli = (secili: boolean, yazi: string, alt: string) => (secili ? `${yazi} • ${alt}` : alt);
  const kartlar: Record<VarlikSekmesi, () => HTMLElement[]> = {
    silah: () => v.silahlar.map((s) => kart(`silah:${s.ad}`, dugmeResmi(`silah-${s.ad}`), t(`silah.${s.ad}`), isaretli(s.elde, t('varlik.elinde'), t('varlik.mermi', { n: s.sarjor, y: s.yedek })), s.elde, () => olay.sec({ silah: s.ad }))),
    giysi: () => v.giysiler.map((g) => kart(`giysi:${g.tur}:${g.no}`, giysiKutusu(g.tur, parca(g.tur, g.no), v.karakter), t(`kiyafet.${g.tur}.${g.no}` as MetinAnahtari), isaretli(g.ustunde, t('varlik.ustunde'), t(`kiyafet.${g.tur}`)), g.ustunde, () => { olay.sec({ giysi: g.tur, no: g.no }); olay.bak(g.tur === 'bas' || g.tur === 'goz' || g.tur === 'sac' ? 'bas' : g.tur === 'kol' ? 'kol' : 'oyuncu'); })),
    arac: () => v.araclar.map((a) => { const c = el('canvas'); olay.aracResmi(a.tur, a.renk, c); return kart(`arac:${a.no}`, c, a.ad, isaretli(a.etkin, t('varlik.kullanimda'), a.hasar >= 1 ? t('varlik.hasar', { n: a.hasar }) : t('varlik.saglam')), a.etkin, () => olay.sec({ arac: a.no })); }),
    alet: () => v.aletler.map((a) => kart('', dugmeResmi(`alet-${a.bicim}`), t(a.ad), '', false, null)),
  };
  const bos: Partial<Record<VarlikSekmesi, string>> = { silah: t('varlik.silahYok'), alet: t('varlik.aletYok', { n: v.aletTop }) };
  const ac = (s: VarlikSekmesi) => {
    for (const d of sekmeler.children) { const b = d.id === `v-${s}`; d.classList.toggle('secili', b); d.setAttribute('aria-selected', String(b)); }
    ic.setAttribute('aria-labelledby', `v-${s}`);
    ic.replaceChildren(...(sayilar[s] ? kartlar[s]() : [el('p', 'not', bos[s])]));
    ic.scrollTop = 0;
  };
  p.setAttribute('aria-label', t('varlik.baslik'));
  sekmeler.setAttribute('role', 'tablist');
  ic.setAttribute('role', 'tabpanel');
  for (const s of SEKMELER) {
    const d = dugme('', () => { ac(s); olay.sekmeSec(s); });
    d.id = d.dataset.k = `v-${s}`;
    d.setAttribute('role', 'tab');
    d.append(el('b', '', String(sayilar[s])), el('span', '', t(`varlik.${s}`)));
    sekmeler.append(d);
  }
  p.append(el('h2', '', t('varlik.baslik')), sekmeler, ic);
  kok.append(p);
  ac(ilk);
}
