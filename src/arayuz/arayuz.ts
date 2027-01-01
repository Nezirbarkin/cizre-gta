import './stil.css';
import './acilis.css';
import emek from '../veri/emek.json';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { HAZIR_ISIM, isimTemizle, KARAKTERLER, YER_ADLARI, type AyarDeposu, type GorevTuru, type KarakterAdi } from '../cekirdek/ayarlar';
import { renkDuzeniSec } from '../cekirdek/renkler';
import { HAVALAR, type HavaAdi } from '../cevre/hava';
import { saatYaz } from '../cevre/zaman';
import { ayarEkrani, kontrolEkrani, tuslarEkrani } from './ayarEkrani';
import { TamEkran } from './tamEkran';
import { TusSeridi } from './tusSeridi';
import { HizGostergesi } from './hizGostergesi';
import { SaatGostergesi } from './saatGostergesi';
import { BuyukHarita } from './buyukHarita';
import { dugme, el, paraYaz } from './dom';
import { GarajEkrani, type GarajIsi } from './garajEkrani';
import { acilisSol } from './acilisEkrani';
import { gorevEkrani } from './gunlukEkrani';
import { varlikPanosu, type VarlikSekmesi } from './varlikPanosu';
import type { AcikGorevler } from '../gorev/acikGorevler';
import type { Gorunum } from '../oyun/acilisSahnesi';
import { gorevPanosu, kayitIlerlemesi, type GorevBilgisi } from '../oyun/gorevPanosu';
import { varlikOzeti, type VarlikSecimi } from '../oyun/varlik';
import type { IstenenHareket } from '../oyuncu/gosteri';
import type { AracAdi } from '../arac/arac';
import { kiyafetEkrani, type KiyafetBilgisi } from './kiyafetEkrani';
import { silahEkrani, type SilahBilgisi } from './silahEkrani';
import { SilahGostergesi } from './silahGostergesi';
import { kayitlarEkrani, onayli, ozet } from './kayitEkrani';
import { AranmaGostergesi, HedefPanosu, KonusmaPanosu, ParaGostergesi, YarisPanosu } from './oyunPanelleri';
import type { Girdi, GirdiTuru } from '../girdi/girdi';
import { tusYaz } from '../girdi/tuslar';
import type { Kayit, KayitDeposu } from '../kayit/kayit';

export type Ekran = 'yukleme' | 'hata' | 'ana' | 'secenekler' | 'yeni' | 'kayitlar' | 'duraklat' | 'ayarlar' | 'emek' | 'kontroller' | 'tuslar' | 'vakit' | 'harita' | 'yarisKarti' | 'yarisSonu' | 'basarisiz' | 'garaj' | 'yakalandi' | 'kart' | 'gunluk' | 'kiyafet' | 'silahci' | 'oyun';
interface Olaylar {
  devam: () => void; anaMenu: () => void; karakter: (k: KarakterAdi) => void; yer: () => void;
  yeniOyun: (yuva: number) => void; kayitAc: (yuva: number) => void;
  harita: () => void; isaret: (yer: { x: number; z: number } | null) => void;
  yarisBasla: () => void; yarisBirak: () => void;
  gorevYeniden: () => void; gorevBirak: () => void;
  konusmaIlerle: () => void;
  garaj: (is: GarajIsi) => void;
  yakalanmaDevam: () => void;
  /** Araç resmini tuvale çizer. */
  aracResmi: (tur: AracAdi, renk: string, tuval: HTMLCanvasElement) => void;
  /** Açılışta karakteri ya da aracı parmakla çevirme (piksel), düğmeyle hareket ettirme ve kameranın bakacağı yer. */
  cevir: (x: number) => void; hareket: (h: IstenenHareket) => void; bak: (g: Gorunum) => void;
  /** Açılışta seçilen silah, giysi, araç ya da oyuncu. */
  varlikSec: (s: VarlikSecimi) => void;
  /** Ana menüye dönüldü: son kaydın sahnesi geri gelir. zorla: kayıt aynı olsa da sahne değişmişti. */
  sonKayit: (zorla: boolean) => void;
  /** Oyunun içindeki görev durumu. */
  gorevler: () => GorevBilgisi; gorevTuru: (tur: GorevTuru) => void;
  kiyafet: () => KiyafetBilgisi; kiyafetCik: () => void;
  silahci: () => SilahBilgisi;
  vakitAl: () => { saat: number; hava: HavaAdi | 'oto' }; saatSec: (saat: number) => void; havaSec: (h: HavaAdi | 'oto') => void;
}
/** "Saat ve hava" ekranındaki hazır saatler. */
const VAKITLER = [['sabah', 6.75], ['ogle', 12.5], ['aksam', 18.25], ['gece', 22]] as const;
export interface YarisKarti { ad: string; satirlar: [string, string][]; not: string }
/** Genel kart: iş teklifi, iş sonucu ve hikâyenin sonu. */
export interface Kart {
  ust: string; baslik: string; yazi: string[]; satirlar: [string, string][];
  /** İlk düğme öne çıkar. */
  dugmeler: [string, () => void][];
  /** Esc'e basınca çalışan düğmenin sırası; verilmezse sonuncusu. */
  kapat?: number;
}
export interface YarisSonu { ad: string; baslik: string; liste: { no: string; renk: string; ad: string; deger: string; ben: boolean }[]; satirlar: string[]; odul: number; rekor: boolean }

