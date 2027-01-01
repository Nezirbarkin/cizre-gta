import * as THREE from 'three';
import veri from '../veri/aranma.json';
import { Arac, ARACLAR } from '../arac/arac';
import { ADIM, type Fizik } from '../dunya/fizik';
import { kalede, parkta, simgede, yolY, yoldaki } from '../dunya/harita';
import { yuzeyBul } from '../dunya/yuzey';
import { bosYer } from '../trafik/serit';
import type { Bakis, Trafik } from '../trafik/trafik';
import { Aranma, type AranmaOlayi, type Suc } from './aranma';
import { Ekip } from './ekip';

/** Güvenliğin oyuncu hakkında bilmesi gerekenler. */
export interface OyuncuDurumu { x: number; y: number; z: number; vx: number; vz: number; yaya: boolean; kmsa: number }
export interface GuvenlikOrtami { fizik: Fizik; trafik: () => Trafik; bakis: () => Bakis; arasiKapali: (ax: number, az: number, bx: number, bz: number) => boolean }

const DUR = { gaz: 0, fren: 1, direksiyon: 0, elFreni: true };

/** Kurgusal güvenlik ekibinin araçları: çağrılınca yakın yollardan gelir, kovalar, arar, iş bitince dağılır. */
export class Guvenlik {
  /** Araç dışındaki gözler (inen görevliler ve helikopter): oyuncuyu görüyorlar mı, en yakın görevli ne kadar uzakta? */
  readonly disarida = { goruluyor: false, yakin: Infinity, direnir: false };
  readonly aranma = new Aranma();
  readonly ekipler: Ekip[] = [];
  private havuz: Arac[] = [];
  private dogumZ = 0;
  private kare = 0;
  private bas = new THREE.Vector3();
  private yon = new THREE.Vector3();

  constructor(private o: GuvenlikOrtami, private olay: (o: AranmaOlayi) => void) {}

  /** Kalabalıkta çizilecek araçlar; kovalarken tepe lambası yanar. */
  get araclar(): { arac: Arac; renk: string; tepe: boolean }[] { return this.ekipler.map((e) => ({ arac: e.arac, renk: ARACLAR.guvenlik.boya, tepe: this.aranma.araniyor && !e.bozuk })); }

  /** Her şeyi kaldırır: yeni oyun, yarış ya da yakalanma. */
  temizle(): void {
    this.aranma.sifirla();
    while (this.ekipler.length) this.kaldir(0);
    Object.assign(this.disarida, { goruluyor: false, yakin: Infinity, direnir: false });
    this.dogumZ = 0;
  }

  suc(tur: Suc, x: number, z: number): void {
    const o = this.aranma.suc(tur, x, z);
    if (!o) return;
    if (o === 'basladi') this.devriyeyiCagir(x, z);
    this.olay(o);
  }

  private kaldir(i: number): void {
    const [e] = this.ekipler.splice(i, 1);
    e.arac.govde.setEnabled(false);
    this.havuz.push(e.arac);
  }

  private ekle(x: number, z: number, yon: number, v: number): void {
    const a = this.havuz.pop() ?? new Arac(this.o.fizik, 'guvenlik', { konum: new THREE.Vector3(0, 0, 40), yon: 0 });
    a.govde.setEnabled(true);
    a.durum.hasar = 0;
    a.isinla(new THREE.Vector3(x, yolY(x, z) + 0.05, z), yon);
    a.govde.setLinvel({ x: Math.sin(yon) * v, y: 0, z: Math.cos(yon) * v }, true);
    this.ekipler.push(new Ekip(a));
  }

  /** Trafikte gezen devriye yakındaysa kovalamaya ilk o katılır. */
  private devriyeyiCagir(x: number, z: number): void {
    const t = this.o.trafik(), d = t.araclar.filter((a) => a.tur === 'guvenlik').map((a) => ({ a, u: Math.hypot(a.x - x, a.z - z) })).sort((p, q) => p.u - q.u)[0];
    if (!d || d.u > 100 || d.u < 6) return;
    t.cikar(d.a);
    this.ekle(d.a.x, d.a.z, d.a.yon, d.a.v);
  }

