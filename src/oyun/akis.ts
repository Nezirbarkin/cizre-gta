import * as THREE from 'three';
import kisiVerisi from '../veri/kisiler.json';
import { PARK, type Arac, type SurusKomutu } from '../arac/arac';
import type { AracKamerasi } from '../arac/aracKamera';
import type { AracModeli } from '../arac/aracModeli';
import type { Binis } from '../arac/binis';
import type { Arayuz, YarisSonu } from '../arayuz/arayuz';
import { paraYaz, sureYaz } from '../arayuz/dom';
import type { GarajIsi } from '../arayuz/garajEkrani';
import type { HaritaDurumu, Simge } from '../arayuz/haritaCizimi';
import type { YarisBilgisi } from '../arayuz/oyunPanelleri';
import type { AyarDeposu, GorevTuru, KarakterAdi } from '../cekirdek/ayarlar';
import type { KameraGecisi } from '../cekirdek/kameraGecisi';
import { soz, t, type MetinAnahtari } from '../cekirdek/metin';
import { YERLER, yoldaYer, type Yer } from '../dunya/baslangic';
import type { Cevre } from '../cevre/cevre';
import type { Dunya } from '../dunya/dunya';
import type { Fizik } from '../dunya/fizik';
import type { N2 } from '../dunya/geo2';
import { suDerinligi, zeminY } from '../dunya/harita';
import { Isaret } from '../dunya/isaretler';
import { rotaBul, type Rota } from '../dunya/rota';
import { ustY, yuzeyBul } from '../dunya/yuzey';
import { Filo, yeniArac, type GarajAraci } from '../garaj/filo';
import type { Girdi } from '../girdi/girdi';
import type { IsSimgesi } from '../girdi/dokunmatik';
import type { Varliklar } from '../grafik/varliklar';
import type { Basarisizlik } from '../gorev/adim';
import { Gorevler, GOREV_ADLARI, gorevAdi, gorevVerisi } from '../gorev/gorev';
import { Kisi, kisiAdi, type KisiAdi } from '../gorev/kisiler';
import type { GorevAdi, Kayit, KayitDeposu, YarisAdi, YarisKaydi, YerKaydi } from '../kayit/kayit';
import type { OmuzKamerasi } from '../oyuncu/kamera';
import type { Oyuncu } from '../oyuncu/oyuncu';
import oyuncuAyar from '../veri/oyuncu.json';
import type { TrafikAraci } from '../trafik/trafik';
import { Kapilar } from '../yaris/kapilar';
import { YARIS_ADLARI, YARISLAR } from '../yaris/parkur';
import { OYUNCU_RENGI, Yaris } from '../yaris/yaris';
import type { Doluluk } from '../yaya/doluluk';
import { AranmaAkisi } from './aranmaAkisi';
import { ALETLER } from './aletAvi';
import type { FotoMakinesi } from './fotoMakinesi';
import { GarajAkisi, GARAJ_ADLARI, GARAJLAR } from './garajAkisi';
import { IsAkisi } from './isAkisi';
import type { OyunSesi } from '../ses/oyunSesi';
import type { Konusma } from '../ses/konusma';
import type { KiyafetBilgisi } from '../arayuz/kiyafetEkrani';
import { Tamirhane } from '../gorev/tamirhane';
import { DUKKANLAR, gardiropAdi, giysiFiyati, GIYSI_TURLERI, ILK_GIYSI, OYUNCU_FIYATI, oyuncuAdi, sahipMi, type Giysi } from '../garaj/kiyafet';
import { HAZIR_ISIM } from '../cekirdek/ayarlar';
import { ISLER, IS_ADLARI } from '../isler/isler';
import type { AcikGorevler } from '../gorev/acikGorevler';
import { gecerliTur, gorevPanosu, yarisKazanildi, type GorevBilgisi } from './gorevPanosu';
import type { Yasam } from './yasam';
import type { Dokunmatik } from '../girdi/dokunmatik';
import type { KarakterModeli } from '../oyuncu/karakterModeli';
import { SILAH_DUKKANLARI, SILAHLAR } from '../silah/silahlar';
import { SilahAkisi } from './silahAkisi';

export interface Baglam {
  ayar: AyarDeposu; kayitlar: KayitDeposu; arayuz: Arayuz; girdi: Girdi; fizik: Fizik; dunya: Dunya; cevre: Cevre; varlik: Varliklar; sahne: THREE.Scene;
  oyuncu: Oyuncu; arac: Arac; aracModeli: AracModeli; binis: Binis; kamera: OmuzKamerasi; aracKamera: AracKamerasi; gecis: KameraGecisi; goruntu: THREE.PerspectiveCamera;
  /** Oyuncu ya da araç başka yere konunca iz, kamera ve model sıfırlanır. */
  tasindi: () => void;
  oyunaDon: () => void;
  doluluk: Doluluk;
  /** Trafik ve yayalar; Akis'ten sonra kurulur. */
  yasam: () => Yasam;
  /** Yönetimden kapatılan görevler. */
  acikGorevler: AcikGorevler;
  foto: FotoMakinesi;
  ses: OyunSesi;
  konusma: Konusma;
  /** Oyuncunun giysisi değişince modeli yeniden boyar. */
  giydir: (g: Giysi, k?: KarakterAdi) => void;
  model: () => KarakterModeli;
  dokunmatik: () => Dokunmatik;
  ekranBoyu: () => number;
}
export interface Istem { yazi: string; eylem: 'etkilesim' | 'bin'; simge?: IsSimgesi }

const KONUSMA_UZAKLIK = 2.6, YARIS_UZAKLIK = 5.5, KAYIT_ARASI = 45;
const MADALYALAR = ['altin', 'gumus', 'bronz'] as const, kmYaz = (m: number) => `${(m / 1000).toFixed(1).replace('.', ',')} km`;
const puanYaz = (p: number) => t('yaris.puan', { puan: Math.round(p).toLocaleString('tr-TR') });
interface Nokta { oyuncu: YerKaydi; aracta: boolean; arac: YerKaydi }

/** Oyunun gidişi: görev, yarış, para, kayıt ve yol tarifi. Ekranları açar, dünyayı değiştirir. */
export class Akis {
  /** Oynanan kayıt yuvası; ana menüde null. */
  yuva: number | null = null;
  sure = 0;
  readonly filo = new Filo();
  readonly garaj: GarajAkisi;
  readonly aranma: AranmaAkisi;
  readonly yaris: Yaris;
  readonly gorevler: Gorevler;
  readonly is: IsAkisi;
  readonly silah: SilahAkisi;
  /** Oyuncunun yazdığı ad; konuşmalarda geçer. */
  isim = '';
  giysi: Giysi = { ...ILK_GIYSI };
  /** Satın alınmış giysi parçaları. */
  readonly gardirop = new Set<string>();
  readonly kisiler: Kisi[];
  readonly harita: HaritaDurumu;
  private kosular: Kayit['yarislar'] = {};
  private kapilar = new Kapilar();
  private isaretler: { gorev: Isaret; kisi: Isaret; yan: Isaret; yaris: Isaret; isaret: Isaret; garaj: Isaret; is: Isaret; giyim: Isaret; silah: Isaret };
  /** Garaj açılmadan önceki durum: vazgeçilince buraya dönülür. */
  private garajOncesi: Nokta | null = null;
  private isaretYeri: { x: number; z: number } | null = null;
  private rota: Rota = { noktalar: [], boy: 0 };
  private rotaZ = 0;
  private rotaHedef = '';
  private kayitZ = KAYIT_ARASI;
  private kayitBekliyor = false;
  private baslangicNoktasi: Nokta | null = null;
  private baygunZ = 0;
  private duzeltZ = 0;
  private sonucZ = 0;
  private yakinKisi: Kisi | null = null;
  private konusulan: Kisi | null = null;
  private konusmaTarafi = 1;
  private basarisizlik: Basarisizlik | null = null;
  private sonZ = 0;
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();