/** Yükleme, menüler ve oyun içi göstergeler. */
export class Arayuz {
  ekran: Ekran = 'yukleme';
  private kok = document.getElementById('arayuz')!;
  private menu = el('main', 'menu');
  private hud = el('div', 'hud');
  /** Oyun içi göstergelerin durduğu katman. */
  get hudKok(): HTMLElement { return this.hud; }
  readonly tam = new TamEkran();
  readonly tuslar = new TusSeridi();
  readonly hiz = new HizGostergesi();
  readonly para = new ParaGostergesi();
  readonly saat = new SaatGostergesi();
  readonly hedef = new HedefPanosu();
  readonly yaris = new YarisPanosu();
  readonly aranma = new AranmaGostergesi();
  readonly silah = new SilahGostergesi();
  readonly garaj: GarajEkrani;
  readonly konusma: KonusmaPanosu;
  readonly buyukHarita: BuyukHarita;
  private solAlt = el('div', 'solalt');
  private basari = el('div', 'basari');
  private basariZ = 0;
  private kayitK = el('div', 'kayit-i', t('kayit.kaydedildi'));
  private kayitZ = 0;
  /** Menüde "görevi bırak" ya da "yarıştan çık" düğmesi gösterilsin mi? */
  suren: 'gorev' | 'yaris' | 'is' | null = null;
  private haritaDonus: 'oyun' | 'duraklat' = 'oyun';
  private gunlukDonus: 'oyun' | 'duraklat' | 'ana' = 'oyun';
  private sekme: VarlikSekmesi = 'silah';
  private kart!: YarisKarti;
  private genelKart!: Kart;
  private son!: YarisSonu;
  private basarisizlik!: { ad: string; neden: string };
  private yakalanma!: { kademe: number; ceza: number; odunc: boolean; bayildi?: boolean };
  private canC!: HTMLElement;
  private enerjiC!: HTMLElement;
  private istem = el('div', 'istem');
  private bildirimK = el('div', 'bildirim');
  private altyaziK = el('div', 'altyazi');
  private altyaziZ = 0;
  private bolgeK = el('div', 'bolge');
  private bolgeZ = 0;
  private ipucu = el('div', 'ipucu', t('hud.tikla'));
  private perde = el('div', 'perde', t('hud.bayildin'));
  private yazi = el('p', 'yuk-yazi', t('yukleme.basla'));
  private hazirlik = el('div', 'hazirlik');
  private hazirlikC = el('i');
  private cubuk = el('i');
  private geriEkran: 'ana' | 'secenekler' | 'duraklat' = 'ana';
  private bildirimZ = 0;
  private sonCan = -1;
  private sonEnerji = -1;
  private sonIstem = '';
  private renk = '';

  constructor(private ayar: AyarDeposu, private kayitlar: KayitDeposu, private girdi: Girdi, private acikGorevler: AcikGorevler, private olay: Olaylar) {
    this.konusma = new KonusmaPanosu(olay.konusmaIlerle);
    this.buyukHarita = new BuyukHarita(olay.isaret);
    this.garaj = new GarajEkrani(olay.garaj);
    this.hudKur();
    const yatay = el('div', 'yatay');
    yatay.innerHTML = '<svg viewBox="0 0 48 48"><rect x="15" y="5" width="18" height="38" rx="3"/><path d="M39 17a17 17 0 0 1 0 14m-3-3 3 3 4-2"/></svg>';
    yatay.append(el('strong', '', t('dokunma.yatay')), el('span', '', t('dokunma.yatayAlt')));
    const hc = el('b');
    hc.append(this.hazirlikC);
    this.hazirlik.append(el('span', '', t('yukleme.goruntu')), hc);
    this.hazirlik.setAttribute('role', 'status');
    this.hazirlik.hidden = true;
    this.kok.append(this.hud, this.perde, this.menu, this.hazirlik, yatay);
    ayar.dinle((a) => {
      document.documentElement.style.setProperty('--olcek', String(a.yaziBoyu));
      this.tam.istenir = a.tamEkran;
      this.tuslar.acik = a.tusSeridi;
      if (a.renk !== this.renk) { this.renk = a.renk; renkDuzeniSec(a.renk, document.documentElement); }
    });
    this.tam.kurulumDegisti = () => { if (this.ekran === 'secenekler') this.goster('secenekler'); };
    this.goster('yukleme');
  }

