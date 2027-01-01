import { el, paraYaz, sureYaz, yolYaz } from './dom';
import { t } from '../cekirdek/metin';

const yazdir = (e: HTMLElement, y: string) => { if (e.textContent !== y) e.textContent = y; };

/** Görev adı, hedef yazısı, uzaklık ve süre. */
export class HedefPanosu {
  readonly kok = el('div', 'hedef');
  private ad = el('strong');
  private yazi = el('span');
  private uzak = el('em');
  private sure = el('b');
  private bilgi = el('small');

  constructor() {
    this.kok.hidden = true;
    this.kok.append(this.ad, this.yazi, this.uzak, this.sure, this.bilgi);
  }

  guncelle(d: { ad: string; yazi: string; uzak: number | null; kalan: number | null; /** Adımın durumu: yük, yolcu, uzaklık… */ bilgi?: string | null; kotu?: boolean } | null): void {
    this.kok.hidden = !d;
    if (!d) return;
    yazdir(this.ad, d.ad);
    yazdir(this.yazi, d.yazi);
    yazdir(this.uzak, d.uzak === null ? '' : yolYaz(d.uzak));
    this.sure.hidden = d.kalan === null;
    yazdir(this.bilgi, d.bilgi ?? '');
    this.bilgi.classList.toggle('kotu', !!d.kotu);
    if (d.kalan !== null) { yazdir(this.sure, sureYaz(Math.ceil(d.kalan), 0)); this.sure.classList.toggle('az', d.kalan < 20); }
  }
}

export interface YarisBilgisi {
  /** Levhadaki büyük yazı (sıra, süre ya da puan) ve çevresindeki üç küçük yazı. */
  buyuk: string; ust: string; orta: string; alt: string;
  liste: { ad: string; renk: string; ben: boolean }[]; uyari: string | null; sayim: number | null;
  /** Süren kaymanın puanı ve çarpanı */
  zincir: { puan: number; carpan: number } | null;
}

/** Yarış sırasında sıra, tur, süre ve yarışmacı listesi; ortada geri sayım ve drift puanı. */
export class YarisPanosu {
  readonly kok = el('div', 'yaris');
  readonly sayim = el('div', 'sayim');
  private sira = el('strong');
  private tur = el('span');
  private sure = el('b');
  private enIyi = el('small');
  private liste = el('ol');
  private uyari = el('div', 'uyari');
  private zincir = el('div', 'zincir');
  private sonListe = '';
  private sonSayim = '';

  constructor() {
    this.kok.hidden = true;
    this.kok.append(this.sira, this.tur, this.sure, this.enIyi, this.liste);
    this.sayim.append(this.uyari, this.zincir);
  }

  guncelle(d: YarisBilgisi | null): void {
    this.kok.hidden = !d;
    this.uyari.classList.toggle('acik', !!d?.uyari);
    this.zincir.classList.toggle('acik', !!d?.zincir);
    if (!d) { this.sayimYaz(''); return; }
    yazdir(this.sira, d.buyuk);
    yazdir(this.tur, d.ust);
    yazdir(this.sure, d.orta);
    yazdir(this.enIyi, d.alt);
    if (d.zincir) yazdir(this.zincir, t('yaris.zincir', { puan: d.zincir.puan.toLocaleString('tr-TR'), carpan: d.zincir.carpan.toFixed(1).replace('.', ',') }));
    if (d.uyari) yazdir(this.uyari, d.uyari);
    const a = d.liste.map((l) => l.ad).join();
    if (a !== this.sonListe) {
      this.sonListe = a;
      this.liste.hidden = !a;
      this.liste.replaceChildren(...d.liste.map((l) => { const e = el('li', l.ben ? 'ben' : ''), n = el('i'); n.style.background = l.renk; e.append(n, el('span', '', l.ad)); return e; }));
    }
    this.sayimYaz(d.sayim === null ? '' : d.sayim > 3 ? '' : d.sayim > 0 ? String(Math.ceil(d.sayim)) : t('yaris.basla'));
  }

  private sayimYaz(y: string): void {
    if (y === this.sonSayim) return;
    this.sonSayim = y;
    this.sayim.querySelector('strong')?.remove();
    if (y) this.sayim.append(el('strong', '', y));
  }
}

export interface AranmaBilgisi { kademe: number; arama: boolean; kalan: number; /** 1'den 0'a: izi kaybettirmeye kalan */ oran: number; yakalanma: number; /** Daha yıldız yokken biriken hatalar, 0–1 */ uyari?: number }

