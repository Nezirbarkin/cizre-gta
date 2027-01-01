import * as THREE from 'three';
import type { Arac } from '../arac/arac';
import type { AracModeli } from '../arac/aracModeli';
import type { Binis } from '../arac/binis';
import type { Arayuz } from '../arayuz/arayuz';
import { paraYaz } from '../arayuz/dom';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { yoldaYer } from '../dunya/baslangic';
import type { Fizik } from '../dunya/fizik';
import { kalede, simgede } from '../dunya/harita';
import { yeniArac, type Filo } from '../garaj/filo';
import type { Basarisizlik, Adim } from '../gorev/adim';
import { FotoIsi, ItIsi, YarisIsi } from '../gorev/adimIsleri';
import type { Gorevler } from '../gorev/gorev';
import type { Kisi, KisiAdi } from '../gorev/kisiler';
import { Saha } from '../gorev/saha';
import { isKur, ISLER, IS_ADLARI, isUcreti, type IsAdi, type IsKaydi } from '../isler/isler';
import type { YarisAdi } from '../kayit/kayit';
import type { Oyuncu } from '../oyuncu/oyuncu';
import type { Yaris } from '../yaris/yaris';
import type { Doluluk } from '../yaya/doluluk';
import { ALETLER, ALET_ODULLERI, ALET_PARASI, AletAvi } from './aletAvi';
import type { AranmaAkisi } from './aranmaAkisi';
import type { FotoMakinesi } from './fotoMakinesi';
import type { OyunSesi } from '../ses/oyunSesi';
import type { SilahAkisi } from './silahAkisi';
import type { Yasam } from './yasam';
import type { N2 } from '../dunya/geo2';
import { rotaBul } from '../dunya/rota';
import type { Yaya } from '../yaya/yayalar';

interface Ortam {
  fizik: Fizik; sahne: THREE.Scene; oyuncu: Oyuncu; arac: Arac; aracModeli: AracModeli; binis: Binis; doluluk: Doluluk; yasam: () => Yasam; aranma: AranmaAkisi; silah: SilahAkisi; yaris: Yaris; foto: FotoMakinesi; arayuz: Arayuz; ses: OyunSesi;
  filo: Filo; gorevler: Gorevler; kisiler: Kisi[]; aracKur: () => void; hasarYaz: () => void; kaydet: () => void; oyunaDon: () => void; yarisAc: (ad: YarisAdi) => void;
  /** Araç başka yere konunca kamera ve izler sıfırlanır, bakış yönü korunur. */
  aracTasindi: () => void;
}
const YAKIN = 3.2, ITME_ARASI = 0.75, ITME_UZAK = 1.75;
/** Açılışta tanıdıkların tamirhanenin önünde durduğu yerler. */
const TOPLANMA: Partial<Record<KisiAdi, [number, number, number]>> = { berivan: [-2.6, -25.4, -1.6], musa: [-3, -30.7, -0.9], hacer: [-3, -32.4, -0.8], nazif: [-2.5, -36, -0.7] };

/** Oyuncudan uzağa, yol boyunca giden kısa bir güzergâh. */
function kacisRotasi(x: number, z: number, ox: number, oz: number): N2[] {
  const y = [70, -70].map((s) => yoldaYer(x, z, s).konum).sort((a, b) => Math.hypot(b.x - ox, b.z - oz) - Math.hypot(a.x - ox, a.z - oz))[0];
  return rotaBul([x, z], [y.x, y.z], false).noktalar.slice(1);
}

/** Görev adımlarının ve yan işlerin oyundaki yürütücüsü: emanet araç, iş ücreti, alet avı, fotoğraf makinesi ve itme. */
export class IsAkisi {
  readonly saha: Saha;
  readonly aletler: AletAvi;
  isler: Partial<Record<IsAdi, IsKaydi>> = {};
  /** Süren ya da kartı açık olan yan iş. */
  private isNo: IsAdi = 'dolmus';
  /** Emanet araçtan inip uzaklaşınca kendi aracı yerine gelir. */
  private iade = false;
  private olcum = { hiz: [] as number[], ozen: [] as number[], yildiz: 0 };
  private itmeZ = 0;
  private kosanlar: { k: Yaya; rota: N2[]; z: number }[] = [];
  private toplandi = false;

