import * as THREE from 'three';
import garaj from '../veri/garaj.json';
import { ARACLAR, SATILIK, type Arac, type AracAdi } from '../arac/arac';
import { JANTLAR, type JantAdi } from '../arac/tekerModeli';
import type { GarajBilgisi, GarajIsi } from '../arayuz/garajEkrani';
import { aciFarki, sinirla, yumusat } from '../cekirdek/matematik';
import { t } from '../cekirdek/metin';
import type { Fizik } from '../dunya/fizik';
import { yolY } from '../dunya/harita';
import { EN_COK_DUZEY, gelistirmeFiyati, gorunusFiyati, onarimFiyati, yeniArac, type Filo, type GarajAraci, type GarajYeri } from '../garaj/filo';
import { karne } from '../garaj/karne';

export const GARAJLAR = garaj.yerler as unknown as Record<GarajYeri, { x: number; z: number; r: number; sergi: [number, number, number] }>;
export const GARAJ_ADLARI = Object.keys(GARAJLAR) as GarajYeri[];

/** Yazı boyu ayarıyla büyüyen birim (rem, piksel). */
const YAZI = () => 16 * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--olcek')) || 1);

export interface GarajOrtami {
  fizik: Fizik; arac: Arac; goruntu: THREE.PerspectiveCamera; filo: Filo;
  /** Oyuncunun aracını bu araca dönüştürür (tür, boya, jant, geliştirme, hasar). */
  aracKur: (g: GarajAraci) => void;
  /** Ekrandaki bilgileri yeniler. */
  goster: (d: GarajBilgisi) => void;
  bildir: (yazi: string) => void;
}

/** Garaj ekranı: araçlara bakma, satın alma, boya, jant, geliştirme ve onarım. Alışverişin kuralları Filo'dadır. */
export class GarajAkisi {
  /** Açık garaj; kapalıyken null. */
  yer: GarajYeri | null = null;
  private tur: AracAdi = 'sedan';
  private renk = '';
  private jant: JantAdi = 'sac';
  private aci = 0;
  private egim = 0.2;
  private dokunma = 0;
  private uzaklik = 5;
  /** Kameranın duvara ve direğe değmeden gezebildiği yay (orta açı, yarı genişlik); her yan açıksa null, tam tur atar. */
  private yay: { orta: number; yari: number } | null = null;
  private donus = 1;
  private pivot = new THREE.Vector3();
  private yon = new THREE.Vector3();

  constructor(private o: GarajOrtami) {}

  /** (x, z) bir garajın önünde mi? */
  static yakin(x: number, z: number): GarajYeri | null {
    return GARAJ_ADLARI.find((g) => Math.hypot(GARAJLAR[g].x - x, GARAJLAR[g].z - z) < GARAJLAR[g].r) ?? null;
  }

  ac(yer: GarajYeri): void {
    const F = this.o.filo;
    this.yer = yer;
    this.egim = 0.2;
    this.dokunma = 0;
    this.uzaklik = 5;
    this.aci = GARAJLAR[yer].sergi[2] + 0.75;
    this.sec(F.araclar[F.etkin].tur);
  }

  /** Seçilen araç oyuncununsa odur, değilse satılık hâlidir. */
  private get secili(): GarajAraci { const F = this.o.filo, i = F.sahip(this.tur); return i < 0 ? yeniArac(this.tur) : F.araclar[i]; }
  /** Seçilen, oyuncunun kendi aracı mı? */
  get sahipli(): boolean { return this.o.filo.sahip(this.tur) >= 0; }

  private sec(tur: AracAdi): void {
    this.tur = tur;
    const a = this.secili;
    this.renk = a.renk;
    this.jant = a.jant;
    this.kur();
  }

  /** Aracı seçilen görünüşle sergi yerine koyar ve ekranı yeniler. */
  private kur(): void {
    const { arac, aracKur } = this.o, [x, z, yon] = GARAJLAR[this.yer!].sergi;
    aracKur({ ...this.secili, renk: this.renk, jant: this.jant });
    arac.isinla(new THREE.Vector3(x, yolY(x, z) + 0.02, z), yon);
    this.yayBul();
    this.yaz();
  }

  private get istenen(): number { const O = this.o.arac.veri.olcu; return 3 + (O.on - O.arka) * 0.95; }
  /** Kameranın baktığı nokta: aracın ortası. */
  private pivotKoy(): void {
    const a = this.o.arac, O = a.veri.olcu;
    this.pivot.set(0, 0, (O.on + O.arka) / 2).applyQuaternion(a.donus).add(a.konum);
    this.pivot.y += O.boy * 0.42;
  }
  /** aci yönünde kameranın gidebileceği uzaklık. */
  private bosluk(aci: number, egim: number): number {
    this.yon.set(Math.sin(aci) * Math.cos(egim), Math.sin(egim), Math.cos(aci) * Math.cos(egim));
    return Math.max(2.2, this.o.fizik.kureKaydir(this.pivot, this.yon, 0.2, this.istenen, undefined, this.o.arac.govde) - 0.05);
  }