  private hudKur(): void {
    const g = el('div', 'gostergeler');
    const satir = (ad: MetinAnahtari, sinif: string) => {
      const s = el('div', `gosterge ${sinif}`);
      s.setAttribute('role', 'meter');
      s.setAttribute('aria-label', t(ad));
      const c = el('i');
      s.append(el('span', '', t(ad)), el('b'));
      s.querySelector('b')!.append(c);
      g.append(s);
      return c;
    };
    this.canC = satir('hud.can', 'can');
    this.enerjiC = satir('hud.enerji', 'enerji');
    this.bildirimK.setAttribute('role', 'status');
    this.basari.setAttribute('role', 'status');
    this.para.kok.append(this.saat.kok);
    this.solAlt.append(this.para.kok, g);
    this.hud.append(this.silah.kok, this.solAlt, this.hiz.kok, this.tuslar.kok, this.hedef.kok, this.yaris.kok, this.yaris.sayim, this.aranma.kok, this.istem, this.altyaziK, this.bildirimK, this.bolgeK, this.basari, this.kayitK, this.ipucu, this.konusma.kok);
  }

  /** Küçük harita, bina izleri işçiden gelince eklenir. */
  haritaEkle(k: HTMLElement): void {
    this.solAlt.prepend(k);
  }

  /** Ekran, oyunun içinden mi açıldı? (Oyun duruyor ama sahne yerinde.) */
  get oyunIci(): boolean {
    return ['duraklat', 'harita', 'yarisKarti', 'basarisiz', 'garaj', 'yakalandi', 'kart', 'silahci'].includes(this.ekran) || (this.ekran === 'gunluk' && this.gunlukDonus !== 'ana') || (this.geriEkran === 'duraklat' && ['ayarlar', 'emek', 'kontroller', 'tuslar', 'vakit'].includes(this.ekran));
  }

  yukleme(oran: number, yazi?: MetinAnahtari): void {
    if (yazi) this.yazi.textContent = t(yazi);
    this.cubuk.style.transform = `scaleX(${oran})`;
  }

  /** Menü açıkken ilk görüntünün ne kadarı hazır? Menüdeki avlu şehirden önce hazır olur, o anda belirir. */
  goruntuHazirlaniyor(oran: number, avlu = false): void {
    const b = oran >= 1;
    document.body.classList.toggle('sahnesiz', !b && !avlu);
    this.hazirlik.hidden = b || this.ekran === 'yukleme';
    this.hazirlikC.style.transform = `scaleX(${oran})`;
    if (!b && this.ekran === 'yukleme') this.yukleme(oran);
  }

  /** Oyun sürdürülemiyor; tek çıkış yeniden açmaktır, bu ekranın yerine başkası gelmez. */
  hata(baslik: MetinAnahtari, neden: MetinAnahtari): void {
    this.goster('hata');
    this.menu.querySelector('h2')!.textContent = t(baslik);
    this.menu.querySelector('.hata-yazi')!.textContent = t(neden);
  }

  goster(e: Ekran): void {
    if (this.ekran === 'hata') return;
    if (e === 'ana' || e === 'secenekler' || e === 'duraklat') this.geriEkran = e;
    if ((e === 'ana' || e === 'secenekler') && (this.ekran === 'yeni' || this.ekran === 'kayitlar')) this.olay.sonKayit(this.ekran === 'yeni');
    if (this.ekran === 'ana' && e !== 'ana') this.olay.bak('oyuncu');
    this.ekran = e;
    this.girdi.tusYakala = null;
    this.menu.replaceChildren();
    this.menu.onpointerdown = this.menu.onpointermove = null;
    this.boslukAni = 0;
    this.menu.className = `menu ekran-${e}`;
    this.menu.hidden = e === 'oyun';
    this.hud.hidden = e !== 'oyun';
    if (e === 'oyun') return;
    const p = el('section', 'levha');
    if (e === 'harita') this.menu.append(this.buyukHarita.kok);
    this.menu.append(p);
    ({
      yukleme: () => this.yuklemeE(p), hata: () => this.hataE(p), ana: () => this.anaE(p), secenekler: () => this.secenekE(p), yeni: () => this.yeniE(p), kayitlar: () => this.kayitlarE(p), duraklat: () => this.duraklatE(p), ayarlar: () => this.ayarE(p), emek: () => this.emekE(p),
      kontroller: () => this.kontrolE(p), tuslar: () => this.tuslarE(p), vakit: () => this.vakitE(p), harita: () => this.haritaE(p), yarisKarti: () => this.yarisKartiE(p), yarisSonu: () => this.yarisSonuE(p), basarisiz: () => this.basarisizE(p),
      garaj: () => this.garaj.ac(p, this.menu), yakalandi: () => this.yakalandiE(p), kart: () => this.kartE(p), gunluk: () => this.gunlukE(p), kiyafet: () => kiyafetEkrani(p, this.olay.kiyafet, this.olay.kiyafetCik, (v) => { this.vitrin = v; }), silahci: () => silahEkrani(p, this.olay.silahci(), this.olay.devam),
    })[e]();
    if (this.girdi.tur !== 'dokunma') this.menu.querySelector<HTMLElement>('button, select, input')?.focus({ preventScroll: true });
  }

  private baslik(p: HTMLElement): void {
    p.append(el('h1', '', t('oyun.ad')), el('p', 'alt', t('oyun.alt')));
  }

