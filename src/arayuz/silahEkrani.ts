import { t } from '../cekirdek/metin';
import { SILAHLAR, type SilahAdi } from '../silah/silahlar';
import { dugme, el, paraYaz } from './dom';
import { dugmeResmi } from './tusSeridi';

export interface SilahSatiri { ad: SilahAdi; sahip: boolean; elde: boolean; mermi: number; /** Daha fazla mermi taşınamaz */ dolu: boolean; alinir: boolean; mermiAlinir: boolean }
export interface SilahBilgisi {
  para: () => string; liste: () => SilahSatiri[];
  al: (ad: SilahAdi) => boolean; mermiAl: (ad: SilahAdi) => boolean; sec: (ad: SilahAdi) => void;
}

const enCok = (al: (ad: SilahAdi) => number) => Math.max(...(Object.keys(SILAHLAR) as SilahAdi[]).map(al));
const guc = (ad: SilahAdi) => SILAHLAR[ad].hasar * SILAHLAR[ad].sacma, sn = (ad: SilahAdi) => SILAHLAR[ad].atim, uzak = (ad: SilahAdi) => SILAHLAR[ad].menzil;
const OLCULER = [['silahci.guc', guc, enCok(guc)], ['silahci.hiz', sn, enCok(sn)], ['silahci.menzil', uzak, enCok(uzak)]] as const;

/** Silahçı: soldan silah seçilir, altta özellikleri ve satın alma düğmeleri görünür. */
export function silahEkrani(p: HTMLElement, b: SilahBilgisi, cik: () => void): void {
  let secili: SilahAdi = b.liste().find((s) => s.elde)?.ad ?? 'tabanca', ileti = '';
  const kur = (odak?: string) => {
    const l = b.liste(), s = l.find((x) => x.ad === secili)!, V = SILAHLAR[secili], ust = el('div', 'g-ust'), liste = el('div', 's-liste');
    ust.append(el('h2', '', t('silahci.baslik')), el('strong', '', b.para()));
    for (const x of l) {
      const d = dugme('', () => { secili = x.ad; ileti = ''; kur(x.ad); }, x.ad === secili ? 'secili' : ''), ad = t(`silah.${x.ad}`), alt = x.sahip ? t(x.elde ? 'silahci.elinde' : 'silahci.sende') : paraYaz(SILAHLAR[x.ad].fiyat);
      d.dataset.k = x.ad;
      d.setAttribute('aria-pressed', String(x.ad === secili));
      d.append(dugmeResmi(`silah-${x.ad}`), el('span', '', ad), el('small', x.sahip ? 'sahip' : '', alt));
      liste.append(d);
    }
    const bilgi = el('div', 's-bilgi');
    for (const [ad, al, tepe] of OLCULER) { const o = el('div', 's-olcu'), c = el('b'), i = el('i'); i.style.width = `${Math.round((al(secili) / tepe) * 100)}%`; c.append(i); o.append(el('span', '', t(ad)), c); bilgi.append(o); }
    bilgi.append(el('p', 'not', `${t(`silahci.not.${secili}`)} ${t('silahci.sarjor', { n: V.sarjor })}`));
    const taban = el('div', 'k-alt'), i = el('p', 'ileti', ileti);
    i.setAttribute('role', 'status');
    const bas = (yazi: string, k: string, acik: boolean, is: () => void, sinif = '') => { const d = dugme(yazi, is, sinif); d.dataset.k = k; d.disabled = !acik; return d; };
    if (!s.sahip) taban.append(i, bas(t('silahci.al', { para: paraYaz(V.fiyat) }), 'al', s.alinir, () => { ileti = b.al(secili) ? t('silahci.alindi', { ad: t(`silah.${secili}`) }) : t('kiyafet.yok'); kur('mermi'); }, 'ana-d'));
    else taban.append(i, bas(t('silahci.mermi', { n: V.paket, para: paraYaz(V.paketFiyati) }), 'mermi', !s.dolu && s.mermiAlinir, () => { ileti = b.mermiAl(secili) ? t('silahci.mermiAlindi', { n: b.liste().find((x) => x.ad === secili)!.mermi }) : t('silahci.dolu'); kur('mermi'); }, 'ana-d'));
    if (!ileti) i.textContent = !s.sahip ? (s.alinir ? '' : t('kiyafet.yok')) : s.dolu ? t('silahci.dolu') : t('silahci.mermiVar', { n: s.mermi });
    if (s.sahip) taban.append(bas(t(s.elde ? 'silahci.birak' : 'silahci.kusan'), 'sec', true, () => { b.sec(secili); ileti = ''; kur('sec'); }));
    const c = bas(t('silahci.cik'), 'cik', true, cik);
    if (s.sahip) c.className = 's-cik';
    taban.append(c);
    p.replaceChildren(ust, liste, bilgi, taban);
    if (odak) p.querySelector<HTMLElement>(`[data-k="${odak}"]`)?.focus({ preventScroll: true });
  };
  kur();
}