  constructor(private b: Baglam, private cesmeler: readonly N2[]) {
    this.yaris = new Yaris(b.fizik, b.arac);
    this.gorevler = new Gorevler({
      adim: () => this.adimBasladi(),
      tamam: (ad, odul) => this.gorevBitti(ad, odul),
      isTamam: () => this.is.isBitti(),
      basarisiz: (n) => (this.basarisizlik ??= n),
    });
    this.kisiler = (Object.keys(kisiVerisi) as KisiAdi[]).map((k) => new Kisi(k, b.fizik, b.sahne));
    this.tamirhane = new Tamirhane(b.sahne);
    this.isaretler = { gorev: new Isaret('gorev', 1.5), kisi: new Isaret('gorev', 0.85, 2.25), yan: new Isaret('gorev', 0.85, 2.25), yaris: new Isaret('yaris', 2.3), isaret: new Isaret('isaret', 1.7), garaj: new Isaret('garaj', 1.9), is: new Isaret('is', 1.6), giyim: new Isaret('giyim', 1), silah: new Isaret('silah', 1) };
    this.garaj = new GarajAkisi({ fizik: b.fizik, arac: b.arac, goruntu: b.goruntu, filo: this.filo, aracKur: (g) => this.aracKur(g), goster: (d) => b.arayuz.garaj.guncelle(d), bildir: (y) => b.arayuz.garaj.bildir(y) });
    this.aranma = new AranmaAkisi({ fizik: b.fizik, arac: b.arac, binis: b.binis, oyuncu: b.oyuncu, filo: this.filo, arayuz: b.arayuz, doluluk: b.doluluk, yasam: b.yasam, kaydet: () => this.kaydet(), cezasiz: () => this.gorevler.adim?.tur === 'kac' });
    this.silah = new SilahAkisi({
      fizik: b.fizik, sahne: b.sahne, oyuncu: b.oyuncu, arac: b.arac, binis: b.binis, doluluk: b.doluluk, yasam: b.yasam, aranma: this.aranma, arayuz: b.arayuz, ses: b.ses, girdi: b.girdi, kamera: b.kamera, goruntu: b.goruntu, cevre: b.cevre, filo: this.filo,
      model: b.model, dokunmatik: b.dokunmatik, ekranBoyu: b.ekranBoyu, gorevCatismasi: () => this.is.saha.catismada, kaydet: () => this.kaydet(),
    });
    this.is = new IsAkisi({
      fizik: b.fizik, sahne: b.sahne, oyuncu: b.oyuncu, arac: b.arac, aracModeli: b.aracModeli, binis: b.binis, doluluk: b.doluluk, yasam: b.yasam, aranma: this.aranma, silah: this.silah, yaris: this.yaris, foto: b.foto, arayuz: b.arayuz, ses: b.ses,
      filo: this.filo, gorevler: this.gorevler, kisiler: this.kisiler, aracKur: () => this.aracKur(this.filo.simdiki), hasarYaz: () => this.hasarYaz(), kaydet: () => this.kaydet(), oyunaDon: b.oyunaDon, yarisAc: (ad) => this.yarisKartiAc(ad),
      aracTasindi: () => { const { kamera } = b, y = kamera.yatay, k = kamera.dikey; b.tasindi(); kamera.yatay = y; kamera.dikey = k; },
    });
    const A = b.acikGorevler;
    this.gorevler.acik = (ad) => A.acik(gorevVerisi(ad).kol ?? 'hikaye', ad);
    this.yaris.acik = (ad) => A.acik('yarislar', ad);
    this.is.acik = (ad) => A.acik('isler', ad);
    b.sahne.add(this.kapilar.grup, ...Object.values(this.isaretler).map((i) => i.kok));
    this.harita = { oyuncu: { x: 0, z: 0, yon: 0 }, aracta: false, bakis: 0, hiz: 0, arac: { x: 0, z: 0, yon: 0 }, hedef: null, rota: [], simgeler: [], rakipler: [], arama: null };
  }

  /** Kişilerin modelleri oyun açıldıktan sonra sessizce yüklenir. */
  async kisileriYukle(): Promise<void> {
    for (const k of this.kisiler) await k.yukle(this.b.varlik).catch((h) => console.error('Kişi yüklenemedi', h));
  }

  get konusuyor(): boolean { return !!this.gorevler.konusma; }

  get para(): number { return this.filo.para; }

  /** Yarışan rakipler ya da güvenlik ekipleri; şehrin geri kalanı onları görür ve çizer. */
  get digerAraclar(): { arac: Arac; renk: string; tepe?: boolean }[] {
    return this.yaris.suruyor ? this.yaris.surenler.filter((y) => y.ad !== null) : [...this.aranma.guvenlik.araclar, ...this.is.saha.araclar];
  }

  // --- Araçlar ve garaj ---

  /** Oyuncunun aracını verilen araca dönüştürür; yeri değişmez. */
  private aracKur(g: GarajAraci): void {
    const { arac, aracModeli } = this.b;
    arac.turSec(g.tur);
    Object.assign(arac.durum, { motor: g.motor, fren: g.fren, hasar: g.hasar });
    aracModeli.gorunusSec(g.renk, g.jant);
    aracModeli.hasarGoster(g.hasar);
  }

  /** Sürerken biriken hasarı aracın kaydına işler. */
  private hasarYaz(): void { if (!this.garaj.yer && !this.filo.gecici) this.filo.simdiki.hasar = this.b.arac.durum.hasar; }

  /** Yayanın yanında duran, binebileceği trafik aracı. */
  alinabilir(): TrafikAraci | null {
    const { binis, oyuncu: o, yasam } = this.b;
    if (binis.durum !== 'yaya' || o.durum !== 'yerde' || o.egik || this.yaris.suruyor || this.konusuyor || this.filo.gecici) return null;
    return yasam().trafik.alinabilir(o.konum.x, o.konum.z);
  }

  /** Trafikteki araca biner: sürücü iner, oyuncunun kendi aracı garaja çekilir ve aranma başlar. */
  aracAl(a: TrafikAraci): void {
    const { arac, binis, oyuncu: o, yasam, arayuz, tasindi } = this.b, ilk = !this.filo.odunc;
    this.hasarYaz();
    this.filo.odunc = { ...yeniArac(a.tur), renk: `#${a.renk}` };
    yasam().trafik.cikar(a);
    this.aracKur(this.filo.odunc);
    arac.isinla(this.v.set(a.x, a.y + 0.03, a.z), a.yon);
    const yatay = this.b.kamera.yatay, dikey = this.b.kamera.dikey;
    tasindi();
    this.b.kamera.yatay = yatay; this.b.kamera.dikey = dikey;
    // Sürücü, oyuncunun karşı tarafından inip uzaklaşır.
    const sx = Math.cos(a.yon), sz = -Math.sin(a.yon), s = (o.konum.x - a.x) * sx + (o.konum.z - a.z) * sz > 0 ? -1 : 1, u = a.yari + 0.55;
    yasam().yayalar.indir(a.x + sx * s * u, a.z + sz * s * u, sx * s, sz * s);
    binis.kapiyaGit();
    this.aranma.suc('aracAlma');
    if (ilk) arayuz.bildir(t('hud.aracAlindi'));
  }

  private garajAc(yer: (typeof GARAJ_ADLARI)[number]): void {
    this.is.iadeEt(false);
    this.hasarYaz();
    this.garajOncesi = this.noktaAl();
    this.b.gecis.iptal();
    for (const i of Object.values(this.isaretler)) i.gizle();
    this.b.arayuz.goster('garaj');
    this.garaj.ac(yer);
  }

  garajIsi(d: GarajIsi): void {
    if (!this.garaj.yer) return;
    if (d.is !== 'cik') { this.garaj.is(d); return; }
    const n = this.garajOncesi!, tur = this.filo.simdiki.tur;
    this.garaj.kapat(d.aracla);
    // Yeni araçla çıkan, garajın önündeki yolda ve direksiyonda başlar.
    const yeni = d.aracla && (tur !== this.filo.simdiki.tur || !n.aracta), k = n.oyuncu;
    this.yerlestir(yeni ? { ...n, arac: yerKaydi(yoldaYer(k.x, k.z)), aracta: true } : n);
    if (this.b.binis.aracta) this.kamerayiArkayaAl();
    this.kaydet();
    this.b.oyunaDon();
  }

  /** Yakalanma ekranından sonra: kendi aracıyla en yakın başlangıç yerinde sürer. */
  yakalanmaDevam(): void {
    this.aranma.guvenlik.temizle();
    this.silah.temizle();
    this.b.oyuncu.dinlen();
    this.hasarYaz();
    this.filo.odunc = null;
    this.aracKur(this.filo.simdiki);
    const o = this.b.oyuncu, y = enYakinYer(o.konum.x, o.konum.z);
    this.yerlestir({ oyuncu: yerKaydi(y.oyuncu), aracta: false, arac: yerKaydi(y.arac) });
    this.kaydet();
  }

  // --- Oyuna başlama ve kayıt ---

  yeni(yuva: number): void {
    this.temizle();
    this.yuva = yuva;
    this.sure = 0;
    this.filo.bastan();
    this.aracKur(this.filo.simdiki);
    this.kosular = {};
    this.is.isler = {};
    this.is.aletler.kur([]);
    this.isim = this.b.ayar.deger.isim || HAZIR_ISIM[this.b.ayar.deger.karakter];
    this.gardirop.clear();
    this.giyin({ ...ILK_GIYSI });
    this.silah.silahlik.bosalt();
    this.gorevler.kur([], null);
    this.turYenile();
    this.b.cevre.bastan();
    this.b.arayuz.para.sifirla();
    this.kayitBekliyor = true;
  }