  private dugme(p: HTMLElement, ad: MetinAnahtari, is: () => void, sinif = ''): void {
    p.append(dugme(t(ad), is, sinif));
  }

  private yuklemeE(p: HTMLElement): void {
    this.baslik(p);
    const b = el('div', 'yuk-cubuk');
    b.append(this.cubuk);
    p.append(b, this.yazi, el('p', 'atif', '© OpenStreetMap contributors'));
  }

  private hataE(p: HTMLElement): void {
    p.append(el('h2', '', t('yukleme.hata')), el('p', 'hata-yazi'));
    this.dugme(p, 'yukleme.tekrar', () => location.reload(), 'ana-d');
  }

  /** Devam edilecek kayıt; yoksa null. */
  private get sonKayit(): Kayit | null { const D = this.kayitlar, y = D.yuvalar[D.son]; return y?.durum === 'dolu' ? y.kayit : null; }

  /** Açılış: solda oyuncu ve hareketleri, sağda varlıkları, seçilen görev türü ve OYNA. Ortada karakter döner. */
  private anaE(p: HTMLElement): void {
    const k = this.sonKayit, D = this.kayitlar, v = varlikOzeti(k, k ? undefined : this.ayar.deger.karakter, k ? undefined : this.ayar.deger.isim), sag = el('div', 'acilis-sag'), pano = gorevPanosu(kayitIlerlemesi(k), this.acikGorevler, this.ayar.deger.gorevTuru), tur = pano.turler.find((x) => x.tur === pano.secili)!;
    const sec = (s: VarlikSecimi) => { this.olay.varlikSec(s); this.anaTazele(); };
    p.className = 'acilis-sol';
    acilisSol(p, v, { secenekler: () => this.goster('secenekler'), karakter: (karakter) => { if (karakter !== v.karakter) sec({ karakter }); }, hareket: this.olay.hareket });
    varlikPanosu(sag, v, this.sekme, { aracResmi: this.olay.aracResmi, sec, bak: this.olay.bak, sekmeSec: (s) => { this.sekme = s; this.olay.bak(s === 'arac' ? 'arac' : 'oyuncu'); } });
    const gorev = dugme('', () => this.gunlukAc('ana'), 'gorev-serit'), oyna = dugme('', () => (k ? this.olay.kayitAc(D.son) : this.olay.yeniOyun(Math.max(0, D.yuvalar.findIndex((y) => y.durum === 'bos')))), 'oyna');
    gorev.append(el('span', '', t('menu.gorevler')), el('strong', '', tur.ad), el('small', '', tur.alt));
    oyna.append(el('strong', '', t('menu.oyna')), el('small', '', k ? ozet(k, false) : t('menu.yeni')));
    sag.append(gorev, oyna);
    const alt = el('div', 'acilis-alt');
    alt.append(el('p', '', t('menu.cevir')), el('p', 'atif', `${t('oyun.ad')} · © OpenStreetMap contributors`));
    this.menu.append(alt, sag);
    this.olay.bak(this.sekme === 'arac' ? 'arac' : 'oyuncu');
    this.cevirme();
  }

  /** Seçim yapılınca açılış yeniden çizilir; kaydırma ve odak yerinde kalır. */
  private anaTazele(): void {
    const kayma = this.menu.querySelector('.v-ic')?.scrollTop ?? 0, odak = (document.activeElement as HTMLElement | null)?.dataset.k;
    const g = this.olay.bak;
    // Yeniden çizilirken kamera yerinden oynamaz.
    this.olay.bak = () => {};
    this.goster('ana');
    this.olay.bak = g;
    const ic = this.menu.querySelector('.v-ic');
    if (ic) ic.scrollTop = kayma;
    if (odak) this.menu.querySelector<HTMLElement>(`[data-k="${odak}"]`)?.focus({ preventScroll: true });
  }

  /** Yönetimden görev açılıp kapanınca görevlerin yazdığı ekran yenilenir. */
  gorevlerDegisti(): void { if (this.ekran === 'ana') this.anaTazele(); else if (this.ekran === 'gunluk') this.goster('gunluk'); }

  private secenekE(p: HTMLElement): void {
    this.baslik(p);
    this.dugme(p, 'menu.yeni', () => this.goster('yeni'));
    this.dugme(p, this.kayitlar.yuvalar.some((k) => k.durum !== 'bos') ? 'menu.kayitlar' : 'menu.kayitAl', () => this.goster('kayitlar'));
    this.dugme(p, 'menu.kontroller', () => this.goster('kontroller'));
    this.dugme(p, 'menu.ayarlar', () => this.goster('ayarlar'));
    this.dugme(p, 'menu.emek', () => this.goster('emek'));
    if (this.tam.kurulabilir) this.dugme(p, 'menu.kur', () => this.tam.kur(), 'kur-d');
    if (this.girdi.tur === 'dokunma' && !this.tam.destek && !this.tam.uygulama) p.append(el('p', 'not iphone', t('menu.iphone')));
    this.dugme(p, 'menu.geri', () => this.goster('ana'), 'geri');
    this.cevirme();
  }

