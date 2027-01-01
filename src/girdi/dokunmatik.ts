import type { Eylem, Girdi } from './girdi';
import type { SilahAdi } from '../silah/silahlar';
import type { AyarDeposu } from '../cekirdek/ayarlar';
import { DONUS_OKU, dugmeResmi, type DugmeResmi } from '../arayuz/tusSeridi';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { sinirla } from '../cekirdek/matematik';
import { Rehber } from './rehber';

/** Gerçek görüntüsüyle, arkası saydam çizilen düğmeler ve altlarındaki yazı. */
const RESIMLI: Record<string, [DugmeResmi, MetinAnahtari]> = {
  gaz: ['gaz', 'dugme.gaz'], fren: ['fren', 'dugme.fren'], sol: ['sol', 'dugme.sol'], sag: ['sag', 'dugme.sag'], elFreni: ['elFreni', 'dugme.elFreni'], korna: ['korna', 'dugme.korna'], ates: ['ates', 'dugme.ates'], nisan: ['nisan', 'dugme.nisan'], doldur: ['doldur', 'dugme.doldur'], silah: ['silah-tabanca', 'dugme.silah'], in: ['kapi', 'dokunma.in'],
};
/** Yalnız yazıyla gösterilen düğmeler. */
const YAZILI: Record<string, MetinAnahtari> = { kos: 'dokunma.kos', zipla: 'dokunma.zipla', egil: 'dokunma.egil', it: 'dokunma.it', cek: 'foto.cek', fotoKapat: 'foto.kapat' };
/** Üst sıradaki küçük düğmelerin altındaki ad. */
const ADLI: Record<string, MetinAnahtari> = { menu: 'dokunma.menu', kamera: 'hud.kameraAd', harita: 'dokunma.harita', radyo: 'dugme.radyo', duzelt: 'dokunma.duzeltKisa' };
const OK = { in: '<svg viewBox="0 0 48 48"><path d="M10 38h22M24 30l9 8-9 8"/></svg>', bin: '<svg viewBox="0 0 48 48"><path d="M38 38H16M24 30l-9 8 9 8"/></svg>', ...DONUS_OKU } as Record<string, string>;
/** Yeşil düğmenin gösterebileceği işler. */
export type IsSimgesi = 'etkilesim' | 'konus' | 'yaris' | 'garaj' | 'foto' | 'halat' | 'giyim' | 'is' | 'silah';
const IKON: Record<string, string> = {
  foto: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  halat: '<path d="M9.5 14.5l5-5M8 11l-2.6 2.6a3.7 3.7 0 0 0 5.2 5.2L13 16.2M16 13l2.600-2.600a3.700 3.700 0 0 0-5.200-5.200L11 7.800"/>',
  giyim: '<path d="M9 4L3.500 7l2 4.500L8 10.500V20h8v-9.500l2.500 1 2-4.500L15 4a3 3 0 0 1-6 0z"/>',
  silah: '<path d="M3 7h17v4h-8l-1 3H8l-1.500 6H3l1.500-7H3zM12 11v2.500"/>',
  is: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2.500"/>',
  garaj: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.1L4 16.8 7.2 20l5.2-5.2a4 4 0 0 0 5.1-5.3L15 12l-3-3z"/>',
  kamera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  etkilesim: '<path d="M6 8h10v5a5 5 0 0 1-10 0zM16 9h2a2 2 0 0 1 0 5h-2M5 21h12M9 5V3M13 5V3"/>',
  radyo: '<rect x="3" y="8" width="18" height="12" rx="2"/><circle cx="8.5" cy="14" r="3"/><path d="M15 12h3M15 16h3M7 8l9-5"/>',
  harita: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  duzelt: '<path d="M5 12a7 7 0 1 1 2.2 5.1M5 19v-5h5"/>',
  konus: '<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>',
  yaris: '<path d="M6 21V4M6 5h12l-2.5 4L18 13H6"/>',
};

type Basili = keyof Girdi['dokunmaSurus'];
/** Parmak kaldırılmadan ötekine kaydırılabilen düğmeler. */
const ESI: Partial<Record<Basili, Basili>> = { sol: 'sag', sag: 'sol', gaz: 'fren', fren: 'gaz' };

