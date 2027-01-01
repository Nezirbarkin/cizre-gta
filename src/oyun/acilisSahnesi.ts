import * as THREE from 'three';
import kameraAyari from '../veri/kamera.json';
import { yumusat } from '../cekirdek/matematik';
import type { AracModeli } from '../arac/aracModeli';
import { CEVRE } from '../cevre/ortak';
import type { AnaIsik, Grafik } from '../grafik/grafik';
import { Gosteri } from '../oyuncu/gosteri';
import type { KarakterModeli } from '../oyuncu/karakterModeli';
import { KURSU_Y, studyoKur } from './studyo';

/** Avlu şehrin çok üstündedir; menüde şehir hiç çizilmez. */
const MERKEZ = new THREE.Vector3(0, 400, 0), ARAC_YERI = new THREE.Vector3(2.05, 0, -3.35), ARAC_YONU = -0.62;
const GORUS = 26, YARIM = Math.tan((GORUS * Math.PI) / 360), PARMAK = 3.5, YAKIN_SURE = 5;
/** Kameranın baktığı yer ve iki levhanın arasına sığması gereken alan (metre). */
const GORUNUM = {
  oyuncu: { x: 0, y: 1.12, z: 0, boy: 2.36, en: 1.2 },
  bas: { x: 0, y: 1.72, z: 0, boy: 0.95, en: 0.62 },
  kol: { x: 0.12, y: 1.12, z: 0.1, boy: 0.95, en: 0.8 },
  arac: { x: 1.35, y: 0.95, z: -1.9, boy: 3, en: 5.3 },
} as const;
export type Gorunum = keyof typeof GORUNUM;
const ISIK: AnaIsik = {
  yon: new THREE.Vector3(-0.5, 0.72, 0.68).normalize(), renk: new THREE.Color('#ffe2b8'), guc: 3.6, yUst: new THREE.Color('#dfe6f2'), yAlt: new THREE.Color('#8a6a48'), yGuc: 0.75,
  sis: new THREE.Color('#14110f'), sisYogunluk: 0.006, pozlama: 0.95,
};

interface Baglam {
  grafik: Grafik; mal: THREE.Material; aracModeli: AracModeli; model: () => KarakterModeli;
  /** Levhaların arasında kalan boşluk (piksel): karakter bunun ortasında durur. */
  bosluk: () => { sol: number; sag: number };
}

/** Menülerin arkasındaki sahne: taş avluda karakterin gösterisi, arkasında aracı ve ikisini levhaların arasında tutan kamera. */
export class AcilisSahnesi {
  readonly gosteri = new Gosteri();
  readonly studyo: THREE.Object3D;
  acik = false;
  private konu: Gorunum = 'oyuncu';
  private yakinZ = 0;
  private aracDonus = 0;
  private parmakZ = 0;
  private z = 0;
  private kayma = 0;
  private bak = new THREE.Vector3();
  private uz = 6;
  private yer = new THREE.Vector3();

  constructor(private o: Baglam) {
    this.studyo = studyoKur(o.mal);
    this.studyo.position.copy(MERKEZ);
    o.grafik.sahne.add(this.studyo);
  }

  get merkez(): THREE.Vector3 { return MERKEZ; }
  /** Menüde çizilenlerin hepsi. */
  get gorunenler(): THREE.Object3D[] { return [this.studyo, this.o.model().kok, ...this.o.aracModeli.nesneler]; }

  /** Araç sekmesinde araca, giysi denenince o parçaya bakılır; yakından bakış kısa sürer. */
  bakSec(g: Gorunum): void { this.konu = g; this.yakinZ = g === 'bas' || g === 'kol' ? YAKIN_SURE : 0; }

  /** Parmakla sürükleme (piksel): ekranda ne öndeyse o döner. */
  cevir(x: number): void {
    if (this.konu === 'arac') { this.aracDonus += x * 0.008; this.parmakZ = PARMAK; } else this.gosteri.cevir(x * 0.011);
  }

  kare(dt: number): void {
    const { grafik, bosluk } = this.o, K = grafik.kamera, ilk = !this.acik;
    this.z += dt;
    this.yer.copy(MERKEZ).y += KURSU_Y;
    if (ilk) { this.acik = true; this.gosteri.basla(this.yer, 0); this.aracDonus = 0; }
    this.gosteri.kare(dt, this.yer);
    if (this.yakinZ > 0 && (this.yakinZ -= dt) <= 0) this.konu = 'oyuncu';
    if (this.parmakZ > 0) this.parmakZ -= dt; else if (this.konu === 'arac') this.aracDonus += dt * 0.25;
    const g = GORUNUM[this.konu], { sol, sag } = bosluk(), genis = Math.max(120, sag - sol), uz = Math.max(g.boy, (g.en * innerHeight) / genis) / 2 / YARIM, h = ilk ? 1 : yumusat(4.5, dt);
    this.kayma += ((sol + sag - innerWidth) / 2 - this.kayma) * (ilk ? 1 : yumusat(8, dt));
    this.bak.x += (g.x - this.bak.x) * h; this.bak.y += (g.y - this.bak.y) * h; this.bak.z += (g.z - this.bak.z) * h;
    this.uz += (uz - this.uz) * h;
    const a = Math.sin(this.z * 0.23) * 0.05;
    K.position.set(MERKEZ.x + this.bak.x + Math.sin(a) * this.uz, MERKEZ.y + this.bak.y + 0.045 * this.uz, MERKEZ.z + this.bak.z + Math.cos(a) * this.uz);
    K.lookAt(MERKEZ.x + this.bak.x, MERKEZ.y + this.bak.y, MERKEZ.z + this.bak.z);
    K.fov = GORUS;
    K.setViewOffset(innerWidth, innerHeight, Math.round(-this.kayma), 0, innerWidth, innerHeight);
  }

  /** Aracın ve ışığın menüdeki hâli; şehrin kendi güncellemesinden sonra çağrılır. */
  sergile(): void {
    this.o.aracModeli.sergile(this.yer.copy(MERKEZ).add(ARAC_YERI), ARAC_YONU + this.aracDonus);
    this.o.grafik.isikAyarla(ISIK);
    CEVRE.cevreOrtam.value.set([0.62, 0.6, 0.58, 60]);
    CEVRE.cevreDurum.value.set([0, 0, 0]);
  }

  /** Oyuna dönülürken kamera eski hâlini alır. */
  birak(): void {
    if (!this.acik) return;
    this.acik = false;
    this.bakSec('oyuncu');
    const K = this.o.grafik.kamera;
    K.clearViewOffset();
    K.fov = kameraAyari.gorus;
    K.updateProjectionMatrix();
  }
}