  /** Kaydı açar: önce yerler, sonra çevre kurulunca 'yerlesim' denetimi. */
  ac(yuva: number, k: Kayit): void {
    this.temizle();
    this.yuva = yuva;
    const F = this.filo;
    F.para = k.para;
    F.araclar = k.araclar.length ? k.araclar.map(({ tur, renk, jant, motor, fren, hasar }) => ({ tur, renk, jant, motor, fren, hasar })) : [yeniArac('sedan')];
    F.etkin = k.etkinArac;
    F.odunc = k.odunc && { ...k.odunc };
    this.sure = k.sure;
    this.kosular = structuredClone(k.yarislar);
    this.gorevler.kur(k.bitenGorevler, k.etkinGorev);
    this.turYenile();
    // Yarım kalan adım baştan kurulur; süresi de baştan başlar.
    this.gorevler.yenidenDene();
    this.is.isler = structuredClone(k.isler);
    this.is.aletler.kur(k.aletler);
    this.isim = k.isim || HAZIR_ISIM[k.karakter];
    this.gardirop.clear();
    for (const g of k.gardirop) this.gardirop.add(g);
    this.giyin({ ...k.giysi });
    this.silah.silahlik.kur(k.silahlik);
    this.aracKur(F.simdiki);
    this.is.hazirla();
    const a = k.araclar[k.etkinArac] ?? yerKaydi(YERLER.mahalle.arac);
    this.yerlestir({ oyuncu: k.oyuncu, aracta: k.aracta, arac: a });
    this.b.oyuncu.can = k.can;
    this.b.oyuncu.enerji = k.enerji;
    this.b.cevre.bastan(k.saat, k.hava);
    this.b.arayuz.para.sifirla();
    if (k.aranma) this.aranma.guvenlik.aranma.kur(k.aranma, k.oyuncu.x, k.oyuncu.z);
    if (this.gorevler.suruyor) { this.is.adimBasla(false); this.b.arayuz.suren = 'gorev'; }
  }

  /** Çevredeki duvarlar kurulduktan sonra: kayıttaki yer artık uygun değilse en yakın başlangıç yerine geçer. */
  yeriDenetle(): void {
    const { oyuncu: o, binis, fizik } = this.b, k = o.konum;
    if (binis.aracta) return;
    fizik.adimla();
    // Eski sürüm oyuncuyu yere biraz gömülü kaydedebiliyordu.
    const yer = zeminY(k.x, k.z);
    if (k.y < yer && k.y > yer - 0.6) { o.isinla(this.v.set(k.x, yer + 0.03, k.z), o.yon); this.b.tasindi(); }
    if (k.y < yer - 0.6 || !fizik.sigar(this.v.set(k.x, k.y + 0.04, k.z), oyuncuAyar.boy, oyuncuAyar.yaricap, o.carpisan)) { const y = enYakinYer(k.x, k.z).oyuncu; o.isinla(y.konum, y.yon); this.b.tasindi(); }
    if (this.gorevler.etkin) this.noktaKoy();
  }

  private yerlestir(n: Nokta): void {
    const { oyuncu, arac, binis } = this.b, a = n.arac;
    binis.sifirla();
    const y: Yer = suDerinligi(a.x, a.z) > 0.4 ? yoldaYer(a.x, a.z) : { konum: new THREE.Vector3(a.x, Math.max(a.y, zeminY(a.x, a.z) + 0.03), a.z), yon: a.yon };
    arac.isinla(y.konum, y.yon);
    oyuncu.isinla(new THREE.Vector3(n.oyuncu.x, n.oyuncu.y, n.oyuncu.z), n.oyuncu.yon);
    if (n.aracta) { binis.hemenBin(); oyuncu.aractaKonum(arac.konum, arac.yon); }
    this.b.tasindi();
  }

  private noktaAl(): Nokta {
    const { oyuncu: o, arac: a, binis } = this.b;
    return { oyuncu: { x: o.konum.x, y: o.konum.y, z: o.konum.z, yon: o.yon }, aracta: binis.durum === 'surus', arac: { x: a.konum.x, y: a.konum.y, z: a.konum.z, yon: a.yon } };
  }
  private noktaKoy(): void { this.baslangicNoktasi = this.noktaAl(); }

  /** Havada, tırmanırken, yarışta ya da konuşurken kayıt alınmaz; ilk uygun anda alınır. */
  private get guvenli(): boolean {
    const { oyuncu: o, binis } = this.b;
    return !this.yaris.suruyor && !this.konusuyor && !this.basarisizlik && !this.garaj.yer && !this.b.foto.acik && !this.aranma.yakalandi && (binis.durum === 'surus' || (binis.durum === 'yaya' && (o.durum === 'yerde' || o.durum === 'yuzuyor')));
  }

  kaydet(): void {
    if (this.yuva === null) return;
    if (!this.guvenli) { this.kayitBekliyor = true; return; }
    this.kayitBekliyor = false;
    this.kayitZ = KAYIT_ARASI;
    this.hasarYaz();
    const n = this.noktaAl(), { oyuncu: o, ayar, kayitlar, arayuz } = this.b, F = this.filo;
    void kayitlar.kaydet(this.yuva, {
      surum: 1, tarih: Date.now(), sure: this.sure, karakter: ayar.deger.karakter, para: this.para, can: Math.max(1, o.can), enerji: o.enerji, oyuncu: n.oyuncu, aracta: n.aracta,
      araclar: F.araclar.map((a) => ({ ...a, ...n.arac })), etkinArac: F.etkin, odunc: F.odunc && { ...F.odunc }, aranma: this.aranma.guvenlik.aranma.kademe, bitenGorevler: [...this.gorevler.biten], etkinGorev: this.gorevler.etkin && { ...this.gorevler.etkin }, isim: this.isim, aletler: [...this.is.aletler.bulunan], isler: structuredClone(this.is.isler), giysi: { ...this.giysi }, gardirop: [...this.gardirop], silahlik: this.silah.silahlik.kayit(), yarislar: structuredClone(this.kosular),
      saat: this.b.cevre.saat, hava: this.b.cevre.hava.simdi,
    }).then((tamam) => arayuz.kaydedildi(tamam));
  }

  /** Ana menüye dönerken: yarış bırakılır, oyun kaydedilir. */
  kapat(): void {
    if (this.yaris.suruyor) this.yarisiKapat();
    if (this.aranma.yakalandi) this.b.oyuncu.dinlen();
    if (this.garaj.yer) { this.garaj.kapat(false); this.yerlestir(this.garajOncesi!); }
    this.gorevler.konusma = null;
    this.kaydet();
    this.temizle();
  }

  private temizle(): void {
    this.yarisiKapat();
    this.is.temizle();
    this.silah.temizle();
    this.gorevler.birak();
    this.sonZ = 0;
    this.aranma.guvenlik.temizle();
    this.aranma.yakalandi = this.garajOncesi = null;
    this.yuva = null;
    this.konusulan = this.yakinKisi = this.isaretYeri = this.basarisizlik = this.baslangicNoktasi = null;
    this.kayitBekliyor = false;
    this.kayitZ = KAYIT_ARASI;
    this.rotaHedef = '';
    this.rota = { noktalar: [], boy: 0 };
    this.sonucZ = this.baygunZ = 0;
    this.b.arayuz.suren = null;
    this.b.arayuz.konusma.goster(null);
    this.b.konusma.sus();
    for (const i of Object.values(this.isaretler)) i.gizle();
  }

  // --- Yarış ---

  private kartYarisi: YarisAdi = 'carsiTuru';

  private yarisKartiAc(ad: YarisAdi): void {
    const V = YARISLAR[ad], k = this.kosular[ad], boy = kmYaz(this.yaris.uzunluk(ad)), satirlar: [string, string][] = [
      [t('yaris.bicim'), t(`bicim.${V.bicim}`)], [t('yaris.zorluk'), t(`zorluk.${V.zorluk}` as 'zorluk.1')],
      [t('yaris.uzunluk'), V.bicim === 'tur' ? t('yaris.uzunlukD', { tur: V.tur, km: boy }) : V.bicim === 'eleme' ? t('yaris.uzunlukE', { ilk: V.elemeIlk!, sn: V.elemeArasi! }) : boy],
    ];
    if (V.rakipler.length) satirlar.push([t('yaris.rakip'), V.rakipler.map((r) => r.ad).join(', ')]);
    if (V.sureSiniri) satirlar.push([t('yaris.sureSiniri'), t('yaris.saniye', { sn: V.sureSiniri })]);
    if (V.hedefler) V.hedefler.forEach((h, i) => satirlar.push([t(`madalya.${MADALYALAR[i]}`), `${V.bicim === 'drift' ? puanYaz(h) : sureYaz(h, 0)}  ·  ${paraYaz(V.oduller[i])}`]));
    else satirlar.push([t('yaris.oduller'), V.oduller.map((o, i) => `${i + 1}. ${paraYaz(o)}`).join('   ')]);
    satirlar.push([t('yaris.rekor'), this.rekorYaz(ad, k)]);
    this.kartYarisi = ad;
    this.b.arayuz.yarisKartiAc({ ad: t(V.ad), satirlar, not: t(`yaris.not.${V.bicim}`) });
  }