  /** Levhaların dışında sürükleyince karakter döner. */
  private cevirme(): void {
    let x = 0, tuttu = false;
    this.menu.onpointerdown = (e) => { x = e.clientX; tuttu = e.target === this.menu; };
    this.menu.onpointermove = (e) => { if (tuttu && e.buttons) this.olay.cevir(e.clientX - x); x = e.clientX; };
  }

  private boslukAni = 0;
  private boslukD = { sol: 0, sag: 0 };
  /** Menüde sol ve sağ levhalar arasında kalan yer (piksel). Yerleşim saniyede birkaç kez okunur. */
  bosluk(): { sol: number; sag: number } {
    const an = performance.now();
    if (an - this.boslukAni > 250) {
      this.boslukAni = an;
      const l = this.menu.querySelector('.levha, .acilis-sol')?.getBoundingClientRect(), v = this.menu.querySelector('.acilis-sag')?.getBoundingClientRect();
      this.boslukD = { sol: l?.right ?? 0, sag: v?.width ? v.left : innerWidth };
      // Levha ekranı kaplıyorsa karakter ortada kalır.
      if (this.boslukD.sag - this.boslukD.sol < 140) this.boslukD = { sol: 0, sag: innerWidth };
    }
    return this.boslukD;
  }

  /** Yeni oyun: yuva, başlangıç yeri ve karakter seçilir. Dolu yuva seçilirse bir kez daha sorulur. */
  private yeniE(p: HTMLElement): void {
    const D = this.kayitlar;
    let yuva = Math.max(0, D.yuvalar.findIndex((y) => y.durum === 'bos'));
    p.append(el('h2', '', t('menu.yeni')));
    const isim = el('input'), isimS = el('label', 'satir isim');
    this.secim(p, 'karakter', 'menu.karakter', KARAKTERLER.map((k) => [k, t(`menu.${k}`)] as const), this.ayar.deger.karakter, (karakter) => { this.ayar.degistir({ karakter }); isim.placeholder = HAZIR_ISIM[karakter]; this.olay.karakter(karakter); });
    this.secim(p, 'yuva', 'menu.yuva', D.yuvalar.map((y, i) => [String(i), t('kayit.yuva', { no: i + 1 }), y.durum === 'dolu' ? paraYaz(y.kayit.para) : t(y.durum === 'bos' ? 'kayit.bos' : 'kayit.bozukKisa')]), String(yuva), (d) => { yuva = Number(d); kur(); });
    this.secim(p, 'yer', 'menu.yer', YER_ADLARI.map((k) => [k, t(`yer.${k}`)]), this.ayar.deger.yer, (yer) => { this.ayar.degistir({ yer }); this.olay.yer(); });
    Object.assign(isim, { type: 'text', maxLength: 14, value: this.ayar.deger.isim, placeholder: HAZIR_ISIM[this.ayar.deger.karakter], autocomplete: 'off', spellcheck: false });
    isim.addEventListener('input', () => this.ayar.degistir({ isim: isimTemizle(isim.value) }));
    isim.addEventListener('keydown', (e) => { if (e.key === 'Enter') isim.blur(); });
    isimS.append(el('span', '', t('menu.isim')), isim);
    p.append(isimS);
    const kap = el('div', 'kap'), basla = () => this.olay.yeniOyun(yuva);
    const kur = () => kap.replaceChildren(D.yuvalar[yuva].durum === 'bos' ? dugme(t('menu.basla'), basla, 'ana-d') : onayli(t('menu.basla'), t('kayit.yeniSor', { no: yuva + 1 }), basla, 'ana-d'));
    kur();
    p.append(kap);
    this.dugme(p, 'menu.geri', () => this.goster('secenekler'), 'geri');
    this.cevirme();
    this.olay.yer();
  }

  private kayitlarE(p: HTMLElement): void {
    p.append(el('h2', '', t('menu.kayitlar')));
    kayitlarEkrani(p, this.kayitlar, this.olay.kayitAc);
    this.dugme(p, 'menu.geri', () => this.goster('secenekler'), 'geri');
  }

  haritaAc(donus: 'oyun' | 'duraklat'): void {
    this.haritaDonus = donus;
    this.goster('harita');
  }

  haritaKapat(): void {
    if (this.haritaDonus === 'oyun') this.olay.devam(); else this.goster('duraklat');
  }

  private haritaE(p: HTMLElement): void {
    p.append(el('h2', '', t('menu.harita')), this.buyukHarita.aciklama(), el('p', 'not', t(this.girdi.tur === 'dokunma' ? 'harita.notDokunma' : this.girdi.tur === 'gamepad' ? 'harita.notPad' : 'harita.not')));
    this.dugme(p, 'harita.kapat', () => this.haritaKapat(), 'ana-d geri');
    p.append(el('p', 'atif', '© OpenStreetMap contributors'));
  }

