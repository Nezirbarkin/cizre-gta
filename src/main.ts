import * as THREE from 'three';
import gokyuzu from './veri/gokyuzu.json';
import { AyarDeposu, type KarakterAdi } from './cekirdek/ayarlar';
import { t } from './cekirdek/metin';
import { Arayuz } from './arayuz/arayuz';
import { F3Paneli } from './arayuz/f3';
import { Girdi } from './girdi/girdi';
import { Dokunmatik } from './girdi/dokunmatik';
import { Cevre } from './cevre/cevre';
import { Grafik } from './grafik/grafik';
import { Varliklar } from './grafik/varliklar';
import { malzemeleriYukle, yaprakSeyrelme } from './grafik/malzemeler';
import { ADIM, Fizik } from './dunya/fizik';
import { Dunya, HaritaIscisi, type Etkilesim } from './dunya/dunya';
import { zeminKur } from './dunya/zemin';
import { YERLER, yoldaYer } from './dunya/baslangic';
import { bolgeBul, MEYDAN, sinirda, suDerinligi, SU_Y, type Bolge } from './dunya/harita';
import { yumusakAdim, yumusat } from './cekirdek/matematik';
import { manzaraKur, uzakEvleriKur } from './dunya/manzara';
import { Guvercinler } from './dunya/guvercinler';
import { Piknikciler } from './dunya/piknik';
import { Oyuncu } from './oyuncu/oyuncu';
import { KarakterModeli } from './oyuncu/karakterModeli';
import { OmuzKamerasi } from './oyuncu/kamera';
import { yuzeyBul, ZEMIN_DURUMU } from './dunya/yuzey';
import { Arac, PARK } from './arac/arac';
import { AracModeli } from './arac/aracModeli';
import { AracKamerasi } from './arac/aracKamera';
import { ILK_GIYSI, type Giysi } from './garaj/kiyafet';
import { Binis } from './arac/binis';
import { LastikEfekti } from './arac/lastikEfekti';
import { KameraGecisi } from './cekirdek/kameraGecisi';
import { KucukHarita } from './arayuz/kucukHarita';
import { KayitDeposu, type Yuva } from './kayit/kayit';
import { AcilisSahnesi } from './oyun/acilisSahnesi';
import { Akis } from './oyun/akis';
import { Yasam } from './oyun/yasam';
import { SokakSohbeti } from './oyun/sokakSohbeti';
import { Doluluk } from './yaya/doluluk';
import { topluOku } from './arac/topluVeri';
import { AracResimleri } from './arac/aracResmi';
import { FotoMakinesi } from './oyun/fotoMakinesi';
import { OyunSesi } from './ses/oyunSesi';
import { Konusma } from './ses/konusma';
import { AcikGorevler } from './gorev/acikGorevler';
import { varlikSecimi, type VarlikSecimi } from './oyun/varlik';
import { SesKaynaklari } from './ses/sesDurumu';
import { UyanikTut } from './cekirdek/uyanik';

/** Oyun başlamadan önce bu uzaklıktaki her şey kurulmuş olur. */
const HAZIR_UZAKLIK = 45;
/** Parmakla sürüklenen ekranlar; telefonda ötekiler 30 kareyle çizilir. */
const AKICI: readonly string[] = ['oyun', 'harita', 'garaj', 'ana', 'yeni'];
/** Kendi kamerası olan ya da sahnesiz ekranlar; ana menünün öbür ekranlarında karakterin gösterisi sürer. */
const GOSTERISIZ: readonly string[] = ['oyun', 'yarisSonu', 'kiyafet', 'yukleme', 'hata'];

