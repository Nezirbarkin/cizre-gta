import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import araclar from '../veri/araclar.json';
import { ADIM, type Fizik } from '../dunya/fizik';
import type { Yuzey } from '../dunya/yuzey';
import { karistir, sinirla, yumusakAdim } from '../cekirdek/matematik';

export type AracAdi = keyof typeof araclar;
type U3 = readonly [number, number, number];
/** Bir aracın bütün değerleri; uzunluklar metre, kütle kg, kuvvetler N. */
export interface AracVerisi {
  ad: string; model: AracAdi; fiyat: number; boya: string;
  kutle: number; agirlikMerkezi: U3; atalet: U3; yercekimi: number;
  govde: readonly { yer: U3; boy: U3; yuvarlak: number }[];
  /** Dingillerin yeri, tekerlerin ortadan uzaklığı ve yarıçapı. Arka değerler verilmezse önle aynıdır. */
  teker: { on: number; arka: number; yan: number; yanArka?: number; yaricap: number; yaricapArka?: number };
  suspansiyon: { serbest: number; yay: number; sikisma: number; acilma: number; denge: number };
  /** onCekis: itişin ön tekerlere giden payı (0 arkadan, 1 önden çekiş). */
  motor: { guc: number; enCokKuvvet: number; geriKuvvet: number; geriEnHiz: number; enHiz: number; onCekis: number };
  vitesler: readonly number[]; fren: number; yuruyusDirenci: number; motorFreni: number; havaDirenci: number;
  /** arazi: toprakta ve çimde kaybedilen tutuşun geri kazanılan payı. */
  lastik: { sertlik: number; arkaTutus: number; onTutus: number; kayarkenKayip: number; elFreniYan: number; arazi: number };
  direksiyon: { enCok: number; hiz: number; toplama: number; karsiYardim: number; serbestKayma: number; toparlama: number; donusSonumu: number };
  /** nokta: binerken durulan yer (sol taraf). kapi: yoksa üstüne atlanır (motosiklet, traktör). */
  binis: { kapi: boolean; nokta: readonly [number, number] };
  koltuk: U3; simit: U3;
  olcu: { on: number; arka: number; yari: number; boy: number };
  /** Bilgisayar sürücünün göze aldığı yanal ivme, fren ve son hız. */
  yaris: { yan: number; fren: number; enHiz: number };
}
export const ARACLAR = araclar as unknown as Record<AracAdi, AracVerisi>;
/** Oyuncunun sahip olabileceği araçlar. */
export const SATILIK = (Object.keys(ARACLAR) as AracAdi[]).filter((a) => ARACLAR[a].fiyat > 0).sort((a, b) => ARACLAR[a].fiyat - ARACLAR[b].fiyat);
/** Geliştirme düzeyleri (0..3) ve hasarın (0..100) sürüşe etkisi. */
export interface AracDurumu { motor: number; fren: number; hasar: number }
/** gaz ve fren 0..1; direksiyon -1 (sol) .. 1 (sağ). Dururken fren geri vitese geçer. */
export interface SurusKomutu { gaz: number; fren: number; direksiyon: number; elFreni: boolean }
export const PARK: SurusKomutu = { gaz: 0, fren: 0, direksiyon: 0, elFreni: true };

export interface Teker {
  /** Araca göre bağlantı noktası. */
  readonly yer: THREE.Vector3;
  readonly on: boolean;
  readonly yaricap: number;
  /** Süspansiyon boyu (bağlantıdan teker merkezine). */
  uzunluk: number;
  temas: boolean;
  /** Yere değdiği nokta (dünya). */
  readonly nokta: THREE.Vector3;
  /** Görünen dönme açısı. */
  donme: number;
  /** 0: tutunuyor, 1: tamamen kayıyor. */
  kayma: number;
}

const YUKARI = new THREE.Vector3(0, 1, 0);
const ILERI = new THREE.Vector3(0, 0, 1);
const DUZELTME_SURESI = 1.8;
/** Her geliştirme düzeyinin motor gücüne ve frene katkısı. */
export const MOTOR_ARTISI = 0.14, FREN_ARTISI = 0.13;
/** Bu sertliğin altındaki çarpmalar iz bırakmaz (m/sn). */
const HASARSIZ = 2.6;

/**
 * Araç fiziği. Her tekerden aşağı ışın atılır; yay, amortisör ve lastik kuvveti gövdeye uygulanır.
 * Araç yerelinde ileri +z, yukarı +y, sol +x'tir. Başlangıç noktası tekerlerin ortasında, yer hizasındadır.
 */
