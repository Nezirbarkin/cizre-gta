import * as THREE from 'three';
import ayar from '../veri/kamera.json';
import type { Fizik } from '../dunya/fizik';
import type { Girdi } from '../girdi/girdi';
import type { Oyuncu } from './oyuncu';
import { sinirla, yumusat } from '../cekirdek/matematik';

/** Dokunmatikte tek parmakla yürürken kameranın gidilen yana dönüş hızı (radyan/sn). Geri yürürken dönmez. */
export const izlemeHizi = (x: number, y: number): number => (y < -0.35 || Math.abs(x) < 0.12 ? 0 : x * Math.abs(x) * 1.5);

/** Omuz üstü kamera. Baştan omza, omuzdan geriye küre kaydırarak duvarın içine girmesini önler. */
export class OmuzKamerasi {
  yatay = 0;
  dikey = -0.12;
  mesafeNo = 1;
  /** Kamera karakterin içine girecek kadar yakınsa gövde gizlenir. */
  cokYakin = false;
  private uzaklik = 3;
  private goz: number = ayar.goz;
  private yumusakY = 0;
  private ilk = true;
  /** Ayarlardan kapatılabilir; yalnız dokunmatikte işler. */
  izlesin = true;
  /** Nişan: gorus verilirse kamera omza yaklaşıp daralır; durbun: karakterin gözünden bakar. null: nişan yok. */
  nisan: { gorus: number; durbun: boolean } | null = null;
  private nisanO = 0;
  /** Geri tepmenin kamerada henüz uygulanmamış payı (radyan). */
  private tepme = 0;
  /** Elinde silah varken kamera kendiliğinden dönmez. */
  silahli = false;
  /** Oyuncu kamerayı eliyle çevirdikten sonra bu kadar süre kendiliğinden dönmez. */
  private elleZ = 0;
  private pivot = new THREE.Vector3();
  private yon = new THREE.Vector3();
  private sag = new THREE.Vector3();
  private don = new THREE.Euler(0, 0, 0, 'YXZ');

  /** Suyun üstünde kameranın inebileceği en alçak yer; karada -Infinity. */
  constructor(private kamera: THREE.PerspectiveCamera, private fizik: Fizik, private enAlcak: (x: number, z: number) => number = () => -Infinity) {}

  sifirla(yon: number): void {
    this.yatay = yon + Math.PI;
    this.dikey = -0.12;
    this.ilk = true;
  }

  mesafeDegistir(): void {
    this.mesafeNo = (this.mesafeNo + 1) % ayar.mesafeler.length;
  }

  tep(radyan: number): void { this.tepme += radyan; this.yatay += (Math.random() - 0.5) * radyan * 0.7; }

  guncelle(o: Oyuncu, g: Girdi, dt: number): void {
    // Yakınlaşmış görüntüde aynı parmak hareketi daha az döndürür.
    const N = this.nisan, ince = this.kamera.fov / ayar.gorus;
    this.nisanO += ((N ? 1 : 0) - this.nisanO) * yumusat(13, dt);
    const it = this.tepme * yumusat(22, dt);
    this.tepme -= it;
    this.yatay = (this.yatay - g.bakis.x * (N ? ince : 1)) % (Math.PI * 2);
    this.dikey = sinirla(this.dikey - g.bakis.y * (N ? ince : 1) + it, ayar.enAsagi, ayar.enYukari);
    this.elleZ = g.bakis.x || g.bakis.y ? 0.8 : Math.max(0, this.elleZ - dt);
    if (this.izlesin && !this.silahli && g.tur === 'dokunma' && !this.elleZ) this.yatay = (this.yatay - izlemeHizi(g.hareket.x, g.hareket.y) * dt) % (Math.PI * 2);

    this.goz += ((o.egik ? ayar.egikGoz : ayar.goz) - this.goz) * yumusat(9, dt);
    // Basamak ve merdivende kamera sarsılmasın diye yükseklik yumuşatılır.
    if (this.ilk || Math.abs(this.yumusakY - o.konum.y) > 1.6) { this.yumusakY = o.konum.y; }
    this.yumusakY += (o.konum.y - this.yumusakY) * yumusat(16, dt);

    this.kamera.quaternion.setFromEuler(this.don.set(this.dikey, this.yatay, 0));
    this.sag.set(1, 0, 0).applyQuaternion(this.kamera.quaternion);
    this.yon.set(0, 0, 1).applyQuaternion(this.kamera.quaternion);

    const r = ayar.carpismaYaricapi;
    this.pivot.set(o.konum.x, this.yumusakY + this.goz, o.konum.z);
    const A = ayar.nisan, omuz = this.fizik.kureKaydir(this.pivot, this.sag, r, N?.durbun ? 0.06 : ayar.omuz + (A.omuz - ayar.omuz) * this.nisanO, o.carpisan);
    this.pivot.addScaledVector(this.sag, Math.max(0, omuz - 0.01));
    const uzak = ayar.mesafeler[this.mesafeNo], istenen = N?.durbun ? 0.14 : uzak + (Math.min(uzak, A.mesafe) - uzak) * this.nisanO;
    const bos = Math.max(0.12, this.fizik.kureKaydir(this.pivot, this.yon, r, istenen, o.carpisan) - 0.02);
    // Engelde hemen yaklaş, engel kalkınca yavaşça uzaklaş.
    if (this.ilk || bos < this.uzaklik) this.uzaklik = bos;
    else this.uzaklik += (bos - this.uzaklik) * yumusat(4.5, dt);
    this.ilk = false;
    this.kamera.position.copy(this.pivot).addScaledVector(this.yon, this.uzaklik);
    this.kamera.position.y = Math.max(this.kamera.position.y, this.enAlcak(this.kamera.position.x, this.kamera.position.z));
    this.cokYakin = this.uzaklik < 0.55;

    const hiz = Math.hypot(o.hiz.x, o.hiz.z);
    const gorus = N ? N.gorus : ayar.gorus + (ayar.kosmaGorusu - ayar.gorus) * sinirla((hiz - 2) / 3, 0, 1);
    if (Math.abs(gorus - this.kamera.fov) > 0.02) {
      this.kamera.fov += (gorus - this.kamera.fov) * yumusat(N ? 14 : this.nisanO > 0.05 ? 10 : 5, dt);
      this.kamera.updateProjectionMatrix();
    }
  }
}