async function baslat(): Promise<void> {
  const tuval = document.getElementById('sahne') as HTMLCanvasElement;
  const kok = document.getElementById('arayuz')!;
  document.getElementById('ilk')?.remove();
  const [ayar, kayitlar] = await Promise.all([AyarDeposu.yukle(), KayitDeposu.yukle()]);
  const girdi = new Girdi(tuval);
  ayar.dinle((a) => { girdi.hassasiyet = a.hassasiyet; girdi.tersY = a.tersY; girdi.tuslar = a.tuslar; });
  if (matchMedia('(pointer: coarse)').matches) girdi.tur = 'dokunma';

  const acikGorevler = new AcikGorevler();
  const arayuz = new Arayuz(ayar, kayitlar, girdi, acikGorevler, {
    devam: () => oyunaDon(), anaMenu: () => anaMenu(), karakter: (k) => void karakterSec(k), yer: () => yerSec(),
    yeniOyun: (i) => void yeniOyun(i), kayitAc: (i) => void kayitAc(i), harita: () => haritaAc('duraklat'), isaret: (y) => akis.isaretKoy(y),
    yarisBasla: () => akis.yarisBasla(), yarisBirak: () => akis.yarisBirak(), gorevYeniden: () => void gorevYeniden(), gorevBirak: () => akis.gorevBirak(), konusmaIlerle: () => akis.konusmaIlerle(), garaj: (d) => akis.garajIsi(d), yakalanmaDevam: () => void yakalanmaDevam(),
    aracResmi: (tur, renk, c) => aracResimleri.iste(tur, renk, c), cevir: (x) => acilis.cevir(x), hareket: (h) => { acilis.bakSec('oyuncu'); acilis.gosteri.yap(h); }, bak: (g) => acilis.bakSec(g), varlikSec: (s) => varlikSec(s), sonKayit: (zorla) => { if (zorla || kayitlar.yuvalar[kayitlar.son] !== gosterilen) sonKaydiGoster(); },
    gorevler: () => akis.gorevBilgisi(), gorevTuru: (tur) => akis.turSec(tur), kiyafet: () => akis.kiyafet(), kiyafetCik: () => akis.kiyafetCik(), silahci: () => akis.silah.dukkan(),
    vakitAl: () => ({ saat: cevre.saat, hava: cevre.hava.sabit ? cevre.hava.simdi : 'oto' }), saatSec: (s) => cevre.saatSec(s), havaSec: (h) => { cevre.hava.sabit = h !== 'oto'; if (h !== 'oto') cevre.havaSec(h); },
  });
  // Ses, ilk tıklama ya da dokunuşta açılır.
  const ses = new OyunSesi(ayar, (y) => arayuz.bildir(y)), konusma = new Konusma(ayar, ses);
  konusma.kis = (k) => ses.kis(k);
  let grafik: Grafik;
  try {
    grafik = new Grafik(tuval);
  } catch (h) {
    console.error(h);
    arayuz.hata('yukleme.hata', 'yukleme.hataWebgl');
    return;
  }

  // Ekran kartı oyunu bırakabilir (telefonda uzun süre arkada kalınca, sürücü yenilenince): kaydedilir ve yeniden açma düğmesi gösterilir.
  let kesilince = (): void => {};
  tuval.addEventListener('webglcontextlost', () => { kesilince(); grafik.hazir = false; arayuz.hata('yukleme.kesildi', 'yukleme.kesildiNeden'); });

  // Kalite en başta bilinir: çözünürlük ve dokular ona göre hazırlanır. Otomatik kalite, cihazın geçen seferki sonucuyla başlar.
  // Telefon hafif görüntüyle başlar, rahatsa kendiliğinden yükselir; böylece ilk dakikada takılma olmaz.
  grafik.otoBasla(ayar.deger.otoDuzey ?? (girdi.tur === 'dokunma' ? 'dusuk' : 'orta'));
  grafik.otoDegisti = (otoDuzey) => ayar.degistir({ otoDuzey });
  ayar.dinle((a) => grafik.kaliteSec(a.kalite));
  const isci = new HaritaIscisi(grafik.kalite.yaprakOrani);
  let oran = 0;
  const varlik = new Varliklar(grafik, (o) => { oran = Math.max(oran, o * 0.85); arayuz.yukleme(oran); });
  arayuz.yukleme(0.02, 'yukleme.fizik');
  const fizik = await Fizik.kur();
  arayuz.yukleme(0.05, 'yukleme.dosya');
  // Karakteri, dokuları ve gökyüzünü aynı anda indir.
  const modeller = new Map<KarakterAdi, Promise<KarakterModeli>>();
  const modelAl = (k: KarakterAdi) => { let p = modeller.get(k); if (!p) { p = KarakterModeli.yukle(varlik, k); p.catch(() => modeller.delete(k)); modeller.set(k, p); } return p; };
  const [{ mal, ayrinti }, cimen, suNormal, gok, aracVerisi, ilkModel] = await Promise.all([malzemeleriYukle(varlik), varlik.doku('cimen_renk', true), varlik.doku('su_normal', false), varlik.ikili(gokyuzu.dosya), varlik.ikili('modeller/araclar.bin'), modelAl(ayar.deger.karakter)]);
  arayuz.yukleme(0.86, 'yukleme.dunya');
  await new Promise((r) => setTimeout(r, 30));
  grafik.gokyuzunuKur(gok, gokyuzu.boy);
  let yer = YERLER[ayar.deger.yer];
  const sonKayit = kayitlar.yuvalar[kayitlar.son], ilkYer = sonKayit?.durum === 'dolu' ? new THREE.Vector3(sonKayit.kayit.oyuncu.x, 0, sonKayit.kayit.oyuncu.z) : yer.oyuncu.konum;
  const doluluk = new Doluluk();
  const zemin = zeminKur(fizik, { toprak: mal.toprak, cimen, suNormal }), cevre = new Cevre(grafik, fizik), manzara = manzaraKur(cevre.manzara), dunya = await Dunya.kur(isci, fizik, mal, varlik, grafik.kalite, grafik.ortme, (isiklar, engeller) => { cevre.lambalar.ekle(isiklar); doluluk.isaretle(engeller); });
  const kuslar = new Guvercinler(dunya.konaklar), piknik = new Piknikciler(fizik, varlik);
  const uzakEvler = uzakEvleriKur(dunya.uzakEvler);
  grafik.sahne.add(zemin.grup, dunya.grup, manzara, uzakEvler, kuslar.grup, piknik.grup);
  for (const b of zemin.bolgeler) grafik.ortme.ekle(b.kutu, b.nesneler);
  for (const e of uzakEvler.children as THREE.InstancedMesh[]) grafik.ortme.ekle(e.boundingBox!, [e]);
  grafik.ayrintiIndir = async () => { await ayrinti(); zemin.mal.normalMap = mal.toprak.normalMap; zemin.mal.needsUpdate = true; };
  await dunya.hazirla(ilkYer, HAZIR_UZAKLIK, (o) => arayuz.yukleme(0.86 + o * 0.12));
  fizik.adimla();

  const oyuncu = new Oyuncu(fizik, yer.oyuncu, { y: SU_Y, derinlik: suDerinligi });
  const kamera = new OmuzKamerasi(grafik.kamera, fizik, (x, z) => (suDerinligi(x, z) > 0 ? SU_Y + 0.28 : -Infinity));
  const arac = new Arac(fizik, 'sedan', yer.arac), aracModeli = new AracModeli(arac), aracKamera = new AracKamerasi(grafik.kamera, fizik, (h) => aracModeli.kaputYeri(h));
  const binis = new Binis(fizik, oyuncu, arac), efekt = new LastikEfekti(), gecis = new KameraGecisi(grafik.kamera);
  grafik.sahne.add(...aracModeli.nesneler, efekt.grup);
  let model = ilkModel, istenen: KarakterAdi = ilkModel.ad, istenenGiysi: Giysi = { ...ILK_GIYSI };
  grafik.sahne.add(model.kok);
  kamera.sifirla(yer.oyuncu.yon);
  const f3 = new F3Paneli(kok);
  const dokunmatik = new Dokunmatik(girdi, kok, ayar);
  const uyanik = new UyanikTut();
  ayar.dinle((a) => { kamera.izlesin = a.kameraIzlesin; });
  const kucukHarita = new KucukHarita(dunya.izler, dunya.uzakEvler);
  arayuz.haritaEkle(kucukHarita.kok);
  arayuz.buyukHarita.izleriVer(dunya.izler, dunya.uzakEvler);
  ayar.dinle((a) => { kucukHarita.donsun = a.haritaDonsun; });
  const foto = new FotoMakinesi({ kamera: grafik.kamera, omuz: kamera, oyuncu, girdi, tuval, hud: arayuz.hudKok, deklansor: () => ses.cal('deklansor'), kapandi: () => gecis.basla() });
  tuval.addEventListener('mousedown', (e) => { if (e.button === 0 && girdi.kilitli) foto.bas(); });
  const akis = new Akis({
    acikGorevler, foto, ses, konusma, giydir: (g, k) => void oyuncuGoster(k ?? istenen, g), model: () => model, dokunmatik: () => dokunmatik, ekranBoyu: () => grafik.tuval.height, ayar, kayitlar, arayuz, girdi, fizik, dunya, cevre, varlik, sahne: grafik.sahne, oyuncu, arac, aracModeli, binis, kamera, aracKamera, gecis, goruntu: grafik.kamera, doluluk, yasam: () => yasam,
    tasindi: () => { model.sifirla(); efekt.sifirla(); gecis.iptal(); kamera.sifirla(oyuncu.yon); aracKamera.sifirla(arac.yon + Math.PI, arac); }, oyunaDon: () => oyunaDon(),
  }, [[MEYDAN.x, MEYDAN.z]]);
  const topluModeller = topluOku(aracVerisi), aracResimleri = new AracResimleri(grafik.cizici, topluModeller);
  const acilis = new AcilisSahnesi({ grafik, mal: mal.beton, aracModeli, model: () => model, bosluk: () => arayuz.bosluk() });
  const yasam = new Yasam({ fizik, cevre, sahne: grafik.sahne, oyuncu, arac, binis, kamera: grafik.kamera, doluluk, banklar: dunya.banklar, yarista: () => akis.yaris.suruyor, modeller: topluModeller, digerleri: () => akis.digerAraclar });
  const sesler = new SesKaynaklari({ ses, kamera: grafik.kamera, arac, binis, oyuncu, girdi, cevre, trafik: () => yasam.trafik.araclar, digerleri: () => akis.digerAraclar, araniyor: () => akis.aranma.araniyor, helikopterler: () => akis.silah.helikopterler.map((h) => h.konum) });
  const sohbet = new SokakSohbeti({ ayar, konusma, altyazi: (y) => arayuz.altyazi(y), kisiler: () => yasam.yayalar.kisiler });
  let gosterilen: Yuva | undefined;
  /** Menüde son kaydın yeri, kıyafeti ve aracı görünür; böylece "Devam et" beklemeden açılır. */
  function sonKaydiGoster(): void {
    const y = gosterilen = kayitlar.yuvalar[kayitlar.son];
    if (y?.durum !== 'dolu') return;
    if (y.kayit.karakter !== ayar.deger.karakter) ayar.degistir({ karakter: y.kayit.karakter });
    istenen = y.kayit.karakter;
    akis.ac(kayitlar.son, y.kayit);
    akis.yeriDenetle();
    akis.kapat();
    gosterilen = kayitlar.yuvalar[kayitlar.son];
  }
  /** Açılış ekranında seçilen silah, giysi, araç ya da oyuncu son kayda yazılır ve hemen görünür. */
  function varlikSec(s: VarlikSecimi): void {
    const no = kayitlar.son, y = kayitlar.yuvalar[no];
    if (y?.durum === 'dolu') {
      const k = varlikSecimi(y.kayit, s);
      if (k === y.kayit) return;
      void kayitlar.kaydet(no, k);
      gosterilen = kayitlar.yuvalar[no];
      akis.giysi = { ...k.giysi };
    }
    if ('karakter' in s) ayar.degistir({ karakter: s.karakter });
    if ('arac' in s) sonKaydiGoster(); else void karakterSec(ayar.deger.karakter);
  }
  sonKaydiGoster();
  acikGorevler.degisti = () => { akis.turYenile(); arayuz.gorevlerDegisti(); };
  void acikGorevler.basla();
  grafik.kaliteDinle((k) => { dunya.kaliteAyarla(k); kuslar.sayiAyarla(k.guvercin); piknik.sayiAyarla(k.piknikci); cevre.oranAyarla(k.yagis); yasam.sayiAyarla(k.arac, k.yaya); });
  grafik.gunesiTasi(oyuncu.konum);
  arayuz.yukleme(1);
  // Menü hemen gelir; ilk görüntü o sırada arka planda hazırlanır. Oyuna daha erken girilirse kalanı beklenir.
  dunya.uzakBekle = true;
  const goruntu = grafik.hazirla((o) => arayuz.goruntuHazirlaniyor(o, grafik.vitrinHazir), [acilis.studyo, model.kok, aracModeli.kok]).finally(() => {
    arayuz.goruntuHazirlaniyor(1);
    dunya.uzakBekle = false;
    dunya.tazele();
    // İnsanların ve görev kişilerinin modelleri ilk görüntüden sonra yüklenir.
    void akis.kisileriYukle();
    void yasam.yukle(varlik, grafik);
  });

  const karakterSec = (k: KarakterAdi): Promise<void> => oyuncuGoster(k, akis.giysi);
  /** Oyuncuyu bu giysiyle gösterir; model henüz inmediyse gelince değişir. Arada başkası istenirse eskisi bırakılır. */
  async function oyuncuGoster(k: KarakterAdi, g: Giysi): Promise<void> {
    istenen = k; istenenGiysi = g;
    if (model.ad === k) { model.giydir(g); return; }
    try {
      const yeni = await modelAl(k);
      if (istenen !== k || yeni === model) return;
      grafik.sahne.remove(model.kok);
      model = yeni;
      model.sifirla();
      model.giydir(istenenGiysi);
      grafik.sahne.add(model.kok);
    } catch (h) {
      console.error('Karakter yüklenemedi', h);
    }
  }
  /** Ana menüde başlangıç yeri değişince sahneyi oraya taşır; çevresi arka planda kurulur. */
  function yerSec(): void {
    yer = YERLER[ayar.deger.yer];
    oyuncu.baslangicSec(yer.oyuncu);
    arac.baslangicSec(yer.arac);
    akis.giyin({ ...ILK_GIYSI });
    bastanBasla();
    fizik.adimla();
  }
  /** Oyuncunun çevresi henüz kurulmadıysa kısa bir yükleme ekranı gösterir. */
  async function cevreyiBekle(): Promise<void> {
    bolge = null;
    if (!grafik.hazir) { arayuz.goster('yukleme'); arayuz.yukleme(0, 'yukleme.goruntu'); await goruntu; }
    if (dunya.hazirMi(oyuncu.konum, HAZIR_UZAKLIK)) return;
    arayuz.goster('yukleme');
    arayuz.yukleme(0, 'yukleme.dunya');
    await dunya.hazirla(oyuncu.konum, HAZIR_UZAKLIK, (o) => arayuz.yukleme(o));
  }
  async function yeniOyun(yuva: number): Promise<void> {
    arayuz.tam.iste();
    yer = YERLER[ayar.deger.yer];
    oyuncu.baslangicSec(yer.oyuncu);
    arac.baslangicSec(yer.arac);
    bastanBasla();
    akis.yeni(yuva);
    kamera.sifirla(yer.oyuncu.yon);
    await cevreyiBekle();
    oyunaDon();
  }
  async function kayitAc(yuva: number): Promise<void> {
    const y = kayitlar.yuvalar[yuva];
    if (y?.durum !== 'dolu') return;
    arayuz.tam.iste();
    const k = y.kayit;
    if (k.karakter !== ayar.deger.karakter) { ayar.degistir({ karakter: k.karakter }); await karakterSec(k.karakter); }
    akis.ac(yuva, k);
    await cevreyiBekle();
    akis.yeriDenetle();
    oyunaDon();
  }
  async function gorevYeniden(): Promise<void> {
    akis.gorevYeniden();
    await cevreyiBekle();
    oyunaDon();
  }
  /** Yakalanınca oyuncu uzağa taşınabilir; yeni yerin çevresi beklenir. */
  async function yakalanmaDevam(): Promise<void> {
    akis.yakalanmaDevam();
    await cevreyiBekle();
    oyunaDon();
  }
  function haritaAc(donus: 'oyun' | 'duraklat'): void {
    girdi.etkin = false;
    girdi.birak();
    girdi.kilidiAc();
    arayuz.buyukHarita.ac(akis.harita);
    arayuz.haritaAc(donus);
  }
  function gunlukAc(): void {
    girdi.etkin = false;
    girdi.birak();
    girdi.kilidiAc();
    arayuz.gunlukAc('oyun');
  }
  function oyunaDon(): void {
    arayuz.tam.iste();
    arayuz.goster('oyun');
    girdi.etkin = true;
    girdi.birak();
    girdi.temizle();
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (girdi.tur === 'klavye') girdi.kilitle();
  }
  /** Oyuncuyu ve aracı ilk yerlerine koyar. */
  function bastanBasla(): void {
    binis.sifirla();
    arac.sifirla();
    oyuncu.yenidenBasla();
    model.sifirla();
    efekt.sifirla();
    gecis.iptal();
  }
  function duraklat(): void {
    if (arayuz.ekran !== 'oyun') return;
    akis.kaydet();
    konusma.sus();
    girdi.etkin = false;
    girdi.birak();
    girdi.kilidiAc();
    arayuz.goster('duraklat');
  }
  function anaMenu(): void {
    akis.kapat();
    gosterilen = kayitlar.yuvalar[kayitlar.son];
    // Menüde karakter aracın yanında, ayakta durur.
    const yan = binis.aracta ? binis.yaninda() : null;
    binis.sifirla();
    if (yan) oyuncu.isinla(yan, arac.yon + Math.PI / 2);
    else if (oyuncu.durum !== 'yerde') { const y = yoldaYer(oyuncu.konum.x, oyuncu.konum.z); oyuncu.isinla(y.konum, y.yon); }
    model.sifirla();
    efekt.sifirla();
    gecis.iptal();
    kuzeyAcisi = 0;
    yasam.bosalt();
    arayuz.goster('ana');
    void acikGorevler.yenile();
  }
  kesilince = duraklat;
  document.addEventListener('pointerlockchange', () => { if (!girdi.kilitli && document.hasFocus()) duraklat(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) duraklat(); });
  // Telefonun geri hareketi oyundan attırmasın: oyunda menüyü açar, menüde bir önceki ekrana döner, ana menüde çıkar.
  for (const o of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(o, () => { if (!arayuz.tam.acik && girdi.tur === 'dokunma') duraklat(); });
  if (girdi.tur === 'dokunma') {
    const koy = () => history.pushState('oyun', '');
    addEventListener('pointerup', koy, { once: true });
    addEventListener('popstate', () => {
      if (arayuz.ekran === 'ana') { history.back(); return; }
      koy();
      if (arayuz.ekran === 'oyun') duraklat(); else arayuz.geri();
    });
  }

  let birikim = 0, onceki = performance.now(), sinirZ = 0, kuzeyAcisi = 0, sudaZ = 0, bolgeZ = 0, yuzmeUyarisi = false;
  let bolge: Bolge | null = null;
  /** Oyuncu farları elle açıp kapattıysa; hava yeniden kararınca ya da aydınlanınca kendiliğine döner. */
  let farElle: boolean | null = null;
  const yakinBul = (): Etkilesim | null => dunya.etkilesimler.find((e) => e.konum.distanceToSquared(oyuncu.konum) < e.yaricap ** 2) ?? null;

  /** Oyuncunun tuşları ve ekrandaki istemler. false: bu kare oyun ilerlemesin. */
  function girdiKaresi(kareSuresi: number): boolean {
    akis.silah.girdiKaresi(kareSuresi, akis.silahSerbest);
    const istem = akis.girdiKaresi(), mesgul = istem === 'mesgul';
    if (arayuz.ekran !== 'oyun') { ekranDegisti(); return false; }
    dokunmatik.fotoModu(foto.acik);
    if (foto.acik) { arayuz.istemGoster(null); return true; }
    const aracta = binis.aracta, yakin = !istem && !aracta && oyuncu.durum === 'yerde' ? yakinBul() : null, binebilir = !mesgul && !yakin && binis.binebilir, alinacak = mesgul || yakin || binebilir ? null : akis.alinabilir(), is = mesgul ? null : istem;
    arayuz.istemGoster(is ? is.yazi : yakin ? t(yakin.tur === 'su' ? 'hud.suIc' : 'hud.cayIc') : binebilir ? t('hud.bin') : alinacak ? t('hud.aracAl') : null, is ? is.eylem : yakin ? 'etkilesim' : 'bin');
    dokunmatik.isGoster(is ? is : yakin ? { yazi: t(yakin.tur === 'su' ? 'hud.suIc' : 'hud.cayIc'), eylem: 'etkilesim', simge: 'etkilesim' } : binebilir || alinacak ? { yazi: t(binebilir ? 'hud.bin' : 'hud.aracAl'), eylem: 'bin' } : null);
    dokunmatik.egikGoster(oyuncu.egik);
    dokunmatik.itGoster(!mesgul && !aracta && akis.is.itilebilir);
    dokunmatik.aracModu(aracta);
    if (girdi.al('etkilesim') && yakin) { oyuncu.dinlen(); arayuz.bildir(t(yakin.tur === 'su' ? 'hud.suIcildi' : 'hud.cayIcildi')); }
    if (girdi.al('bin')) {
      if (alinacak) { akis.aracAl(alinacak); return true; }
      const s = binis.iste();
      if (s === 'yerYok') arayuz.bildir(t('hud.yerYok'));
      else if (binis.inmekIstiyor) arayuz.bildir(t('hud.inmekIcin'));
    }
    if (!aracta && binis.durum !== 'yaklas') {
      if (girdi.al('zipla')) oyuncu.zipla();
      if (girdi.al('egil') && !oyuncu.egilDegistir()) arayuz.bildir(t('hud.kalkamaz'));
    }
    if (girdi.al('far') && aracta) { farElle = !aracModeli.farlar; arayuz.bildir(t(farElle ? 'hud.farAcik' : 'hud.farKapali')); }
    if (girdi.al('radyo') && aracta) ses.radyoDegistir();
    if (girdi.al('harita') && !mesgul) { haritaAc('oyun'); return false; }
    if (girdi.al('gunluk') && !mesgul) { gunlukAc(); return false; }
    if (girdi.al('kamera') && !mesgul) {
      const k = aracta ? aracKamera : kamera;
      k.mesafeDegistir();
      gecis.iptal();
      arayuz.bildir(t('hud.kamera', { ad: t(`hud.kamera${k.mesafeNo}` as 'hud.kamera0') }));
    }
    if (girdi.al('menu')) { duraklat(); return false; }
    return true;
  }

  function oyunKaresi(dt: number): void {
    const ekran = arayuz.ekran;
    if (ekran === 'oyun' && !girdiKaresi(dt)) return;
    birikim += dt;
    for (let i = 0; birikim >= ADIM && i < 6; i++, birikim -= ADIM) fizikAdimi();
    if (birikim > ADIM) birikim = 0;
    arac.araDeger(birikim / ADIM);
    if (binis.durum === 'surus') oyuncu.aractaKonum(arac.konum, arac.yon);
    oyuncu.araDeger(birikim / ADIM);
    if (akis.konusuyor) akis.konusmaKamerasi(); else if (foto.acik) foto.kare(dt); else if (binis.aracta) { aracKamera.arkaPay = akis.kameraPayi; aracKamera.guncelle(arac, girdi, dt); } else kamera.guncelle(oyuncu, girdi, dt);
    yaprakSeyrelme.value = binis.aracta && aracKamera.takipte ? grafik.kamera.position.distanceTo(arac.konum) + 0.5 : 2;
    gecis.uygula(dt);
    efekt.guncelle(arac, yuzeyBul, (h) => aracModeli.dumanYeri(h), grafik.tuval.height, grafik.kamera.fov, dt);
    const k = oyuncu.konum;
    sinirZ -= dt;
    if (sinirZ <= 0 && sinirda(k.x, k.z, binis.aracta ? 3.2 : 1.2)) { sinirZ = 5; arayuz.bildir(t('hud.sinir')); }
    cevreKaresi(dt);
    akis.kare(dt, birikim / ADIM);
    kucukHarita.guncelle(akis.harita, dt);
    arayuz.hudGuncelle(oyuncu.can, oyuncu.enerji, oyuncu.durum === 'baygin');
    arayuz.tuslar.guncelle(binis.aracta, girdi, akis.is.itilebilir, akis.silah.silahlik.sahip.size > 0, oyuncu.egik);
    arayuz.hiz.guncelle(binis.durum === 'surus', arac.kmsa, arac.vites, girdi.surus.elFreni);
    arayuz.saat.guncelle(cevre.saat, cevre.hava.simdi, cevre.karanlik > 0.5);
    grafik.otoOlc(dt);
    if (arayuz.ekran !== ekran) ekranDegisti();
  }
  /** Oyun içinden bir ekran açıldı (yarış kartı, sonuç, başarısızlık): fare serbest kalır, tuşlar menüye geçer. */
  function ekranDegisti(): void {
    girdi.etkin = false;
    girdi.birak();
    girdi.kilidiAc();
  }

  /** Semt adı, yüzme ipucu ve suya giren aracın kurtarılması. */
  function cevreKaresi(dt: number): void {
    const k = oyuncu.konum;
    if ((bolgeZ -= dt) <= 0) {
      bolgeZ = 0.5;
      const b = bolgeBul(k.x, k.z);
      if (b !== bolge) { bolge = b; arayuz.bolgeGoster(t(`bolge.${b}`)); }
    }
    if (oyuncu.durum === 'yuzuyor' && !yuzmeUyarisi) { yuzmeUyarisi = true; arayuz.bildir(t('hud.yuzme')); }
    const a = arac.konum;
    sudaZ = suDerinligi(a.x, a.z) > 0.4 && a.y < SU_Y - 0.15 ? sudaZ + dt : 0;
    if (sudaZ > 1.6 && (binis.durum === 'surus' || binis.durum === 'yaya')) {
      const y = yoldaYer(a.x, a.z);
      arac.isinla(y.konum, y.yon);
      sudaZ = 0;
      efekt.sifirla();
      if (binis.durum === 'surus') { aracKamera.sifirla(y.yon + Math.PI, arac); gecis.iptal(); }
      arayuz.bildir(t('hud.aracSuda'));
    }
  }

  function fizikAdimi(): void {
    const s = girdi.surus;
    // İnmek isteyen sürücü gaza basarsa inmekten vazgeçer; basmazsa araç kendiliğinden yavaşlar.
    if (binis.inmekIstiyor && s.gaz > 0.3) binis.inmekIstiyor = false;
    const komut = binis.durum !== 'surus' ? PARK : binis.inmekIstiyor && !akis.yaris.suruyor && !akis.aranma.yakalandi ? { gaz: 0, fren: arac.ileriHiz > 0.6 ? 1 : 0, direksiyon: s.direksiyon, elFreni: arac.ileriHiz < 1 } : akis.surusKomutu(s);
    const once = binis.aracta;
    oyuncu.adimla(binis.yayaKomutu(akis.konusuyor || foto.acik ? { x: 0, y: 0, kos: false, bakisYonu: kamera.yatay } : { x: girdi.hareket.x, y: girdi.hareket.y, kos: girdi.kos, bakisYonu: kamera.yatay, nisan: akis.silah.nisanda }));
    arac.adimla(komut, yuzeyBul);
    if (arac.sonCarpma && binis.aracta) dokunmatik.titret(Math.min(90, 15 + arac.sonCarpma.siddet * 6));
    if (arac.sonCarpma) ses.carp(arac.sonCarpma.siddet, arac.sonCarpma.x, arac.konum.y + 0.6, arac.sonCarpma.z);
    akis.adimla();
    yasam.adimla();
    const olay = binis.adimla();
    if (olay === 'yerYok') arayuz.bildir(t('hud.yerYok'));
    if (olay === 'bindi') arayuz.bildir(arac.veri.ad);
    if (!once && binis.aracta) { aracKamera.sifirla(kamera.yatay, arac); gecis.basla(); }
    if (olay === 'indi') { kamera.yatay = aracKamera.yatay; kamera.dikey = Math.max(-0.35, aracKamera.dikey); gecis.basla(); }
    fizik.adimla();
  }

  const gosteride = (): boolean => !arayuz.oyunIci && !GOSTERISIZ.includes(arayuz.ekran);
  let vitrinO = 0;
  const vYer = new THREE.Vector3(), vYon = new THREE.Vector3(), vKam = new THREE.Vector3(), vYan = new THREE.Vector3(), DIK = new THREE.Vector3(0, 1, 0), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m0 = new THREE.Matrix4();
  /** Ana menüde karakterin gösterisi, dükkânlarda vitrin kamerası. */
  function menuKaresi(dt: number): void {
    if (arayuz.ekran === 'harita') {
      if (girdi.al('harita')) return arayuz.haritaKapat();
      arayuz.buyukHarita.guncelle(akis.harita, girdi, dt);
    }
    if (arayuz.ekran === 'gunluk' && girdi.al('gunluk')) return arayuz.geri();
    arayuz.menuGirdisi();
    if (girdi.al('menu')) arayuz.geri();
    if (akis.garaj.yer) akis.garaj.kamera(dt);
    if (arayuz.oyunIci || arayuz.ekran === 'yarisSonu') return;
    if (gosteride()) {
      const k = arayuz.ekran !== 'yeni' && gosterilen?.durum === 'dolu' ? gosterilen.kayit.silahlik : null, G = acilis.gosteri;
      G.silahlar = k ? k.silahlar.map((s) => s.ad) : [];
      G.elde = k?.elde ?? null;
      acilis.kare(dt);
      return;
    }
    kuzeyAcisi += dt;
    // Giyim dükkânında gözlük, şapka ve saat yakından görünür.
    const yakin = arayuz.ekran === 'kiyafet' && arayuz.vitrin !== 'tam';
    vitrinO += ((yakin ? 1 : 0) - vitrinO) * yumusat(7, dt);
    const a = -0.5 + Math.sin(kuzeyAcisi * 0.11) * 0.16, k = oyuncu.konum;
    // Karakterin önünden, biraz yandan bakar.
    const s = Math.sin(oyuncu.yon), c = Math.cos(oyuncu.yon), yan = 0.95 + Math.sin(a) * 0.3;
    grafik.kamera.position.set(k.x + s * 2.9 - c * yan, k.y + 1.45 + Math.sin(kuzeyAcisi * 0.17) * 0.06, k.z + c * 2.9 + s * yan);
    grafik.kamera.rotation.set(-0.03, oyuncu.yon + 0.06 + a * 0.08, 0);
    if (arayuz.ekran !== 'kiyafet') { vitrinO = 0; return; }
    if (yakin) {
      const bas = arayuz.vitrin === 'bas';
      model.vitrin(bas ? 'bas' : 'kol', vYer, vYon);
      vYon.y = bas ? 0.04 : Math.max(0.35, vYon.y);
      vYon.normalize();
      // Panel solu kapladığı için bakılan yer sağda kalacak biçimde kayar.
      const uz = bas ? 0.95 : 0.55, kay = uz * 0.3;
      if (bas) vYon.applyAxisAngle(DIK, 0.34);
      vKam.copy(vYer).addScaledVector(vYon, uz);
      vYan.copy(vYon).cross(DIK).normalize();
      vKam.addScaledVector(vYan, kay); vYer.addScaledVector(vYan, kay);
    }
    if (vitrinO > 0.002) {
      const K = grafik.kamera;
      q0.copy(K.quaternion);
      m0.lookAt(vKam, vYer, DIK);
      K.position.lerp(vKam, yumusakAdim(0, 1, vitrinO));
      K.quaternion.slerpQuaternions(q0, q1.setFromRotationMatrix(m0), yumusakAdim(0, 1, vitrinO));
    }
  }

  function dongu(simdi: number): void {
    requestAnimationFrame(dongu);
    // Telefonda menü ve pil tasarrufu 30 karede kalır; 120 Hz ekranlarda da boşuna ısınmasın diye 60 kare yeter.
    const mobil = girdi.tur === 'dokunma', yavas = mobil && (ayar.deger.pilTasarrufu || !AKICI.includes(arayuz.ekran));
    if (mobil && simdi - onceki < (yavas ? 31 : 10.5)) return;
    grafik.kareSinirli = yavas;
    const dt = Math.min(0.1, Math.max(0.0001, (simdi - onceki) / 1000));
    onceki = simdi;
    kare(dt);
  }

  function kare(dt: number): void {
    const bas = performance.now();
    girdi.guncelle(dt);
    if (girdi.al('panel')) f3.degistir();
    // Yarış sonucu okunurken araçlar arkada sürmeye devam eder.
    if (acilis.acik && !gosteride()) { acilis.birak(); model.sifirla(); }
    const oyunda = arayuz.ekran === 'oyun', sonucta = arayuz.ekran === 'yarisSonu', garajda = arayuz.ekran === 'garaj', avluda = gosteride();
    if (oyunda || sonucta) oyunKaresi(dt);
    if (!oyunda) menuKaresi(dt);
    if (oyunda || sonucta || !arayuz.oyunIci) {
      if (!avluda) akis.kisiKaresi(dt);
      aracModeli.guncelle(dt, binis.kapiSol, binis.kapiSag);
      if (acilis.acik && avluda) model.guncelle(acilis.gosteri, dt, null, undefined, acilis.gosteri.poz);
      else model.guncelle(oyuncu, dt, binis.oturus(), (sol, h) => aracModeli.elNoktasi(sol, h), oyunda && !akis.konusuyor ? akis.silah.poz : null);
      if (!avluda) {
        kuslar.guncelle(dt, oyuncu.konum);
        piknik.guncelle(dt, oyuncu.konum, grafik.tuval.height, grafik.kamera.fov);
        zemin.su.guncelle(dt);
      }
    }
    else if (garajda) aracModeli.guncelle(dt, 0, 0);
    dunya.guncelle(oyuncu.konum, arac.konum);
    cevre.guncelle(dt, oyunda || sonucta);
    yasam.kare(dt, birikim / ADIM, oyunda);
    ZEMIN_DURUMU.islak = cevre.islak;
    const lazim = cevre.gece > 0.35;
    if (farElle === lazim) farElle = null;
    aracModeli.farlar = !avluda && binis.durum === 'surus' && (farElle ?? lazim);
    model.kok.visible = !garajda && !(oyunda && (foto.acik || ((kamera.cokYakin || kamera.nisan?.durbun) && !binis.aracta && !akis.konusuyor)));
    dokunmatik.goster(oyunda && !akis.konusuyor && girdi.tur === 'dokunma');
    dokunmatik.kare(dt);
    uyanik.tut(oyunda);
    document.body.classList.toggle('dokunuyor', girdi.tur === 'dokunma');
    sesler.kare(dt, oyunda || sonucta);
    if (oyunda || !arayuz.oyunIci) sohbet.kare(dt, oyunda && !binis.aracta && !akis.konusuyor && !foto.acik && !akis.aranma.araniyor && !akis.silah.catisiyor && oyuncu.durum === 'yerde', oyuncu.konum.x, oyuncu.konum.z);
    girdi.temizle();
    // Menüde yalnız taş avlu çizilir; şehir hazırlanırken de görünür.
    grafik.vitrinSec(avluda ? acilis.gorunenler : null);
    if (avluda) acilis.sergile();
    grafik.gunesiTasi(avluda ? acilis.merkez : oyuncu.konum);
    // Büyük harita ekranı kapladığında arkadaki sahne çizilmez.
    if ((grafik.hazir || (avluda && grafik.vitrinHazir)) && arayuz.ekran !== 'harita') { grafik.ciz(dt); foto.cizildi(dt); if (!oyunda) aracResimleri.kare(); }
    const k = oyuncu.konum;
    f3.guncelle(dt, performance.now() - bas, grafik, `Konum        ${k.x.toFixed(1)}  ${k.y.toFixed(1)}  ${k.z.toFixed(1)}`);
  }

  arayuz.goster('ana');
  requestAnimationFrame(dongu);
  if (import.meta.env.DEV) Object.assign(window, { __oyun: { oyuncu, arac, aracModeli, aracKamera, binis, kamera, girdi, grafik, fizik, arayuz, dunya, akis, kayitlar, piknik, cevre, yasam, kare, foto, ses, sohbet, acilis, modelGetir: () => model, THREE } });
}

baslat().catch((h) => {
  console.error(h);
  document.getElementById('ilk')?.remove();
  const k = document.getElementById('arayuz')!;
  k.replaceChildren();
  const p = document.createElement('div');
  p.className = 'menu ekran-hata';
  const s = document.createElement('section'), b = document.createElement('h2'), d = document.createElement('button');
  s.className = 'levha';
  b.textContent = t('yukleme.hata');
  d.className = 'ana-d';
  d.textContent = t('yukleme.tekrar');
  d.onclick = () => location.reload();
  s.append(b, d);
  p.append(s);
  k.append(p);
});
