import type { KarakterAdi } from '../cekirdek/ayarlar';
import { t } from '../cekirdek/metin';
import { OYUNCULAR } from '../garaj/kiyafet';
import type { IstenenHareket } from '../oyuncu/gosteri';
import type { VarlikBilgisi } from '../oyun/varlik';
import { dugme, el, paraYaz } from './dom';
import { dugmeResmi } from './tusSeridi';

interface SolOlaylari { secenekler: () => void; karakter: (k: KarakterAdi) => void; hareket: (h: IstenenHareket) => void }

/** Oyunun simgesi: almaşık duvarın bir koyu bir açık taşı, baklava biçiminde. */
const AMBLEM = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#f4e3bf" d="M24 5 43 24H5z"/><path fill="#57504a" d="M5 24h38L24 43z"/><path fill="#57504a" d="M24 14.5 33.5 24h-19z"/><path fill="#f4e3bf" d="M14.5 24h19L24 33.5z"/></svg>';
const MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

/** Açılışın solu: oyuncunun adı ve parası, iki oyuncu kartı ve karakteri hareket ettiren düğmeler. */
export function acilisSol(p: HTMLElement, v: VarlikBilgisi, olay: SolOlaylari): void {
  const profil = el('header', 'profil'), kimlik = el('div', 'kimlik'), hareket = el('div', 'hareketler'), ad = el('div'), menu = dugme('', olay.secenekler, 'menu-d');
  ad.append(el('strong', '', v.isim), el('span', '', paraYaz(v.para)));
  profil.insertAdjacentHTML('afterbegin', AMBLEM);
  menu.innerHTML = MENU;
  menu.setAttribute('aria-label', t('menu.secenekler'));
  menu.dataset.k = 'menu';
  profil.append(ad, menu);
  kimlik.setAttribute('role', 'group');
  kimlik.setAttribute('aria-label', t('menu.karakter'));
  for (const k of OYUNCULAR) {
    const d = dugme('', () => olay.karakter(k), k === v.karakter ? 'secili' : '');
    d.append(dugmeResmi(`karakter-${k}`), el('span', '', t(`menu.${k}`)));
    d.setAttribute('aria-pressed', String(k === v.karakter));
    d.dataset.k = `karakter:${k}`;
    kimlik.append(d);
  }
  // Silahı olmayan nişan alamaz; yerine zıplar.
  for (const h of ['selam', 'yuru', 'kos', 'yumruk', v.silahlar.length ? 'nisan' : 'zipla', 'yuvarlan'] as const) hareket.append(dugme(t(`hareket.${h}`), () => olay.hareket(h)));
  p.append(profil, kimlik, hareket);
}
