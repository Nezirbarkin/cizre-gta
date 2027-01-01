import * as THREE from 'three';
import oyuncuAyar from '../veri/oyuncu.json';
import { ADIM, type Fizik } from '../dunya/fizik';
import type { Komut, Oyuncu } from '../oyuncu/oyuncu';
import { sinirla, yumusakAdim } from '../cekirdek/matematik';
import type { Arac } from './arac';
import { aracNoktalari, type AracNoktalari } from './aracUret';

/** yaya → yaklas (kapıya yürü) → bin → surus → in → yaya */
export type BinisDurumu = 'yaya' | 'yaklas' | 'bin' | 'surus' | 'in';

/** Karakter modelinin araca binerken ve otururken izlediği poz; konumlar dünya koordinatındadır. */
export interface OturusPozu {
  /** 0: ayakta, 1: oturuyor. */
  w: number;
  ayakta: THREE.Vector3;
  ayaktaYon: number;
  kalca: THREE.Vector3;
  donus: THREE.Quaternion;
  /** Kapıdan geçerken gövdenin öne eğilmesi (0..1). */
  egil: number;
  ayaklar: { sol: THREE.Vector3; sag: THREE.Vector3; solK: number; sagK: number };
  /** Ellerin direksiyonu tutma oranı. */
  simit: number;
  kapiKolu: THREE.Vector3;
  kapiEl: number;
  /** Kapı kolunu tutan el karakterin sağ eli mi? */
  kapiSagEl: boolean;
  /** Sırtın geriye (artı) ya da öne (eksi) yaslanması. */
  yaslan: number;
}

const BIN_SURE = 1.55, IN_SURE = 1.3, YAKIN = 1.6, KALCA_AYAKTA = 0.96, INIS_HIZI = 1.6;

/** Araca binme ve inme: kapıya yürüme, oturma, güvenli inme yeri bulma. */
export class Binis {
  durum: BinisDurumu = 'yaya';
  /** Kapıların açıklığı (0..1). */
  kapiSol = 0;
  kapiSag = 0;
  /** Sürerken F'ye basıldı; araç durunca inilecek. */
  inmekIstiyor = false;
  /** 1: sürücü kapısı (sol), -1: yolcu kapısı. */
  private taraf = 1;
  private kapisiz = false;
  private t = 0;
  private sure = 0;
  private ayakta = new THREE.Vector3();
  private ayaktaYon = 0;
  private v = new THREE.Vector3();
  private p1 = new THREE.Vector3();
  private p2 = new THREE.Vector3();
  private poz: OturusPozu = {
    w: 0, ayakta: this.ayakta, ayaktaYon: 0, kalca: new THREE.Vector3(), donus: new THREE.Quaternion(), egil: 0,
    ayaklar: { sol: new THREE.Vector3(), sag: new THREE.Vector3(), solK: 0, sagK: 0 }, simit: 0, kapiKolu: new THREE.Vector3(), kapiEl: 0, kapiSagEl: true, yaslan: 0.13,
  };

  constructor(private fizik: Fizik, private oyuncu: Oyuncu, readonly arac: Arac) {}

  private get olcu() { return this.arac.veri.olcu; }
  private noktalarAd = '';
  private noktalar!: AracNoktalari;
  private get N(): AracNoktalari {
    if (this.noktalarAd !== this.arac.ad) { this.noktalarAd = this.arac.ad; this.noktalar = aracNoktalari(this.arac.ad); }
    return this.noktalar;
  }

  /** Oyuncu aracın içinde ya da kapısında mı? (Kendi hareketi kapalı.) */
  get aracta(): boolean {
    return this.durum === 'bin' || this.durum === 'surus' || this.durum === 'in';
  }

  sifirla(): void {
    this.durum = 'yaya';
    this.t = this.kapiSol = this.kapiSag = 0;
    this.inmekIstiyor = false;
  }

  /** Kayıt açılırken: kapı hareketi olmadan doğrudan direksiyona oturtur. */
  hemenBin(): void {
    this.sifirla();
    this.durum = 'surus';
    this.t = 2;
    this.taraf = 1;
    this.oyuncu.aracaGir();
  }

  private yerel(p: THREE.Vector3): THREE.Vector3 {
    return this.v.copy(p).sub(this.arac.konum).applyQuaternion(this.arac.donus.clone().invert());
  }

  /** Araca binilebilecek kadar yakın ve uygun mu? */
  get binebilir(): boolean {
    if (this.durum !== 'yaya' || this.oyuncu.durum !== 'yerde' || this.oyuncu.egik || this.arac.kmsa > 5) return false;
    if (new THREE.Vector3(0, 1, 0).applyQuaternion(this.arac.donus).y < 0.7) return false;
    const y = this.yerel(this.oyuncu.konum), O = this.olcu;
    return Math.abs(y.x) < O.yari + YAKIN && y.z < O.on + YAKIN && y.z > O.arka - YAKIN && Math.abs(y.y) < 0.9;
  }

