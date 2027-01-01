import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import ayar from '../veri/oyuncu.json';
import { ADIM, type Fizik } from '../dunya/fizik';
import { aciFarki, karistir, sinirla, yumusakAdim } from '../cekirdek/matematik';

export type Durum = 'yerde' | 'havada' | 'tirmanma' | 'baygin' | 'aracta' | 'yuzuyor';
/** Su yüzeyinin yüksekliği ve verilen yerdeki derinlik (karada eksi). */
export interface SuBilgisi { y: number; derinlik: (x: number, z: number) => number }
/** nisan: silahıyla kameranın baktığı yere dönük yürür. */
export interface Komut { x: number; y: number; kos: boolean; bakisYonu: number; nisan?: boolean }
interface Tirmanis { bas: THREE.Vector3; kenar: THREE.Vector3; son: THREE.Vector3; yon: THREE.Vector3; sure: number; t: number }

/** Yerdeyken uygulanan küçük aşağı hız. Büyük olursa yokuşta geri kaydırır, zemine gömer. */
const YERDE_BASKI = -0.1;
/** Ayağın yerden durduğu pay ve gömülünce yukarı aranacak en çok yükseklik. */
const YER_PAYI = 0.02, GOMULME = 0.45;
const YUKARI = new THREE.Vector3(0, 1, 0), ASAGI = new THREE.Vector3(0, -1, 0);

/** Oyuncunun bedeni: fizik, hareket kuralları, can ve enerji. Görünüş karakterModeli'ndedir. */
export class Oyuncu {
  /** Ayak hizası; çizimde kullanılan ara değerli konum. */
  readonly konum = new THREE.Vector3();
  /** İstenen hız. Engeller yüzünden gerçekte alınan yol gercekHiz'dedir. */
  readonly hiz = new THREE.Vector3();
  gercekHiz = 0;
  yon = Math.PI;
  durum: Durum = 'yerde';
  egik = false;
  can = ayar.can.enCok;
  /** Son hasardan sonra bu süre geçince can yavaşça dolar. */
  private canZ = 0;
  enerji = ayar.enerji.enCok;
  kosuyor = false;
  /** Silahıyla nişan alıyor; gövde gidilen yana değil kameranın baktığı yere dönüktür. */
  nisan = false;
  /** Son yere inişin sertliği; görünüş bunu okuyup sıfırlar. */
  inisHizi = 0;
  havaSuresi = 0;
  tirmanis: Tirmanis | null = null;
  readonly carpisan: RAPIER.Collider;

  private govde: RAPIER.RigidBody;
  private kontrol: RAPIER.KinematicCharacterController;
  private simdi = new THREE.Vector3();
  private onceki = new THREE.Vector3();
  private dusey = 0;
  private yorgun = false;
  private ziplamaIstegi = 0;
  private baygunSure = 0;
  /** Kalkmak istedi ama üstü kapalı; yer açılınca kendiliğinden kalkar. */
  private kalkacak = false;
  private v = new THREE.Vector3();

  constructor(private fizik: Fizik, private baslangic: { konum: THREE.Vector3; yon: number }, private su?: SuBilgisi) {
    const d = fizik.dunya;
    this.govde = d.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.carpisan = d.createCollider(RAPIER.ColliderDesc.capsule(ayar.boy / 2 - ayar.yaricap, ayar.yaricap), this.govde);
    this.kontrol = d.createCharacterController(0.02);
    this.kontrol.enableAutostep(ayar.basamak, 0.15, false);
    this.kontrol.enableSnapToGround(0.3);
    this.kontrol.setMaxSlopeClimbAngle((ayar.egimSiniri * Math.PI) / 180);
    this.kontrol.setMinSlopeSlideAngle((ayar.egimSiniri * Math.PI) / 180);
    this.isinla(baslangic.konum, baslangic.yon);
  }

  get boy(): number {
    return this.egik ? ayar.egikBoy : ayar.boy;
  }

  isinla(k: THREE.Vector3, yon: number): void {
    this.carpisan.setEnabled(true);
    this.simdi.copy(k);
    this.onceki.copy(k);
    this.konum.copy(k);
    this.dur();
    this.dusey = 0;
    this.yon = yon;
    this.tirmanis = null;
    this.durum = 'yerde';
    this.boyAyarla(false);
  }

