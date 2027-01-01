import * as THREE from 'three';
import ayar from '../veri/kamera.json';
import type { Fizik } from '../dunya/fizik';
import type { Girdi } from '../girdi/girdi';
import type { Arac } from './arac';
import { aciFarki, karistir, sinirla, yumusat } from '../cekirdek/matematik';

/** 0–2: arkadan takip (yakın, orta, uzak), 3: kaput, 4: sinematik. */
const KAPUT = 3, SINEMATIK = 4, SAYI = 5;
const ASAGI = new THREE.Vector3(0, -1, 0);

/** Aracın kamerası. Takipte oyuncu bakışı bırakınca yavaşça aracın arkasına döner. */
export class AracKamerasi {
  yatay = 0;
  dikey: number = ayar.arac.dikey;
  mesafeNo = 1;
  /** Arkada araç çekilirken kameranın fazladan geri çekileceği uzaklık. */
  arkaPay = 0;
  private pay = 0;
  private serbest = 0;
  private uzaklik = 5;
  private merkezY = 0;
  private sarsinti = 0;
  private zaman = 0;
  private pivot = new THREE.Vector3();
  private yon = new THREE.Vector3();
  private don = new THREE.Euler(0, 0, 0, 'YXZ');
  private q = new THREE.Quaternion();
  /** Kaput kamerasında başın yana ve yukarı dönmesi. */
  private bas = { x: 0, y: 0 };
  /** Sinematik çekim: 'yol' kenarında duran ya da aracın yanında giden kamera. */
  private cekim: { tur: 'yol' | 'yan' | null; sure: number; kapali: number; yer: THREE.Vector3; bakis: THREE.Vector3; aci: number } = { tur: null, sure: 0, kapali: 0, yer: new THREE.Vector3(), bakis: new THREE.Vector3(), aci: 0.7 };

  constructor(private kamera: THREE.PerspectiveCamera, private fizik: Fizik, private kaputYeri: (h: THREE.Vector3) => THREE.Vector3) {}

  sifirla(yatay: number, a: Arac): void {
    this.yatay = yatay;
    this.dikey = ayar.arac.dikey;
    this.serbest = 0;
    this.merkezY = a.konum.y;
    this.pay = this.arkaPay;
    this.uzaklik = this.istenen(a);
    this.bas.x = this.bas.y = 0;
    this.cekim.tur = null;
  }

  /** Aracı arkadan izleyen kameralardan biri mi? */
  get takipte(): boolean { return this.mesafeNo < KAPUT; }

  mesafeDegistir(): void {
    this.mesafeNo = (this.mesafeNo + 1) % SAYI;
    this.bas.x = this.bas.y = 0;
    this.cekim.tur = null;
  }

  /** Büyük araç biraz daha uzaktan, motosiklet daha yakından izlenir. */
  private istenen(a: Arac): number {
    const O = a.veri.olcu;
    return ayar.arac.mesafeler[Math.min(2, this.mesafeNo)] + (O.on - O.arka - 4.3) * 0.5 + Math.max(0, O.boy - 1.45) * 0.9 + this.pay;
  }

  guncelle(a: Arac, g: Girdi, dt: number): void {
    if (g.bakis.x || g.bakis.y) this.serbest = ayar.arac.serbestSure;
    this.serbest -= dt;
    if (a.darbe > 1.6) this.sarsinti = Math.min(1, a.darbe / 12);
    a.darbe = 0;
    if (this.mesafeNo === KAPUT) this.kaput(a, g, dt); else if (this.mesafeNo === SINEMATIK) this.sinematik(a, dt); else this.takip(a, g, dt);
  }