  /** Oyuncunun görmediği yakın bir yoldan yeni ekip gelir. */
  private dogur(p: OyuncuDurumu): void {
    const t = this.o.trafik(), b = this.o.bakis(), aday = t.ag.cevresi(p.x, p.z, 62, 140), y = bosYer(), onden = this.aranma.kademe >= 4 && this.ekipler.length % 2 === 1;
    let en: { x: number; z: number; yon: number } | null = null, enPuan = -Infinity;
    for (let i = 0; i < 24 && aday.length; i++) {
      const [no, m] = aday[Math.floor(Math.random() * aday.length)], q = t.ag.yer(no, Math.min(t.ag.seritler[no].boy - 6, m), y), dx = p.x - q.x, dz = p.z - q.z, uz = Math.hypot(dx, dz);
      if (t.gorunur(q.x, q.z, b) || t.araclar.some((a) => Math.hypot(a.x - q.x, a.z - q.z) < 9) || this.ekipler.some((e) => Math.hypot(e.arac.konum.x - q.x, e.arac.konum.z - q.z) < 12)) continue;
      // Oyuncuya doğru bakan şerit yeğlenir; üst kademelerde biri önünü keser.
      const v = Math.hypot(p.vx, p.vz) || 1, puan = (q.yx * dx + q.yz * dz) / uz - uz / 160 + (onden ? (-1.4 * (p.vx * dx + p.vz * dz)) / (uz * v) : 0);
      if (puan > enPuan) { enPuan = puan; en = { x: q.x, z: q.z, yon: Math.atan2(q.yx, q.yz) }; }
    }
    if (en) this.ekle(en.x, en.z, en.yon, 9);
  }

  /** Ekipten oyuncuya engelsiz bir bakış var mı? */
  private gorur(e: Ekip, p: OyuncuDurumu): boolean {
    const k = e.arac.konum, dx = p.x - k.x, dz = p.z - k.z, uz = Math.hypot(dx, dz);
    if (uz > veri.gorus || (uz > 20 && (dx * Math.sin(e.arac.yon) + dz * Math.cos(e.arac.yon)) / uz < -0.2) || this.o.arasiKapali(k.x, k.z, p.x, p.z)) return false;
    if (uz < 5) return true;
    this.bas.set(k.x, k.y + 1.45, k.z);
    this.yon.set(dx, p.y + 1.15 - this.bas.y, dz);
    const l = this.yon.length();
    return !this.o.fizik.isinGovdesiz(this.bas, this.yon.divideScalar(l), Math.max(0.1, l - 3), e.arac.govde);
  }