  /** Aracın çevresindeki en geniş açık yayı bulur; dar sokakta kamera duvara yapışmaz. */
  private yayBul(): void {
    const n = 36, adim = (Math.PI * 2) / n;
    this.pivotKoy();
    const acik = Array.from({ length: n }, (_, i) => this.bosluk(i * adim, 0.2) > this.istenen * 0.86);
    if (acik.every(Boolean)) { this.yay = null; return; }
    let bas = 0, boy = 0;
    for (let i = 0; i < n; i++) { let l = 0; while (l < n && acik[(i + l) % n]) l++; if (l > boy) { boy = l; bas = i; } }
    this.yay = boy ? { orta: (bas + (boy - 1) / 2) * adim, yari: Math.max(0.05, ((boy - 1) / 2) * adim) } : { orta: GARAJLAR[this.yer!].sergi[2] + 0.75, yari: 0.3 };
    if (Math.abs(aciFarki(this.aci, this.yay.orta)) > this.yay.yari) this.aci = this.yay.orta;
  }

  private yaz(): void {
    const F = this.o.filo, a = this.secili, sahip = this.sahipli, duzey = (ne: 'motor' | 'fren') => ({ ne, duzey: a[ne], enCok: EN_COK_DUZEY, fiyat: gelistirmeFiyati(a, ne) });
    this.o.goster({
      yer: t(`garaj.${this.yer!}`), para: F.para, sira: SATILIK.indexOf(this.tur) + 1, toplam: SATILIK.length, ad: ARACLAR[this.tur].ad, tur: t(`arac.${this.tur}`),
      sahip, fiyat: ARACLAR[this.tur].fiyat, kutle: ARACLAR[this.tur].kutle, karne: karne(this.tur, a.motor, a.fren), odunc: !!F.odunc,
      renkler: garaj.renkler, renk: this.renk, jantlar: JANTLAR, jant: this.jant, gorunusFiyati: gorunusFiyati(a, this.renk, this.jant),
      gelistirmeler: [duzey('motor'), duzey('fren')], hasar: a.hasar, onarim: onarimFiyati(a, this.yer!), indirimli: this.yer === 'tamirhane',
    });
  }

  is(d: Exclude<GarajIsi, { is: 'cik' }>): void {
    const F = this.o.filo, a = this.secili;
    if (d.is === 'cevir') { this.aci -= d.x * 0.007; this.egim = sinirla(this.egim + d.y * 0.005, 0.03, 0.75); this.dokunma = 5; return; }
    if (d.is === 'sec') { this.sec(SATILIK[(SATILIK.indexOf(this.tur) + d.yon + SATILIK.length) % SATILIK.length]); return; }
    if (d.is === 'renk') { this.renk = d.renk; this.kur(); return; }
    if (d.is === 'jant') { this.jant = d.jant; this.kur(); return; }
    const oldu = d.is === 'satinAl' ? F.satinAl(this.tur) : d.is === 'uygula' ? F.gorunusUygula(a, this.renk, this.jant) : d.is === 'gelistir' ? F.gelistir(a, d.ne) : F.onar(a, this.yer!);
    if (!oldu) { this.o.bildir(t('garaj.paraYok')); return; }
    if (d.is === 'satinAl') this.sec(this.tur); else this.kur();
    this.o.bildir(t(d.is === 'satinAl' ? 'garaj.alindi' : d.is === 'uygula' ? 'garaj.uygulandi' : d.is === 'gelistir' ? 'garaj.gelistirildi' : 'garaj.onarildi'));
  }

  /** Ekranı kapatır. aracla: seçilen kendi aracıyla çıkılır, yoldan alınan araç sahibine döner. */
  kapat(aracla: boolean): void {
    const F = this.o.filo;
    if (aracla && this.sahipli) { F.etkin = F.sahip(this.tur); F.odunc = null; }
    this.yer = null;
    this.o.aracKur(F.simdiki);
  }

  /** Aracın çevresinde ağır ağır dönen kamera; araç, soldaki levhanın sağında kalan yerin ortasında görünür. */
  kamera(dt: number): void {
    const { arac: a, goruntu: k } = this.o, O = a.veri.olcu, boy = O.on - O.arka;
    if ((this.dokunma -= dt) < 0) {
      // Yay varsa ucuna gelince geri döner.
      const f = this.yay ? aciFarki(this.aci, this.yay.orta) : 0;
      if (this.yay && Math.abs(f) >= this.yay.yari) this.donus = -Math.sign(f);
      this.aci += dt * 0.2 * this.donus;
    }
    this.pivotKoy();
    const bos = this.bosluk(this.aci, this.egim);
    this.uzaklik += (bos - this.uzaklik) * (bos < this.uzaklik ? 1 : yumusat(3, dt));
    // Görüş açısı, aracın boyu levhanın sağında kalan yere sığacak kadar açılır; duvara yaklaşınca genişler.
    const pay = Math.min(0.5, (Math.min(24 * YAZI(), innerWidth * 0.6)) / Math.max(innerWidth, 1)), yatay = (1.15 * (boy / 2 + 0.35)) / this.uzaklik / (1 - pay);
    const fov = sinirla((Math.atan(yatay / k.aspect) * 360) / Math.PI, 30, 80);
    if (Math.abs(fov - k.fov) > 0.05) { k.fov = fov; k.updateProjectionMatrix(); }
    k.position.copy(this.pivot).addScaledVector(this.yon, this.uzaklik);
    k.up.set(0, 1, 0);
    k.lookAt(this.pivot);
    k.rotateY(Math.atan(pay * Math.tan((k.fov * Math.PI) / 360) * k.aspect));
  }
}