  /** Genel kartı açar. */
  kartAc(k: Kart): void { this.genelKart = k; this.goster('kart'); }
  private kartE(p: HTMLElement): void {
    const k = this.genelKart, l = el('dl', 'bilgi');
    for (const [ad, y] of k.satirlar) l.append(el('dt', '', ad), el('dd', '', y));
    p.append(el('p', 'alt', k.ust), el('h2', '', k.baslik), ...k.yazi.map((y) => el('p', '', y)), ...(k.satirlar.length ? [l] : []));
    k.dugmeler.forEach(([ad, is], i) => p.append(dugme(ad, is, i ? '' : 'ana-d')));
  }

  /** Görevler ekranı: tür seçilir, o türün görevleri görülür. Ana menüden açılınca son kaydın ilerlemesi yazar. */
  gunlukAc(donus: 'oyun' | 'duraklat' | 'ana'): void { this.gunlukDonus = donus; void this.acikGorevler.yenile(); this.goster('gunluk'); }
  private gunlukE(p: HTMLElement): void {
    gorevEkrani(p, () => (this.gunlukDonus === 'ana' ? gorevPanosu(kayitIlerlemesi(this.sonKayit), this.acikGorevler, this.ayar.deger.gorevTuru) : this.olay.gorevler()), this.olay.gorevTuru);
    this.dugme(p, this.gunlukDonus === 'oyun' ? 'gunluk.kapat' : 'menu.geri', () => this.geri(), 'geri');
  }

  kiyafetAc(): void { this.vitrin = 'tam'; this.goster('kiyafet'); }
  /** Giyim dükkânında kameranın baktığı yer. */
  vitrin: 'tam' | 'bas' | 'kol' = 'tam';
  silahciAc(): void { this.goster('silahci'); }

  yarisKartiAc(k: YarisKarti): void {
    this.kart = k;
    this.goster('yarisKarti');
  }

  private yarisKartiE(p: HTMLElement): void {
    const l = el('dl', 'bilgi');
    for (const [ad, y] of this.kart.satirlar) l.append(el('dt', '', ad), el('dd', '', y));
    p.append(el('h2', '', this.kart.ad), l, el('p', 'not', this.kart.not));
    this.dugme(p, 'yaris.gir', this.olay.yarisBasla, 'ana-d');
    this.dugme(p, 'yaris.vazgec', this.olay.devam);
  }

  yarisSonuAc(s: YarisSonu): void {
    this.son = s;
    this.goster('yarisSonu');
  }

  private yarisSonuE(p: HTMLElement): void {
    const s = this.son, l = el('ol', 'sonuc');
    p.append(el('p', 'alt', s.ad), el('h2', '', s.baslik));
    for (const r of s.liste) {
      const e = el('li', r.ben ? 'ben' : ''), n = el('i');
      n.style.background = r.renk;
      e.append(...(r.no ? [el('b', '', r.no)] : []), n, el('span', '', r.ad), el('em', '', r.deger));
      l.append(e);
    }
    p.append(l, ...s.satirlar.map((y) => el('p', '', y)));
    if (s.rekor) p.append(el('p', 'rekor', t('yaris.yeniRekor')));
    p.append(el('p', 'odul', s.odul ? t('yaris.odul', { para: paraYaz(s.odul) }) : t('yaris.odulYok')));
    this.dugme(p, 'menu.devam', this.olay.yarisBirak, 'ana-d');
    this.dugme(p, 'yaris.yeniden', this.olay.yarisBasla);
  }

  yakalandiAc(d: { kademe: number; ceza: number; odunc: boolean; bayildi?: boolean }): void {
    this.yakalanma = d;
    this.goster('yakalandi');
  }

  private yakalandiE(p: HTMLElement): void {
    const y = this.yakalanma;
    p.append(el('p', 'alt', t('aranma.kademe', { no: y.kademe })), el('h2', '', t(y.bayildi ? 'aranma.bayildin' : 'aranma.yakalandin')), el('p', '', y.ceza ? t('aranma.ceza', { para: paraYaz(y.ceza) }) : t('aranma.cezaYok')), el('p', 'not', t(y.odunc ? 'aranma.sonraOdunc' : 'aranma.sonra')));
    this.dugme(p, 'menu.devam', this.olay.yakalanmaDevam, 'ana-d');
  }

  basarisizAc(d: { ad: string; neden: string }): void {
    this.basarisizlik = d;
    this.goster('basarisiz');
  }

  private basarisizE(p: HTMLElement): void {
    p.append(el('p', 'alt', this.basarisizlik.ad), el('h2', '', t(this.suren === 'is' ? 'is.basarisiz' : 'gorev.basarisiz')), el('p', '', this.basarisizlik.neden));
    this.dugme(p, 'gorev.yeniden', this.olay.gorevYeniden, 'ana-d');
    this.dugme(p, this.suren === 'is' ? 'is.birak' : 'gorev.birak', this.olay.gorevBirak);
  }

  /** Yan yana düğmelerden biri seçilir. Üçüncü değer alt satırda küçük yazılır. */
  private secim<T extends string>(p: HTMLElement, ad: string, baslik: MetinAnahtari, liste: [T, string, string?][], secili: T, is: (d: T) => void): void {
    const s = el('fieldset', `secim secim-${ad}`);
    s.append(el('legend', '', t(baslik)));
    for (const [k, yazi, alt] of liste) {
      const l = el('label'), r = el('input'), y = el('span', '', yazi);
      if (alt) y.append(el('small', '', alt));
      r.type = 'radio';
      r.name = ad;
      r.checked = secili === k;
      r.addEventListener('change', () => is(k));
      l.append(r, y);
      s.append(l);
    }
    p.append(s);
  }