/** Üst ortada beş taş yıldız: aranma kademesi. Yıldız gelmeden önce hatalar çubukta birikir. Güvenlik izini kaybedince yıldızlar söner ve kalan süre görünür. */
export class AranmaGostergesi {
  readonly kok = el('div', 'aranma');
  private yildizlar: SVGElement[] = [];
  private yazi = el('span');
  private cubuk = el('i');
  private son = '';

  constructor() {
    const s = el('div', 'yildizlar'), b = el('b'), n = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 8.4 : 11; return `${(12 + Math.cos(a) * r).toFixed(2)},${(12 + Math.sin(a) * r).toFixed(2)}`; }).join(' ');
    s.innerHTML = `<svg viewBox="0 0 24 24"><polygon points="${n}"/></svg>`.repeat(5);
    this.yildizlar = [...s.querySelectorAll('svg')];
    b.append(this.cubuk);
    this.kok.append(s, b, this.yazi);
    this.kok.setAttribute('role', 'status');
    this.kok.hidden = true;
  }

  guncelle(d: AranmaBilgisi | null): void {
    this.kok.hidden = !d;
    if (!d) return;
    const tut = d.yakalanma > 0.04, uyari = d.uyari !== undefined, a = `${d.kademe}${d.arama}${tut}${uyari}`;
    this.cubuk.style.transform = `scaleX(${(uyari ? d.uyari! : tut ? d.yakalanma : d.arama ? 1 - d.oran : 0).toFixed(3)})`;
    yazdir(this.yazi, uyari ? t('aranma.uyari') : tut ? t('aranma.tutuluyor') : d.arama ? t('aranma.arama', { sn: Math.ceil(d.kalan) }) : t('aranma.takip'));
    if (a === this.son) return;
    this.son = a;
    this.kok.className = `aranma${uyari ? ' dikkat' : tut ? ' tut' : d.arama ? ' arama' : ''}`;
    this.kok.setAttribute('aria-label', uyari ? t('aranma.uyari') : t('aranma.kademe', { no: d.kademe }));
    this.yildizlar.forEach((y, i) => y.classList.toggle('dolu', i < d.kademe));
  }
}

/** Alttaki konuşma şeridi. Tıklayınca ya da dokununca ilerler. */
export class KonusmaPanosu {
  readonly kok = el('button', 'konusma');
  private ad = el('strong');
  private yazi = el('span');
  /** Söz Türkçe değilse anlamı. */
  private alt = el('em');
  private devam = el('small');
  private basildi = false;

  constructor(ilerle: () => void) {
    this.kok.type = 'button';
    this.kok.hidden = true;
    this.kok.setAttribute('aria-live', 'polite');
    this.kok.append(this.ad, this.yazi, this.devam, this.alt);
    // Konuşmayı başlatan dokunuşun ucu ilk sözü atlatmasın: parmak da bu levha açıkken basmış olmalı.
    this.kok.addEventListener('pointerdown', () => { this.basildi = true; });
    this.kok.addEventListener('click', (e) => { if (e.detail && !this.basildi) return; this.basildi = false; ilerle(); });
  }

  goster(d: { ad: string; yazi: string; alt: string; tus: string } | null): void {
    if (d && this.kok.hidden) this.basildi = false;
    this.kok.hidden = !d;
    if (!d) return;
    yazdir(this.ad, d.ad);
    yazdir(this.yazi, d.yazi);
    yazdir(this.alt, d.alt);
    this.alt.hidden = !d.alt;
    yazdir(this.devam, d.tus ? t('konusma.devam', { tus: d.tus }) : t('konusma.dokun'));
  }
}

/** Para göstergesi; artınca kısa süre kazanç da görünür. */
export class ParaGostergesi {
  readonly kok = el('div', 'para');
  private miktar = el('strong');
  private artis = el('span');
  private son = -1;
  private z = 0;

  constructor() {
    this.kok.append(this.miktar, this.artis);
  }

  guncelle(para: number): void {
    if (para === this.son) return;
    if (this.son >= 0 && para > this.son) {
      this.artis.textContent = `+${paraYaz(para - this.son)}`;
      this.artis.classList.add('acik');
      clearTimeout(this.z);
      this.z = window.setTimeout(() => this.artis.classList.remove('acik'), 4200);
    }
    this.son = para;
    this.miktar.textContent = paraYaz(para);
  }

  /** Yeni oyun ya da kayıt açılınca kazanç yazısı çıkmasın. */
  sifirla(): void {
    this.son = -1;
    this.artis.classList.remove('acik');
  }
}
