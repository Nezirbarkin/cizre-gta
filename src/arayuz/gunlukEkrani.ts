import type { GorevTuru } from '../cekirdek/ayarlar';
import { t } from '../cekirdek/metin';
import type { GorevBilgisi } from '../oyun/gorevPanosu';
import { dugme, el } from './dom';

/** Görevler ekranı: solda görev türleri, sağda seçilen türün görevleri. Kapalı olanların yanında "Yakında" yazar. */
export function gorevEkrani(p: HTMLElement, al: () => GorevBilgisi, sec: (tur: GorevTuru) => void): void {
  const turler = el('div', 'turler'), liste = el('div', 'gorevler');
  let b = al();
  /** Listesi görülen tür; kapalı türün listesine de bakılabilir ama seçilemez. */
  let bakilan = b.secili;
  turler.setAttribute('role', 'group');
  turler.setAttribute('aria-label', t('gunluk.baslik'));
  const kur = (odak = false) => {
    turler.replaceChildren(...b.turler.map((o) => {
      const secili = o.tur === b.secili && o.durum === 'acik', d = dugme('', () => { bakilan = o.tur; if (o.durum === 'acik' && !secili) { sec(o.tur); b = al(); } kur(true); liste.scrollTop = 0; }, [o.durum, secili ? 'secili' : '', o.tur === bakilan ? 'bakilan' : ''].join(' ').trim());
      d.dataset.tur = o.tur;
      d.setAttribute('aria-pressed', String(secili));
      d.append(el('strong', '', o.ad), el('small', '', secili ? `${o.alt} · ${t('gorevTuru.secili')}` : o.alt));
      return d;
    }));
    if (odak) turler.querySelector<HTMLElement>(`[data-tur="${bakilan}"]`)?.focus({ preventScroll: true });
    const o = b.turler.find((x) => x.tur === bakilan)!;
    liste.replaceChildren(el('p', 'not', o.durum === 'yakinda' ? t('gorevTuru.yakindaNot') : o.durum === 'kilitli' ? o.alt : o.tur === 'aletler' ? t('gunluk.aletNot') : t('gorevTuru.not')));
    if (o.tur === 'aletler') {
      const u = el('ul', 'aletler');
      u.append(...o.ogeler.map((a, i) => { const l = el('li', a.durum === 'bitti' ? 'bulundu' : '', a.durum === 'bitti' ? a.ad : String(i + 1)); l.setAttribute('aria-label', a.ad); return l; }));
      liste.append(u);
      return;
    }
    let bolum = '', u = el('ol', 'gunluk');
    liste.append(u);
    for (const g of o.ogeler) {
      if (g.bolum !== bolum) { bolum = g.bolum; u = el('ol', 'gunluk'); liste.append(el('h3', '', bolum), u); }
      const l = el('li', g.durum), y = el('div');
      y.append(el('strong', '', g.ad), ...(g.durum === 'yakinda' ? [] : [el('small', '', g.alt)]), ...(g.ozet ? [el('p', '', g.ozet)] : []));
      l.append(y, ...(g.durum === 'yakinda' ? [el('em', 'yakinda-y', g.alt)] : g.eylem ? [dugme(g.eylem.yazi, g.eylem.yap)] : []));
      u.append(l);
    }
  };
  kur();
  p.append(el('h2', '', t('gunluk.baslik')), turler, liste);
}