  /** Yeniden başlanacak yeri değiştirir. */
  baslangicSec(b: { konum: THREE.Vector3; yon: number }): void {
    this.baslangic = b;
  }

  yenidenBasla(): void {
    this.can = ayar.can.enCok;
    this.enerji = ayar.enerji.enCok;
    this.isinla(this.baslangic.konum, this.baslangic.yon);
  }

  dinlen(): void {
    this.can = ayar.can.enCok;
    this.enerji = ayar.enerji.enCok;
  }

  private dur(): void {
    this.hiz.set(0, 0, 0);
    this.gercekHiz = 0;
  }

  /** Araca binince bedeni fizikten çıkar; konumu artık araç belirler. */
  aracaGir(): void {
    if (this.egik) this.boyAyarla(false);
    this.dur();
    this.durum = 'aracta';
    this.kosuyor = false;
    this.ziplamaIstegi = 0;
    this.carpisan.setEnabled(false);
  }

  aractanCik(k: THREE.Vector3, yon: number): void {
    this.isinla(k, yon);
  }

  /** Araçtayken güneş, güvercinler ve sınır uyarısı aracın yerini izlesin. */
  aractaKonum(k: THREE.Vector3, yon: number): void {
    this.simdi.copy(k);
    this.onceki.copy(k);
    this.konum.copy(k);
    this.yon = yon;
  }

  /** İtme hareketi: 1'den 0'a iner; model kollarını öne uzatır. */
  itme = 0;

  zipla(): void {
    this.ziplamaIstegi = ayar.ziplamaAffi;
  }

  /** Eğilir ya da kalkar. false: üstü kapalı olduğu için kalkamadı; yer açılınca kendiliğinden kalkacak. */
  egilDegistir(): boolean {
    if (this.egik) {
      if (this.kalkabilir()) this.boyAyarla(false); else this.kalkacak = true;
      return !this.egik;
    }
    if (this.durum === 'yerde') this.boyAyarla(true);
    return true;
  }

  /** Konuşmaya ve dükkâna ayakta girilir. */
  dogrul(): void { if (this.egik) this.egilDegistir(); }

  /** Eğik bedenin üstü boş mu? Yer ve yandaki duvarlar hesaba katılmaz; onlar kalkmaya engel değildir. */
  private kalkabilir(): boolean {
    const alt = ayar.egikBoy / 2;
    return this.fizik.sigar(this.v.set(this.simdi.x, this.simdi.y + alt, this.simdi.z), ayar.boy - alt, ayar.yaricap * 0.8, this.carpisan);
  }

  private boyAyarla(egik: boolean): void {
    this.egik = egik;
    this.kalkacak = false;
    this.carpisan.setHalfHeight(this.boy / 2 - ayar.yaricap);
    this.govde.setTranslation(this.merkez(), true);
    this.fizik.dunya.propagateModifiedBodyPositionsToColliders();
  }

  private merkez(): THREE.Vector3 {
    return new THREE.Vector3(this.simdi.x, this.simdi.y + this.boy / 2, this.simdi.z);
  }

