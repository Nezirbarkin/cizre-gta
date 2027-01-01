import { t } from '../cekirdek/metin';
import { yoldaYer } from '../dunya/baslangic';
import { ADIM } from '../dunya/fizik';
import { sinirda, suDerinligi } from '../dunya/harita';
import { Arac, ARACLAR, PARK } from '../arac/arac';
import { yuzeyBul } from '../dunya/yuzey';
import type { Adim } from '../gorev/adim';
import { AdimIsi, type SahaOrtami, type Yer2 } from '../gorev/adimIsi';
import type { Savasci } from './catisma';
import { SILAHLAR, type HasimTuru } from './silahlar';
import { silahYasak } from './yasak';

/** Görevdeki çatışma: hasımlar dalga dalga gelir, hepsi saf dışı kalınca adım biter. */
export class CatismaIsi extends AdimIsi {
  private m: Yer2 = { x: this.a.yer![0], z: this.a.yer![1] };
  private r = this.a.r ?? 12;
  private dalga = -1;
  private l: Savasci[] = [];
  /** Oyuncuyu göremeden geçen süre ve o sırada varılan en yakın uzaklık. */
  private kayip = new WeakMap<Savasci, { z: number; d: number }>();
  private bakZ = 0;
  private bosZ = 0;
  private bekle = 0;
  private sonZ = 0;
  private toplam = this.a.dalgalar!.reduce((a, b) => a + b, 0);
  private gelen = 0;

  constructor(a: Adim, o: SahaOrtami) {
    super(a, o);
    if (a.silah) o.silahVer(a.silah, a.mermi ?? 36);
    for (const s of a.siper ?? []) {
      const y = yoldaYer(s[0], s[1]), arac = new Arac(o.fizik, 'pikap', { konum: y.konum, yon: y.yon + 0.5 });
      this.araclar.push({ arac, renk: ARACLAR.pikap.boya });
    }
    this.dalgaKur();
  }

  /** Bir dalgayı kurar: ilki yerinde bekler, sonrakiler oyuncunun görmediği yerden koşarak gelir. */
  private dalgaKur(): void {
    const no = ++this.dalga, n = this.a.dalgalar![no], agir = this.a.agir?.[no] ?? 0, o = this.o.oyuncu.konum;
    for (let i = 0; i < n; i++) {
      const tur: HasimTuru = i < agir ? 'agir' : 'cete', y = no === 0 ? this.ilkYer(i, n) : this.gelisYeri(i, n), s = this.o.catisma.ekle(tur, y.x, y.z, Math.atan2(o.x - y.x, o.z - y.z));
      if (no > 0) s.uyanik = true; else s.bekle += 1.4;
      this.l.push(s);
    }
    this.gelen += n;
    if (no > 0) this.o.bildir(t('silah.dalga'));
  }
  private uygun(x: number, z: number): boolean { return !this.o.doluluk.dolu(x, z) && !silahYasak(x, z) && suDerinligi(x, z) < 0.05 && !sinirda(x, z, 2); }
  private ilkYer(i: number, n: number): Yer2 {
    for (let j = 0; j < 40; j++) {
      const a = ((i + Math.random() * 0.7) / n) * Math.PI * 2, r = this.r * (0.25 + Math.random() * 0.6), x = this.m.x + Math.sin(a) * r, z = this.m.z + Math.cos(a) * r;
      if (this.uygun(x, z) && !this.o.doluluk.arasiKapali(x, z, this.m.x, this.m.z)) return { x, z };
    }
    return this.m;
  }
  private gelisYeri(i: number, n: number): Yer2 {
    const o = this.o.oyuncu.konum;
    for (let j = 0; j < 90; j++) {
      const a = ((i + Math.random()) / n) * Math.PI * 2, r = 24 + Math.random() * 14 + j * 0.15, y = j > 65 ? { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r } : yoldaYer(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r).konum, d = Math.hypot(y.x - o.x, y.z - o.z);
      if (d > 18 && d < 48 && this.uygun(y.x, y.z) && (j > 45 || this.o.doluluk.arasiKapali(y.x, y.z, o.x, o.z))) return { x: y.x, z: y.z };
    }
    const y = yoldaYer(o.x, o.z, 32 * (i % 2 ? 1 : -1)).konum;
    return { x: y.x, z: y.z };
  }