export class Arac {
  veri!: AracVerisi;
  ad!: AracAdi;
  govde!: RAPIER.RigidBody;
  tekerler: Teker[] = [];
  readonly durum: AracDurumu = { motor: 0, fren: 0, hasar: 0 };
  /** Çarpınca çağrılır: araca göre vurulan yer ve sertlik (m/sn). Model göçüğü buradan yapar. */
  carpinca: ((yer: THREE.Vector3, siddet: number) => void) | null = null;
  /** Son çarpmada vurulan yer (dünya) ve sertliği; oyunun gidişi okuyup boşaltır. */
  sonCarpma: { x: number; z: number; siddet: number } | null = null;
  /** Araç kurulduğundan beri yaşanan sarsıntıların toplamı (m/sn); kırılacak yük ve yolcu bununla ölçülür. */
  sarsinti = 0;
  /** Çizimde kullanılan ara değerli konum ve dönüş. */
  readonly konum = new THREE.Vector3();
  readonly donus = new THREE.Quaternion();
  /** İleri yöndeki hız (m/sn); geri giderken eksi. */
  ileriHiz = 0;
  /** Ön tekerlerin açısı; artı değer sol. */
  direksiyon = 0;
  frenliyor = false;
  /** 0: boş, -1: geri, 1..5: ileri. */
  vites = 0;
  /** Son çarpmanın sertliği (m/sn); kamera okuyup sıfırlar. */
  darbe = 0;

  private oncekiK = new THREE.Vector3();
  private oncekiD = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private hiz = new THREE.Vector3();
  private acisal = new THREE.Vector3();
  private merkez = new THREE.Vector3();
  private beklenen = new THREE.Vector3();
  private beklenenVar = false;
  private devrikSure = 0;
  /** Ayrı bir 'sağ' ve 'sol' tekeri olmayan araç; dengede tutulur, virajda yatar. */
  private ikiTeker = false;
  /** Motosikletin virajda ve ayaklığında yatışı (radyan). Yalnızca görünüşü değiştirir. */
  private yatis = 0;
  private oncekiYatis = 0;
  private yatisQ = new THREE.Quaternion();

  constructor(private fizik: Fizik, ad: AracAdi, private baslangic: { konum: THREE.Vector3; yon: number }) {
    this.turSec(ad);
    this.sifirla();
  }