  constructor(private o: Ortam) {
    this.saha = new Saha({
      fizik: o.fizik, sahne: o.sahne, oyuncu: o.oyuncu, arac: o.arac, binis: o.binis, doluluk: o.doluluk, yasam: o.yasam, aranma: o.aranma, yaris: o.yaris, foto: o.foto,
      catisma: o.silah.catisma, mermisiz: () => o.silah.silahlik.mermisiz, silahVer: (ad, mermi) => o.silah.silahlik.sagla(ad, mermi),
      bildir: (y) => o.arayuz.bildir(y), ses: (ad) => o.ses.cal(ad), yarisAc: o.yarisAc,
    }, o.aracModeli);
    this.aletler = new AletAvi(o.sahne, { alindi: (n) => this.aletAlindi(n), cinla: (x, z) => o.ses.cinla(x, z) });
  }

  // --- Emanet araç ---

  /** Bu adımın emanet aracı elde değilse getirir. yerlestir: yola koyar (yeni kayıtta araç zaten yerindedir). */
  private emanetKur(a: Adim, yerlestir: boolean): void {
    const { filo, gorevler, binis, oyuncu: o, arac, yasam, arayuz } = this.o, e = gorevler.odunc(), g = filo.gecici;
    if (!e) return;
    this.iade = false;
    const ayni = g?.tur === e.tur && g.renk === (e.renk ?? g.renk);
    if (!ayni) {
      this.o.hasarYaz();
      filo.odunc = null;
      filo.gecici = { ...yeniArac(e.tur), ...(e.renk ? { renk: e.renk } : {}) };
      this.o.aracKur();
    }
    const yer = a.odunc?.yer;
    if (!yer || (!yerlestir && ayni)) return;
    if (binis.aracta) { const p = binis.yaninda(); binis.sifirla(); if (p) o.isinla(p, o.yon); }
    // Araç, oyuncunun ve trafiğin üstüne konmaz.
    let y = yoldaYer(yer[0], yer[1]);
    for (const ileri of [4.5, -4.5, 8]) if (Math.hypot(y.konum.x - o.konum.x, y.konum.z - o.konum.z) < 2.6) y = yoldaYer(yer[0], yer[1], ileri);
    for (const q of yasam().trafik.araclar.slice()) if (Math.hypot(q.x - y.konum.x, q.z - y.konum.z) < 8) yasam().trafik.cikar(q);
    arac.isinla(y.konum, y.yon);
    this.o.aracTasindi();
    if (yerlestir && !ayni) arayuz.bildir(t('is.emanet'));
  }

  /** Emanet aracı geri verir: oyuncunun kendi aracı onun yerine gelir. */
  iadeEt(bildir = true): void {
    const F = this.o.filo;
    this.iade = false;
    if (!F.gecici) return;
    F.gecici = null;
    this.o.aracKur();
    if (bildir) this.o.arayuz.bildir(t('is.iade'));
  }

  /** İş süren emanet araçla garaja girilmez. */
  get garajKapali(): boolean { return !!this.o.filo.gecici && this.o.gorevler.suruyor; }

  // --- Adımlar ---

  /** Kayıt açılırken, araç yerine konmadan önce. */
  hazirla(): void { this.iade = false; this.o.filo.gecici = null; const a = this.o.gorevler.adim; if (a) this.emanetKur(a, false); }

  /** Yeni adım başladı ya da kayıttan sürüyor. */
  adimBasla(yerlestir = true): void {
    const a = this.o.gorevler.adim;
    if (!a) return;
    this.emanetKur(a, yerlestir);
    this.saha.basla(a);
    if (a.toplan) this.topla(); else this.dagit();
    this.kisileriKoy(a);
  }