  private rekorYaz(ad: YarisAdi, k: YarisKaydi | undefined): string {
    const V = YARISLAR[ad], derece = k?.enIyiSira ? (V.hedefler ? (k.enIyiSira <= 3 ? t(`madalya.${MADALYALAR[k.enIyiSira - 1]}`) : '') : t('yaris.siraKisa', { sira: k.enIyiSira })) : '';
    const deger = V.bicim === 'drift' ? (k?.enIyiPuan ? puanYaz(k.enIyiPuan) : '') : k?.enIyi ? sureYaz(k.enIyi) : '';
    return [deger, derece].filter(Boolean).join(' · ') || t('yaris.yok');
  }

  yarisBasla(): void {
    if (!this.yaris.suruyor) this.kaydet();
    if (!this.gorevler.suruyor) this.is.iadeEt(false);
    this.is.yarisBasliyor();
    this.silah.temizle();
    this.sonucZ = 0;
    this.yaris.baslat(this.yaris.suruyor ? this.yaris.ad : this.kartYarisi);
    this.kapilar.guncelle(this.yaris, 0);
    this.b.arayuz.suren = 'yaris';
    this.kamerayiArkayaAl();
    this.b.oyunaDon();
  }

  /** Yarıştan çıkar ya da sonuç ekranını kapatır. */
  yarisBirak(): void {
    this.yarisiKapat();
    this.kaydet();
    this.b.oyunaDon();
  }

  private yarisiKapat(): void {
    this.yaris.bitir();
    this.kapilar.gizle();
    this.sonucZ = 0;
    if (this.b.arayuz.suren === 'yaris') this.b.arayuz.suren = this.gorevler.etkin ? 'gorev' : this.gorevler.is ? 'is' : null;
  }

