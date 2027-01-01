import * as THREE from 'three';

/** Görünüşü yansımadan gelen yüzeyler (cam, krom, su) sade görünüşe çevrilmez. */
export function parlak<T extends THREE.Material>(m: T): T {
  m.userData.parlak = true;
  return m;
}

/** Oyun sürerken değişebilen değerler; sade eş bunları hep asıl malzemeden okur. */
const CANLI = ['map', 'emissiveMap', 'emissiveIntensity', 'opacity', 'visible'] as const;
const SABIT = ['side', 'alphaTest', 'transparent', 'depthWrite', 'depthTest', 'blending', 'vertexColors', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'forceSinglePass', 'toneMapped', 'name'] as const;

/**
 * Her yüzeyin iki görünüşü vardır: pürüzü ve yansımasıyla ayrıntılı olanı ve çok daha ucuza çizilen sade eşi.
 * Eş, yalnızca çizim listesi kurulurken araya girer; oyunun geri kalanı hep asıl malzemeyi görür.
 */
export class Yuzeyler {
  private esler = new WeakMap<THREE.Material, THREE.Material>();
  private nesneler: THREE.Mesh[] = [];
  private asillar: THREE.Material[] = [];

  /** Nesnelerin yüzeyini sade eşiyle değiştirir. gizliler: görünmeyen nesneler de değişsin mi? */
  degistir(o: THREE.Object3D, gizliler = false): void {
    if (!o.visible && !gizliler) return;
    const ag = o as THREE.Mesh, m = ag.material as THREE.MeshStandardMaterial | undefined;
    if (m?.isMeshStandardMaterial && !m.userData.parlak) {
      let es = this.esler.get(m);
      if (!es) this.esler.set(m, (es = sadeEs(m)));
      this.nesneler.push(ag);
      this.asillar.push(m);
      ag.material = es;
    }
    for (const c of o.children) this.degistir(c, gizliler);
  }

  geriAl(): void {
    for (let i = 0; i < this.nesneler.length; i++) this.nesneler[i].material = this.asillar[i];
    this.nesneler.length = this.asillar.length = 0;
  }
}

function sadeEs(m: THREE.MeshStandardMaterial): THREE.Material {
  // Araç boyası sade görünüşte de parlar, yalnızca cila katı kalkar.
  const boya = (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial;
  const es = boya ? new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: m.metalness, envMapIntensity: m.envMapIntensity }) : new THREE.MeshLambertMaterial();
  for (const ad of SABIT) (es as unknown as Record<string, unknown>)[ad] = m[ad];
  const { STANDARD: _s, PHYSICAL: _p, ...ek } = (m.defines ?? {}) as Record<string, unknown>;
  es.defines = boya ? { ...es.defines, ...ek } : { ...ek, SADE: '' };
  // Renkler aynı nesnedir; asıl malzemenin rengi değişince eşininki de değişir.
  es.color = m.color;
  es.emissive = m.emissive;
  for (const ad of CANLI) Object.defineProperty(es, ad, { get: () => m[ad], enumerable: true });
  // Asıl malzeme yenilenince eşi de yenilenir; çizici eşin sürümünü ayrıca da artırabilir.
  let artik = 0;
  Object.defineProperty(es, 'version', { get: () => m.version * 4096 + artik, set: (v: number) => { artik = v - m.version * 4096; } });
  es.onBeforeCompile = (g, c) => m.onBeforeCompile(g, c);
  es.customProgramCacheKey = () => m.customProgramCacheKey();
  m.addEventListener('dispose', () => es.dispose());
  return es;
}
