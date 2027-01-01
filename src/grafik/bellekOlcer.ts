import * as THREE from 'three';
import type { Grafik } from './grafik';

const sayfa = (d: THREE.Texture): number => {
  const g = d.image as { width?: number; height?: number; data?: ArrayBufferView } | null;
  if (!g?.width || !g.height) return 0;
  const bayt = g.data?.byteLength ?? g.width * g.height * 4;
  return d.generateMipmaps && d.minFilter !== THREE.LinearFilter && d.minFilter !== THREE.NearestFilter ? bayt * 1.33 : bayt;
};

/** Ekran kartında tutulan verinin tahmini (MB). Tarayıcı gerçek sayıyı vermez; geometri, doku ve çizim hedefleri toplanır. F3 panelinde gösterilir. */
export function ekranKartiBellegi(g: Grafik): { geometri: number; doku: number; hedef: number } {
  const geometriler = new Set<THREE.BufferGeometry>(), dokular = new Set<THREE.Texture>(), tampon = new Set<ArrayBufferLike | ArrayBufferView>();
  let geometri = 0, doku = 0;
  const ekle = (a: unknown) => { const d = (a as THREE.BufferAttribute)?.array; if (d && !tampon.has(d)) { tampon.add(d); geometri += d.byteLength; } };
  g.sahne.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.geometry) return;
    if (!geometriler.has(m.geometry)) { geometriler.add(m.geometry); Object.values(m.geometry.attributes).forEach(ekle); ekle(m.geometry.index); }
    ekle(m.instanceMatrix);
    ekle(m.instanceColor);
    for (const mal of [m.material].flat()) {
      for (const v of Object.values(mal)) if ((v as THREE.Texture | null)?.isTexture) dokular.add(v as THREE.Texture);
      for (const u of Object.values((mal as THREE.ShaderMaterial).uniforms ?? {})) if ((u.value as THREE.Texture | null)?.isTexture) dokular.add(u.value as THREE.Texture);
    }
  });
  for (const d of dokular) doku += sayfa(d);
  const c = g.tuval, k = g.kalite, px = c.width * c.height;
  // Ekran tamponu (4 örnekli) ve gölge haritası; son işlem açıksa onun hedefleri de eklenir.
  const hedef = px * 4 * 2 * 4 + k.golgeBoyu ** 2 * 4 + (k.sonIslem ? px * (8 * 4 + 4 * 4 + 8 + 4 + 8) : 0);
  return { geometri: geometri / 1048576, doku: doku / 1048576, hedef: hedef / 1048576 };
}