  private yarisBitti(): void {
    const Y = this.yaris, V = Y.veri, o = Y.oyuncu, e = this.kosular[Y.ad] ?? { enIyi: null, enIyiTur: null, enIyiSira: null, enIyiPuan: null, kosulan: 0 };
    const madalya = Y.madalya(), sira = V.hedefler ? (madalya < 0 ? null : madalya + 1) : Y.sonuclar.findIndex((s) => s.ad === null) + 1, odul = sira ? V.oduller[sira - 1] ?? 0 : 0;
    const sure = V.bicim === 'eleme' || V.bicim === 'drift' ? null : o.bitis, puan = V.bicim === 'drift' ? Y.drift.toplam : null, tur = V.bicim === 'tur' ? o.enIyiTur : null;
    const enAz = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.min(a, b));
    const rekor = (sure !== null && e.enIyi !== null && sure < e.enIyi) || (puan !== null && e.enIyiPuan !== null && puan > e.enIyiPuan);
    this.kosular[Y.ad] = { enIyi: enAz(e.enIyi, sure), enIyiTur: enAz(e.enIyiTur, tur), enIyiSira: enAz(e.enIyiSira, sira), enIyiPuan: puan === null ? e.enIyiPuan : Math.max(puan, e.enIyiPuan ?? 0) || null, kosulan: e.kosulan + 1 };
    this.filo.para += odul;
    this.is.yarisSonucu(Y.ad, sira);
    this.kayitBekliyor = true;
    this.sonucZ = 1.4;
    const satirlar: string[] = [];
    if (tur !== null) satirlar.push(t('yaris.enIyiTur', { sure: sureYaz(tur) }));
    if (puan !== null && Y.drift.enUzun) satirlar.push(t('yaris.enUzunDrift', { puan: puanYaz(Y.drift.enUzun) }));
    this.sonuc = {
      ad: t(V.ad), satirlar, rekor, odul,
      baslik: V.hedefler ? (madalya < 0 ? t('yaris.madalyaYok') : t('yaris.madalya', { ad: t(`madalya.${MADALYALAR[madalya]}`) })) : t(sira === 1 ? 'yaris.kazandin' : V.bicim === 'eleme' ? 'yaris.elendin' : 'yaris.bitirdin', { sira: sira! }),
      liste: V.hedefler
        ? [...V.hedefler.map((h, i) => ({ no: '', renk: MADALYA_RENGI[i], ad: t(`madalya.${MADALYALAR[i]}`), deger: puan === null ? sureYaz(h) : puanYaz(h), ben: false })), { no: '', renk: OYUNCU_RENGI, ad: t('yaris.sen'), deger: puan === null ? sureYaz(sure!) : puanYaz(puan), ben: true }]
        : Y.sonuclar.map((s, i) => ({ no: String(i + 1), renk: s.renk, ad: s.ad ?? t('yaris.sen'), ben: s.ad === null, deger: V.bicim === 'eleme' ? (!s.tahmin ? t('yaris.elendiAn', { sure: sureYaz(s.sure, 0) }) : t(Y.surenler.length === 1 ? 'yaris.sonKalan' : 'yaris.kaldi')) : (s.tahmin ? '~' : '') + sureYaz(s.sure) })),
    };
  }
  private sonuc!: YarisSonu;

  // --- Görev ---

  /** Yeni adım: dünyadaki iş kurulur, yeniden deneme noktası konur. */
  private adimBasladi(): void {
    const e = this.gorevler.etkin;
    this.is.adimBasla();
    this.noktaKoy();
    if (e?.adim === 0) { const V = gorevVerisi(e.ad); this.b.arayuz.suren = 'gorev'; this.b.arayuz.basariGoster(t(`gorev.bolum${V.bolum}` as 'gorev.bolum1'), t(gorevAdi(e.ad)), ''); }
    else this.b.ses.cal('adim');
    this.kaydet();
  }

  private gorevBitti(ad: GorevAdi, odul: number): void {
    const V = gorevVerisi(ad), F = this.filo, { arayuz, ses } = this.b, son = ad === GOREV_ADLARI[GOREV_ADLARI.length - 1] && odul > 0;
    let ek = '';
    F.para += odul;
    this.baslangicNoktasi = null;
    this.turYenile();
    this.is.kapat();
    arayuz.suren = null;
    if (odul && V.odulArac) {
      // Ödül araç, elindeki emanet aracın kendisidir; sende varsa karşılığı para olarak verilir.
      if (F.sahip(V.odulArac) < 0) { F.araclar.push({ ...yeniArac(V.odulArac), ...(F.gecici ?? {}) }); F.etkin = F.araclar.length - 1; F.gecici = F.odunc = null; ek = `  ·  ${t('gorev.aracOdulu', { ad: t(`arac.${V.odulArac}`) })}`; }
      else { F.para += ARAC_KARSILIGI; ek = `  ·  ${t('gorev.aracPara', { para: paraYaz(ARAC_KARSILIGI) })}`; }
    }
    if (odul && V.odulSilah) { this.silah.silahlik.ver(V.odulSilah, SILAHLAR[V.odulSilah].sarjor * 2); ek += `  ·  ${t('gorev.aracOdulu', { ad: t(`silah.${V.odulSilah}`) })}`; }
    ses.cal('basari');
    arayuz.basariGoster(t('gorev.tamam'), t(gorevAdi(ad)), odul ? `+${paraYaz(odul)}${ek}` : t('gorev.odulAlindi'));
    if (son) this.sonZ = 4.5;
    this.kaydet();
  }

  /** Süren adımı başladığı yerden yineler. */
  gorevYeniden(): Nokta | null {
    this.basarisizlik = null;
    this.baygunZ = 0;
    this.gorevler.yenidenDene();
    this.aranma.guvenlik.temizle();
    this.silah.temizle();
    const n = this.baslangicNoktasi;
    if (n) this.yerlestir(n);
    this.b.oyuncu.dinlen();
    this.is.yeniden();
    return n;
  }

  gorevBirak(): void {
    this.basarisizlik = null;
    this.baygunZ = 0;
    const isti = !!this.gorevler.is, veren = this.gorevler.etkin && gorevVerisi(this.gorevler.etkin.ad).veren;
    if (this.gorevler.adim?.tur === 'kac') this.aranma.guvenlik.temizle();
    this.silah.temizle();
    this.gorevler.birak();
    this.is.kapat();
    this.baslangicNoktasi = null;
    this.b.arayuz.suren = null;
    const o = this.b.oyuncu;
    if (o.durum === 'baygin') { o.baslangicSec(enYakinYer(o.konum.x, o.konum.z).oyuncu); o.yenidenBasla(); this.b.tasindi(); }
    this.b.arayuz.bildir(isti ? t('is.birakildi') : t('gorev.birakildi', { kisi: veren ? t(kisiAdi(veren as KisiAdi)) : '' }));
    this.kaydet();
    this.b.oyunaDon();
  }

  konusmaIlerle(): void {
    if (!this.konusuyor) return;
    this.gorevler.devam();
    if (this.konusuyor) this.konusmaYaz(); else this.konusmaKapat();
  }

  private konusmaAc(k: Kisi): void {
    const { oyuncu: o, fizik, gecis, arayuz } = this.b;
    this.konusulan = k;
    this.silah.kilifla();
    this.gorevler.konus(k.no, k.veri.selam as MetinAnahtari);
    o.hiz.set(0, 0, 0);
    o.dogrul();
    o.yon = Math.atan2(k.konum.x - o.konum.x, k.konum.z - o.konum.z);
    // Kamera, karakterin boş olan omzunun arkasına geçer.
    const bas = this.v.set(o.konum.x, o.konum.y + 1.6, o.konum.z), yan = (s: number) => fizik.kureKaydir(bas, this.v2.set(Math.cos(o.yon) * s, 0, -Math.sin(o.yon) * s), 0.2, 1.4, o.carpisan);
    this.konusmaTarafi = yan(-1) >= yan(1) - 0.05 ? -1 : 1;
    gecis.basla();
    arayuz.istemGoster(null, 'etkilesim');
    this.konusmaYaz();
  }

  private konusmaYaz(): void {
    const k = this.gorevler.konusma!, [kisi, metin] = k.satirlar[k.no], tur = this.b.girdi.tur, o = this.b.oyuncu, konusan = this.kisiler.find((x) => x.no === kisi);
    // Kalabalık bir konuşmada kamera, konuşana döner.
    if (konusan && konusan !== this.konusulan && konusan.konum.distanceTo(o.konum) < 14) { this.konusulan = konusan; o.yon = Math.atan2(konusan.konum.x - o.konum.x, konusan.konum.z - o.konum.z); }
    const dil = this.b.ayar.deger.konusmaDili, ad = { ad: this.isim }, { model, ses: [perde, hiz] } = kisiVerisi[kisi as KisiAdi];
    const sonra = k.satirlar[k.no + 1];
    if (sonra) this.b.konusma.hazirla(sonra[1], kisiVerisi[sonra[0] as KisiAdi].model === 'kadin');
    // Ses çıkmıyorsa söz yazıyla kalır.
    if (!this.b.konusma.soyle(metin, ad, { kadin: model === 'kadin', perde, hiz })) this.b.ses.cal('tik');
    this.b.arayuz.konusma.goster({ ad: t(kisiAdi(kisi)), yazi: soz(metin, ad, dil), alt: dil === 'tr' ? '' : t(metin, ad), tus: tur === 'dokunma' ? '' : tur === 'gamepad' ? 'A' : 'E' });
  }

  private konusmaKapat(): void {
    this.b.arayuz.konusma.goster(null);
    this.b.konusma.sus();
    this.b.gecis.basla();
    this.b.kamera.yatay = this.b.oyuncu.yon + Math.PI;
    this.b.kamera.dikey = -0.12;
    this.konusulan = null;
    if (this.gorevler.etkin) this.b.arayuz.suren = 'gorev';
    if (this.kayitBekliyor) this.kaydet();
  }

  /** Konuşurken omuz üstünden bakan kamera. */
  konusmaKamerasi(): void {
    const { oyuncu: o, goruntu, fizik } = this.b, k = this.konusulan!, s = this.konusmaTarafi, dx = Math.sin(o.yon), dz = Math.cos(o.yon), bas = this.v.set(o.konum.x, o.konum.y + 1.62, o.konum.z);
    const hedef = this.v2.set(dz * s * 0.72 - dx * 1.05, 0.02, -dx * s * 0.72 - dz * 1.05), uz = hedef.length(), d = fizik.kureKaydir(bas, hedef.divideScalar(uz), 0.16, uz, o.carpisan);
    goruntu.position.copy(bas).addScaledVector(hedef, Math.max(0.35, d - 0.02));
    goruntu.fov = 44;
    goruntu.updateProjectionMatrix();
    goruntu.lookAt(k.konum.x - dz * s * 0.12, k.konum.y + k.goz - 0.16, k.konum.z + dx * s * 0.12);
  }

  // --- Yol tarifi ---

  isaretKoy(y: { x: number; z: number } | null): void {
    this.isaretYeri = y;
    this.rotaZ = 0;
    this.rotaYenile(0);
    this.haritaDoldur();
  }

  /** Adım direksiyonda yapılıyor ama oyuncu yaya: önce araca dönmeli. */
  private get aracaDon(): boolean {
    const a = this.gorevler.adim, uz = Math.hypot(this.b.arac.konum.x - this.b.oyuncu.konum.x, this.b.arac.konum.z - this.b.oyuncu.konum.z);
    return !!a && !this.b.binis.aracta && (a.tur === 'arac' || ['cek', 'takip', 'yolcu', 'yaris'].includes(a.tur) || a.nasil === 'arac' || (a.tur === 'teslim' && a.nasil !== 'yaya')) && uz < 400;
  }

  /** Oyuncunun seçtiği görev türü; kapandıysa oynanabilen ilk tür. Görev bitince, tür seçilince ve yönetimden bir şey açılıp kapanınca yenilenir. */
  turYenile(): void {
    const A = this.b.acikGorevler;
    this.gorevler.tur = gecerliTur(this.b.ayar.deger.gorevTuru, this.gorevler.biten, A);
    this.is.aletler.acik = A.turAcik('aletler');
    this.rotaZ = 0;
  }
  turSec(tur: GorevTuru): void {
    this.b.ayar.degistir({ gorevTuru: tur });
    this.gorevler.secili = this.isaretYeri = null;
    this.turYenile();
  }

  /** İş, yarış ya da alet avı seçiliyken yol tarifinin gösterdiği yer: önce yapılmamışların en yakını. */
  private turHedefi(): { x: number; z: number; tur: 'gorev'; r: number; oneri: string } | null {
    const o = this.b.oyuncu.konum, { tur } = this.gorevler, en = <T>(l: readonly T[], yer: (a: T) => { x: number; z: number }, bitti: (a: T) => boolean) => {
      const kalan = l.filter((a) => !bitti(a)), uz = (a: T) => { const y = yer(a); return Math.hypot(y.x - o.x, y.z - o.z); };
      return (kalan.length ? kalan : l).reduce<T | null>((e, a) => (e === null || uz(a) < uz(e) ? a : e), null);
    };
    if (tur === 'isler') {
      const yer = (i: (typeof IS_ADLARI)[number]) => ({ x: ISLER[i].yer[0], z: ISLER[i].yer[1] }), i = en(IS_ADLARI.filter(this.is.acik), yer, (a) => !!this.is.isler[a]?.yapilan);
      return i && { ...yer(i), tur: 'gorev', r: 0, oneri: t(ISLER[i].ad as MetinAnahtari) };
    }
    if (tur === 'yarislar') {
      const yer = (y: (typeof YARIS_ADLARI)[number]) => this.yaris.basvuruYeri(y), y = en(YARIS_ADLARI.filter(this.yaris.acik), yer, (a) => yarisKazanildi(this.kosular[a])), p = y && yer(y);
      return p && { x: p.x, z: p.z, tur: 'gorev', r: 0, oneri: t(YARISLAR[y].ad) };
    }
    const y = tur === 'aletler' ? this.is.aletler.aramaYeri(o.x, o.z) : null;
    return y && { ...y, tur: 'gorev', r: 0, oneri: t('gorevTuru.aletAra') };
  }

  private hedefYeri(): { x: number; z: number; tur: 'gorev' | 'isaret'; kisi?: Kisi; r?: number; oneri?: string } | null {
    if (this.yaris.suruyor) return null;
    const G = this.gorevler, no = G.hedefKisi(), k = no ? this.kisiler.find((k) => k.no === no) : undefined, a = this.b.arac.konum, is = this.is.saha.is, y = is?.hedef();
    const g = this.aracaDon ? { x: a.x, z: a.z, tur: 'gorev' as const } : k ? { x: k.konum.x, z: k.konum.z, tur: 'gorev' as const, kisi: k } : y ? { ...y, tur: 'gorev' as const, r: is!.isaretR } : null;
    // Oyuncunun kendi işareti, süren görev yoksa yeni görev önerisinden önce gelir.
    return G.suruyor ? g : this.isaretYeri ? { ...this.isaretYeri, tur: 'isaret' } : g ?? this.turHedefi();
  }

  private rotaYenile(dt: number): void {
    const h = this.hedefYeri(), no = h ? `${h.tur}${h.kisi?.no ?? ''}${h.kisi ? '' : Math.round(h.x / 6)},${h.kisi ? '' : Math.round(h.z / 6)}${this.b.binis.aracta}` : '';
    if ((this.rotaZ -= dt) > 0 && no === this.rotaHedef) return;
    this.rotaZ = 0.7;
    this.rotaHedef = no;
    const k = this.b.oyuncu.konum;
    this.rota = h ? rotaBul([k.x, k.z], [h.x, h.z], this.b.binis.aracta) : { noktalar: [], boy: 0 };
  }

  /** Yol tarifinin götürdüğü kişi ve varsa öbür koldan görev veren kişi; ikisinin de başında işaret durur. */
  private gorevVerenler(): (Kisi | undefined)[] {
    const G = this.gorevler, ana = G.anaKisi(), yan = G.yanKisi(), g = G.hedefKisi() ?? ana;
    return [g, [ana, yan].find((k) => k && k !== g)].map((no) => this.kisiler.find((k) => k.no === no));
  }

  private haritaDoldur(): void {
    const H = this.harita, { oyuncu: o, arac: a, binis, kamera, aracKamera } = this.b, h = this.hedefYeri(), Y = this.yaris;
    Object.assign(H.oyuncu, { x: o.konum.x, z: o.konum.z, yon: o.yon });
    Object.assign(H.arac, { x: a.konum.x, z: a.konum.z, yon: a.yon });
    H.aracta = binis.aracta;
    H.bakis = (binis.aracta ? aracKamera.yatay : kamera.yatay) + Math.PI;
    H.hiz = binis.aracta ? Math.abs(a.ileriHiz) : 0;
    H.hedef = h && { x: h.x, z: h.z, tur: h.tur };
    H.rota = Y.suruyor ? Y.hat.yol.n : this.rota.noktalar;
    const s: HaritaDurumu['simgeler'] = this.cesmeler.map(([x, z]) => ({ x, z, tur: 'cesme' as Simge }));
    if (Y.suruyor) { if (Y.durum !== 'bitti') { const p = Y.hat.nokta(Y.kapiYeri(Y.siradakiKapi), 0); s.push({ x: p.x, z: p.z, tur: 'kapi' }); } } else {
      for (const g of GARAJ_ADLARI) s.push({ x: GARAJLAR[g].x, z: GARAJLAR[g].z, tur: 'garaj' });
      for (const d of DUKKANLAR) s.push({ x: d[0], z: d[1], tur: 'giyim' });
      for (const d of SILAH_DUKKANLARI) s.push({ x: d[0], z: d[1], tur: 'silah' });
      for (const y of this.is.aletler.yakindakiler(o.konum.x, o.konum.z)) s.push({ ...y, tur: 'alet' });
      if (!this.gorevler.suruyor) {
        for (const ad of YARIS_ADLARI.filter(Y.acik)) { const p = Y.basvuruYeri(ad); s.push({ x: p.x, z: p.z, tur: 'yaris' }); }
        for (const i of IS_ADLARI.filter(this.is.acik)) s.push({ x: ISLER[i].yer[0], z: ISLER[i].yer[1], tur: 'is' });
      } else for (const n of this.is.saha.is?.noktalar() ?? []) if (!h || Math.hypot(n.x - h.x, n.z - h.z) > 1) s.push({ x: n.x, z: n.z, tur: 'gorev' });
    }
    if (!this.gorevler.suruyor && !Y.suruyor) for (const k of this.gorevVerenler()) if (k && k !== h?.kisi) s.push({ x: k.konum.x, z: k.konum.z, tur: 'gorev' });
    if (this.isaretYeri && h?.tur !== 'isaret') s.push({ ...this.isaretYeri, tur: 'isaret' });
    H.simgeler = s;
    H.rakipler = Y.suruyor ? Y.surenler.filter((y) => y.ad !== null).map((y) => ({ x: y.arac.konum.x, z: y.arac.konum.z, renk: y.renk })) : [];
    this.aranma.haritaDoldur(H);
    this.silah.haritaDoldur(H);
  }

  // --- Oyun karesi ---

  /** Girdiyi ve yakındaki işleri değerlendirir. true: bu kare ekran değişti ya da konuşuluyor. */
  girdiKaresi(): Istem | 'mesgul' | null {
    const { girdi, binis, oyuncu: o, arac, arayuz, foto } = this.b;
    if (foto.acik) return 'mesgul';
    if (this.konusuyor) {
      if (girdi.al('etkilesim') || girdi.al('zipla') || girdi.al('bin')) this.konusmaIlerle();
      return 'mesgul';
    }
    const yaya = binis.durum === 'yaya' && o.durum === 'yerde', serbest = !this.yaris.suruyor && !this.aranma.araniyor;
    this.yakinKisi = yaya && serbest ? this.kisiler.reduce<Kisi | null>((en, k) => { const d = k.gizli ? Infinity : k.konum.distanceTo(o.konum); return d < KONUSMA_UZAKLIK && (!en || d < en.konum.distanceTo(o.konum)) ? k : en; }, null) : null;
    if (girdi.al('duzelt') && binis.durum === 'surus' && this.duzeltZ <= 0 && this.yaris.durum !== 'sayim' && this.yaris.durum !== 'bitti') this.aracDuzelt();
    if (this.yaris.suruyor) {
      if (girdi.al('bin')) arayuz.bildir(t('hud.yarisInilmez'));
      return null;
    }
    if (girdi.al('it')) this.is.it();
    const adimda = this.is.saha.is?.istem();
    if (adimda) {
      if (girdi.al('etkilesim')) { adimda.is(); return 'mesgul'; }
      return { yazi: adimda.yazi, eylem: 'etkilesim', simge: adimda.simge };
    }
    if (this.yakinKisi) {
      if (girdi.al('etkilesim')) { this.konusmaAc(this.yakinKisi); return 'mesgul'; }
      const s = this.gorevler.konusulunca(this.yakinKisi.no);
      return { yazi: s.gorev && this.gorevler.biten.has(s.gorev) ? t('hud.gorevTekrar', { ad: t(gorevAdi(s.gorev)) }) : t('hud.konus', { ad: t(kisiAdi(this.yakinKisi.no)) }), eylem: 'etkilesim', simge: 'konus' };
    }
    // Garaj ve yarış, aranırken kapalıdır.
    const surus = binis.durum === 'surus', garaj = (yaya || (surus && arac.kmsa < 25)) && !this.is.garajKapali ? GarajAkisi.yakin(o.konum.x, o.konum.z) : null;
    if (garaj) {
      if (this.aranma.araniyor) {
        if (girdi.al('etkilesim')) { const oldu = this.aranma.saklan(); arayuz.bildir(t(oldu ? 'garaj.saklandin' : 'garaj.yakindalar')); if (oldu) this.b.ses.cal('kapi'); }
        const para = this.aranma.saklanmaUcreti;
        return { yazi: para ? t('hud.saklan', { para: paraYaz(para) }) : t('hud.saklanBedava'), eylem: 'etkilesim', simge: 'garaj' };
      }
      if (girdi.al('etkilesim') && serbest) { this.garajAc(garaj); return 'mesgul'; }
      return { yazi: t('hud.garajGir', { ad: t(`garaj.${garaj}`) }), eylem: 'etkilesim', simge: 'garaj' };
    }
    if (yaya && serbest && this.dukkanda) {
      if (girdi.al('etkilesim')) { this.dukkanAc(); return 'mesgul'; }
      return { yazi: t('hud.giyimGir'), eylem: 'etkilesim', simge: 'giyim' };
    }
    if (yaya && serbest && this.silah.dukkanda) {
      if (girdi.al('etkilesim')) { this.b.ses.cal('kapi'); this.silah.birak(); arayuz.silahciAc(); return 'mesgul'; }
      return { yazi: t('hud.silahciGir'), eylem: 'etkilesim', simge: 'silah' };
    }
    const is = serbest && !this.gorevler.suruyor && (yaya || (surus && arac.kmsa < 15)) ? this.is.yakinIs(o.konum.x, o.konum.z, surus ? 6 : undefined) : null;
    if (is) {
      if (girdi.al('etkilesim')) { this.is.kartAc(is); return 'mesgul'; }
      return { yazi: t('is.iste', { ad: t(ISLER[is].ad as MetinAnahtari) }), eylem: 'etkilesim', simge: 'is' };
    }
    if (surus) {
      if (!this.gorevler.suruyor && serbest) {
        const y = this.yaris.yakinYaris(arac.konum.x, arac.konum.z);
        if (y.uzak < YARIS_UZAKLIK && arac.kmsa < 40) {
          if (girdi.al('etkilesim')) { this.yarisKartiAc(y.ad); return 'mesgul'; }
          return { yazi: t('hud.yarisGir', { ad: t(YARISLAR[y.ad].ad) }), eylem: 'etkilesim', simge: 'yaris' };
        }
      }
      const h = this.hedefYeri();
      if (h?.kisi && Math.hypot(h.x - arac.konum.x, h.z - arac.konum.z) < 14 && arac.kmsa < 25) return { yazi: t('hud.inKonus'), eylem: 'bin' };
    }
    return null;
  }

  private aracDuzelt(): void {
    const { arac } = this.b;
    this.duzeltZ = 2;
    this.b.ses.cal('adim');
    if (this.yaris.suruyor) this.yaris.yolaKoy(this.yaris.oyuncu);
    else { const y = yoldaYer(arac.konum.x, arac.konum.z); arac.isinla(y.konum, y.yon); }
    this.kamerayiArkayaAl();
    this.b.arayuz.bildir(t('hud.duzeltildi'));
  }

  private kamerayiArkayaAl(): void {
    const { aracKamera, arac, tasindi } = this.b;
    tasindi();
    aracKamera.sifirla(arac.yon + Math.PI, arac);
  }

  /** Araç çekerken kameranın fazladan uzaklığı. */
  get kameraPayi(): number { return this.is.saha.is?.kameraPayi ?? 0; }
  surusKomutu(k: SurusKomutu): SurusKomutu {
    if (this.aranma.yakalandi) return PARK;
    if (this.yaris.suruyor) return this.yaris.oyuncuKomutu(k);
    const pay = this.is.saha.is?.gazPayi ?? 1;
    return pay < 1 ? { ...k, gaz: k.gaz * pay } : k;
  }

  /** Fizik adımı: oyuncunun aracı ilerledikten sonra, dünya adımından önce. */
  adimla(): void {
    const { binis, oyuncu: o, arayuz } = this.b, Y = this.yaris, olay = Y.adimla(yuzeyBul);
    const G = this.gorevler;
    if (!Y.suruyor) {
      this.silah.adimla();
      this.aranma.adimla();
      // Görev ya da iş sürerken yakalanmak, o adımı başarısız kılar.
      if (this.aranma.yakalandi && G.suruyor) { this.aranma.yakalandi = null; this.basarisizlik ??= 'yakalandi'; }
      const s = this.is.adimla();
      if (!this.basarisizlik && !this.konusuyor && s) { if (s === 'bitti') G.ilerle(); else this.basarisizlik = s; }
    } else this.b.arac.sonCarpma = null;
    if (olay === 'tur' && Y.durum === 'kosu' && Y.oyuncu.gecilen > 1 && Y.veri.bicim === 'tur') arayuz.bildir(t('yaris.tur', { tur: Y.tur, toplam: Y.veri.tur }));
    if (olay === 'elendi') arayuz.bildir(t('yaris.elendi', { ad: Y.sonElenen! }));
    if (olay === 'yandi') arayuz.bildir(t('yaris.puanYandi'));
    if (olay === 'bitti') this.yarisBitti();
    if (!this.basarisizlik) G.adimla(binis.durum === 'surus', o.durum === 'baygin' && this.baygunZ > 1.9, Y.suruyor || this.b.foto.acik);
  }

  /** Fizikten sonra, çizimden önce. */
  kare(dt: number, ara: number): void {
    const { oyuncu: o, arayuz, binis, goruntu } = this.b, Y = this.yaris;
    this.sure += dt;
    this.duzeltZ -= dt;
    this.baygunZ = o.durum === 'baygin' ? this.baygunZ + dt : 0;
    if (o.durum === 'baygin') o.baslangicSec(enYakinYer(o.konum.x, o.konum.z).oyuncu);
    Y.araDeger(ara);
    this.aranma.guvenlik.araDeger(ara);
    this.aranma.kare(Y.suruyor);
    this.kapilar.guncelle(Y, dt);
    this.silah.kare(dt, ara);
    this.is.kare(dt, ara);
    if (this.isaretYeri && Math.hypot(this.isaretYeri.x - o.konum.x, this.isaretYeri.z - o.konum.z) < (binis.aracta ? 14 : 7)) { this.isaretYeri = null; arayuz.bildir(t('hud.isareteVardin')); }
    this.rotaYenile(dt);
    this.haritaDoldur();
    this.isaretleriKoy(dt, goruntu.position);
    this.panolar();
    if ((this.kayitZ -= dt) <= 0 || this.kayitBekliyor) { if (this.guvenli) this.kaydet(); else if (this.kayitZ <= 0) this.kayitBekliyor = true; }
    if (this.aranma.yakalandi) { arayuz.yakalandiAc(this.aranma.yakalandi); this.aranma.yakalandi = null; }
    else if (this.basarisizlik && this.gorevler.ad) { this.b.foto.kapat(); this.b.ses.cal('olmadi'); arayuz.basarisizAc({ ad: t(this.gorevler.ad), neden: t(`gorev.neden.${this.basarisizlik}`) }); }
    else if (this.sonucZ > 0 && (this.sonucZ -= dt) <= 0) arayuz.yarisSonuAc(this.sonuc);
    else if (this.sonZ > 0 && !this.konusuyor && (this.sonZ -= dt) <= 0) this.sonEkrani();
  }

  /** Kişiler ana menüde de nefes alsın. */
  kisiKaresi(dt: number): void {
    this.tamirhane.guncelle(this.b.oyuncu.konum, this.gorevler.biten, this.is.aletler.bulunan);
    for (const k of this.kisiler) k.guncelle(dt, this.b.oyuncu.konum);
  }

  private isaretYleri = new Map<string, number>();
  private isaretY(x: number, z: number): number {
    const no = `${x},${z}`, B = this.isaretYleri;
    let y = B.get(no);
    if (y === undefined) { if (B.size > 60) B.clear(); B.set(no, (y = ustY(x, z) + 0.06)); }
    return y;
  }

  private tamirhane: Tamirhane;
  private isaretleriKoy(dt: number, goz: THREE.Vector3): void {
    const I = this.isaretler, h = this.hedefYeri(), koy = (i: Isaret, x: number, z: number, y = this.isaretY(x, z)) => i.goster(x, y, z);
    const [kisi, yanK] = this.yaris.suruyor ? [] : this.gorevVerenler();
    if (kisi && kisi !== this.konusulan) koy(I.kisi, kisi.konum.x, kisi.konum.z, kisi.konum.y + 0.03); else I.kisi.gizle();
    if (yanK && yanK !== this.konusulan) koy(I.yan, yanK.konum.x, yanK.konum.z, yanK.konum.y + 0.03); else I.yan.gizle();
    if (h?.tur === 'gorev' && !h.kisi && h.r !== 0) { const r = (h.r ?? 1.5) / 1.5; I.gorev.kok.scale.set(r, 1, r); koy(I.gorev, h.x, h.z); } else I.gorev.gizle();
    if (h?.tur === 'isaret') koy(I.isaret, h.x, h.z); else I.isaret.gizle();
    const serbest = !this.yaris.suruyor && !this.aranma.araniyor, o = this.b.oyuncu.konum, yakin = this.yaris.yakinYaris(o.x, o.z);
    const is = this.is.yakinIs(o.x, o.z, 170);
    if (serbest && !this.gorevler.suruyor && is) koy(I.is, ISLER[is].yer[0], ISLER[is].yer[1]); else I.is.gizle();
    const giyim = DUKKANLAR.find((d) => Math.hypot(d[0] - o.x, d[1] - o.z) < 110);
    if (serbest && giyim) koy(I.giyim, giyim[0], giyim[1]); else I.giyim.gizle();
    const silah = SILAH_DUKKANLARI.find((d) => Math.hypot(d[0] - o.x, d[1] - o.z) < 130);
    if (serbest && silah) koy(I.silah, silah[0], silah[1]); else I.silah.gizle();
    if (serbest && !this.gorevler.suruyor && yakin.uzak < 260) { const p = this.yaris.basvuruYeri(yakin.ad); koy(I.yaris, p.x, p.z); } else I.yaris.gizle();
    const g2 = GARAJ_ADLARI.map((g) => GARAJLAR[g]).find((g) => Math.hypot(g.x - o.x, g.z - o.z) < 160);
    if (serbest && g2) koy(I.garaj, g2.x, g2.z); else I.garaj.gizle();
    for (const i of Object.values(I)) i.guncelle(dt, goz);
  }

  private panolar(): void {
    const { arayuz } = this.b, Y = this.yaris, G = this.gorevler, h = this.hedefYeri();
    arayuz.para.guncelle(this.para);
    arayuz.yaris.guncelle(Y.suruyor && Y.durum !== 'bitti' ? this.yarisBilgisi() : null);
    const a = G.adim, S = this.is.saha, uzak = h ? this.rota.boy : null, donus = this.aracaDon;
    if (Y.suruyor || this.konusuyor || this.b.foto.acik || (!a && !h)) arayuz.hedef.guncelle(null);
    else if (a) arayuz.hedef.guncelle({ ad: t(G.ad!) + (G.is && G.adimlar.length > 3 ? `  ${G.is.adim + 1}/${G.adimlar.length}` : ''), yazi: donus && a.tur !== 'arac' ? t('is.aracaBin') : t(S.is?.metin() ?? (a.hedef as MetinAnahtari), { yer: a.yerAdi ? t(a.yerAdi as MetinAnahtari) : '' }), uzak, kalan: G.kalan, bilgi: S.bilgi(), kotu: S.kotu });
    else if (h!.tur === 'isaret') arayuz.hedef.guncelle({ ad: t('hud.isaret'), yazi: '', uzak, kalan: null });
    else if (h!.oneri) arayuz.hedef.guncelle({ ad: t(`gorevTuru.${G.tur}`), yazi: h!.oneri, uzak, kalan: null });
    else arayuz.hedef.guncelle({ ad: t('gorev.yeni'), yazi: t('gorev.siradaki', { kisi: t(kisiAdi(h!.kisi!.no)) }), uzak, kalan: null });
  }

  // --- Günlük, giyim ve bitiş ---

  /** Oyuncu bir giyim dükkânının kapısında mı? */
  private get dukkanda(): boolean { const k = this.b.oyuncu.konum; return DUKKANLAR.some((d) => Math.hypot(d[0] - k.x, d[1] - k.z) < 1.9); }

  giyin(g: Giysi): void { this.giysi = g; this.b.giydir(g); }

  /** Dükkânda oyuncu sokağa döner; kamera onu önden gösterir. */
  private dukkanAc(): void {
    const o = this.b.oyuncu, y = yoldaYer(o.konum.x, o.konum.z).konum, dx = y.x - o.konum.x, dz = y.z - o.konum.z;
    o.hiz.set(0, 0, 0);
    o.dogrul();
    o.yon = Math.hypot(dx, dz) > 1.2 ? Math.atan2(dx, dz) : this.b.kamera.yatay;
    this.b.gecis.iptal();
    this.b.arayuz.kiyafetAc();
  }

  kiyafet(): KiyafetBilgisi {
    return {
      karakter: this.b.ayar.deger.karakter, para: this.para, giysi: this.giysi, gardirop: this.gardirop, dene: (g, k) => this.b.giydir(g, k),
      giy: (g, k) => {
        const simdi = this.b.ayar.deger.karakter, yeni = k !== simdi && !this.gardirop.has(oyuncuAdi(k)), fiyat = giysiFiyati(this.gardirop, g) + (yeni ? OYUNCU_FIYATI : 0);
        if (fiyat > this.para) return;
        this.filo.para -= fiyat;
        for (const tur of GIYSI_TURLERI) if (!sahipMi(this.gardirop, tur, g[tur])) this.gardirop.add(gardiropAdi(tur, g[tur]));
        // Eski oyuncu da gardıropta kalır: aralarında parasız geçilir.
        if (k !== simdi) { this.gardirop.add(oyuncuAdi(simdi)); this.gardirop.add(oyuncuAdi(k)); this.b.ayar.degistir({ karakter: k }); }
        this.giysi = g;
        this.b.giydir(g, k);
        if (fiyat) this.b.ses.cal('al');
        this.kaydet();
      },
    };
  }

  /** Ellerin boşta mı: konuşurken, fotoğraf çekerken ve yarışırken silah çekilmez. */
  get silahSerbest(): boolean { return !this.konusuyor && !this.b.foto.acik && !this.yaris.suruyor && !this.aranma.yakalandi && !this.basarisizlik; }

  /** Dükkândan çıkarken denenip alınmayanlar üstünden çıkar. */
  kiyafetCik(): void {
    this.b.giydir(this.giysi, this.b.ayar.deger.karakter);
    this.b.kamera.sifirla(this.b.oyuncu.yon);
    this.b.oyunaDon();
  }

  /** Görev günlüğünde yazanlar. */
  /** Görevler ekranı: biten görev yeniden oynanır, işe ve yarışa yol gösterilir. Süren görev varken düğmeler yoktur. */
  gorevBilgisi(): GorevBilgisi {
    const G = this.gorevler, git = (y: { x: number; z: number }) => ({ yazi: t('gunluk.goster'), yap: () => { this.isaretKoy({ x: y.x, z: y.z }); this.b.oyunaDon(); } });
    return gorevPanosu({ biten: G.biten, isler: this.is.isler, yarislar: this.kosular, aletler: this.is.aletler.bulunan, suren: G.etkin?.ad ?? null }, this.b.acikGorevler, this.b.ayar.deger.gorevTuru, (tur, ad) => {
      if (G.suruyor) return null;
      if (tur === 'isler') return git({ x: ISLER[ad as (typeof IS_ADLARI)[number]].yer[0], z: ISLER[ad as (typeof IS_ADLARI)[number]].yer[1] });
      if (tur === 'yarislar') return git(this.yaris.basvuruYeri(ad as (typeof YARIS_ADLARI)[number]));
      const g = ad as GorevAdi;
      return { yazi: t('gunluk.yeniden'), yap: () => { G.secili = g; this.isaretKoy(null); this.b.arayuz.bildir(t('gunluk.secildi', { kisi: t(kisiAdi(gorevVerisi(g).veren as KisiAdi)) })); this.b.oyunaDon(); } };
    });
  }

  /** Hikâye bitince: tamirhane açıldı, oyun sürüyor. */
  private sonEkrani(): void {
    const { arayuz, oyunaDon } = this.b, top = (l: number[]) => l.reduce((a, b) => a + b, 0), saat = Math.floor(this.sure / 3600), dk = Math.floor((this.sure % 3600) / 60);
    arayuz.kartAc({
      ust: t('gorev.tamam'), baslik: t('son.baslik'), yazi: [t('son.yazi', { ad: this.isim }), t('son.yazi2')],
      satirlar: [[t('son.sure'), `${saat ? `${saat} sa ` : ''}${dk} dk`], [t('son.alet'), `${this.is.aletler.bulunan.size}/${ALETLER.length}`], [t('son.is'), String(top(Object.values(this.is.isler).map((i) => i.yapilan)))], [t('son.yaris'), String(top(Object.values(this.kosular).map((k) => k.kosulan)))]],
      dugmeler: [[t('son.devam'), oyunaDon]],
    });
  }

  /** Yarış panosunda yazanlar; yarışın türüne göre değişir. */
  private yarisBilgisi(): YarisBilgisi {
    const Y = this.yaris, V = Y.veri, e = this.kosular[Y.ad], drift = V.bicim === 'drift', kacti = Y.durum === 'kosu' && Y.hat.fark(Y.oyuncu.s, Y.kapiYeri(Y.siradakiKapi)) > 8 && Y.oyuncu.gecilen > 0;
    const ortak = { uyari: Y.tersSure > 0.9 ? t('yaris.ters') : kacti ? t('yaris.kacirdin') : null, sayim: Y.durum === 'sayim' ? Y.sayac : Y.sure < 0.9 ? 0 : null, zincir: drift && Y.drift.zincir > 0 ? { puan: Math.round(Y.drift.zincir), carpan: Y.drift.carpan } : null };
    if (V.hedefler) {
      // Sıradaki madalya: daha iyisi elden kaçtıkça bir altı gösterilir (drift'te bir üstü).
      const i = drift ? V.hedefler.findLastIndex((h) => Y.drift.toplam < h) : V.hedefler.findIndex((h) => Y.sure <= h), hedef = i < 0 ? '' : `${t(`madalya.${MADALYALAR[i]}`)} ${drift ? puanYaz(V.hedefler[i]) : sureYaz(V.hedefler[i], 0)}`;
      return { ...ortak, buyuk: drift ? Y.drift.toplam.toLocaleString('tr-TR') : sureYaz(Y.sure), ust: (drift ? t('yaris.saniye', { sn: Math.ceil(Y.sureKalan) }) + ' · ' : '') + t('yaris.kapi', { no: Math.min(V.kapi, Math.max(0, Y.oyuncu.gecilen - 1)), toplam: V.kapi }), orta: hedef, alt: e ? t('yaris.enIyi', { sure: this.rekorYaz(Y.ad, e).split(' · ')[0] }) : '', liste: [] };
    }
    const sira = Y.siralama(), eleme = V.bicim === 'eleme';
    return {
      ...ortak, buyuk: t('yaris.sira', { sira: sira.findIndex((y) => y.ad === null) + 1, toplam: Y.surenler.length }),
      ust: eleme ? t('yaris.eleme', { sn: Math.ceil(Y.elemeKalan) }) : V.bicim === 'tur' ? t('yaris.tur', { tur: Y.tur, toplam: V.tur }) : t('yaris.kapi', { no: Math.min(V.kapi, Math.max(0, Y.oyuncu.gecilen - 1)), toplam: V.kapi }),
      orta: sureYaz(Y.sure), alt: e?.enIyi ? t('yaris.enIyi', { sure: sureYaz(e.enIyi) }) : '',
      liste: sira.filter((y) => y.elendi === null).map((y) => ({ ad: y.ad ?? t('yaris.sen'), renk: y.ad ? y.renk : OYUNCU_RENGI, ben: y.ad === null })),
    };
  }
}

/** Ödül araç zaten varsa verilen para. */
const ARAC_KARSILIGI = 24000;
const MADALYA_RENGI = ['#e0b040', '#b9bec2', '#b5763f'];
const yerKaydi = (y: Yer): YerKaydi => ({ x: y.konum.x, y: y.konum.y, z: y.konum.z, yon: y.yon });
const enYakinYer = (x: number, z: number) => Object.values(YERLER).reduce((a, b) => (Math.hypot(b.oyuncu.konum.x - x, b.oyuncu.konum.z - z) < Math.hypot(a.oyuncu.konum.x - x, a.oyuncu.konum.z - z) ? b : a));