  /** Sabit adımlı fizik güncellemesi (saniyede 60 kez). */
  adimla(k: Komut): void {
    this.onceki.copy(this.simdi);
    if (this.itme > 0) this.itme = Math.max(0, this.itme - ADIM / 0.5);
    if (this.durum === 'baygin') {
      this.baygunSure -= ADIM;
      if (this.baygunSure <= 0) this.yenidenBasla();
      return;
    }
    if (this.canZ > 0) this.canZ -= ADIM; else if (this.can < ayar.can.enCok) this.can = Math.min(ayar.can.enCok, this.can + ayar.can.dolma * ADIM);
    if (this.tirmanis) return this.tirman(this.tirmanis);
    if (this.durum === 'aracta') { this.enerji = Math.min(ayar.enerji.enCok, this.enerji + ayar.enerji.dolma * ADIM); return; }

    const derin = this.su ? this.su.derinlik(this.simdi.x, this.simdi.z) : -1, batik = derin > 0 ? this.su!.y - this.simdi.y : 0, Y = ayar.yuzme;
    if (this.durum !== 'yuzuyor' && derin > Y.basla + 0.08 && batik > Y.basla) {
      if (this.egik) this.boyAyarla(false);
      this.durum = 'yuzuyor';
      this.dusey *= 0.35;
    }
    if (this.durum === 'yuzuyor') return this.yuz(k, derin);

    if (this.kalkacak && this.kalkabilir()) this.boyAyarla(false);
    const siddet = Math.min(1, Math.hypot(k.x, k.y));
    const yuruyor = siddet > 0.05;
    this.enerjiGuncelle(k, siddet);
    // Sığ suda yürümek ağırlaşır.
    this.nisan = !!k.nisan && this.durum === 'yerde';
    const enHiz = (this.egik ? ayar.egikHiz : this.nisan ? (this.kosuyor ? ayar.nisanKosma : ayar.nisanHizi) : this.kosuyor ? ayar.kosmaHizi : ayar.yurumeHizi) * (1 - 0.55 * sinirla((batik - 0.25) / 0.8, 0, 1));
    this.istenenHiz(k, enHiz);
    const ivme = 1 - Math.exp(-(this.durum === 'yerde' ? ayar.yerIvmesi : ayar.havaIvmesi) * ADIM);
    this.hiz.x += (this.v.x - this.hiz.x) * ivme;
    this.hiz.z += (this.v.z - this.hiz.z) * ivme;
    if (k.nisan) this.yon += aciFarki(k.bakisYonu + Math.PI, this.yon) * (1 - Math.exp(-18 * ADIM));
    else if (yuruyor) this.yon += aciFarki(Math.atan2(this.v.x, this.v.z), this.yon) * (1 - Math.exp(-(this.durum === 'yerde' ? 11 : 4) * ADIM));

    this.ziplamaIstegi -= ADIM;
    if (this.ziplamaIstegi > 0) {
      if (this.tirmanmayiDene()) return;
      if (this.egik) { this.egilDegistir(); this.ziplamaIstegi = 0; }
      else if (this.havaSuresi < ayar.ziplamaAffi && this.dusey <= 0) {
        this.dusey = ayar.ziplamaHizi;
        this.havaSuresi = 1;
        this.durum = 'havada';
        this.ziplamaIstegi = 0;
        this.enerji = Math.max(0, this.enerji - ayar.enerji.ziplamaGideri);
      }
    } else if (this.durum === 'havada' && siddet > 0.5 && this.havaSuresi > 0.12 && this.tirmanmayiDene(1)) return;

    this.dusey -= ayar.yercekimi * ADIM;
    this.kontrol.enableSnapToGround(0.3);
    if (this.dusey > 0) this.kontrol.disableSnapToGround();
    const dusus = this.dusey;
    this.kontrol.computeColliderMovement(this.carpisan, { x: this.hiz.x * ADIM, y: this.dusey * ADIM, z: this.hiz.z * ADIM });
    const h = this.kontrol.computedMovement();
    this.simdi.add(this.v.set(h.x, h.y, h.z));
    this.yerdenCikar();
    // Duvara dayanınca ya da yokuşta gerçek hız düşer; adımlar buna uyar.
    this.gercekHiz = karistir(this.gercekHiz, Math.hypot(h.x, h.z) / ADIM, 0.3);
    if (this.dusey > 0 && h.y < this.dusey * ADIM * 0.4) this.dusey = 0;

    if (this.kontrol.computedGrounded() && this.dusey <= 0) {
      const havadaydi = this.durum === 'havada';
      this.durum = 'yerde';
      this.havaSuresi = 0;
      this.dusey = YERDE_BASKI;
      if (havadaydi) this.yereIn(-dusus);
    } else {
      this.havaSuresi += ADIM;
      if (this.havaSuresi > 0.1) { this.durum = 'havada'; if (this.egik) this.boyAyarla(false); }
    }
    if (this.simdi.y < -8) return this.yenidenBasla();
    this.govde.setNextKinematicTranslation(this.merkez());
  }

