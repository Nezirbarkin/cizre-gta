import type { JantAdi } from '../arac/tekerModeli';
import type { Gelistirme } from '../garaj/filo';
import { KARNE_ADLARI, type Karne } from '../garaj/karne';
import { t } from '../cekirdek/metin';
import { dugme, el, paraYaz } from './dom';

export type GarajIsi =
  | { is: 'sec'; yon: 1 | -1 } | { is: 'renk'; renk: string } | { is: 'jant'; jant: JantAdi } | { is: 'uygula' } | { is: 'satinAl' } | { is: 'onar' }
  | { is: 'gelistir'; ne: Gelistirme } | { is: 'cevir'; x: number; y: number } | { is: 'cik'; aracla: boolean };

export interface GarajBilgisi {
  yer: string; para: number; sira: number; toplam: number; ad: string; tur: string; sahip: boolean; fiyat: number; kutle: number; karne: Karne;
  /** Yoldan alınan araçla mı gelindi? */
  odunc: boolean;
  renkler: readonly string[]; renk: string; jantlar: readonly JantAdi[]; jant: JantAdi; gorunusFiyati: number;
  gelistirmeler: { ne: Gelistirme; duzey: number; enCok: number; fiyat: number | null }[];
  hasar: number; onarim: number; indirimli: boolean;
}

/** Garajın soldaki levhası. Her değişiklikte baştan kurulur; odak aynı düğmede kalır. */
export class GarajEkrani {
  private d: GarajBilgisi | null = null;
  private p: HTMLElement | null = null;
  private ileti = '';

  constructor(private is: (d: GarajIsi) => void) {}

  ac(p: HTMLElement, menu: HTMLElement): void {
    this.p = p;
    this.ileti = '';
    // Levhanın dışında sürükleyince araç döner.
    menu.onpointermove = (e) => { if (e.buttons && this.p?.isConnected && !this.p.contains(e.target as Node)) this.is({ is: 'cevir', x: e.movementX, y: e.movementY }); };
    this.kur();
  }

  guncelle(d: GarajBilgisi): void {
    if (d.ad !== this.d?.ad) this.ileti = '';
    this.d = d;
    this.kur();
  }

  bildir(yazi: string): void {
    this.ileti = yazi;
    this.kur();
  }

  private kur(): void {
    const { d, p } = this;
    if (!d || !p?.isConnected) return;
    const odak = (document.activeElement as HTMLElement | null)?.dataset?.k, kaydirma = p.scrollTop;
    const D = (k: string, yazi: string, is: GarajIsi, sinif = '', kapali = false) => { const b = dugme(yazi, () => this.is(is), sinif); b.dataset.k = k; b.disabled = kapali; return b; };
    const ust = el('div', 'g-ust'), gez = el('div', 'g-gez'), ad = el('div', 'g-ad');
    ust.append(el('span', 'alt', d.yer), el('strong', '', paraYaz(d.para)));
    ad.append(el('h2', '', d.ad), el('span', '', `${d.tur} · ${t('garaj.kutle', { kg: d.kutle.toLocaleString('tr-TR') })}`));
    const geri = D('onceki', '‹', { is: 'sec', yon: -1 }), ileri = D('sonraki', '›', { is: 'sec', yon: 1 });
    geri.setAttribute('aria-label', t('garaj.onceki')); ileri.setAttribute('aria-label', t('garaj.sonraki'));
    gez.append(geri, ad, ileri);
    const k = el('dl', 'g-karne');
    for (const n of KARNE_ADLARI) { const b = el('dd'), c = el('i'); c.style.transform = `scaleX(${d.karne[n].toFixed(3)})`; b.append(c); b.setAttribute('role', 'meter'); b.setAttribute('aria-valuenow', String(Math.round(d.karne[n] * 100))); b.setAttribute('aria-label', t(`garaj.${n}`)); k.append(el('dt', '', t(`garaj.${n}`)), b); }
    const icerik: HTMLElement[] = [ust, gez, el('p', 'g-durum', d.sahip ? t('garaj.senin') : t('garaj.satilik', { para: paraYaz(d.fiyat) })), k];
    if (d.sahip) {
      const renkler = el('div', 'g-renk'), jantlar = el('div', 'g-jant');
      renkler.setAttribute('role', 'group'); renkler.setAttribute('aria-label', t('garaj.renk'));
      jantlar.setAttribute('role', 'group'); jantlar.setAttribute('aria-label', t('garaj.jant'));
      d.renkler.forEach((r, i) => { const b = D(`renk${i}`, '', { is: 'renk', renk: r }, r === d.renk ? 'secili' : ''); b.style.setProperty('--renk', r); b.setAttribute('aria-label', t('garaj.renkNo', { no: i + 1 })); b.setAttribute('aria-pressed', String(r === d.renk)); renkler.append(b); });
      for (const j of d.jantlar) { const b = D(`jant${j}`, t(`jant.${j}`), { is: 'jant', jant: j }, j === d.jant ? 'secili' : ''); b.setAttribute('aria-pressed', String(j === d.jant)); jantlar.append(b); }
      icerik.push(renkler, jantlar);
      if (d.gorunusFiyati) icerik.push(D('uygula', t('garaj.uygula', { para: paraYaz(d.gorunusFiyati) }), { is: 'uygula' }, 'g-is', d.para < d.gorunusFiyati));
      for (const g of d.gelistirmeler) {
        const b = D(g.ne, '', { is: 'gelistir', ne: g.ne }, 'g-is g-iki', g.fiyat === null || d.para < g.fiyat), taslar = el('i', 'g-duzey');
        for (let i = 0; i < g.enCok; i++) taslar.append(el('b', i < g.duzey ? 'dolu' : ''));
        b.append(el('span', '', t(`garaj.${g.ne}Gelistir`)), taslar, el('em', '', g.fiyat === null ? t('garaj.enUst') : paraYaz(g.fiyat)));
        icerik.push(b);
      }
      const o = D('onar', '', { is: 'onar' }, 'g-is g-iki', !d.onarim || d.para < d.onarim);
      o.append(el('span', '', d.onarim ? t('garaj.onar', { hasar: Math.max(1, Math.round(d.hasar)) }) : t('garaj.saglam')), el('em', '', d.onarim ? paraYaz(d.onarim) : ''));
      icerik.push(o);
      if (d.onarim && d.indirimli) icerik.push(el('p', 'not', t('garaj.indirim')));
      icerik.push(D('cik', t(d.odunc ? 'garaj.cikOdunc' : 'garaj.cik'), { is: 'cik', aracla: true }, 'ana-d'));
    } else icerik.push(D('satinAl', t('garaj.satinAl', { para: paraYaz(d.fiyat) }), { is: 'satinAl' }, 'ana-d', d.para < d.fiyat));
    icerik.push(D('vazgec', t('garaj.vazgec'), { is: 'cik', aracla: false }));
    const ileti = el('p', 'ileti', this.ileti);
    ileti.setAttribute('role', 'status');
    p.replaceChildren(...icerik, ileti);
    p.scrollTop = kaydirma;
    if (odak) (p.querySelector<HTMLElement>(`[data-k="${odak}"]:not(:disabled)`) ?? p.querySelector<HTMLElement>('.ana-d:not(:disabled), [data-k="vazgec"]'))?.focus({ preventScroll: true });
  }
}
