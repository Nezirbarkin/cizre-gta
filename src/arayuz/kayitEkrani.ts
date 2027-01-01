import { dugme, el, paraYaz } from './dom';
import { t } from '../cekirdek/metin';
import { bolgeBul } from '../dunya/harita';
import { disaAktar, iceAktar, YUVA_SAYISI, type Kayit, type KayitDeposu } from '../kayit/kayit';

const oynama = (sn: number): string => (sn < 3600 ? t('kayit.dakika', { d: Math.max(1, Math.round(sn / 60)) }) : t('kayit.saat', { s: Math.floor(sn / 3600), d: Math.round((sn % 3600) / 60) }));
/** Kaydın tek satırlık özeti: yer, para, oynama süresi. */
export const ozet = (k: Kayit, parali = true): string => [t(`bolge.${bolgeBul(k.oyuncu.x, k.oyuncu.z)}`), ...(parali ? [paraYaz(k.para)] : []), oynama(k.sure)].join(' · ');
const tarih = (k: Kayit): string => (k.tarih ? new Date(k.tarih).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '');

/** Geri alınamaz işlerde düğme ilk basışta soruya dönüşür, ikinci basışta işi yapar. */
export function onayli(yazi: string, soru: string, is: () => void, sinif = ''): HTMLButtonElement {
  let z = 0;
  const d = dugme(yazi, () => {
    if (z) { clearTimeout(z); z = 0; is(); return; }
    d.textContent = soru;
    d.classList.add('sor');
    z = window.setTimeout(() => { z = 0; d.textContent = yazi; d.classList.remove('sor'); }, 5000);
  }, sinif);
  return d;
}

/** Kayıt yuvaları: aç, dosyaya aktar, dosyadan al, sil. */
export function kayitlarEkrani(p: HTMLElement, depo: KayitDeposu, ac: (i: number) => void): void {
  const ileti = el('p', 'ileti'), liste = el('div', 'yuvalar'), bildir = (y: string) => { ileti.textContent = y; };
  ileti.setAttribute('role', 'status');
  const ciz = () => liste.replaceChildren(...Array.from({ length: YUVA_SAYISI }, (_, i) => {
    const y = depo.yuvalar[i], k = el('section', 'yuva'), b = el('div', 'yuva-d');
    k.append(el('h3', '', t('kayit.yuva', { no: i + 1 })), el('p', '', y.durum === 'dolu' ? ozet(y.kayit) : t(y.durum === 'bos' ? 'kayit.bos' : 'kayit.bozuk')));
    if (y.durum === 'dolu') {
      k.append(el('p', 'tarih', tarih(y.kayit)));
      b.append(dugme(t('kayit.ac'), () => ac(i), 'dolu-d'), dugme(t('kayit.disa'), () => { indir(`tas-ve-toz-kayit-${i + 1}.json`, disaAktar(y.kayit)); bildir(t('kayit.disaOldu')); }));
    }
    const al = () => dosyaSec(async (yazi) => {
      const yeni = iceAktar(yazi);
      if (!yeni) return bildir(t('kayit.gecersiz'));
      const tamam = await depo.kaydet(i, yeni);
      ciz();
      bildir(t(tamam ? 'kayit.iceOldu' : 'kayit.yazilmadi', { no: i + 1 }));
    });
    b.append(y.durum === 'bos' ? dugme(t('kayit.ice'), al) : onayli(t('kayit.ice'), t('kayit.uzerine'), al));
    if (y.durum !== 'bos') b.append(onayli(t('kayit.sil'), t('kayit.silSor'), async () => { await depo.sil(i); ciz(); bildir(t('kayit.silindi', { no: i + 1 })); }));
    k.append(b);
    return k;
  }));
  ciz();
  p.append(liste, ileti);
}

function indir(ad: string, yazi: string): void {
  const a = el('a'), u = URL.createObjectURL(new Blob([yazi], { type: 'application/json' }));
  a.href = u;
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}

function dosyaSec(oku: (yazi: string) => void): void {
  const g = el('input');
  g.type = 'file';
  g.accept = '.json,application/json';
  g.addEventListener('change', async () => {
    const d = g.files?.[0];
    // Kayıt dosyası birkaç kilobayttır; büyük dosya okunmaz.
    if (d) oku(d.size < 1e6 ? await d.text().catch(() => '') : '');
  });
  g.click();
}