  /** Görevde çağrılınca ortaya çıkanlar: konuşma adımında yerindedir, işi bitince koşarak uzaklaşır. */
  private kisileriKoy(a: Adim | null): void {
    const o = this.o.oyuncu.konum;
    for (const k of this.o.kisiler) {
      if (!k.veri.gizli) continue;
      const gelir = a?.tur === 'konus' && a.kisi === k.no, d = Math.hypot(k.konum.x - o.x, k.konum.z - o.z);
      if (!gelir && !k.gizli && d < 45) { const V = k.veri, Y = this.o.yasam().yayalar; this.kosanlar.push({ k: Y.misafirGetir(k.konum.x, k.konum.z, Math.atan2(k.konum.x - o.x, k.konum.z - o.z), { model: V.model === 'kadin' ? 1 : 0, ust: V.ust.slice(1), alt: (V.alt ?? '#26282b').slice(1), sac: V.sac.slice(1), biyik: !!V.biyik }), rota: kacisRotasi(k.konum.x, k.konum.z, o.x, o.z), z: 0 }); }
      if (gelir) { const [x, z, yon] = this.kisiYeri(a.kisiYeri ?? [...k.veri.yer, k.veri.yon]); k.tasi(x, z, yon); }
      k.sakla(!gelir);
    }
  }

  /** Çağrılan kişi oyuncunun üstünde belirmesin: yakınsa, arkasında boş bir yerden çıkar. */
  private kisiYeri([x, z, yon]: readonly number[]): [number, number, number] {
    const o = this.o.oyuncu;
    if (Math.hypot(x - o.konum.x, z - o.konum.z) > 4) return [x, z, yon];
    for (let i = 0; i < 48; i++) {
      const a = o.yon + Math.PI + (i % 2 ? 1 : -1) * (i % 12) * 0.25, r = 5 + Math.floor(i / 12) * 1.5, X = o.konum.x + Math.sin(a) * r, Z = o.konum.z + Math.cos(a) * r;
      if (!this.o.doluluk.dolu(X, Z) && !this.o.doluluk.arasiKapali(X, Z, o.konum.x, o.konum.z)) return [X, Z, a + Math.PI];
    }
    return [x, z, yon];
  }

  /** Sahneden ayrılanlar sokaktan koşup gider, uzaklaşınca kalabalığa karışır. */
  private kosanlariYurut(): void {
    const Y = this.o.yasam().yayalar;
    for (let i = this.kosanlar.length - 1; i >= 0; i--) {
      const g = this.kosanlar[i], { k, rota } = g;
      while (rota.length && Math.hypot(rota[0][0] - k.x, rota[0][1] - k.z) < 1.8) rota.shift();
      if (!rota.length || (g.z += 1 / 60) > 26) { Y.gonder(k); this.kosanlar.splice(i, 1); continue; }
      k.yol = { x: rota[0][0], z: rota[0][1], hiz: 4.2 };
    }
  }

  /** Başarısızlıktan sonra adım baştan kurulur; oyuncu ve araç önce yerine konmuştur. */
  yeniden(): void { this.saha.temizle(); this.adimBasla(false); }

  /** Sabit adım; sonucu görev akışına bildirir. */
  adimla(): 'bitti' | Basarisizlik | null {
    this.itmeZ -= 1 / 60;
    this.kosanlariYurut();
    const s = this.saha.adimla();
    if (s === 'bitti' && this.o.gorevler.is) this.olc();
    return s;
  }

  /** Biten adımın hızını ve özenini, bahşiş için kaydeder. */
  private olc(): void {
    const G = this.o.gorevler, a = G.adim!, d = this.saha.dayanim, is = this.saha.is;
    if (a.sure && G.kalan !== null) this.olcum.hiz.push(Math.min(1, (G.kalan / a.sure) * 1.8));
    if (d !== null) this.olcum.ozen.push(d);
    if (is instanceof FotoIsi) this.olcum.yildiz += is.yildiz;
  }

