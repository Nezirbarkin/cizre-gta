import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export const ADIM = 1 / 60;
/** Trafik araçlarının çarpışma grubu; kamera onları engel saymaz, yanından araç geçince sıçramaz. */
export const TRAFIK_GRUBU = (0x0002 << 16) | 0xffff;
const TRAFIKSIZ = ((0xffff << 16) | 0xfffd) >>> 0;

/** Rapier fizik dünyası ve oyunun sık kullandığı sorgular. */
export class Fizik {
  readonly dunya: RAPIER.World;
  private p = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private o = new THREE.Vector3();

  private constructor() {
    this.dunya = new RAPIER.World({ x: 0, y: -19, z: 0 });
    this.dunya.timestep = ADIM;
  }

  static async kur(): Promise<Fizik> {
    await RAPIER.init();
    return new Fizik();
  }

  /** Dünya matrisiyle verilen sabit kutu engeli. */
  kutu(m: THREE.Matrix4, boy: readonly [number, number, number]): RAPIER.Collider {
    m.decompose(this.p, this.q, this.o);
    return this.dunya.createCollider(
      RAPIER.ColliderDesc.cuboid(boy[0] / 2, boy[1] / 2, boy[2] / 2).setTranslation(this.p.x, this.p.y, this.p.z).setRotation(this.q),
    );
  }

  /** Üçgen örgüsünden sabit zemin. İç kenarlar düzeltilir ki tekerlek ve ayak takılmasın. */
  orgu(kon: Float32Array, idx: Uint32Array): RAPIER.Collider {
    return this.dunya.createCollider(RAPIER.ColliderDesc.trimesh(kon, idx, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
  }

  /** Haritanın hazır kutu engelleri: konum (3), dönüş (4), yarı boy (3). */
  kutular(d: Float32Array): RAPIER.Collider[] {
    const l: RAPIER.Collider[] = [];
    for (let i = 0; i < d.length; i += 10) l.push(this.dunya.createCollider(RAPIER.ColliderDesc.cuboid(d[i + 7], d[i + 8], d[i + 9]).setTranslation(d[i], d[i + 1], d[i + 2]).setRotation({ x: d[i + 3], y: d[i + 4], z: d[i + 5], w: d[i + 6] })));
    return l;
  }

  sil(l: readonly RAPIER.Collider[]): void {
    for (const c of l) this.dunya.removeCollider(c, false);
  }

  adimla(): void {
    this.dunya.step();
  }

  isin(bas: THREE.Vector3, yon: THREE.Vector3, enCok: number, haric?: RAPIER.Collider) {
    return this.dunya.castRayAndGetNormal(new RAPIER.Ray(bas, yon), enCok, true, undefined, undefined, haric);
  }

  /** Bir gövdeyi (bütün parçalarıyla) yok sayan ışın; araç kendi kendini görmesin diye. */
  isinGovdesiz(bas: THREE.Vector3, yon: THREE.Vector3, enCok: number, haric: RAPIER.RigidBody, haricParca?: RAPIER.Collider) {
    return this.dunya.castRayAndGetNormal(new RAPIER.Ray(bas, yon), enCok, true, undefined, undefined, haricParca, haric);
  }

  /** Küreyi doğrultu boyunca kaydırır, engele kadar gidebildiği uzaklığı döndürür. */
  kureKaydir(bas: THREE.Vector3, yon: THREE.Vector3, yaricap: number, enCok: number, haric?: RAPIER.Collider, haricGovde?: RAPIER.RigidBody): number {
    const v = this.dunya.castShape(bas, { x: 0, y: 0, z: 0, w: 1 }, yon, new RAPIER.Ball(yaricap), 0, enCok, true, undefined, TRAFIKSIZ, haric, haricGovde);
    return v ? v.time_of_impact : enCok;
  }

  /** Verilen noktaya (ayak hizası) kapsül sığıyor mu? */
  sigar(ayak: THREE.Vector3, boy: number, yaricap: number, haric?: RAPIER.Collider): boolean {
    const sekil = new RAPIER.Capsule(Math.max(0.01, boy / 2 - yaricap), yaricap * 0.95);
    return !this.dunya.intersectionWithShape({ x: ayak.x, y: ayak.y + boy / 2 + 0.03, z: ayak.z }, { x: 0, y: 0, z: 0, w: 1 }, sekil, undefined, undefined, haric);
  }
}
