import * as THREE from 'three';
import aranmaVerisi from '../veri/aranma.json';
import type { Arac } from '../arac/arac';
import type { Binis } from '../arac/binis';
import type { Ekip } from '../aranma/ekip';
import type { Arayuz } from '../arayuz/arayuz';
import { paraYaz } from '../arayuz/dom';
import type { HaritaDurumu } from '../arayuz/haritaCizimi';
import type { SilahBilgisi } from '../arayuz/silahEkrani';
import { aciFarki, sinirla, yumusat } from '../cekirdek/matematik';
import { t } from '../cekirdek/metin';
import type { Cevre } from '../cevre/cevre';
import { ADIM, type Fizik } from '../dunya/fizik';
import type { Filo } from '../garaj/filo';
import type { Dokunmatik } from '../girdi/dokunmatik';
import type { Girdi } from '../girdi/girdi';
import type { OmuzKamerasi } from '../oyuncu/kamera';
import type { KarakterModeli, SilahPozu } from '../oyuncu/karakterModeli';
import type { Oyuncu } from '../oyuncu/oyuncu';
import type { OyunSesi } from '../ses/oyunSesi';
import { Catisma, type Hedef, type Savasci } from '../silah/catisma';
import { HELI, Helikopter } from '../silah/helikopter';
import { MermiEfekti } from '../silah/mermiEfekti';
import { Silahlik } from '../silah/silahlik';
import { CATISMA, SILAH_ADLARI, SILAH_DUKKANLARI, SILAHLAR, type SilahAdi } from '../silah/silahlar';
import { silahYasak } from '../silah/yasak';
import type { Doluluk } from '../yaya/doluluk';
import type { AranmaAkisi } from './aranmaAkisi';
import type { Yasam } from './yasam';

interface Ortam {
  fizik: Fizik; sahne: THREE.Object3D; oyuncu: Oyuncu; arac: Arac; binis: Binis; doluluk: Doluluk; yasam: () => Yasam; aranma: AranmaAkisi; arayuz: Arayuz; ses: OyunSesi; girdi: Girdi; kamera: OmuzKamerasi; goruntu: THREE.PerspectiveCamera; cevre: Cevre; filo: Filo;
  model: () => KarakterModeli; dokunmatik: () => Dokunmatik;
  /** Görevdeki çatışmanın içinde ateş etmek suç sayılmaz. */
  gorevCatismasi: () => boolean;
  kaydet: () => void;
  /** Çizilen görüntünün boyu (piksel). */
  ekranBoyu: () => number;
}
/** Ateş kesildikten sonra karakterin nişanda kaldığı süre (sn). */
const NISAN_KALIR = 1.3, KAPI_UZAK = 2.4;
type Vurus = { t: number; tur: 'kisi' | 'kafa' | 'ekip' | 'heli' | 'bos'; n: { x: number; y: number; z: number } | null; maden: boolean; kisi?: Savasci; ekip?: Ekip; heli?: Helikopter };

/** Silahları oyuna bağlar: nişan, ateş, nişan yardımı, araçtan inen görevliler, helikopter ve ekrandaki göstergeler. */
export class SilahAkisi {
  readonly silahlik = new Silahlik();
  readonly efekt = new MermiEfekti();
  readonly catisma: Catisma;
  readonly helikopterler: Helikopter[] = [];
  /** Karakter silahını doğrultmuş. */
  nisanda = false;
  private kalirZ = 0;
  private nisanZ = 0;
  private hedefte = false;
  private kilit: Savasci | Helikopter | null = null;
  /** Oyuncu ateş ettiğinden beri geçen süre: güvenlik buna göre karşılık verir. */
  private sonAtes = Infinity;
  private yasakZ = 0;
  private heliZ = 0;
  private goz = new THREE.Vector3();
  private yon = new THREE.Vector3();
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();