/** Yeşil düğmenin o an yapacağı iş. */
export interface YesilIs { yazi: string; eylem: 'etkilesim' | 'bin'; simge?: IsSimgesi }

/** Düğmelerin büyüklüğü: ekrana göre, oyuncunun seçimiyle çarpılır ama birbirine girmeyecek kadar. */
export function dugmeOlcegi(en: number, boy: number, secim: number): number {
  // Ortada hız göstergesi, sağda üst sıra, solda küçük haritanın altındaki göstergeler açıkta kalır.
  const sigan = Math.min((en - 150) / 450, (boy - 78) / 232, (boy - 212) / 118);
  return Math.min(sinirla(Math.min(en / 780, boy / 360), 0.9, 1.4) * secim, Math.max(0.7, sigan));
}

/** Direksiyon düğmesine basmanın gücü: resmin ortası tam, iki düğmenin arasına yakını yarım döndürür. */
export const direksiyonGucu = (ortadan: number, yari: number): number => Math.min(1, 0.45 + 0.55 * Math.abs(ortadan) / Math.max(1, yari));

/** Telefon ve tablet için sanal joystick, bakış alanı ve düğmeler. */
export class Dokunmatik {
  private kok = document.createElement('div');
  private cubuk: HTMLElement;
  private topuz: HTMLElement;
  private isD: HTMLButtonElement;
  private isResim = document.createElement('i');
  private isYazi = document.createElement('span');
  private isler: YesilIs | null = null;
  private kosD: HTMLButtonElement;
  private egilD: HTMLButtonElement;
  private aracta = false;
  private itD: HTMLButtonElement;
  private atesD: HTMLButtonElement;
  private nisanD: HTMLButtonElement;
  private silahD: HTMLButtonElement;
  private silahResmi: string | null = null;
  private silahSon = '';
  private basilar = new Map<Basili, HTMLButtonElement>();
  private birakici: (() => void)[] = [];
  /** Çubuk halkanın epey dışına itilince de koşulur. */
  private itildi = false;
  private hareketId = -1;
  private bakisId = -1;
  private son = { x: 0, y: 0 };
  private merkez = { x: 0, y: 0 };
  private olcek = 1;
  private rehber: Rehber;