  private takip(a: Arac, g: Girdi, dt: number): void {
    const A = ayar.arac;
    this.yatay -= g.bakis.x;
    this.dikey = sinirla(this.dikey - g.bakis.y, -0.95, 0.35);
    const hiz = Math.abs(a.ileriHiz);
    if (this.serbest <= 0 && (hiz > 0.8 || this.serbest < -1)) {
      // Kayarken kamera gövdeye değil gidiş yönüne yaklaşır; yol görünür kalır.
      const v = a.govde.linvel(), gidis = a.ileriHiz > 4 ? aciFarki(Math.atan2(v.x, v.z), a.yon) * 0.5 : 0;
      this.yatay += aciFarki(a.yon + gidis + Math.PI, this.yatay) * yumusat(1.6 + hiz * 0.16, dt);
      this.dikey += (A.dikey - this.dikey) * yumusat(1.8, dt);
    }
    if (Math.abs(this.merkezY - a.konum.y) > 2) this.merkezY = a.konum.y;
    this.merkezY += (a.konum.y - this.merkezY) * yumusat(9, dt);

    this.kamera.quaternion.setFromEuler(this.don.set(this.dikey, this.yatay, 0));
    this.yon.set(0, 0, 1).applyQuaternion(this.kamera.quaternion);
    this.pay += (this.arkaPay - this.pay) * yumusat(2.5, dt);
    this.pivot.set(a.konum.x, this.merkezY + A.yukseklik + Math.max(0, a.veri.olcu.boy - 1.45) * 0.75 + this.pay * 0.11, a.konum.z);
    const istenen = this.istenen(a) + hiz * 0.03;
    const bos = Math.max(0.6, this.fizik.kureKaydir(this.pivot, this.yon, 0.24, istenen, undefined, a.govde) - 0.03);
    if (bos < this.uzaklik) this.uzaklik += (bos - this.uzaklik) * yumusat(bos < this.uzaklik - 0.6 ? 40 : 14, dt);
    else this.uzaklik += (bos - this.uzaklik) * yumusat(3.5, dt);
    this.uzaklik = Math.min(this.uzaklik, bos + 0.2);
    this.kamera.position.copy(this.pivot).addScaledVector(this.yon, this.uzaklik);
    this.sars(1, dt);
    this.gorus(ayar.gorus + (A.hizliGorus - ayar.gorus) * sinirla(hiz / 32, 0, 1), 3, dt);
  }

  /** Kaputun üstünden, araçla birlikte yatan bakış. Fareyle yanlara bakılır, bırakınca öne döner. */
  private kaput(a: Arac, g: Girdi, dt: number): void {
    const b = this.bas;
    b.x = sinirla(b.x - g.bakis.x, -1.9, 1.9);
    b.y = sinirla(b.y - g.bakis.y, -0.5, 0.5);
    if (this.serbest <= 0) { const s = yumusat(4, dt); b.x -= b.x * s; b.y -= b.y * s; }
    this.kaputYeri(this.kamera.position);
    this.kamera.quaternion.copy(a.donus).multiply(this.q.setFromEuler(this.don.set(b.y - 0.045, Math.PI + b.x, 0)));
    this.yatay = a.yon + Math.PI + b.x;
    this.dikey = ayar.arac.dikey;
    this.sars(0.35, dt);
    this.gorus(ayar.arac.kaputGorusu + 10 * sinirla(Math.abs(a.ileriHiz) / 32, 0, 1), 6, dt);
  }