  /** F tuşu. 'yerYok': inecek boş yer bulunamadı. */
  iste(): 'yerYok' | null {
    if (this.durum === 'yaklas') this.durum = 'yaya';
    else if (this.durum === 'yaya' && this.binebilir) this.kapiyaGit();
    else if (this.durum === 'surus') {
      this.inmekIstiyor = !this.inmekIstiyor;
      if (this.inmekIstiyor && Math.abs(this.arac.ileriHiz) < INIS_HIZI) return this.inmeyeBasla();
    }
    return null;
  }

  /** Karakteri uygun kapıya yürütür; kapıya varınca biner. */
  kapiyaGit(): void {
    const y = this.yerel(this.oyuncu.konum).clone(), O = this.olcu;
    // Yolcu tarafındaysa o kapıdan binip sürücü koltuğuna kayar; aracın çevresini dolaşmaz.
    this.taraf = y.x < -O.yari * 0.6 && y.z < O.on && y.z > O.arka ? -1 : 1;
    if (!this.kapiYeri(this.taraf)) this.taraf *= -1;
    if (!this.kapiYeri(this.taraf)) return;
    this.durum = 'yaklas';
    this.sure = 0;
  }

  /** Kapının önünde, yerde, ayakta durulabilecek nokta. Duvar ya da engel varsa null. */
  private kapiYeri(s: number): THREE.Vector3 | null {
    const [x, z] = this.arac.veri.binis.nokta;
    return this.durulacakYer(s * x, z);
  }

  /** Aracın yanında ayakta durulabilecek boş yer. */
  yaninda(): THREE.Vector3 | null {
    return this.kapiYeri(1) ?? this.kapiYeri(-1) ?? this.durulacakYer(0, this.olcu.arka - 0.55) ?? this.durulacakYer(0, this.olcu.on + 0.55);
  }

  private durulacakYer(x: number, z: number, taban = 0.95): THREE.Vector3 | null {
    const a = this.arac, bas = a.nokta(Math.sign(x) * Math.min(Math.abs(x), 0.4), taban, z * 0.3), son = a.nokta(x, taban, z), yon = son.clone().sub(bas), l = yon.length();
    if (l > 0.01 && this.fizik.isinGovdesiz(bas, yon.divideScalar(l), l + 0.2, a.govde, this.oyuncu.carpisan)) return null;
    const yer = this.fizik.isin(new THREE.Vector3(son.x, son.y + 0.1, son.z), new THREE.Vector3(0, -1, 0), 3.2, this.oyuncu.carpisan);
    if (!yer) return null;
    const p = new THREE.Vector3(son.x, son.y + 0.1 - yer.timeOfImpact + 0.02, son.z);
    return this.fizik.sigar(p, oyuncuAyar.boy, oyuncuAyar.yaricap, this.oyuncu.carpisan) ? p : null;
  }

  private inmeyeBasla(): 'yerYok' | null {
    this.inmekIstiyor = false;
    this.kapisiz = false;
    let yer: THREE.Vector3 | null = null;
    for (const s of [1, -1]) if ((yer = this.kapiYeri(s))) { this.taraf = s; break; }
    if (!yer) {
      this.kapisiz = true;
      this.taraf = 1;
      const O = this.olcu;
      yer = this.durulacakYer(0, O.arka - 0.55) ?? this.durulacakYer(0, O.on + 0.55) ?? this.durulacakYer(0, -0.4, O.boy + 0.12);
    }
    if (!yer) return 'yerYok';
    this.ayakta.copy(yer);
    this.ayaktaYon = this.arac.yon + (this.taraf * Math.PI) / 2;
    this.durum = 'in';
    this.t = 1;
    return null;
  }

  /** Kapıya yürürken klavye yerine geçen komut. Oyuncu hareket tuşuna basarsa yürüyüş iptal olur. */
  yayaKomutu(k: Komut): Komut {
    if (this.durum !== 'yaklas') return k;
    if (Math.hypot(k.x, k.y) > 0.3 || this.oyuncu.durum !== 'yerde') { this.durum = 'yaya'; return k; }
    const o = this.oyuncu.konum, y = this.yerel(o).clone(), s = this.taraf, [kx, kz] = this.arac.veri.binis.nokta;
    // Önündeyse ya da arkasındaysa önce aracın köşesini dolaş.
    const O = this.olcu, kose = y.x * s < O.yari + 0.12 && (y.z > O.on - 0.33 || y.z < O.arka + 0.58);
    const h = kose ? this.arac.nokta(s * kx, 0, y.z > 0 ? Math.max(y.z, O.on + 0.45) : Math.min(y.z, O.arka - 0.45)) : this.arac.nokta(s * kx, 0, kz);
    const dx = h.x - o.x, dz = h.z - o.z, uz = Math.hypot(dx, dz);
    this.sure += ADIM;
    if (!kose && (uz < 0.14 || (this.sure > 3.5 && uz < 0.6))) { this.binmeyeBasla(); return { ...k, x: 0, y: 0 }; }
    if (this.sure > 6) this.durum = 'yaya';
    return { x: 0, y: kose ? 1 : sinirla(uz * 2.2, 0.45, 1), kos: uz > 3, bakisYonu: Math.atan2(-dx, -dz) };
  }