  /** Sabit adım; fizik motoru ilerlemeden önce. */
  adimla(p: OyuncuDurumu): void {
    const A = this.aranma, E = this.ekipler, t = this.o.trafik();
    this.kare++;
    if (!A.araniyor) {
      // Devriyenin yanından çok hızlı geçmek de suçtur; şehir dışında hız serbesttir.
      if (!p.yaya && p.kmsa > veri.hizSiniri && this.kare % 15 === 0 && !yoldaki(p.x, p.z, 2)?.kirsal && t.araclar.some((a) => a.tur === 'guvenlik' && Math.hypot(a.x - p.x, a.z - p.z) < 45 && !this.o.arasiKapali(a.x, a.z, p.x, p.z))) this.suc('hiz', p.x, p.z);
    } else if (E.length < A.ekipSayisi + 3 && E.reduce((n, e) => n + (e.bozuk ? 0 : 1), 0) < A.ekipSayisi && (this.dogumZ -= ADIM) <= 0) { this.dogumZ = 0.8; this.dogur(p); }
    if (!E.length && !A.araniyor) { A.adimla(ADIM, { x: p.x, z: p.z, goruluyor: false, enYakin: Infinity, hiz: 0, yaya: p.yaya, dokunulmaz: false }); return; }

    let enYakin = Infinity;
    const dokunulmaz = !!simgede(p.x, p.z) || kalede(p.x, p.z), yolda = !dokunulmaz && !parkta(p.x, p.z) && !!yoldaki(p.x, p.z, 3), b = this.o.bakis();
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i], k = e.arac.konum, uz = Math.hypot(k.x - p.x, k.z - p.z);
      if ((this.kare + i * 3) % 9 === 0) e.goruyor = A.araniyor && !e.bozuk && this.gorur(e, p);
      if (e.goruyor) enYakin = Math.min(enYakin, uz);
      // Geride kalan ya da sıkışan ekip, göz önünde değilse kalkar; gerekiyorsa başka yoldan yenisi gelir.
      const gizli = uz > 32 && (uz > 130 || !t.gorunur(k.x, k.z, b));
      if (e.bozuk) { if ((e.bozuk += ADIM) > (gizli ? 18 : 50)) this.kaldir(i); continue; }
      if (gizli && (e.dursun ? uz > 150 : !A.araniyor || uz > 185 || e.takili > 4 || E.length > A.ekipSayisi)) this.kaldir(i);
    }
    // Üst kademelerde ve ateş edene araçla çevirmek yetmez: yakalamak için bir görevlinin dibine kadar gelmesi gerekir.
    const D = this.disarida, zor = A.kademe >= 3 || D.direnir, yakalar = p.yaya ? Math.min(zor ? Infinity : enYakin, D.yakin * (zor ? 3.4 : 2)) : Math.min(enYakin, D.yakin);
    const o = A.adimla(ADIM, { x: p.x, z: p.z, goruluyor: enYakin < Infinity || D.goruluyor, enYakin: yakalar, hiz: Math.hypot(p.vx, p.vz), yaya: p.yaya, dokunulmaz });
    if (o) this.olay(o);
    // Olay sırasında (yakalanma) ekipler kaldırılmış olabilir.
    for (const e of E) {
      if (e.dursun || e.bozuk) { e.arac.adimla(DUR, yuzeyBul); continue; }
      const k = e.arac.konum, biliniyor = A.durum === 'takip', engel = [...t.araclar, ...E.filter((x) => x !== e).map((x) => x.arac.konum)].filter((q) => Math.abs(q.x - k.x) + Math.abs(q.z - k.z) < 40);
      if (!biliniyor && !e.hedef) this.hedefSec(e);
      const uz = Math.hypot(k.x - p.x, k.z - p.z), hiz = !A.araniyor ? 10 : biliniyor ? A.enHiz * (uz > 60 ? 1.18 : 1) : A.enHiz * 0.6;
      if (biliniyor) { e.hedef = null; e.sonaBak = true; }
      e.arac.adimla(e.komut(biliniyor ? p : null, e.goruyor && yolda, hiz, p.yaya ? (A.kademe >= 2 ? 11 + (E.indexOf(e) % 3) * 3 : 4.4) : A.kademe >= 3 ? 4.6 : 6.4, engel), yuzeyBul);
    }
  }

  /** Aramada son görülen yerin çevresinde, iş bitince uzakta rastgele bir yol noktası. */
  private hedefSec(e: Ekip): void {
    const A = this.aranma;
    if (A.araniyor && e.sonaBak) { e.sonaBak = false; e.hedef = { x: A.son.x, z: A.son.z }; return; }
    const t = this.o.trafik(), k = e.arac.konum, l = A.araniyor ? t.ag.cevresi(A.son.x, A.son.z, 0, A.cember) : t.ag.cevresi(k.x, k.z, 90, 200);
    if (!l.length) { e.hedef = { x: A.son.x, z: A.son.z }; return; }
    const [no, m] = l[Math.floor(Math.random() * l.length)], q = t.ag.yer(no, m, bosYer());
    e.hedef = { x: q.x, z: q.z };
  }

  araDeger(a: number): void {
    for (const e of this.ekipler) e.arac.araDeger(a);
  }
}