  /** Film gibi: kamera yol kenarında bekler, araç geçip gidince ileride yeni bir yere kurulur. */
  private sinematik(a: Arac, dt: number): void {
    const C = this.cekim, hiz = Math.abs(a.ileriHiz), k = this.kamera, O = a.veri.olcu;
    this.yatay = a.yon + Math.PI;
    this.dikey = ayar.arac.dikey;
    this.pivot.set(a.konum.x, a.konum.y + 0.55 * O.boy, a.konum.z);
    C.sure += dt;
    if (C.tur === 'yol') {
      const uz = C.yer.distanceTo(this.pivot), acik = this.acik(C.yer, a);
      C.kapali = acik ? 0 : C.kapali + dt;
      const v = a.govde.linvel(), uzaklasiyor = (this.pivot.x - C.yer.x) * v.x + (this.pivot.z - C.yer.z) * v.z > 0;
      if (C.kapali > 0.35 || uz > 46 || (uzaklasiyor && uz > 24 && C.sure > 2) || (hiz < 1.2 && C.sure > 4)) C.tur = null;
    } else if (C.tur === 'yan' && C.sure > (hiz < 1.2 ? 1e9 : 6)) C.tur = null;
    if (!C.tur) this.yeniCekim(a, hiz);
    if (C.tur === 'yan') {
      // Aracın çevresinde ağır ağır dönen, yere yakın kamera
      C.aci += dt * 0.16;
      const u = 4.6 + (O.on - O.arka) * 0.35, y = a.yon + C.aci;
      this.yon.set(Math.sin(y) * u, 0.55, Math.cos(y) * u).normalize();
      const bos = Math.max(1.2, this.fizik.kureKaydir(this.pivot, this.yon, 0.24, u, undefined, a.govde) - 0.05);
      k.position.copy(this.pivot).addScaledVector(this.yon, bos);
      C.bakis.copy(this.pivot);
    } else { k.position.copy(C.yer); C.bakis.lerp(this.pivot, yumusat(9, dt)); }
    k.up.set(0, 1, 0);
    k.lookAt(C.bakis);
    const uz = k.position.distanceTo(C.bakis), gorus = C.tur === 'yan' ? 50 : sinirla((Math.atan((O.on - O.arka) * 0.95 / uz) * 360) / Math.PI, 17, 62);
    this.sarsinti = 0;
    this.gorus(gorus, C.sure < dt * 1.5 ? 1e3 : 4, dt);
  }

  private yeniCekim(a: Arac, hiz: number): void {
    const C = this.cekim, i = this.yon.set(Math.sin(a.yon), 0, Math.cos(a.yon));
    C.sure = C.kapali = 0;
    C.aci = 0.7 + Math.random() * 0.8;
    C.tur = 'yan';
    C.bakis.copy(this.pivot);
    if (hiz < 1.2) return;
    const ix = i.x, iz = i.z;
    for (let n = 0; n < 10; n++) {
      const ileri = karistir(8, 15, Math.random()) + hiz * (1.5 - n * 0.09), yan = (Math.random() < 0.5 ? -1 : 1) * karistir(2.6, 6.5, Math.random());
      C.yer.set(a.konum.x + ix * ileri - iz * yan, a.konum.y + 7, a.konum.z + iz * ileri + ix * yan);
      const yer = this.fizik.isinGovdesiz(C.yer, ASAGI, 14, a.govde);
      // Çatıya ya da suya kurulmaz: zemin aracınkine yakın olmalı.
      if (!yer || Math.abs(C.yer.y - yer.timeOfImpact - a.konum.y) > 1.6) continue;
      C.yer.y += -yer.timeOfImpact + karistir(0.5, 2.6, Math.random() ** 1.5);
      if (this.acik(C.yer, a)) { C.tur = 'yol'; return; }
    }
  }

  /** Kameradan araca engelsiz bakılabiliyor mu? */
  private acik(yer: THREE.Vector3, a: Arac): boolean {
    this.yon.copy(yer).sub(this.pivot);
    const uz = this.yon.length();
    return this.fizik.kureKaydir(this.pivot, this.yon.divideScalar(uz), 0.18, uz, undefined, a.govde) > uz - 0.1;
  }

  private sars(oran: number, dt: number): void {
    this.sarsinti *= Math.exp(-6 * dt);
    if (this.sarsinti <= 0.01) return;
    this.zaman += dt;
    this.kamera.position.y += Math.sin(this.zaman * 61) * 0.09 * this.sarsinti * oran;
    this.kamera.rotateZ(Math.sin(this.zaman * 47) * 0.03 * this.sarsinti);
  }

  private gorus(hedef: number, hiz: number, dt: number): void {
    if (Math.abs(hedef - this.kamera.fov) < 0.02) return;
    this.kamera.fov += (hedef - this.kamera.fov) * yumusat(hiz, dt);
    this.kamera.updateProjectionMatrix();
  }
}
