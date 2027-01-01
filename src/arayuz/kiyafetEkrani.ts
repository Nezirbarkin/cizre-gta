import type { KarakterAdi } from '../cekirdek/ayarlar';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { giysiFiyati, GIYSI_TURLERI, kutuRengi, oyuncuAdi, OYUNCU_FIYATI, OYUNCULAR, PARCALAR, sahipMi, type Giysi, type GiysiTuru, type Parca } from '../garaj/kiyafet';
import { dugme, el, paraYaz } from './dom';

export interface KiyafetBilgisi {
  karakter: KarakterAdi; para: number; giysi: Giysi; gardirop: ReadonlySet<string>;
  /** Parayı ödemeden üstünde gösterir. */
  dene: (g: Giysi, k: KarakterAdi) => void;
  /** Eksik parçaları satın alıp giyer. */
  giy: (g: Giysi, k: KarakterAdi) => void;
}
type Bolum = GiysiTuru | 'oyuncu';
const BOLUMLER: readonly Bolum[] = ['oyuncu', ...GIYSI_TURLERI];

/** Parçanın küçük çizimi: R parçanın, C camın ya da kadranın rengidir. */
const CIZIM: Record<string, string> = {
  kasket: '<path fill="R" d="M6 19q2-11 15-11 12 0 14 10l7 3q-2 3-8 2L8 23q-3-1-2-4z"/>',
  hasir: '<path fill="R" d="M14 20q0-12 10-12t10 12z"/><path fill="R" d="M3 21q21-5 42 0-5 6-21 6T3 21z"/><path fill="#5a2a22" d="M14 17q10 3 20 0v3q-10 3-20 0z"/>',
  bere: '<path fill="R" d="M10 20Q10 5 24 5t14 15z"/><rect fill="R" stroke="#0006" x="8" y="19" width="32" height="7" rx="3"/><path stroke="#0005" fill="none" d="M17 18q0-8 3-12M24 18V6M31 18q0-8-3-12"/>',
  spor: '<path fill="R" d="M7 21Q8 7 21 7q13 0 14 14z"/><path fill="R" stroke="#0006" d="M22 20q14-3 23 3-3 3-10 2-6-2-13-1z"/>',
  kose: '<path fill="C" stroke="R" stroke-width="2.4" d="M5 11h16l-2 9q-5 3-11 0zM27 11h16l-3 9q-6 3-11 0z"/><path stroke="R" stroke-width="2.4" fill="none" d="M21 13q3-2 6 0"/>',
  damla: '<path fill="C" stroke="R" stroke-width="1.6" d="M5 9h16q1 15-8 15T5 9zM27 9h16q1 15-8 15T27 9z"/><path stroke="R" stroke-width="1.6" fill="none" d="M20 9h8M21 13q3-2 6 0"/>',
  yuvarlak: '<circle fill="C" stroke="R" stroke-width="1.8" cx="13" cy="16" r="8"/><circle fill="C" stroke="R" stroke-width="1.8" cx="35" cy="16" r="8"/><path stroke="R" stroke-width="1.8" fill="none" d="M21 14q3-2 6 0"/>',
  serit: '<path fill="C" stroke="R" stroke-width="2" d="M4 10q20-4 40 0 0 11-10 11-6 0-10-5-4 5-10 5Q4 21 4 10z"/>',
  dijital: '<path fill="R" d="M18 0h12v32H18z"/><rect fill="R" stroke="#fff6" x="14" y="7" width="20" height="18" rx="3"/><rect fill="C" x="17" y="11" width="14" height="9"/>',
  kayis: '<path fill="R" d="M18 0h12v32H18z"/><circle fill="C" stroke="#c9a24a" stroke-width="2.4" cx="24" cy="16" r="9"/><path stroke="#3a2c14" stroke-width="1.5" fill="none" d="M24 11v5l4 2"/>',
  halka: '<path fill="R" stroke="#0005" d="M18 0h12v32H18zM18 4h12M18 28h12"/><circle fill="C" stroke="R" stroke-width="3" cx="24" cy="16" r="9"/><path stroke="#f0ece0" stroke-width="1.5" fill="none" d="M24 11v5l4 2"/>',
};
/** Parçanın kutusu: rengi, deseni ya da çizimi. */
export function giysiKutusu(tur: GiysiTuru, x: Parca, k: KarakterAdi): HTMLElement {
  const i = el('i'), renk = kutuRengi(tur, x, k);
  if (x.bicim) { i.className = 'cizim'; i.innerHTML = `<svg viewBox="0 0 48 32" aria-hidden="true">${CIZIM[x.bicim].replaceAll('"R"', `"${renk}"`).replaceAll('"C"', `"${x.renk2 || '#dfeaf03a'}"`)}</svg>`; }
  else if (!renk) i.className = 'bos';
  else i.style.background = x.desen === 'kare' ? `repeating-linear-gradient(0deg, ${x.renk2}99 0 5px, #0000 5px 11px), repeating-linear-gradient(90deg, ${x.renk2}99 0 5px, #0000 5px 11px), ${renk}` : x.desen ? `repeating-linear-gradient(90deg, ${x.renk2} 0 3px, ${renk} 3px 9px)` : x.parlak ? `linear-gradient(115deg, ${renk} 30%, #ffffff59 46%, ${renk} 60%)` : renk;
  return i;
}

