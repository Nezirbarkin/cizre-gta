import * as THREE from 'three';

/** Arkasında kalıp kalmadığı ölçülen bir bölge: kutusu ve içindeki nesneler. */
export interface Ortulen {
  kutu: THREE.Box3;
  nesneler: THREE.Object3D[];
  gizli: boolean;
  /** Art arda kaç ölçümde hiç pikseli görünmedi? */
  bos: number;
  bekliyor: boolean;
  kare: number;
  sorgu: WebGLQuery | null;
}

/** Bir karede en çok bu kadar kutu ölçülür. Görünen bölge bu kadar karede bir yeniden ölçülür. */
const KUTU = 48, GORUNEN_ARALIK = 7;
/** Bölge, bu kadar ölçümde üst üste görünmezse çizilmez; tek ölçümde görünürse hemen geri gelir. */
const BOS_SINIRI = 2;

/**
 * Evlerin arkasında kalan bölgeleri çizmez. Her bölgenin kutusu, kare bitince derinliğe karşı görünmez olarak çizilir;
 * ekran kartı "hiç pikseli görünmedi" derse bölge sonraki karelerde atlanır. Kutular hıza göre şişirilir ki köşe dönünce geç kalmasın.
 */
export class Ortme {
  readonly grup = new THREE.Group();
  acik = true;
  /** F3 panelinde gösterilir. */
  atlanan = 0;
  private gl: WebGL2RenderingContext;
  private liste: Ortulen[] = [];
  private kutular: THREE.Mesh[] = [];
  private gizlenen: THREE.Object3D[] = [];
  private kare = 0;
  private bas = 0;
  private yer = new THREE.Vector3(1e6, 0, 0);
  private zaman = 0;
  private hiz = 0;
  private gorus = new THREE.Frustum();
  private mat = new THREE.Matrix4();
  private sis = new THREE.Box3();

  constructor(cizici: THREE.WebGLRenderer) {
    this.gl = cizici.getContext() as WebGL2RenderingContext;
    const gl = this.gl, geo = new THREE.BoxGeometry(1, 1, 1), mal = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false, toneMapped: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
    for (let i = 0; i < KUTU; i++) {
      const k = new THREE.Mesh(geo, mal);
      k.matrixAutoUpdate = k.matrixWorldAutoUpdate = k.frustumCulled = k.visible = false;
      k.renderOrder = 1000;
      k.onBeforeRender = () => { const o = k.userData.o as Ortulen; gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, (o.sorgu ??= gl.createQuery())!); };
      k.onAfterRender = () => { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); (k.userData.o as Ortulen).bekliyor = true; };
      this.kutular.push(k);
      this.grup.add(k);
    }
  }

  ekle(kutu: THREE.Box3, nesneler: THREE.Object3D[]): Ortulen {
    const o: Ortulen = { kutu, nesneler, gizli: false, bos: 0, bekliyor: false, kare: 0, sorgu: null };
    this.liste.push(o);
    return o;
  }

  sil(o: Ortulen): void {
    this.liste.splice(this.liste.indexOf(o), 1);
    if (o.sorgu) this.gl.deleteQuery(o.sorgu);
  }

  /** Çizim listesi kurulmadan hemen önce: geçmiş ölçümleri okur, örtülenleri gizler, yenilerini ölçmeye koyar. */
  gizle(kamera: THREE.PerspectiveCamera): void {
    for (const k of this.kutular) k.visible = false;
    this.atlanan = 0;
    if (!this.acik) return;
    const gl = this.gl, simdi = performance.now(), dt = Math.min(0.25, Math.max(0.004, (simdi - this.zaman) / 1000)), yol = kamera.position.distanceTo(this.yer), atladi = yol > 6;
    this.zaman = simdi;
    this.yer.copy(kamera.position);
    this.hiz = atladi ? 0 : Math.max(yol / dt, this.hiz * 0.9);
    const pay = 0.8 + Math.min(5, this.hiz * 0.16);
    this.gorus.setFromProjectionMatrix(this.mat.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
    this.kare++;
    const n = this.liste.length;
    let bosKutu = 0, son = this.bas;
    for (let j = 0; j < n; j++) {
      const i = (this.bas + j) % n, o = this.liste[i];
      if (o.bekliyor && gl.getQueryParameter(o.sorgu!, gl.QUERY_RESULT_AVAILABLE)) {
        o.bekliyor = false;
        o.bos = gl.getQueryParameter(o.sorgu!, gl.QUERY_RESULT) ? 0 : o.bos + 1;
        o.gizli = o.bos >= BOS_SINIRI;
      }
      if (atladi) { o.gizli = false; o.bos = 0; }
      if (!o.nesneler.length) continue;
      // Görüşten çıkan bölge, geri döndüğünde önce çizilir, sonra ölçülür.
      if (!this.gorus.intersectsBox(o.kutu) || this.sis.copy(o.kutu).expandByScalar(pay + 0.3).containsPoint(kamera.position)) { o.gizli = false; o.bos = 0; continue; }
      if (o.gizli) for (const a of o.nesneler) if (a.visible) { a.visible = false; this.gizlenen.push(a); this.atlanan++; }
      if (o.bekliyor || bosKutu >= KUTU || (!o.bos && this.kare - o.kare < GORUNEN_ARALIK)) continue;
      const k = this.kutular[bosKutu++], a = o.kutu.min, b = o.kutu.max;
      k.userData.o = o;
      k.matrixWorld.makeScale(b.x - a.x + pay * 2, b.y - a.y + 0.6, b.z - a.z + pay * 2).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      k.visible = true;
      o.kare = this.kare;
      son = i + 1;
    }
    this.bas = n ? son % n : 0;
  }

  /** Çizim listesi kurulduktan hemen sonra: gizlenenler geri gelir; gölgeleri düşmeye devam eder. */
  geriAl(): void {
    for (const a of this.gizlenen) a.visible = true;
    this.gizlenen.length = 0;
  }
}