  private binmeyeBasla(): void {
    this.durum = 'bin';
    this.t = 0;
    this.kapisiz = false;
    this.ayakta.copy(this.oyuncu.konum);
    this.ayaktaYon = this.oyuncu.yon;
    this.oyuncu.aracaGir();
  }

  /** Sabit adımda binme ve inme süresini yürütür. */
  adimla(): 'bindi' | 'indi' | 'yerYok' | null {
    if (this.durum === 'surus' && this.inmekIstiyor && Math.abs(this.arac.ileriHiz) < INIS_HIZI) return this.inmeyeBasla();
    if (this.durum === 'bin') {
      // Binerken karakter aracın kapısına doğru döner.
      this.t = Math.min(1, this.t + ADIM / (BIN_SURE * (this.taraf < 0 ? 1.25 : 1)));
      if (this.t >= 1) { this.durum = 'surus'; this.inmekIstiyor = false; }
    } else if (this.durum === 'in') {
      this.t = Math.max(0, this.t - ADIM / (IN_SURE * (this.taraf < 0 ? 1.25 : 1)));
      if (this.t <= 0) { this.durum = 'yaya'; this.oyuncu.aractanCik(this.ayakta, this.ayaktaYon); this.kapiSol = this.kapiSag = 0; return 'indi'; }
    }
    const kapi = this.aracta && !this.kapisiz && this.arac.veri.binis.kapi ? yumusakAdim(0.05, 0.27, this.t) * (1 - yumusakAdim(0.76, 0.95, this.t)) : 0;
    this.kapiSol = this.taraf > 0 ? kapi : 0;
    this.kapiSag = this.taraf < 0 ? kapi : 0;
    if (this.durum === 'surus' && this.t < 2) { this.t = 2; return 'bindi'; }
    return null;
  }

  /** Karakterin bu karedeki oturuş pozu; yayayken null. */
  oturus(): OturusPozu | null {
    if (!this.aracta) return null;
    const a = this.arac, p = this.poz, t = Math.min(1, this.t), s = this.taraf, [kx, ky, kz] = a.veri.koltuk, N = this.N, [ex, ey, ez] = N.esik;
    const w = (p.w = yumusakAdim(0.26, 0.7, t));
    p.ayaktaYon = this.ayaktaYon;
    p.donus.copy(a.donus);
    // Kalça yolu: ayakta → kapı eşiği → koltuk (yolcu kapısından binince sürücü koltuğuna kayar)
    const p0 = this.p1.copy(this.ayakta); p0.y += KALCA_AYAKTA;
    const kay = s < 0 ? yumusakAdim(0.6, 0.86, t) : 1;
    const esik = a.nokta(s * ex, ey, ez, this.p2), son = a.nokta(s > 0 ? kx : -kx + 2 * kx * kay, ky + (s < 0 ? Math.sin(kay * Math.PI) * 0.12 : 0), kz);
    const b = 1 - w;
    p.kalca.set(0, 0, 0).addScaledVector(p0, b * b).addScaledVector(esik, 2 * b * w).addScaledVector(son, w * w);
    p.egil = Math.sin(w * Math.PI);
    const ilkSag = s > 0, k1 = yumusakAdim(0.28, 0.54, t), k2 = yumusakAdim(0.46, 0.74, t);
    p.ayaklar.solK = ilkSag ? k2 : k1;
    p.ayaklar.sagK = ilkSag ? k1 : k2;
    const pedal = ([x, y, z]: readonly [number, number, number], h: THREE.Vector3) => a.nokta(x + (s < 0 ? -2 * kx * (1 - kay) : 0), y, z, h);
    pedal(N.ayak[0], p.ayaklar.sol);
    pedal(N.ayak[1], p.ayaklar.sag);
    // Motosiklet dururken sol ayak yere basar.
    if (N.gidon) p.ayaklar.sol.lerp(a.nokta(0.4, 0.09, -0.02, this.p2), 1 - yumusakAdim(0.4, 2.2, Math.abs(a.ileriHiz)));
    p.yaslan = N.gidon ? -0.2 : a.veri.binis.kapi ? 0.13 : 0;
    p.simit = yumusakAdim(0.84, 1, t);
    a.nokta(s * N.kol[0], N.kol[1], N.kol[2], p.kapiKolu);
    p.kapiEl = this.durum === 'bin' ? yumusakAdim(0, 0.07, t) * (1 - yumusakAdim(0.14, 0.24, t)) : 0;
    p.kapiSagEl = s > 0;
    return p;
  }
}