  constructor(private o: Ortam) {
    o.sahne.add(this.efekt.grup);
    this.catisma = new Catisma({ fizik: o.fizik, doluluk: o.doluluk, yayalar: () => o.yasam().yayalar, efekt: this.efekt, ses: o.ses, oyuncuParcasi: o.oyuncu.carpisan, degdi: (h, x, z) => this.vuruldu(h, x, z) });
    this.catisma.dustu = (s) => { if (s.tur === 'guvenlik') o.aranma.suc('memur'); else this.silahlik.topla(); };
  }

  /** Modelin elindeki silahın duruşu. */
  get poz(): SilahPozu | null {
    const ad = this.silahlik.elde;
    return ad && !this.o.binis.aracta ? { ad, nisan: this.nisanda && !this.silahlik.doluyor, egim: this.nisanda ? this.o.kamera.dikey * 0.95 + 0.03 : 0, dolma: this.silahlik.dolmaOrani } : null;
  }
  /** Çatışma sürüyor mu: uyanık bir hasım ya da ateş eden güvenlik var. */
  get catisiyor(): boolean { return this.catisma.ayakta.some((s) => s.uyanik); }

  temizle(): void {
    this.catisma.temizle();
    for (const h of this.helikopterler) h.temizle();
    this.helikopterler.length = 0;
    this.efekt.sifirla();
    this.kalirZ = this.nisanZ = this.heliZ = 0;
    this.sonAtes = Infinity;
    this.birak();
  }
  /** Nişanı bırakır. */
  birak(): void { this.nisanda = false; this.kilit = null; this.kalirZ = 0; this.o.kamera.nisan = null; this.o.kamera.silahli = false; }
  kilifla(): void { if (this.silahlik.elde) this.silahlik.sec(null); this.birak(); }

  // --- Her karenin başı: tuşlar ve kameranın nişanı ---

  /** serbest: oyuncu yaya ve elleri boşta (konuşmuyor, fotoğraf çekmiyor, yarışmıyor). */
  girdiKaresi(dt: number, serbest: boolean): void {
    const { girdi: g, oyuncu: o, kamera, arayuz, binis, ses } = this.o, L = this.silahlik, yaya = serbest && binis.durum === 'yaya' && o.durum !== 'baygin';
    if (g.al('silah') && yaya) {
      if (!L.sahip.size) arayuz.bildir(t('silah.yok'));
      else if (this.yasakta) arayuz.bildir(t('silah.yasak'));
      else { const a = L.sonraki(); ses.cal('bosTetik', { guc: 0.5, hiz: 0.7 }); arayuz.bildir(a ? t(`silah.${a}`) : t('silah.kilif')); }
    }
    if (g.al('doldur') && yaya && L.doldur()) ses.cal('sarjor');
    if (L.elde && (this.yasakZ -= dt) <= 0) { this.yasakZ = 0.4; if (this.yasakta) { this.kilifla(); arayuz.bildir(t('silah.yasak')); } }
    const tutar = yaya && !!L.elde && (o.durum === 'yerde' || o.durum === 'havada');
    g.silahli = tutar;
    this.kalirZ = tutar && g.ates ? NISAN_KALIR : Math.max(0, this.kalirZ - dt);
    this.nisanda = tutar && (g.nisan || this.kalirZ > 0);
    this.nisanZ = this.nisanda ? this.nisanZ + dt : 0;
    const V = L.elde && SILAHLAR[L.elde];
    kamera.nisan = this.nisanda && V && g.nisan ? { gorus: V.yakin, durbun: !!V.durbun && !L.doluyor } : this.nisanda ? { gorus: 52, durbun: false } : null;
    kamera.silahli = tutar && (this.nisanda || this.catisiyor);
    this.yardim(dt);
  }

  private get yasakta(): boolean { const k = this.o.oyuncu.konum; return silahYasak(k.x, k.z); }