  /** Fizik motoru şehrin dev zemin kutusunda bedeni yere gömebiliyor; ayak her adımda yerin üstüne alınır. */
  private yerdenCikar(): void {
    const v = this.fizik.isin(this.v.set(this.simdi.x, this.simdi.y + GOMULME, this.simdi.z), ASAGI, GOMULME, this.carpisan);
    if (v && v.timeOfImpact > 0.02 && v.normal.y > 0.6) this.simdi.y += GOMULME - v.timeOfImpact + YER_PAYI;
  }

  /** Kamera yönüne göre istenen yatay hızı v'ye yazar (ileri = -sin, -cos). */
  private istenenHiz(k: Komut, enHiz: number): void {
    const s = Math.sin(k.bakisYonu), c = Math.cos(k.bakisYonu);
    this.v.set((k.x * c - k.y * s) * enHiz, 0, (-k.x * s - k.y * c) * enHiz);
  }

  /** Suyun yüzünde yüzer. Kıyıda ayağı yere değince yürümeye döner, iskeleye ve kayığa tırmanabilir. */
  private yuz(k: Komut, derin: number): void {
    const Y = ayar.yuzme, siddet = Math.min(1, Math.hypot(k.x, k.y)), e = ayar.enerji;
    if (this.enerji <= 0) this.yorgun = true;
    if (this.enerji > e.yenidenKosma) this.yorgun = false;
    this.kosuyor = k.kos && siddet > 0.4 && !this.yorgun;
    this.enerji = sinirla(this.enerji + (this.kosuyor ? -Y.gider : e.dolma * 0.3) * ADIM, 0, e.enCok);
    this.istenenHiz(k, this.kosuyor ? Y.hizli : Y.hiz);
    const ivme = 1 - Math.exp(-Y.ivme * ADIM);
    this.hiz.x += (this.v.x - this.hiz.x) * ivme;
    this.hiz.z += (this.v.z - this.hiz.z) * ivme;
    if (siddet > 0.05) this.yon += aciFarki(Math.atan2(this.v.x, this.v.z), this.yon) * (1 - Math.exp(-4 * ADIM));
    this.ziplamaIstegi -= ADIM;
    if (this.ziplamaIstegi > 0 && this.tirmanmayiDene()) return;
    const hedef = this.su!.y - Y.batik;
    this.dusey += (sinirla((hedef - this.simdi.y) * 3.2, -2.2, 2.2) - this.dusey) * (1 - Math.exp(-5 * ADIM));
    this.kontrol.disableSnapToGround();
    this.kontrol.computeColliderMovement(this.carpisan, { x: this.hiz.x * ADIM, y: this.dusey * ADIM, z: this.hiz.z * ADIM });
    const h = this.kontrol.computedMovement();
    this.simdi.add(this.v.set(h.x, h.y, h.z));
    this.gercekHiz = karistir(this.gercekHiz, Math.hypot(h.x, h.z) / ADIM, 0.2);
    this.havaSuresi = 0;
    if (derin < Y.basla) { this.durum = 'yerde'; this.dusey = YERDE_BASKI; }
    this.govde.setNextKinematicTranslation(this.merkez());
  }

  private enerjiGuncelle(k: Komut, siddet: number): void {
    const e = ayar.enerji;
    if (this.enerji <= 0) this.yorgun = true;
    if (this.enerji > e.yenidenKosma) this.yorgun = false;
    this.kosuyor = k.kos && siddet > 0.4 && !this.egik && !this.yorgun;
    this.enerji = sinirla(this.enerji + (this.kosuyor ? -e.kosmaGideri : e.dolma * (siddet > 0.05 ? 0.6 : 1)) * ADIM, 0, e.enCok);
  }

  private yereIn(hiz: number): void {
    this.inisHizi = Math.max(this.inisHizi, hiz);
    const fazla = hiz - ayar.can.guvenliDususHizi;
    if (fazla > 0) this.hasar(fazla * ayar.can.hasarCarpani);
  }

  /** Araç çarpınca oyuncuyu kenara iter. */
  savrul(x: number, z: number, yukari: number): void {
    if (this.tirmanis || this.durum === 'aracta' || this.durum === 'baygin') return;
    this.hiz.set(x, 0, z);
    this.dusey = yukari;
    this.havaSuresi = 1;
    this.durum = 'havada';
  }