/** Giyim dükkânı: üstte bölümler, altta parçalar; dokununca karakterin üstünde görünür, para satın alınca gider. */
export function kiyafetEkrani(p: HTMLElement, al: () => KiyafetBilgisi, cik: () => void, bak: (v: 'tam' | 'bas' | 'kol') => void): void {
  const secim: Giysi = { ...al().giysi };
  let kim = al().karakter, bolum: Bolum = 'ust', ileti = '';
  const kur = (odak?: string) => {
    const b = al(), yeniKim = OYUNCU_FIYATI > 0 && kim !== b.karakter && !b.gardirop.has(oyuncuAdi(kim)), fiyat = giysiFiyati(b.gardirop, secim) + (yeniKim ? OYUNCU_FIYATI : 0), ustunde = kim === b.karakter && GIYSI_TURLERI.every((tur) => b.giysi[tur] === secim[tur]);
    const ust = el('div', 'g-ust'), sekme = el('div', 'k-sekme'), s = el('div', 'k-sira'), bas = el('div', 'k-ad');
    ust.append(el('h2', '', t('kiyafet.baslik')), el('strong', '', paraYaz(b.para)));
    sekme.setAttribute('role', 'group');
    for (const a of BOLUMLER) {
      // Denenip henüz alınmayan bölüm noktayla gösterilir.
      const d = dugme(t(`kiyafet.${a}`), () => { bolum = a; ileti = ''; bak(a === 'bas' || a === 'goz' || a === 'sac' ? 'bas' : a === 'kol' ? 'kol' : 'tam'); kur(`s:${a}`); }, [a === bolum ? 'secili' : '', (a === 'oyuncu' ? yeniKim : !sahipMi(b.gardirop, a, secim[a])) ? 'yeni' : ''].join(' ').trim());
      d.dataset.k = `s:${a}`;
      d.setAttribute('aria-pressed', String(a === bolum));
      sekme.append(d);
    }
    const ekle = (k: string, ad: string, fiyati: number, sahip: boolean, ustu: boolean, secili: boolean, i: HTMLElement, sec: () => void) => {
      const d = dugme('', () => { sec(); ileti = ''; al().dene({ ...secim }, kim); kur(k); }, secili ? 'secili' : '');
      d.dataset.k = k;
      d.setAttribute('aria-pressed', String(secili));
      d.setAttribute('aria-label', `${ad}${sahip ? '' : `, ${paraYaz(fiyati)}`}`);
      d.append(i, el('small', '', sahip ? (ustu ? '✓' : t('kiyafet.senin')) : paraYaz(fiyati)));
      s.append(d);
    };
    s.setAttribute('role', 'group');
    s.setAttribute('aria-label', t(`kiyafet.${bolum}`));
    if (bolum === 'oyuncu') {
      s.classList.add('k-oyuncu');
      bas.append(el('strong', '', t(`kiyafet.oyuncu.${kim}`)));
      for (const k of OYUNCULAR) ekle(`oyuncu:${k}`, t(`kiyafet.oyuncu.${k}`), OYUNCU_FIYATI, !OYUNCU_FIYATI || k === b.karakter || b.gardirop.has(oyuncuAdi(k)), k === b.karakter, k === kim, el('b', '', t(`kiyafet.oyuncu.${k}`)), () => { kim = k; });
    } else {
      const tur = bolum, adY = (no: string) => t(`kiyafet.${tur}.${no}` as MetinAnahtari);
      bas.append(el('strong', '', adY(secim[tur])));
      for (const x of PARCALAR[tur]) ekle(`${tur}:${x.no}`, adY(x.no), x.fiyat, sahipMi(b.gardirop, tur, x.no), b.giysi[tur] === x.no, secim[tur] === x.no, giysiKutusu(tur, x, kim), () => { secim[tur] = x.no; });
    }
    const tamam = dugme(ustunde ? t('kiyafet.giyildi') : fiyat ? t('kiyafet.al', { para: paraYaz(fiyat) }) : t('kiyafet.giy'), () => { al().giy({ ...secim }, kim); ileti = t('kiyafet.oldu'); kur('cik'); }, 'ana-d');
    tamam.disabled = ustunde || fiyat > b.para;
    const c = dugme(t('kiyafet.cik'), cik), i = el('p', 'ileti', fiyat > b.para ? t('kiyafet.yok') : ileti);
    c.dataset.k = 'cik';
    i.setAttribute('role', 'status');
    // Satın alma düğmesi panel kaydırılsa da hep görünür.
    const taban = el('div', 'k-alt');
    taban.append(i, tamam, c);
    const kayma = p.querySelector('.k-sekme')?.scrollLeft ?? 0;
    p.replaceChildren(ust, sekme, bas, s, el('p', 'not', t('kiyafet.not')), taban);
    sekme.scrollLeft = kayma;
    if (odak) p.querySelector<HTMLElement>(`[data-k="${odak}"]`)?.focus({ preventScroll: true });
  };
  kur();
}