  private get ayakta(): Savasci[] { return this.l.filter((s) => s.ayakta); }
  /** Oyuncu çatışma yerinde mi? Buradayken ateş etmek suç sayılmaz. */
  get surer(): boolean { return this.uzak(this.m) < this.r + 110; }
  hedef(): Yer2 {
    if (this.uzak(this.m) > this.r + 30) return this.m;
    const l = this.ayakta, o = this.o.oyuncu.konum;
    if (!l.length) return this.m;
    const s = l.reduce((a, b) => (Math.hypot(b.k.x - o.x, b.k.z - o.z) < Math.hypot(a.k.x - o.x, a.k.z - o.z) ? b : a));
    return { x: s.k.x, z: s.k.z };
  }
  override get isaretR(): number { return this.uzak(this.m) > this.r + 30 ? 5 : 0; }
  override bilgi(): string { return t('is.sayac', { no: this.gelen - this.ayakta.length, toplam: this.toplam }); }

  override adimla(): void {
    for (const { arac } of this.araclar) arac.adimla(PARK, yuzeyBul);
    // Kayıttan dönüldüğünde ya da çevre kurulurken bozulanlar yeniden sayılmaz.
    if ((this.bakZ -= ADIM) <= 0) {
      this.bakZ = 0.5;
      this.takilanlar();
      // Mermisi tükenen görevde sıkışmasın.
      if (!this.o.mermisiz()) this.bosZ = 0;
      else if ((this.bosZ += 0.5) > 2.5) { this.bosZ = 0; const ad = this.a.silah ?? 'tabanca'; this.o.silahVer(ad, SILAHLAR[ad].sarjor * 2); this.o.bildir(t('silah.mermiBuldun')); }
    }
    const kalan = this.ayakta.length, son = this.dalga === this.a.dalgalar!.length - 1;
    if (!son && kalan <= (this.a.dalgalar![this.dalga] > 3 ? 1 : 0)) { if ((this.bekle += ADIM) > 1.6) { this.bekle = 0; this.dalgaKur(); } return; }
    if (son && !kalan && (this.sonZ += ADIM) > 1.1) this.bitti = true;
  }
  /** Duvarın ardında takılıp kalan, sokaktan yeniden gelir; yoksa çatışma bitmez. */
  private takilanlar(): void {
    const o = this.o.oyuncu.konum;
    if (this.uzak(this.m) > this.r + 60) return;
    for (const s of this.ayakta) {
      const d = Math.hypot(s.k.x - o.x, s.k.z - o.z), e = this.kayip.get(s);
      if (!s.uyanik || s.goruyor || !e || d < e.d - 2.5) { this.kayip.set(s, { z: 0, d }); continue; }
      if ((e.z += 0.5) < 7) continue;
      const y = this.gelisYeri(0, 1);
      Object.assign(s.k, { x: y.x, z: y.z, yol: null });
      s.rota = []; s.rotaZ = 0; s.takildi = 0;
      this.kayip.set(s, { z: 0, d: 99 });
    }
  }
  override kare(_dt: number, ara: number): void { for (const { arac } of this.araclar) arac.araDeger(ara); }
  /** Yerde yatanlar birazdan kendiliğinden kalkar; ayaktakiler hemen. */
  override temizle(): void {
    for (const s of this.ayakta) this.o.catisma.kaldir(s);
    for (const { arac } of this.araclar) this.o.fizik.dunya.removeRigidBody(arac.govde);
  }
}