  private duraklatE(p: HTMLElement): void {
    p.append(el('h2', '', t('menu.duraklat')));
    this.dugme(p, 'menu.devam', this.olay.devam, 'ana-d');
    this.dugme(p, 'menu.harita', this.olay.harita);
    this.dugme(p, 'menu.gunluk', () => this.gunlukAc('duraklat'));
    if (this.suren === 'yaris') { this.dugme(p, 'yaris.yeniden', this.olay.yarisBasla); this.dugme(p, 'yaris.birak', this.olay.yarisBirak); }
    if (this.suren === 'gorev' || this.suren === 'is') this.dugme(p, this.suren === 'is' ? 'is.birak' : 'gorev.birak', this.olay.gorevBirak);
    // Yarış ve görev sürerken saat atlatılmaz.
    if (!this.suren) this.dugme(p, 'menu.vakit', () => this.goster('vakit'));
    this.dugme(p, 'menu.kontroller', () => this.goster('kontroller'));
    this.dugme(p, 'menu.ayarlar', () => this.goster('ayarlar'));
    this.dugme(p, 'menu.anaMenu', this.olay.anaMenu);
    p.append(el('p', 'atif', t('kayit.otomatik')));
  }

  /** Beklemeden sabahı, akşamı ya da yağmuru görmek için; seçim arkadaki sahnede hemen uygulanır. */
  private vakitE(p: HTMLElement): void {
    const v = this.olay.vakitAl();
    p.append(el('h2', '', t('menu.vakit')));
    this.secim(p, 'vakit', 'vakit.saat', [['simdi', t('vakit.simdi'), saatYaz(v.saat)], ...VAKITLER.map(([k, s]): [string, string, string] => [k, t(`vakit.${k}`), saatYaz(s)])], 'simdi', (k) => this.olay.saatSec(VAKITLER.find((x) => x[0] === k)?.[1] ?? v.saat));
    this.secim(p, 'hava', 'vakit.hava', (['oto', ...HAVALAR] as const).map((h): [HavaAdi | 'oto', string] => [h, t(`hava.${h}`)]), v.hava, (h) => this.olay.havaSec(h));
    this.dugme(p, 'menu.devam', this.olay.devam, 'ana-d');
    this.dugme(p, 'menu.geri', () => this.geri(), 'geri');
  }

  private ayarE(p: HTMLElement): void {
    ayarEkrani(p, this.ayar, this.tam, this.girdi.tur === 'dokunma', () => this.goster('tuslar'));
    this.dugme(p, 'menu.geri', () => this.geri(), 'geri');
  }

  private tuslarE(p: HTMLElement): void {
    tuslarEkrani(p, this.ayar, this.girdi);
    this.dugme(p, 'menu.geri', () => this.geri(), 'geri');
  }

  private kontrolE(p: HTMLElement): void {
    kontrolEkrani(p, this.girdi);
    if (this.girdi.tur !== 'dokunma') this.dugme(p, 'menu.tuslar', () => this.goster('tuslar'));
    this.dugme(p, 'menu.geri', () => this.geri(), 'geri');
  }

  private emekE(p: HTMLElement): void {
    p.append(el('h2', '', t('menu.emek')));
    const u = el('ul', 'emek');
    for (const e of emek) {
      const l = el('li'), a = el('a', '', e.ad);
      a.href = e.baglanti;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      l.append(a, el('span', 'yapan', `${e.yapan} · ${e.lisans}`), el('span', '', e.kullanim));
      u.append(l);
    }
    const tam = el('a', '', t('emek.metinler'));
    tam.href = './LISANSLAR.txt';
    tam.target = '_blank';
    p.append(u, el('p', 'not', t('emek.uretim')), tam);
    this.dugme(p, 'menu.geri', () => this.geri(), 'geri');
  }

  geri(): void {
    if (this.ekran === 'tuslar') this.goster('ayarlar');
    else if (this.ekran === 'harita') this.haritaKapat();
    else if (this.ekran === 'yarisKarti' || this.ekran === 'silahci' || this.ekran === 'duraklat') this.olay.devam();
    else if (this.ekran === 'yarisSonu') this.olay.yarisBirak();
    else if (this.ekran === 'garaj') this.olay.garaj({ is: 'cik', aracla: false });
    else if (this.ekran === 'yakalandi') this.olay.yakalanmaDevam();
    else if (this.ekran === 'kart') { const l = this.genelKart.dugmeler; l[this.genelKart.kapat ?? l.length - 1][1](); }
    else if (this.ekran === 'gunluk') { if (this.gunlukDonus === 'oyun') this.olay.devam(); else this.goster(this.gunlukDonus); }
    else if (this.ekran === 'secenekler') this.goster('ana');
    else if (this.ekran === 'kiyafet') this.olay.kiyafetCik();
    else if (!['ana', 'yukleme', 'hata', 'basarisiz', 'oyun'].includes(this.ekran)) this.goster(this.geriEkran);
  }