  kare(dt: number, ara: number): void {
    const { oyuncu: o, binis, arac, filo } = this.o, u = Math.hypot(arac.konum.x - o.konum.x, arac.konum.z - o.konum.z);
    this.saha.kare(dt, ara);
    this.aletler.kare(dt, o.konum, binis.durum === 'yaya');
    if (this.iade && filo.gecici && binis.durum === 'yaya' && u > 16) this.iadeEt();
    if (this.toplandi && !this.o.gorevler.adim?.toplan && Math.hypot(o.konum.x + 6, o.konum.z + 28) > 70) this.dagit();
  }

  /** Görev ya da iş kapandı. */
  kapat(): void {
    this.saha.temizle();
    this.kisileriKoy(null);
    if (this.o.filo.gecici) this.iade = true;
  }

  /** Ana menüye dönerken ya da kayıt değişirken her şey kalkar. */
  temizle(): void {
    this.o.foto.kapat();
    this.saha.hepsiniTemizle();
    this.dagit();
    for (const k of this.o.kisiler) if (k.veri.gizli) k.sakla(true);
    this.iade = false;
    this.o.filo.gecici = null;
    this.itmeZ = this.kosanlar.length = 0;
  }

  private topla(): void { this.toplandi = true; for (const k of this.o.kisiler) { const y = TOPLANMA[k.no]; if (y) k.tasi(y[0], y[1], y[2]); } }
  private dagit(): void { if (!this.toplandi) return; this.toplandi = false; for (const k of this.o.kisiler) k.tasi(k.veri.yer[0], k.veri.yer[1], k.veri.yon); }

  // --- Yarış ---

  yarisSonucu(ad: YarisAdi, sira: number | null): void { if (this.saha.is instanceof YarisIsi) this.saha.is.sonuc(ad, sira); }
  yarisBasliyor(): void { if (this.saha.is instanceof YarisIsi) this.saha.is.neden = null; }

  // --- Yan işler ---

  /** Yönetimden kapatılan iş alınmaz. */
  acik: (ad: IsAdi) => boolean = () => true;
  /** Oyuncunun yanında durduğu iş yeri. */
  yakinIs(x: number, z: number, uzak = YAKIN): IsAdi | null { return IS_ADLARI.find((i) => this.acik(i) && Math.hypot(ISLER[i].yer[0] - x, ISLER[i].yer[1] - z) < uzak) ?? null; }

  kartAc(ad: IsAdi): void {
    const V = ISLER[ad], k = this.isler[ad], { arayuz, oyunaDon } = this.o;
    this.isNo = ad;
    arayuz.kartAc({
      ust: t('is.yanIs'), baslik: t(V.ad as MetinAnahtari), yazi: [t(V.ozet as MetinAnahtari)],
      satirlar: [[t('is.ucret'), paraYaz(V.ucret)], [t('is.bahsis'), `+${paraYaz(isUcreti(ad, { hiz: 1, ozen: 1, yildiz: 9 }).bahsis)}`], ...(k ? [[t('is.yapilan'), String(k.yapilan)], [t('is.enCok'), paraYaz(k.enCok)]] as [string, string][] : [])],
      dugmeler: [[t('is.basla'), () => this.isBasla(ad)], [t('yaris.vazgec'), oyunaDon]],
    });
  }

  private isBasla(ad: IsAdi): void {
    const { gorevler, arayuz, oyunaDon } = this.o;
    if (this.o.filo.gecici) this.iadeEt(false);
    this.isNo = ad;
    this.olcum = { hiz: [], ozen: [], yildiz: 0 };
    gorevler.isBasla(ISLER[ad].ad as MetinAnahtari, isKur(ad));
    arayuz.suren = 'is';
    oyunaDon();
  }

