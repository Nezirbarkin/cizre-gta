import * as THREE from 'three';
import ayar from '../veri/kamera.json';
import { yumusakAdim } from './matematik';

/** İki kamera arasında geçerken sıçramayı önler: eski görüntüden yenisine yumuşakça kayar. */
export class KameraGecisi {
  private kalan = 0;
  private konum = new THREE.Vector3();
  private donus = new THREE.Quaternion();
  private gorus = 58;

  constructor(private kamera: THREE.PerspectiveCamera) {}

  basla(): void {
    this.kalan = ayar.gecisSuresi;
    this.konum.copy(this.kamera.position);
    this.donus.copy(this.kamera.quaternion);
    this.gorus = this.kamera.fov;
  }

  iptal(): void {
    this.kalan = 0;
  }

  /** Yeni kamera yerleştikten sonra her karede çağrılır. */
  uygula(dt: number): void {
    if (this.kalan <= 0) return;
    this.kalan -= dt;
    const w = yumusakAdim(0, 1, 1 - Math.max(0, this.kalan) / ayar.gecisSuresi), k = this.kamera;
    k.position.lerpVectors(this.konum, k.position, w);
    k.quaternion.slerpQuaternions(this.donus, k.quaternion, w);
    k.fov = this.gorus + (k.fov - this.gorus) * w;
    k.updateProjectionMatrix();
  }
}