  /** Parmakla ya da kolla nişan alırken kamera en uygun hedefe yumuşakça döner. Farede yardım yoktur. */
  private yardim(dt: number): void {
    const { girdi: g, kamera, goruntu } = this.o;
    if (!this.nisanda || g.tur === 'klavye') { this.kilit = null; return; }
    const ilk = this.nisanZ < 0.4, enCok = this.kilit ? 0.5 : ilk ? 0.8 : 0.2, menzil = SILAHLAR[this.silahlik.elde!].menzil;
    let en: Savasci | Helikopter | null = null, puan = Infinity, ey = 0, ed = 0;
    const bak = (h: Savasci | Helikopter, x: number, y: number, z: number, pay: number) => {
      const dx = x - goruntu.position.x, dy = y - goruntu.position.y, dz = z - goruntu.position.z, d = Math.hypot(dx, dz);
      if (d > menzil + 4) return;
      const a = aciFarki(Math.atan2(-dx, -dz), kamera.yatay), b = Math.atan2(dy, d) - kamera.dikey, u = Math.hypot(a, b), p = u + d * 0.006 - (h === this.kilit ? 0.12 : 0) + pay;
      if (u < enCok && p < puan) { puan = p; en = h; ey = a; ed = b; }
    };
    for (const s of this.catisma.ayakta) if (s.goruyor) bak(s, s.k.x, s.k.y + 1.2, s.k.z, s.uyanik ? 0 : 0.1);
    for (const h of this.helikopterler) if (h.goruyor) bak(h, h.konum.x, h.konum.y, h.konum.z, 0.25);
    this.kilit = en;
    if (!en) return;
    const cekis = Math.hypot(g.bakis.x, g.bakis.y), k = yumusat((ilk ? 11 : 5) * (1 - sinirla(cekis / 0.045, 0, 0.9)), dt);
    kamera.yatay += ey * k;
    kamera.dikey += ed * k;
  }

  // --- Ateş ---

  /** Kameradan sonra, her karede: atışlar, izler ve göstergeler. */
  kare(dt: number, ara: number): void {
    const { girdi: g, oyuncu: o, goruntu, arayuz, ses, binis, cevre } = this.o, L = this.silahlik;
    this.sonAtes += dt;
    goruntu.updateMatrixWorld();
    const hazir = this.nisanda && this.nisanZ > 0.13;
    for (let i = 0, kalan = dt; i < 3 && kalan > 0; i++, kalan -= 0.034) {
      const s = L.adimla(Math.min(0.034, kalan), hazir && g.ates);
      if (s === 'ates') this.ates(L.elde!);
      else if (s === 'bos') { ses.cal('bosTetik'); arayuz.bildir(t('silah.mermiYok')); }
      else if (s === 'doldur') ses.cal('sarjor');
    }
    // Nişangâhın altında bir hasım varsa kırmızı olur.
    this.hedefte = false;
    if (this.nisanda) { const v = this.bul(0); this.hedefte = v.tur !== 'bos'; }
    for (const h of this.helikopterler) h.kare(dt, ara, o.konum, cevre.karanlik);
    for (const e of this.o.aranma.guvenlik.ekipler) if (e.can < 45 && Math.random() < dt * (e.bozuk ? 14 : 5)) { const k = e.arac.konum, u = e.arac.veri.olcu.on - 0.6; this.efekt.tut(k.x + Math.sin(e.arac.yon) * u, k.y + 1, k.z + Math.cos(e.arac.yon) * u); }
    this.efekt.guncelle(this.o.ekranBoyu(), goruntu.fov, dt);
    const ad = L.elde, V = ad && SILAHLAR[ad];
    arayuz.silah.guncelle(dt, ad && !binis.aracta ? { ad, ...L.durum!, doluyor: L.dolmaOrani, durbun: !!V!.durbun && g.nisan && this.nisanda && !L.doluyor, hedefte: this.hedefte, aciklik: (Math.tan(this.acilma(V!)) / Math.tan((goruntu.fov * Math.PI) / 360)) * innerHeight * 0.5, nisanda: this.nisanda } : null);
    this.o.dokunmatik().silahGoster({ sahip: L.sahip.size > 0, elde: binis.aracta ? null : ad, sarjor: L.durum?.sarjor ?? 0, yedek: L.durum?.yedek ?? 0, nisan: g.nisan });
  }

