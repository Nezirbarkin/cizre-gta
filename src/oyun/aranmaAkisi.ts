import type { Arac } from '../arac/arac';
import type { Binis } from '../arac/binis';
import type { Arayuz } from '../arayuz/arayuz';
import { Guvenlik } from '../aranma/guvenlik';
import type { AranmaOlayi, Suc } from '../aranma/aranma';
import type { HaritaDurumu } from '../arayuz/haritaCizimi';
import { t } from '../cekirdek/metin';
import { ADIM, type Fizik } from '../dunya/fizik';
import type { Filo } from '../garaj/filo';
import type { Oyuncu } from '../oyuncu/oyuncu';
import type { Doluluk } from '../yaya/doluluk';
import type { Yasam } from './yasam';
import veri from '../veri/aranma.json';

export interface AranmaOrtami { fizik: Fizik; arac: Arac; binis: Binis; oyuncu: Oyuncu; filo: Filo; arayuz: Arayuz; doluluk: Doluluk; yasam: () => Yasam; kaydet: () => void; /** Görevin istediği kaçışta yakalanınca ceza kesilmez. */ cezasiz: () => boolean }
/** Ekip araçlarının haritadaki rengi. */
const EKIP_RENGI = '#f08a3c';

/** Aranmayı oyuna bağlar: neyin suç olduğunu görür, ekipleri sürer, yakalanınca cezayı keser. */
export class AranmaAkisi {
  readonly guvenlik: Guvenlik;
  /** Yakalandıysa gösterilecek ceza bilgisi; ekran açılınca boşalır. */
  yakalandi: { kademe: number; ceza: number; odunc: boolean; bayildi?: boolean } | null = null;
  private sonHiz = 0;
  private bayginZ = 0;

  constructor(private o: AranmaOrtami) {
    this.guvenlik = new Guvenlik({ fizik: o.fizik, trafik: () => o.yasam().trafik, bakis: () => o.yasam().bakis, arasiKapali: (a, b, c, d) => o.doluluk.arasiKapali(a, b, c, d) }, (e) => this.olay(e));
  }

  get araniyor(): boolean { return this.guvenlik.aranma.araniyor; }

  /** Görev gereği aranma başlatır. */
  gorevIcin(kademe: number): void { const k = this.o.oyuncu.konum; this.guvenlik.temizle(); this.guvenlik.aranma.kur(kademe, k.x, k.z); this.o.arayuz.bildir(t('aranma.basladi')); }

  /** Garajda saklanmanın ücreti; parası yetmeyenden cebindeki alınır, yoksa oyuncu çıkışsız kalır. */
  get saklanmaUcreti(): number { return Math.min(this.o.filo.para, veri.saklan[this.guvenlik.aranma.kademe]); }
  /** Garaja girip izini kaybettirir; yakalanmak üzereyken kapı açılmaz. */
  saklan(): boolean {
    const A = this.guvenlik.aranma;
    if (A.yakalanma > 0.35) return false;
    this.o.filo.para -= this.saklanmaUcreti;
    A.sifirla();
    this.o.kaydet();
    return true;
  }

  suc(tur: Suc): void { const k = this.o.oyuncu.konum; this.guvenlik.suc(tur, k.x, k.z); }

  private tut(bayildi: boolean): void {
    const A = this.guvenlik.aranma, { filo } = this.o;
    this.yakalandi = { kademe: A.kademe, ceza: this.o.cezasiz() ? 0 : filo.cezaKes(A.ceza), odunc: !!filo.odunc, bayildi };
    A.sifirla();
  }

  private olay(e: AranmaOlayi): void {
    const { arayuz } = this.o;
    if (e === 'yakalandi') { this.tut(false); return; }
    arayuz.bildir(t(`aranma.${e}`));
    if (e === 'kurtuldu') this.o.kaydet();
  }

  /** Sabit adım; yarışta çağrılmaz. */
  adimla(): void {
    const { arac, binis, oyuncu } = this.o, aracta = binis.aracta, g = aracta ? arac.govde.linvel() : oyuncu.hiz, c = arac.sonCarpma;
    arac.sonCarpma = null;
    if (c && binis.durum === 'surus') this.carpma(c);
    this.sonHiz = Math.hypot(g.x, g.z);
    // Aranırken bayılan, kısa süre sonra yakalanmış sayılır.
    if (oyuncu.durum === 'baygin') { if (this.araniyor && !this.yakalandi && (this.bayginZ += ADIM) > 1.7) { this.bayginZ = 0; this.tut(true); } return; }
    this.bayginZ = 0;
    if (!this.yakalandi) this.guvenlik.adimla({ x: oyuncu.konum.x, y: oyuncu.konum.y, z: oyuncu.konum.z, vx: g.x, vz: g.z, yaya: !aracta, kmsa: aracta ? arac.kmsa : 0 });
  }

  /** Oyuncunun kendi hızıyla vurduğu araç: güvenlik aracıysa daha ağır, trafikteki araçsa daha hafif suçtur. */
  private carpma(c: { x: number; z: number }): void {
    if (this.sonHiz < 3) return;
    const yakin = (x: number, z: number, boy: number) => Math.hypot(x - c.x, z - c.z) < boy + 1.1;
    const e = this.guvenlik.ekipler.find((e) => yakin(e.arac.konum.x, e.arac.konum.z, e.arac.veri.olcu.on));
    // Ekip oyuncuya vurduysa suç oyuncunun değildir.
    if (e) { if (this.sonHiz > Math.abs(e.arac.ileriHiz)) this.suc('guvenlik'); return; }
    const a = this.o.yasam().trafik.araclar.find((a) => yakin(a.x, a.z, a.on));
    if (a) this.suc(a.tur === 'guvenlik' ? 'guvenlik' : 'trafik');
  }

  /** Çizimden önce, her karede. yarista: yarış sürüyor, aranma yoktur. */
  kare(yarista: boolean): void {
    const A = this.guvenlik.aranma, Y = this.o.yasam().yayalar;
    if (Y.tehlikede && !yarista && this.o.binis.durum === 'surus') this.suc('yaya');
    Y.tehlikede = null;
    this.o.arayuz.aranma.guncelle(A.araniyor && !yarista ? { kademe: A.kademe, arama: A.durum === 'arama', kalan: A.kalan, oran: A.kalan / A.kacisSuresi, yakalanma: A.yakalanma } : !yarista && A.uyari > 0.2 ? { kademe: 0, arama: false, kalan: 0, oran: 0, yakalanma: 0, uyari: A.uyari } : null);
  }

  haritaDoldur(H: HaritaDurumu): void {
    const A = this.guvenlik.aranma;
    H.arama = A.araniyor ? { x: A.son.x, z: A.son.z, r: A.cember, arama: A.durum === 'arama' } : null;
    if (A.araniyor) for (const e of this.guvenlik.ekipler) H.rakipler.push({ x: e.arac.konum.x, z: e.arac.konum.z, renk: EKIP_RENGI });
  }
}