  /** İşin bütün adımları bitti: ücret ödenir, sonuç kartı açılır. */
  isBitti(): void {
    const { filo, arayuz, oyunaDon, kaydet, ses } = this.o, O = this.olcum, ad = this.isNo, ort = (l: number[], y: number) => (l.length ? l.reduce((a, b) => a + b) / l.length : y);
    const hiz = ort(O.hiz, 0), ozen = ort(O.ozen, hiz), { ucret, bahsis } = isUcreti(ad, { hiz, ozen, yildiz: O.yildiz }), e = this.isler[ad] ?? { yapilan: 0, enCok: 0 };
    filo.para += ucret + bahsis;
    this.isler[ad] = { yapilan: e.yapilan + 1, enCok: Math.max(e.enCok, ucret + bahsis) };
    this.kapat();
    arayuz.suren = null;
    ses.cal('basari');
    const y = (o: number) => `%${Math.round(o * 100)}`;
    arayuz.kartAc({
      ust: t(ISLER[ad].ad as MetinAnahtari), baslik: t('is.bitti'), yazi: [],
      satirlar: [...(ad === 'foto' ? [[t('is.yildiz'), `${O.yildiz}/9`]] : [[t('is.hiz'), y(hiz)], ...(O.ozen.length ? [[t('is.ozen'), y(ozen)]] : [])]) as [string, string][], [t('is.ucret'), paraYaz(ucret)], [t('is.bahsis'), `+${paraYaz(bahsis)}`]],
      dugmeler: [[t('menu.devam'), () => { kaydet(); oyunaDon(); }], [t('is.tekrar'), () => this.isBasla(ad)]], kapat: 0,
    });
  }

  // --- Alet avı ---

  private aletAlindi(no: number): void {
    const { filo, arayuz, kaydet, ses } = this.o, n = this.aletler.bulunan.size, ek = ALET_ODULLERI[n];
    filo.para += ALET_PARASI + (ek ?? 0);
    ses.cal('al');
    arayuz.bildir(t('alet.bulundu', { ad: t(ALETLER[no].ad as MetinAnahtari), no: n, para: paraYaz(ALET_PARASI) }));
    if (ek) { ses.cal('basari'); arayuz.basariGoster(t('gunluk.alet'), n === ALETLER.length ? t('alet.hepsi') : `${n}/${ALETLER.length}`, `+${paraYaz(ek)}`); }
    kaydet();
  }

  // --- İtme ---

  /** Önünde itilebilecek biri var mı? (Dokunmatik düğme buna göre görünür.) */
  get itilebilir(): boolean {
    const o = this.o.oyuncu;
    return this.o.binis.durum === 'yaya' && o.durum === 'yerde' && !o.egik && !!this.o.yasam().yayalar.onundeki(o.konum.x, o.konum.z, o.yon, ITME_UZAK + 0.5);
  }

  /** Öndekini iterek uzaklaştırır. Kimse yaralanmaz; sokaktakini itmek ödül değil, ihbar getirir. */
  it(): void {
    const { oyuncu: o, binis, yasam, aranma, arayuz, ses } = this.o;
    if (this.itmeZ > 0 || binis.durum !== 'yaya' || o.durum !== 'yerde' || o.egik) return;
    if (simgede(o.konum.x, o.konum.z) || kalede(o.konum.x, o.konum.z)) { arayuz.bildir(t('hud.itYasak')); return; }
    this.itmeZ = ITME_ARASI;
    o.itme = 1;
    const k = yasam().yayalar.onundeki(o.konum.x, o.konum.z, o.yon, ITME_UZAK);
    if (!k) return;
    const dx = k.x - o.konum.x, dz = k.z - o.konum.z, d = Math.hypot(dx, dz) || 1;
    ses.cal('it');
    if (this.saha.is instanceof ItIsi) this.saha.is.itildi(k);
    yasam().yayalar.itil(k, dx / d, dz / d);
    if (k.hal !== 'misafir') aranma.suc('itme');
  }
}
