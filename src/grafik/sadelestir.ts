import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

let hazir = false;
/** Sadeleştirici yüklenince çözülür. */
export const sadelestiriciHazir: Promise<void> = MeshoptSimplifier.ready.then(() => { hazir = true; });

/**
 * Geometrinin üçgenlerini azaltır; köşeler ve renkler değişmez. pay: kalacak üçgen payı,
 * hata: şeklin bozulabileceği en büyük uzaklık (boyuna oranla). Kalabalık ve uzaktan görülen modeller için.
 */
export function sadelestir(g: THREE.BufferGeometry, pay: number, hata: number, kenarSabit = false): THREE.BufferGeometry {
  if (!hazir || !g.index || g.index.count < 600) return g;
  const k = g.attributes.position, kon = k.array instanceof Float32Array && k.itemSize === 3 ? k.array : new Float32Array(k.array), idx = new Uint32Array(g.index.array);
  const [az] = MeshoptSimplifier.simplify(idx, kon, 3, Math.floor((idx.length * pay) / 3) * 3, hata, kenarSabit ? ['LockBorder'] : []);
  g.setIndex(new THREE.BufferAttribute(k.count < 65536 ? new Uint16Array(az) : az, 1));
  return g;
}