  hasar(m: number): void {
    if (this.durum === 'baygin') return;
    this.can = Math.max(0, this.can - m);
    this.canZ = ayar.can.bekleme;
    if (this.can > 0) return;
    this.durum = 'baygin';
    this.baygunSure = 2.6;
    this.dur();
  }

  /** Öndeki duvarın üstü ulaşılabilir ve boşsa tırmanmayı başlatır. */
  private tirmanmayiDene(enCok = ayar.tirmanma.enCok): boolean {
    const T = ayar.tirmanma, ayak = this.simdi;
    const ileri = new THREE.Vector3(Math.sin(this.yon), 0, Math.cos(this.yon));
    let duvar: { uzaklik: number; normal: THREE.Vector3 } | null = null;
    for (const h of [0.35, 0.8, 1.25, 1.7]) {
      if (h > enCok) break;
      const v = this.fizik.isin(new THREE.Vector3(ayak.x, ayak.y + h, ayak.z), ileri, ayar.yaricap + T.mesafe, this.carpisan);
      if (v && Math.abs(v.normal.y) < 0.35 && (!duvar || v.timeOfImpact < duvar.uzaklik - 0.02)) duvar = { uzaklik: v.timeOfImpact, normal: new THREE.Vector3(v.normal.x, 0, v.normal.z).normalize() };
    }
    if (!duvar || duvar.normal.dot(ileri) > -0.5) return false;
    const yon = duvar.normal.clone().negate();
    const yuz = new THREE.Vector3(ayak.x, 0, ayak.z).addScaledVector(ileri, duvar.uzaklik);
    const ust = new THREE.Vector3(yuz.x, ayak.y + enCok + 0.15, yuz.z).addScaledVector(yon, 0.09);
    const v = this.fizik.isin(ust, YUKARI.clone().negate(), enCok + 0.15, this.carpisan);
    if (!v || v.normal.y < 0.7 || v.timeOfImpact < 0.02) return false;
    const y = ust.y - v.timeOfImpact, boy = y - ayak.y;
    if (boy < T.enAz || boy > enCok) return false;
    // İnce duvarın üstünde de durulabilsin: önce içeride, olmazsa tam kenarda yer ara.
    const son = [0.3, 0.1].map((d) => new THREE.Vector3(yuz.x, y + 0.03, yuz.z).addScaledVector(yon, d)).find((p) => {
      const destek = this.fizik.isin(new THREE.Vector3(p.x, y + 0.2, p.z), YUKARI.clone().negate(), 0.45, this.carpisan);
      return destek && this.fizik.sigar(p, ayar.boy, ayar.yaricap * 0.8, this.carpisan);
    });
    if (!son) return false;
    this.boyAyarla(false);
    this.tirmanis = { bas: ayak.clone(), kenar: new THREE.Vector3(yuz.x, y, yuz.z), son, yon, sure: T.tabanSure + boy * T.metreBasina, t: 0 };
    this.durum = 'tirmanma';
    this.ziplamaIstegi = 0;
    this.dusey = 0;
    this.dur();
    return true;
  }

  private tirman(t: Tirmanis): void {
    t.t = Math.min(1, t.t + ADIM / t.sure);
    const yukari = yumusakAdim(0.12, 0.8, t.t), ileri = yumusakAdim(0.55, 1, t.t);
    const onde = t.kenar.clone().addScaledVector(t.yon, -ayar.yaricap - 0.08);
    const yanas = yumusakAdim(0, 0.2, t.t);
    this.simdi.set(
      karistir(karistir(t.bas.x, onde.x, yanas), t.son.x, ileri),
      karistir(t.bas.y, t.son.y, yukari),
      karistir(karistir(t.bas.z, onde.z, yanas), t.son.z, ileri),
    );
    this.yon += aciFarki(Math.atan2(t.yon.x, t.yon.z), this.yon) * 0.25;
    this.govde.setNextKinematicTranslation(this.merkez());
    if (t.t >= 1) { this.tirmanis = null; this.durum = 'yerde'; this.havaSuresi = 0; this.dusey = YERDE_BASKI; }
  }

  /** İki fizik adımı arasındaki konumu hesaplar; ekran 60 Hz değilken de akıcı görünür. */
  araDeger(a: number): void {
    this.konum.lerpVectors(this.onceki, this.simdi, a);
  }
}