  /** Aracın türünü değiştirir; gövde ve tekerler yeniden kurulur, yer ve yön korunur. */
  turSec(ad: AracAdi): void {
    if (this.ad === ad) return;
    const fizik = this.fizik, v = (this.veri = ARACLAR[ad]);
    if (this.govde) fizik.dunya.removeRigidBody(this.govde);
    this.ad = ad;
    this.ikiTeker = v.teker.yan < 0.3;
    const [ax, ay, az] = v.atalet, [mx, my, mz] = v.agirlikMerkezi;
    this.govde = fizik.dunya.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setAdditionalMassProperties(v.kutle, { x: mx, y: my, z: mz }, { x: ax, y: ay, z: az }, { x: 0, y: 0, z: 0, w: 1 })
        .setGravityScale(v.yercekimi / -fizik.dunya.gravity.y)
        .setAngularDamping(0.35)
        .setCcdEnabled(true)
        .setCanSleep(false).setTranslation(this.konum.x, this.konum.y, this.konum.z).setRotation(this.donus),
    );
    for (const k of v.govde) {
      const r = k.yuvarlak;
      fizik.dunya.createCollider(
        RAPIER.ColliderDesc.roundCuboid(k.boy[0] / 2 - r, k.boy[1] / 2 - r, k.boy[2] / 2 - r, r)
          .setTranslation(k.yer[0], k.yer[1], k.yer[2]).setDensity(0).setFriction(0.22).setRestitution(0.08),
        this.govde,
      );
    }
    // Yay, dururken üstüne düşen yükle o kadar kısalır; bağlantı yeri araç tam yere otursun diye buna göre seçilir.
    const t = v.teker, S = v.suspansiyon, onPay = (mz - t.arka) / (t.on - t.arka);
    this.tekerler = ([[1, true], [-1, true], [1, false], [-1, false]] as const).map(([s, on]) => {
      const r = on ? t.yaricap : t.yaricapArka ?? t.yaricap, uzunluk = S.serbest - (v.kutle * v.yercekimi * (on ? onPay : 1 - onPay)) / 2 / S.yay;
      return { yer: new THREE.Vector3(s * (on ? t.yan : t.yanArka ?? t.yan), r + uzunluk, on ? t.on : t.arka), on, yaricap: r, uzunluk, temas: false, nokta: new THREE.Vector3(), donme: 0, kayma: 0 };
    });
    this.beklenenVar = false;
  }

  /** Park yerini değiştirir. */
  baslangicSec(b: { konum: THREE.Vector3; yon: number }): void {
    this.baslangic = b;
  }

  /** Aracı park yerine döndürür. */
  sifirla(): void {
    this.isinla(this.baslangic.konum, this.baslangic.yon);
  }

  isinla(k: THREE.Vector3, yon: number): void {
    const q = new THREE.Quaternion().setFromAxisAngle(YUKARI, yon), sifir = { x: 0, y: 0, z: 0 };
    this.govde.setTranslation(k, true);
    this.govde.setRotation(q, true);
    this.govde.setLinvel(sifir, true);
    this.govde.setAngvel(sifir, true);
    this.fizik.dunya.propagateModifiedBodyPositionsToColliders();
    this.oncekiK.copy(k);
    this.oncekiD.copy(q);
    this.konum.copy(k);
    this.donus.copy(q);
    this.direksiyon = this.ileriHiz = this.darbe = this.devrikSure = this.yatis = this.oncekiYatis = 0;
    this.beklenenVar = false;
  }

  /** Fizikteki son yeri 'hedef'e yazar (çizimdeki ara değer değil). */
  konumNesnesi(hedef: THREE.Vector3): THREE.Vector3 {
    return hedef.copy(this.govde.translation());
  }

  /** Hız göstergesi için km/sa. */
  get kmsa(): number {
    return Math.abs(this.ileriHiz) * 3.6;
  }

  /** Çizim konumuna göre yerel noktanın dünyadaki yeri. */
  nokta(x: number, y: number, z: number, hedef = new THREE.Vector3()): THREE.Vector3 {
    return hedef.set(x, y, z).applyQuaternion(this.donus).add(this.konum);
  }

  /** Yatay düzlemdeki bakış açısı (oyuncunun 'yon' değeriyle aynı düzen). */
  get yon(): number {
    const i = new THREE.Vector3(0, 0, 1).applyQuaternion(this.donus);
    return Math.atan2(i.x, i.z);
  }

  adimla(k: SurusKomutu, yuzey: (x: number, z: number) => Yuzey): void {
    const g = this.govde, v = this.veri, S = v.suspansiyon, L = v.lastik;
    this.p.copy(g.translation());
    this.q.copy(g.rotation() as THREE.Quaternion);
    this.oncekiK.copy(this.p);
    this.oncekiD.copy(this.q);
    this.hiz.copy(g.linvel());
    this.acisal.copy(g.angvel());
    this.merkez.copy(g.worldCom());
    if (this.p.y < -8) return this.sifirla();
    if (this.beklenenVar) this.darbeAl();

    const ileri = new THREE.Vector3(0, 0, 1).applyQuaternion(this.q), yukari = new THREE.Vector3(0, 1, 0).applyQuaternion(this.q), sol = new THREE.Vector3(1, 0, 0).applyQuaternion(this.q);
    const vi = (this.ileriHiz = this.hiz.dot(ileri)), yanHiz = this.hiz.dot(sol), hizB = Math.abs(vi);
    this.direksiyonCevir(k, vi, yanHiz);

    // Gaz ve fren tuşlarının anlamı gidiş yönüne bağlıdır.
    let itis = 0, frenleme = 0;
    if (k.gaz > 0.02) { if (vi < -0.6) frenleme = k.gaz; else itis = k.gaz; }
    if (k.fren > 0.02) { if (vi > 0.6) { frenleme = Math.max(frenleme, k.fren); itis = 0; } else if (k.gaz <= 0.02) itis = -k.fren; }
    this.frenliyor = frenleme > 0;
    this.vitesSec(itis, vi);
    // Çok hasarlı motor gücünün üçte birini yitirir.
    const M = v.motor, guc = (1 + MOTOR_ARTISI * this.durum.motor) * (1 - 0.35 * yumusakAdim(35, 100, this.durum.hasar)), frenGucu = v.fren * (1 + FREN_ARTISI * this.durum.fren);
    let motor = 0;
    if (itis > 0) motor = itis * guc * Math.min(M.enCokKuvvet, M.guc / Math.max(hizB, 1)) * sinirla((M.enHiz * guc - vi) / 1.5, 0, 1);
    else if (itis < 0) motor = itis * M.geriKuvvet * sinirla((M.geriEnHiz + vi) / 2, 0, 1);

    // Araç kayarken gaz biraz kısılır; yoksa arkadan itişli araç klavyeyle tutulamaz.
    const D = v.direksiyon, savrulma = hizB > 3 ? Math.atan2(yanHiz, hizB) * Math.sign(vi) : 0;
    if (vi > 0) motor *= 1 - 0.6 * yumusakAdim(0.2, 0.7, Math.abs(savrulma));

    // 1) Süspansiyon: her tekerin yere uzaklığı ve yükü
    const yuk = [0, 0, 0, 0], normal: THREE.Vector3[] = [];
    const asagi = yukari.clone().negate();
    this.tekerler.forEach((t, i) => {
      const bas = t.yer.clone().applyQuaternion(this.q).add(this.p);
      const vur = yukari.y > 0.2 ? this.fizik.isinGovdesiz(bas, asagi, S.serbest + t.yaricap, g) : null;
      const onceki = t.uzunluk;
      t.temas = !!vur;
      if (!vur) { t.uzunluk = Math.min(S.serbest, onceki + 2.5 * ADIM); normal.push(YUKARI); return; }
      t.uzunluk = Math.max(Math.min(0.12, S.serbest * 0.3), vur.timeOfImpact - t.yaricap);
      const n = new THREE.Vector3().copy(vur.normal as THREE.Vector3);
      normal.push(n);
      t.nokta.copy(bas).addScaledVector(asagi, vur.timeOfImpact);
      const hizY = this.noktaHizi(t.nokta).dot(n);
      yuk[i] = Math.max(0, (S.serbest - t.uzunluk) * S.yay - hizY * (hizY < 0 ? S.sikisma : S.acilma));
    });
    // Denge çubuğu: virajda gövdenin fazla yatmasını önler.
    for (const [a, b] of [[0, 1], [2, 3]]) {
      if (!this.tekerler[a].temas || !this.tekerler[b].temas) continue;
      const f = (this.tekerler[b].uzunluk - this.tekerler[a].uzunluk) * S.denge;
      yuk[a] = Math.max(0, yuk[a] + f);
      yuk[b] = Math.max(0, yuk[b] - f);
    }

    // 2) Lastikler: itiş, fren ve yanal tutuş aynı sürtünme bütçesini paylaşır.
    const kutleP = v.kutle / 4;
    this.tekerler.forEach((t, i) => {
      const cekis = t.on ? M.onCekis : 1 - M.onCekis;
      if (!t.temas || yuk[i] <= 0) { t.kayma = 0; t.donme += ((itis && cekis ? itis * 30 : vi / t.yaricap) * ADIM); return; }
      const n = normal[i], z = yuzey(t.nokta.x, t.nokta.z);
      const f = ileri.clone();
      if (t.on) f.applyAxisAngle(yukari, this.direksiyon);
      f.addScaledVector(n, -f.dot(n)).normalize();
      const s = new THREE.Vector3().crossVectors(n, f);
      const h = this.noktaHizi(t.nokta), hf = h.dot(f), hs = h.dot(s);
      const elF = k.elFreni && !t.on;
      // Arazi lastiği gevşek zeminde kaybedilen tutuşun bir bölümünü geri kazanır; spor lastiği daha da kaybeder.
      const tutus = z.tutus < 0.9 ? z.tutus + (0.95 - z.tutus) * 0.6 * L.arazi : z.tutus, direnc = 1 + (z.direnc - 1) * (1 - 0.6 * sinirla(L.arazi, 0, 1));
      const sinir = tutus * (t.on ? L.onTutus : L.arkaTutus) * yuk[i];

      let boy = (motor * cekis) / 2;
      const durdur = (Math.abs(hf) * kutleP) / ADIM;
      let fren = frenleme * frenGucu * (t.on ? 0.31 : 0.19) + (elF ? sinir * 0.8 : 0);
      if (!itis) fren += v.motorFreni / 4;
      fren += (v.yuruyusDirenci * direnc) / 4;
      boy -= Math.sign(hf) * Math.min(fren, durdur);

      let kilit = 0;
      if (Math.abs(boy) > sinir) { kilit = Math.min(1, Math.abs(boy) / sinir - 1 + 0.35); boy = Math.sign(boy) * sinir * (1 - L.kayarkenKayip * 0.6); }
      const kayis = Math.abs(hs) / Math.max(Math.abs(hf), 4.5), x = kayis * L.sertlik;
      const egri = Math.tanh(x * 1.1) * (1 - L.kayarkenKayip * yumusakAdim(1.6, 4.5, x));
      const kalan = Math.max(0.45, Math.sqrt(Math.max(0, 1 - (boy / sinir) ** 2)));
      const yan = -Math.sign(hs) * Math.min(sinir * egri * kalan * (elF ? L.elFreniYan : 1), (Math.abs(hs) * kutleP) / ADIM);

      // Yanal kuvvet ağırlık merkezine yakın uygulanır; araç kolay takla atmaz.
      const uy = t.nokta.clone().addScaledVector(n, yuk[i] * ADIM);
      g.applyImpulseAtPoint(n.clone().multiplyScalar(yuk[i] * ADIM), t.nokta, true);
      uy.copy(t.nokta).addScaledVector(yukari, 0.12);
      g.applyImpulseAtPoint(f.multiplyScalar(boy * ADIM).addScaledVector(s, yan * ADIM), uy, true);

      const kay = Math.max(yumusakAdim(1.6, 4, x) * yumusakAdim(1.2, 4, Math.abs(hs)), kilit * yumusakAdim(1, 3, hizB + (itis ? 2 : 0)), elF ? yumusakAdim(2, 5, hizB) : 0);
      t.kayma = karistir(t.kayma, kay, 0.3);
      const don = elF && hizB > 0.5 ? 0 : hf / t.yaricap + (kilit && itis ? Math.sign(itis) * kilit * 22 : 0);
      t.donme += don * ADIM;
    });

    // Savrulma yardımı: gövde gidiş yönünden çok ayrılınca geri çevirir, araç kendi çevresinde dönüp kalmaz.
    const fazla = Math.abs(savrulma) - (k.elFreni ? D.serbestKayma * 1.7 : D.serbestKayma);
    if (fazla > 0 && this.tekerler.some((t) => t.temas)) {
      const donus = this.acisal.dot(yukari), kaciyor = donus * savrulma < 0 ? 1 : 0.25;
      g.applyTorqueImpulse(yukari.clone().multiplyScalar((Math.sign(savrulma) * Math.min(fazla, 0.5) * D.toparlama - donus * D.donusSonumu * kaciyor * Math.min(1, fazla * 5)) * ADIM), true);
    }

    // Motosikleti ayakta tutan denge: gövde her an zeminin dikine çekilir (yatış yalnızca görünüştedir).
    if (this.ikiTeker) {
      const n = new THREE.Vector3();
      this.tekerler.forEach((t, i) => { if (t.temas) n.add(normal[i]); });
      if (n.lengthSq() < 0.1) n.copy(YUKARI);
      const yatik = Math.atan2(n.normalize().dot(sol), n.dot(yukari));
      g.applyTorqueImpulse(ileri.clone().multiplyScalar((-yatik * 5200 - this.acisal.dot(ileri) * 520) * ADIM), true);
      this.oncekiYatis = this.yatis;
      this.yatis += ((k === PARK && hizB < 0.4 ? -0.15 : -sinirla(Math.atan((vi * this.acisal.y) / 9.81), -0.68, 0.68)) - this.yatis) * 8 * ADIM;
    }

    // 3) Hava direnci
    const hava = this.hiz.clone().multiplyScalar(-v.havaDirenci * this.hiz.length() * ADIM);
    g.applyImpulse(hava, true);
    this.beklenen.copy(g.linvel());
    this.beklenenVar = true;

    this.devrikSure = yukari.y < 0.4 && this.hiz.length() < 1.5 ? this.devrikSure + ADIM : 0;
    if (this.devrikSure > DUZELTME_SURESI) this.duzelt();
  }

  /** Beklenen hızla gerçek hız arasındaki fark, son adımda bir şeye çarpıldığını gösterir. */
  private darbeAl(): void {
    const dx = this.hiz.x - this.beklenen.x, dz = this.hiz.z - this.beklenen.z, s = Math.hypot(dx, dz);
    this.darbe = Math.max(this.darbe, s);
    if (s > 1.5) this.sarsinti += s;
    if (s < HASARSIZ) return;
    this.durum.hasar = Math.min(100, this.durum.hasar + (s - HASARSIZ + 0.6) * 1.9);
    // Hız, vurulan yüzden dışarı doğru değişir; tersi göçüğün yönüdür.
    const y = new THREE.Vector3(-dx, 0, -dz).applyQuaternion(this.q.clone().invert()), O = this.veri.olcu, orta = (O.on + O.arka) / 2, l = Math.max(Math.abs(y.x) / O.yari, Math.abs(y.z) / ((O.on - O.arka) / 2), 1e-3);
    y.set(y.x / l, this.veri.olcu.boy * 0.4, y.z / l + orta);
    this.carpinca?.(y.clone(), s);
    y.applyQuaternion(this.q).add(this.p);
    this.sonCarpma = { x: y.x, z: y.z, siddet: s };
  }

  /** Devrilen aracı bulunduğu yerde tekerlerinin üstüne koyar. */
  private duzelt(): void {
    const i = new THREE.Vector3(0, 0, 1).applyQuaternion(this.q);
    const yer = this.fizik.isinGovdesiz(new THREE.Vector3(this.p.x, this.p.y + 1, this.p.z), new THREE.Vector3(0, -1, 0), 6, this.govde);
    this.isinla(new THREE.Vector3(this.p.x, yer ? this.p.y + 1 - yer.timeOfImpact + 0.15 : this.p.y + 0.3, this.p.z), Math.atan2(i.x, i.z));
  }

  private noktaHizi(p: THREE.Vector3): THREE.Vector3 {
    return new THREE.Vector3().copy(p).sub(this.merkez).cross(this.acisal).negate().add(this.hiz);
  }

  private direksiyonCevir(k: SurusKomutu, vi: number, yanHiz: number): void {
    const d = this.veri.direksiyon, dingil = this.veri.teker.on - this.veri.teker.arka;
    // Hızlandıkça açı daralır; yoksa klavyeyle araç hemen savrulur.
    const enCok = Math.min(d.enCok, Math.atan((dingil * 12) / Math.max(vi * vi, 1)) + 0.075);
    let hedef = -k.direksiyon * enCok;
    // Arka kayarken tekerler kendiliğinden gidiş yönüne doğru döner (karşı direksiyon yardımı).
    if (vi > 5) { const kayma = Math.atan2(yanHiz, vi); if (Math.abs(kayma) > 0.1) hedef += sinirla(kayma, -0.6, 0.6) * d.karsiYardim; }
    hedef = sinirla(hedef, -d.enCok, d.enCok);
    const hiz = (Math.abs(k.direksiyon) < 0.05 || hedef * this.direksiyon < 0 ? d.toplama : d.hiz) * (1 - 0.45 * sinirla(vi / 30, 0, 1)) * ADIM;
    this.direksiyon += sinirla(hedef - this.direksiyon, -hiz, hiz);
  }

  private vitesSec(itis: number, vi: number): void {
    const s = this.veri.vitesler, kmsa = vi * 3.6;
    if (kmsa < -1 || itis < 0) { this.vites = -1; return; }
    if (kmsa < 1.5 && itis === 0) { this.vites = 0; return; }
    if (this.vites < 1) this.vites = 1;
    if (this.vites <= s.length && kmsa > s[this.vites - 1]) this.vites++;
    else if (this.vites > 1 && kmsa < s[this.vites - 2] - 7) this.vites--;
  }

  /** Fiziği kapalı aracı elle taşır: çekilen araç. yol: tekerlerin döneceği uzaklık (m). */
  surukle(k: THREE.Vector3, donus: THREE.Quaternion, yol: number): void {
    this.oncekiK.copy(this.govde.translation());
    this.oncekiD.copy(this.govde.rotation() as THREE.Quaternion);
    this.govde.setTranslation(k, false);
    this.govde.setRotation(donus, false);
    for (const t of this.tekerler) t.donme += yol / t.yaricap;
  }

  /** İki fizik adımı arasındaki konum. */
  araDeger(a: number): void {
    this.konum.lerpVectors(this.oncekiK, this.p.copy(this.govde.translation()), a);
    this.donus.slerpQuaternions(this.oncekiD, this.q.copy(this.govde.rotation() as THREE.Quaternion), a);
    if (this.ikiTeker) this.donus.multiply(this.yatisQ.setFromAxisAngle(ILERI, this.oncekiYatis + (this.yatis - this.oncekiYatis) * a));
  }
}