  constructor(private girdi: Girdi, ust: HTMLElement, private ayar: AyarDeposu) {
    this.kok.className = 'dokunma';
    this.kok.hidden = true;
    this.kok.innerHTML = '<div class="cubuk"><i></i></div>';
    this.cubuk = this.kok.querySelector('.cubuk')!;
    this.topuz = this.cubuk.querySelector('i')!;
    for (const ad of ['menu', 'kamera', 'harita', 'duzelt', 'radyo'] as const) this.dugme(ad, ad);
    // Küçük haritaya dokununca büyüğü açılır.
    this.dugme('kucukHarita', 'harita');
    this.dugme('zipla', 'zipla');
    this.egilD = this.dugme('egil', 'egil');
    this.kosD = this.dugme('kos', null);
    this.dugme('in', 'bin');
    this.itD = this.dugme('it', 'it');
    this.itD.classList.add('gizli');
    this.atesD = this.atesDugmesi();
    this.nisanD = this.dugmeKur('nisan');
    this.nisanD.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.titret(12); this.girdi.dokunma.nisan = !this.girdi.dokunma.nisan; });
    this.dugme('doldur', 'doldur');
    this.silahD = this.dugme('silah', 'silah');
    this.dugme('cek', 'etkilesim');
    this.dugme('fotoKapat', 'bin');
    for (const ad of ['gaz', 'fren', 'sol', 'sag', 'elFreni', 'korna'] as const) this.basiliDugme(ad);
    this.isD = this.isDugmesi();
    this.rehber = new Rehber(ayar.deger.rehber, (rehber) => ayar.degistir({ rehber }));
    this.kok.append(this.rehber.kok);
    ust.append(this.kok);
    this.kok.addEventListener('pointerdown', (e) => this.bas(e));
    this.kok.addEventListener('pointermove', (e) => this.kaydir(e));
    for (const olay of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.kok.addEventListener(olay, (e) => this.kaldir(e.pointerId));
    addEventListener('touchstart', () => (girdi.tur = 'dokunma'), { passive: true });
    addEventListener('resize', () => this.boyutla());
    ayar.dinle((a) => { this.boyutla(); this.rehber.yenile(a.rehber); });
  }

  /** Kısa titreşim; telefon desteklemiyorsa ya da kapatıldıysa bir şey olmaz. */
  titret(ms: number): void {
    if (this.ayar.deger.titresim && this.girdi.tur === 'dokunma') navigator.vibrate?.(ms);
  }

  private boyutla(): void {
    this.olcek = dugmeOlcegi(innerWidth, innerHeight, this.ayar.deger.dugmeBoyu);
    this.kok.style.setProperty('--dd', this.olcek.toFixed(3));
    this.dinlenme();
  }

  private dugmeKur(ad: string): HTMLButtonElement {
    const d = document.createElement('button');
    d.className = `dd dd-${ad}`;
    d.type = 'button';
    const r = RESIMLI[ad], yazi = r?.[1] ?? YAZILI[ad] ?? ADLI[ad];
    d.setAttribute('aria-label', t(ad === 'kucukHarita' ? 'tus.harita' : ad === 'duzelt' ? 'dokunma.duzelt' : yazi));
    if (r) {
      d.classList.add('resimli');
      d.append(dugmeResmi(r[0]));
      if (OK[ad]) d.insertAdjacentHTML('beforeend', OK[ad]);
    } else if (YAZILI[ad]) { d.classList.add('yazili'); d.textContent = t(yazi); }
    else if (ADLI[ad]) { d.classList.add('adli'); d.innerHTML = `<svg viewBox="0 0 24 24">${IKON[ad]}</svg>`; }
    if (r || ADLI[ad]) { const y = document.createElement('span'); y.textContent = t(yazi); d.append(y); }
    this.kok.append(d);
    return d;
  }

  private dugme(ad: string, eylem: Eylem | null): HTMLButtonElement {
    const d = this.dugmeKur(ad);
    d.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.titret(12);
      if (eylem) this.girdi.eylemEkle(eylem);
      else { d.classList.toggle('acik'); this.kosYaz(); }
    });
    return d;
  }

  /** Klavyedeki E ve F'nin yerini tutan büyük düğme: üstünde ne yazıyorsa onu yapar. */
  private isDugmesi(): HTMLButtonElement {
    const d = document.createElement('button');
    d.className = 'dd dd-is gizli';
    d.type = 'button';
    d.append(this.isResim, this.isYazi);
    d.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (!this.isler) return;
      this.titret(22);
      this.rehber.yapildi('is', 1);
      this.girdi.eylemEkle(this.isler.eylem);
    });
    this.kok.append(d);
    return d;
  }

  /** Basılı tutunca ateş eder; parmak kaldırılmadan kaydırılınca kamera da döner. */
  private atesDugmesi(): HTMLButtonElement {
    const d = this.dugmeKur('ates');
    let son = { x: 0, y: 0 };
    const yaz = (b: boolean) => { this.girdi.dokunma.ates = b; d.classList.toggle('acik', b); };
    d.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      son = { x: e.clientX, y: e.clientY };
      yaz(true);
      try { d.setPointerCapture(e.pointerId); } catch { /* parmak bu arada kalkmış olabilir */ }
    });
    d.addEventListener('pointermove', (e) => {
      if (!d.hasPointerCapture(e.pointerId)) return;
      e.stopPropagation();
      this.girdi.bakisEkle((e.clientX - son.x) * 2.4, (e.clientY - son.y) * 2.1);
      son = { x: e.clientX, y: e.clientY };
    });
    for (const o of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) d.addEventListener(o, () => yaz(false));
    this.birakici.push(() => yaz(false));
    return d;
  }

  /** Silah düğmeleri: elde silah varken ateş, nişan ve şarjör; silah düğmesi eldekini ve mermisini gösterir. */
  silahGoster(d: { sahip: boolean; elde: SilahAdi | null; sarjor: number; yedek: number; nisan: boolean }): void {
    const no = `${d.sahip}${d.elde}${d.sarjor}/${d.yedek}${d.nisan}`;
    if (no === this.silahSon) return;
    this.silahSon = no;
    const acik = !!d.elde;
    if (!acik) this.girdi.dokunma.nisan = false;
    this.kok.classList.toggle('silahli', acik);
    this.silahD.classList.toggle('gizli', !d.sahip);
    this.silahD.classList.toggle('acik', acik);
    this.nisanD.classList.toggle('acik', d.nisan);
    this.atesD.classList.toggle('bos', acik && !d.sarjor);
    const resim = d.elde ?? 'tabanca';
    if (resim !== this.silahResmi) { this.silahResmi = resim; this.silahD.querySelector('img')!.replaceWith(dugmeResmi(`silah-${resim}`)); }
    this.silahD.querySelector('span')!.textContent = acik ? `${d.sarjor}/${d.yedek}` : t('dugme.silah');
  }

  private kosYaz(): void {
    this.girdi.dokunma.kos = this.itildi || this.kosD.classList.contains('acik');
    this.cubuk.classList.toggle('kosuyor', this.girdi.dokunma.kos);
  }

  /** Çubuk, dokunulmadığında da yeri belli olsun diye sol altta silik durur. */
  private dinlenme(): void { if (this.hareketId < 0) this.cubuk.style.transform = `translate(${Math.max(96, innerWidth * 0.13)}px, ${innerHeight - 100}px)`; }

  /** Parmak üstündeyken etkin kalan sürüş düğmesi. Parmak kaldırılmadan eşine kaydırılabilir. */
  private basiliDugme(ad: Basili): void {
    const d = this.dugmeKur(ad), es = ESI[ad];
    let simdi: Basili = ad, orta = 0, yari = 1;
    this.basilar.set(ad, d);
    const ayarla = (b: Basili, guc: number) => {
      const S = this.girdi.dokunmaSurus;
      if (b === 'sol' || b === 'sag') S[b] = guc; else S[b] = guc > 0;
      this.basilar.get(b)!.classList.toggle('acik', guc > 0);
    };
    const yaz = (x: number) => ayarla(simdi, simdi === 'sol' || simdi === 'sag' ? direksiyonGucu(x - orta, yari) : 1);
    const birak = () => { ayarla(simdi, 0); simdi = ad; };
    d.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (es) {
        const a = d.getBoundingClientRect(), b = this.basilar.get(es)!.getBoundingClientRect(), xa = a.left + a.width / 2, xb = b.left + b.width / 2;
        orta = (xa + xb) / 2;
        yari = Math.abs(xa - xb) / 2;
      }
      this.titret(12);
      yaz(e.clientX);
      try { d.setPointerCapture(e.pointerId); } catch { /* parmak bu arada kalkmış olabilir */ }
    });
    d.addEventListener('pointermove', (e) => {
      if (!es || !d.hasPointerCapture(e.pointerId)) return;
      e.stopPropagation();
      // Sınırda titreyip durmasın diye karşıya geçmek için biraz fazladan kaydırmak gerekir.
      const u = e.clientX - orta, solda = simdi === 'sol' || simdi === 'fren';
      if (solda ? u > 8 : u < -8) { const onceki = simdi; ayarla(onceki, 0); simdi = onceki === ad ? es : ad; this.titret(8); }
      yaz(e.clientX);
    });
    for (const o of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) d.addEventListener(o, birak);
    this.birakici.push(birak);
  }

  /** Yaya ve sürüş düğmeleri arasında geçiş. */
  aracModu(aracta: boolean): void {
    if (this.aracta === aracta) return;
    this.aracta = aracta;
    this.kok.classList.toggle('aracta', aracta);
    this.birak();
  }

  /** Fotoğraf makinesi açıkken yalnız çubuk (yakınlaştırma), Çek ve Kapat kalır. */
  fotoModu(acik: boolean): void {
    if (this.kok.classList.contains('fotoda') === acik) return;
    this.kok.classList.toggle('fotoda', acik);
    this.birak();
  }

  /** Eğilmişken aynı düğme "Kalk" olur ve yanar. */
  egikGoster(egik: boolean): void {
    if (this.egilD.classList.contains('acik') === egik) return;
    this.egilD.classList.toggle('acik', egik);
    this.egilD.textContent = t(egik ? 'dokunma.kalk' : 'dokunma.egil');
    this.egilD.setAttribute('aria-label', this.egilD.textContent);
  }

  itGoster(acik: boolean): void {
    this.itD.classList.toggle('gizli', !acik);
  }

  private birak(): void {
    this.kaldir(this.hareketId);
    this.kaldir(this.bakisId);
    this.birakici.forEach((b) => b());
    this.girdi.dokunma.nisan = false;
    this.kosD.classList.remove('acik');
    this.itildi = false;
    this.kosYaz();
  }

  goster(acik: boolean): void {
    if (this.kok.hidden === !acik) return;
    this.kok.hidden = !acik;
    if (!acik) this.birak();
  }

  /** Oyun karesi: yapılanları sayar, sıradaki ipucunu gösterir. */
  kare(dt: number): void {
    if (this.kok.hidden) return;
    const D = this.girdi.dokunma;
    if (Math.hypot(D.x, D.y) > 0.5) this.rehber.yapildi('yuru', dt / 0.9);
    if (this.girdi.dokunmaSurus.gaz) this.rehber.yapildi('gaz', dt / 0.9);
    this.rehber.guncelle(this.aracta, !!this.isler);
  }

  /** Yeşil düğme yapılacak işi resmi ve yazısıyla gösterir; null: gizli. */
  isGoster(is: YesilIs | null): void {
    const once = this.isler;
    this.isler = is;
    if (once?.yazi === is?.yazi && once?.eylem === is?.eylem) return;
    this.isD.classList.toggle('gizli', !is);
    if (!is) return;
    this.isD.setAttribute('aria-label', is.yazi);
    this.isYazi.textContent = is.yazi;
    if (is.simge) this.isResim.innerHTML = `<svg viewBox="0 0 24 24">${IKON[is.simge]}</svg>`;
    else { this.isResim.replaceChildren(dugmeResmi('kapi')); this.isResim.insertAdjacentHTML('beforeend', OK[this.aracta ? 'in' : 'bin']); }
    if (!once) this.titret(8);
  }

  private bas(e: PointerEvent): void {
    e.preventDefault();
    if (!this.aracta && e.clientX < innerWidth * 0.42 && this.hareketId < 0) {
      this.hareketId = e.pointerId;
      this.merkez = { x: e.clientX, y: e.clientY };
      this.cubuk.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.cubuk.classList.add('acik');
    } else if (this.bakisId < 0) {
      this.bakisId = e.pointerId;
      this.son = { x: e.clientX, y: e.clientY };
    } else return;
    try { this.kok.setPointerCapture(e.pointerId); } catch { /* parmak bu arada kalkmış olabilir */ }
  }

  private kaydir(e: PointerEvent): void {
    if (e.pointerId === this.hareketId) {
      const R = 56, dx = e.clientX - this.merkez.x, dy = e.clientY - this.merkez.y, l = Math.hypot(dx, dy), k = Math.min(1, R / Math.max(l, 1e-3));
      const x = (dx * k) / R, y = (dy * k) / R, siddet = Math.hypot(x, y) < 0.14 ? 0 : 1;
      this.girdi.dokunma.x = x * siddet;
      this.girdi.dokunma.y = -y * siddet;
      this.topuz.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      this.itildi = l > R * 1.7;
      this.kosYaz();
    } else if (e.pointerId === this.bakisId) {
      const dx = e.clientX - this.son.x, dy = e.clientY - this.son.y;
      this.girdi.bakisEkle(dx * 2.4, dy * 2.1);
      this.rehber.yapildi('bak', Math.hypot(dx, dy) / 130);
      this.son = { x: e.clientX, y: e.clientY };
    }
  }

  private kaldir(id: number): void {
    if (id < 0) return;
    if (id === this.hareketId) {
      this.hareketId = -1;
      this.girdi.dokunma.x = this.girdi.dokunma.y = 0;
      this.cubuk.classList.remove('acik');
      this.topuz.style.transform = '';
      this.itildi = false;
      this.kosYaz();
      this.dinlenme();
    }
    if (id === this.bakisId) this.bakisId = -1;
  }
}