  /** Merminin sapabileceği açı (radyan): nişan alınca daralır, koşarken açılır. */
  private acilma(V: { sacilma: number }): number { const { girdi: g, oyuncu: o } = this.o; return ((V.sacilma * (g.nisan ? 0.55 : 1.15) * (1 + Math.min(1, o.gercekHiz / 4) * 0.9) * (o.egik ? 0.7 : 1)) * Math.PI) / 180; }

  /** Kameradan bakınca nişangâhın altındaki şey. sap: rastgele sapma (radyan). */
  private bul(sap: number): Vurus & { x: number; y: number; z: number } {
    const { goruntu, oyuncu: o } = this.o, e = goruntu.matrixWorld.elements, ileri = this.v.set(-e[8], -e[9], -e[10]);
    if (sap) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * sap; ileri.addScaledVector(this.v2.set(e[0], e[1], e[2]), Math.cos(a) * r).addScaledVector(this.v2.set(e[4], e[5], e[6]), Math.sin(a) * r).normalize(); }
    // Işın, kamerayla karakterin arasındaki engellere takılmasın diye karakterin hizasından başlar.
    const on = Math.max(0, this.v2.copy(o.konum).setY(o.konum.y + 1.4).sub(goruntu.position).dot(ileri)) + 0.35, menzil = SILAHLAR[this.silahlik.elde!].menzil;
    this.goz.copy(goruntu.position).addScaledVector(ileri, on);
    const ilk = this.isin(this.goz, ileri, menzil), h = this.v2.copy(this.goz).addScaledVector(ileri, ilk.t), bas = this.goz.set(o.konum.x, o.konum.y + (o.egik ? 1 : 1.42), o.konum.z);
    // Namlunun önünde siper varsa mermi ona gelir.
    const y = this.yon.copy(h).sub(bas), l = y.length(), ikinci = l > 0.6 ? this.isin(bas, y.divideScalar(l), Math.min(menzil, l + 0.6)) : ilk;
    const s = bas.addScaledVector(y, ikinci.t);
    return { ...ikinci, x: s.x, y: s.y, z: s.z };
  }

  private isin(bas: THREE.Vector3, yon: THREE.Vector3, enCok: number): Vurus {
    const { fizik, oyuncu: o, aranma } = this.o, v = fizik.isin(bas, yon, enCok, o.carpisan);
    let y: Vurus = { t: v?.timeOfImpact ?? enCok, tur: 'bos', n: v?.normal ?? null, maden: false };
    const g = v?.collider.parent();
    if (g?.isDynamic() || g?.isKinematic()) { y.maden = true; const e = aranma.guvenlik.ekipler.find((e) => e.arac.govde.handle === g.handle); if (e) y = { ...y, tur: 'ekip', ekip: e }; }
    const k = this.catisma.isin(bas, yon, y.t);
    if (k) y = { t: k.t, tur: k.kafa ? 'kafa' : 'kisi', n: null, maden: false, kisi: k.s };
    for (const h of this.helikopterler) { const t = h.isin(bas, yon, y.t); if (t !== null) y = { t, tur: 'heli', n: null, maden: true, heli: h }; }
    return y;
  }

  private ates(ad: SilahAdi): void {
    const { oyuncu: o, ses, kamera, aranma, yasam, arayuz } = this.o, V = SILAHLAR[ad], k = o.konum, model = this.o.model(), acilma = this.acilma(V);
    this.sonAtes = 0;
    const namlu = model.namlu(new THREE.Vector3()) ?? new THREE.Vector3(k.x + Math.sin(o.yon) * 0.6, k.y + 1.4, k.z + Math.cos(o.yon) * 0.6);
    const isabet = new Map<Savasci, { hasar: number; kafa: boolean }>();
    let degdi = false, kafa = false;
    for (let i = 0; i < V.sacma; i++) {
      const v = this.bul(acilma), p = new THREE.Vector3(v.x, v.y, v.z), yakin = V.sacma > 1 ? sinirla(1.25 - v.t / V.menzil, 0.35, 1) : 1;
      this.efekt.at(namlu, p, i === 0);
      if (v.kisi) { const e = isabet.get(v.kisi) ?? { hasar: 0, kafa: false }; e.hasar += V.hasar * yakin * (v.tur === 'kafa' ? CATISMA.kafaCarpani : 1); e.kafa ||= v.tur === 'kafa'; isabet.set(v.kisi, e); }
      else if (v.ekip) { degdi = true; this.ekibeDegdi(v.ekip, V.hasar * yakin); }
      else if (v.heli) { degdi = true; if (v.heli.vur(V.hasar * yakin)) { arayuz.bildir(t('silah.heliCekildi')); this.heliZ = 38; } aranma.suc('memur'); }
      if (v.tur !== 'kisi' && v.tur !== 'kafa' && v.t < V.menzil - 0.5) { this.efekt.degdi(p, v.n, v.maden); if (i < 2) ses.cal(v.maden ? 'mermiMadeni' : 'mermiDuvar', { x: p.x, y: p.y, z: p.z, guc: 0.5, hiz: 0.88 + Math.random() * 0.3 }); }
    }
    const yx = Math.sin(o.yon), yz = Math.cos(o.yon);
    for (const [s, e] of isabet) { this.catisma.vur(s, e.hasar, yx, yz); degdi = true; kafa ||= e.kafa; if (s.tur === 'guvenlik') aranma.suc('memur'); if (!s.ayakta) arayuz.silah.dustu(); }
    if (degdi) arayuz.silah.isabet(kafa);
    ses.ates(ad, k.x, k.y + 1.4, k.z, true);
    model.tep(V.tepme);
    kamera.tep((V.tepme * (this.o.girdi.nisan ? 0.75 : 1) * Math.PI) / 180);
    this.o.dokunmatik().titret(V.tepme > 1.5 ? 35 : 14);
    // Duyanlar: siviller kaçar, hasımlar uyanır, çevrede biri varsa ihbar edilir.
    const Y = yasam(), duyan = Y.yayalar.kisiler.some((q) => !q.silah && Math.hypot(q.x - k.x, q.z - k.z) < CATISMA.duyulma) || Y.trafik.araclar.some((a) => Math.hypot(a.x - k.x, a.z - k.z) < CATISMA.duyulma);
    Y.yayalar.kacir(k.x, k.z, CATISMA.duyulma);
    this.catisma.uyandir(k.x, k.z, 48);
    if (!this.o.gorevCatismasi() && (duyan || aranma.araniyor)) aranma.suc('ates');
  }

  private ekibeDegdi(e: Ekip, hasar: number): void {
    this.o.aranma.suc('memur');
    if (e.bozuk) return;
    e.can -= hasar * CATISMA.araca.ekipCani;
    e.arac.durum.hasar = Math.min(100, 100 - Math.max(0, e.can));
    if (e.can <= 0) { e.bozuk = ADIM; this.o.ses.cal('carpma', { x: e.arac.konum.x, y: e.arac.konum.y + 1, z: e.arac.konum.z, guc: 0.6, hiz: 0.8 }); }
  }

  /** Oyuncuya mermi değdi. Araçtaysa çoğunu araç karşılar; canı biterse araçtan inip bayılır. */
  private vuruldu(hasar: number, x: number, z: number): void {
    const { oyuncu: o, arac, binis, arayuz, kamera } = this.o;
    if (o.durum === 'baygin' || this.o.aranma.yakalandi) return;
    const yon = Math.atan2(x - o.konum.x, z - o.konum.z), A = CATISMA.araca, aracta = binis.durum !== 'yaya';
    if (binis.aracta) { arac.durum.hasar = Math.min(100, arac.durum.hasar + A.hasar); hasar *= A.oyuncuya; }
    if (aracta && o.can - hasar <= 0) { const y = binis.yaninda(); if (!y) { o.can = Math.max(1, o.can - hasar); return; } binis.sifirla(); o.isinla(y, arac.yon); }
    o.hasar(hasar);
    arayuz.silah.vuruldu(aciFarki(yon, kamera.yatay + Math.PI));
    this.o.dokunmatik().titret(45);
    this.o.ses.cal('isabet', { guc: 0.9, hiz: 0.8 });
  }

  // --- Sabit adım: hasımlar, görevliler, helikopter ---

  /** Aranma adımından önce çağrılır: görevlilerin gördüğünü güvenliğe bildirir. */
  adimla(): void {
    const { oyuncu: o, arac, binis, yasam, aranma } = this.o, aracta = binis.aracta, g = aracta ? arac.govde.linvel() : o.hiz, B = yasam().bakis, tr = yasam().trafik;
    const p: Hedef = { x: o.konum.x, y: o.konum.y, z: o.konum.z, vx: g.x, vz: g.z, egik: o.egik, baygin: o.durum === 'baygin', govde: aracta ? arac.govde : null }, A = aranma.guvenlik.aranma;
    // İkinci kademede yalnız silah çekene, üçüncüden sonra herkese karşılık verilir.
    this.catisma.guvenlikAtes = A.durum === 'takip' && (A.kademe >= 3 || (A.kademe >= 2 && this.sonAtes < 20));
    this.gorevliler(p);
    this.catisma.adimla(p, (x, z) => tr.gorunur(x, z, B));
    this.helikopterAdimi(p);
    const D = aranma.guvenlik.disarida;
    D.yakin = Infinity;
    D.direnir = this.sonAtes < 8;
    D.goruluyor = A.araniyor && this.helikopterler.some((h) => h.goruyor);
    if (A.araniyor) for (const s of this.catisma.l) if (s.tur === 'guvenlik' && s.ayakta && !s.donus && s.goruyor) { D.goruluyor = true; D.yakin = Math.min(D.yakin, Math.hypot(s.k.x - p.x, s.k.z - p.z)); }
  }

  /** Yaklaşan ekip durur, iki görevli iner; oyuncu uzaklaşınca araçlarına dönüp kovalamayı sürdürürler. */
  private gorevliler(p: Hedef): void {
    const G = this.o.aranma.guvenlik, A = G.aranma, enCok = aranmaVerisi.memur[A.kademe], L = this.catisma.l, disarida = L.filter((s) => s.tur === 'guvenlik'), hiz = Math.hypot(p.vx, p.vz);
    let sayi = disarida.reduce((n, s) => n + (s.ayakta && !s.donus ? 1 : 0), 0);
    if (A.durum === 'takip' && !this.o.aranma.yakalandi) for (const e of G.ekipler) {
      if (e.icinde < 1 || sayi >= enCok || Math.abs(e.arac.ileriHiz) > (e.bozuk ? 99 : 3.2)) continue;
      const k = e.arac.konum, d = Math.hypot(k.x - p.x, k.z - p.z), O = e.arac.veri.olcu;
      if (d > 36 || d < 3 || !(e.goruyor || e.bozuk) || (p.govde && hiz > 2)) continue;
      const sx = Math.cos(e.arac.yon), sz = -Math.sin(e.arac.yon);
      for (const y of [1, -1]) { if (e.icinde < 1 || sayi >= enCok) break; const s = this.catisma.ekle('guvenlik', k.x + sx * y * (O.yari + 0.5), k.z + sz * y * (O.yari + 0.5), e.arac.yon); s.ekip = e; s.uyanik = true; e.icinde--; sayi++; }
      e.dursun = true;
      this.o.ses.cal('kapi', { x: k.x, y: k.y + 1, z: k.z });
    }
    for (const s of disarida) {
      if (!s.ayakta) continue;
      const e = s.ekip, k = s.k, d = Math.hypot(k.x - p.x, k.z - p.z), var_ = !!e && G.ekipler.includes(e) && !e.bozuk;
      s.donus = !A.araniyor || (d > 46 && !s.goruyor) || (!!p.govde && hiz > 5 && d > 18);
      if (!s.donus) continue;
      const h = var_ ? e.arac.konum : { x: k.x + (k.x - p.x), z: k.z + (k.z - p.z) }, u = Math.hypot(h.x - k.x, h.z - k.z);
      k.yol = { x: h.x, z: h.z, hiz: A.araniyor ? 4.6 : 2.2 };
      // Aracına varan biner; yolu kapanan ya da aracı gidenler gözden uzaktayken kalkar.
      if (var_ ? u < 2.6 || d > 75 || (k.takili > 3 && d > 30) : d > 60 || (d > 30 && !this.o.yasam().trafik.gorunur(k.x, k.z, this.o.yasam().bakis))) { if (var_) e.icinde++; this.catisma.kaldir(s); }
    }
    for (const e of G.ekipler) if (e.dursun && !L.some((s) => s.ekip === e && s.ayakta)) { if (e.icinde > 0 || !A.araniyor) e.dursun = false; else if (!e.bozuk) e.bozuk = ADIM; }
  }

  private helikopterAdimi(p: Hedef): void {
    const A = this.o.aranma.guvenlik.aranma, H = this.helikopterler, ist = A.araniyor ? aranmaVerisi.helikopter[A.kademe] : 0, izleyen = H.reduce((n, h) => n + (h.durum === 'izle' ? 1 : 0), 0);
    if (izleyen < ist && (this.heliZ -= ADIM) <= 0) {
      const a = Math.random() * 6.28;
      H.push(new Helikopter(this.o.sahne, this.o.fizik, this.efekt, p.x + Math.sin(a) * 190, p.z + Math.cos(a) * 190, p));
      this.heliZ = 7;
      if (!izleyen) this.o.arayuz.bildir(t('silah.heli'));
    }
    let fazla = izleyen - ist;
    for (let i = H.length - 1; i >= 0; i--) {
      const h = H[i];
      if (h.durum === 'izle' && fazla > 0) { fazla--; h.cekil(); }
      if (h.durum === 'izle' && h.yakitBitti) { h.cekil(); this.heliZ = HELI.dinlenme; this.o.arayuz.bildir(t('silah.heliYakit')); }
      h.adimla(p, this.o.oyuncu.carpisan, A.durum === 'takip' && A.kademe >= 4, (bas) => this.catisma.havadan(bas, p, 5, 0.22));
      if (h.bitti) { h.temizle(); H.splice(i, 1); }
    }
  }

  /** Haritada hasımlar kırmızı, görevliler mavi, helikopter beyaz nokta. */
  haritaDoldur(H: HaritaDurumu): void {
    for (const s of this.catisma.ayakta) if (s.uyanik || s.tur !== 'guvenlik') H.rakipler.push({ x: s.k.x, z: s.k.z, renk: s.tur === 'guvenlik' ? '#5b9be6' : '#e5392f' });
    for (const h of this.helikopterler) if (h.durum === 'izle') H.rakipler.push({ x: h.konum.x, z: h.konum.z, renk: '#ffffff' });
  }

  // --- Dükkân ---

  get dukkanda(): boolean { const k = this.o.oyuncu.konum; return SILAH_DUKKANLARI.some((d) => Math.hypot(d[0] - k.x, d[1] - k.z) < KAPI_UZAK); }

  /** Silahçı ekranının verdiği bilgiler ve yaptığı alışveriş. */
  dukkan(): SilahBilgisi {
    const L = this.silahlik, { filo, ses, kaydet } = this.o, sonra = (tamam: boolean) => { if (tamam) { ses.cal('al'); kaydet(); } else ses.cal('olmadi', { guc: 0.4 }); return tamam; };
    return {
      para: () => paraYaz(filo.para),
      liste: () => SILAH_ADLARI.map((ad) => { const V = SILAHLAR[ad], s = L.sahip.get(ad); return { ad, sahip: !!s, elde: L.elde === ad, mermi: s ? s.sarjor + s.yedek : 0, dolu: !!s && s.yedek >= V.enCok, alinir: filo.para >= V.fiyat, mermiAlinir: filo.para >= V.paketFiyati }; }),
      al: (ad) => { const y = sonra(L.satinAl(ad, filo)); if (y) L.sec(ad); return y; },
      mermiAl: (ad) => sonra(L.mermiAl(ad, filo)),
      sec: (ad) => { L.sec(L.elde === ad ? null : ad); ses.cal('bosTetik'); },
    };
  }
}