  /** Gamepad ile menüde gezinme. */
  menuGirdisi(): void {
    const g = this.girdi;
    if (g.tur !== 'gamepad') return;
    const liste = [...this.menu.querySelectorAll<HTMLElement>('button, select, input, a')], i = liste.indexOf(document.activeElement as HTMLElement);
    const adim = (g.al('asagi') ? 1 : 0) - (g.al('yukari') ? 1 : 0);
    if (adim && liste.length) liste[(i + adim + liste.length) % liste.length].focus();
    const yan = (g.al('sag') ? 1 : 0) - (g.al('sol') ? 1 : 0), e = document.activeElement;
    if (yan && e instanceof HTMLSelectElement) { e.selectedIndex = Math.min(e.options.length - 1, Math.max(0, e.selectedIndex + yan)); e.dispatchEvent(new Event('change')); }
    if (yan && e instanceof HTMLInputElement && e.type === 'range') { if (yan > 0) e.stepUp(); else e.stepDown(); e.dispatchEvent(new Event('input')); }
    if (g.al('zipla') && i >= 0) liste[i].click();
    if (g.al('egil')) this.geri();
  }

  hudGuncelle(can: number, enerji: number, baygin: boolean): void {
    if (Math.abs(can - this.sonCan) > 0.2) { this.sonCan = can; this.canC.style.transform = `scaleX(${can / 100})`; this.canC.parentElement!.parentElement!.setAttribute('aria-valuenow', can.toFixed(0)); }
    if (Math.abs(enerji - this.sonEnerji) > 0.2) { this.sonEnerji = enerji; this.enerjiC.style.transform = `scaleX(${enerji / 100})`; this.enerjiC.parentElement!.parentElement!.setAttribute('aria-valuenow', enerji.toFixed(0)); }
    this.perde.classList.toggle('acik', baygin);
    this.ipucu.classList.toggle('acik', this.girdi.tur === 'klavye' && !this.girdi.kilitli);
  }

  istemGoster(yazi: string | null, eylem: 'etkilesim' | 'bin' = 'etkilesim'): void {
    const tus: Record<GirdiTuru, string> = eylem === 'bin' ? { klavye: tusYaz(this.girdi.tuslar.bin), gamepad: 'Y', dokunma: '' } : { klavye: tusYaz(this.girdi.tuslar.etkilesim), gamepad: 'X', dokunma: '' };
    const anahtar = yazi ? tus[this.girdi.tur] + yazi : '';
    if (anahtar === this.sonIstem) return;
    this.sonIstem = anahtar;
    this.istem.classList.toggle('acik', !!yazi);
    if (!yazi) return;
    this.istem.replaceChildren(...(tus[this.girdi.tur] ? [el('kbd', '', tus[this.girdi.tur])] : []), el('span', '', yazi));
  }

  /** Yeni bir semte girince adını kısa süre gösterir. */
  bolgeGoster(yazi: string): void {
    this.bolgeK.textContent = yazi;
    this.bolgeK.classList.add('acik');
    clearTimeout(this.bolgeZ);
    this.bolgeZ = window.setTimeout(() => this.bolgeK.classList.remove('acik'), 3200);
  }

  /** Görev tamamlanınca ortada görünen büyük yazı. */
  basariGoster(baslik: string, ad: string, odul: string): void {
    this.basari.replaceChildren(el('small', '', baslik), el('strong', '', ad), ...(odul ? [el('span', '', odul)] : []));
    this.basari.classList.add('acik');
    clearTimeout(this.basariZ);
    this.basariZ = window.setTimeout(() => this.basari.classList.remove('acik'), 5200);
  }

  /** Oyun kaydedilince köşede kısa süre görünür. */
  kaydedildi(tamam: boolean): void {
    this.kayitK.textContent = t(tamam ? 'kayit.kaydedildi' : 'kayit.yazilmadiKisa');
    this.kayitK.classList.toggle('sorun', !tamam);
    this.kayitK.classList.add('acik');
    clearTimeout(this.kayitZ);
    this.kayitZ = window.setTimeout(() => this.kayitK.classList.remove('acik'), tamam ? 1600 : 5000);
  }

  /** Sokaktan gelen söz; okunacak kadar durur. null hemen kaldırır. */
  altyazi(yazi: string | null): void {
    clearTimeout(this.altyaziZ);
    this.altyaziK.classList.toggle('acik', !!yazi);
    if (!yazi) return;
    this.altyaziK.textContent = yazi;
    this.altyaziZ = window.setTimeout(() => this.altyaziK.classList.remove('acik'), 1600 + yazi.length * 55);
  }

  bildir(yazi: string): void {
    this.bildirimK.textContent = yazi;
    this.bildirimK.classList.add('acik');
    clearTimeout(this.bildirimZ);
    this.bildirimZ = window.setTimeout(() => this.bildirimK.classList.remove('acik'), 2400);
  }
}
