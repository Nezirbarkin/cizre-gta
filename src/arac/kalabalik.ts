import * as THREE from 'three';
import { parlak } from '../grafik/yuzeyler';
import { ARACLAR, type AracAdi, type Arac } from './arac';
import { aracNoktalari, type AracNoktalari } from './aracUret';
import type { TopluModeller } from './topluVeri';

const EN_COK = 40, YAKIN_CIZIM = 38, FAR_BOY = 15, FAR_EN = 7.5, HALE = EN_COK * 5;

/** Bir aracın bu karedeki görünüşü. */
export interface AracGorunusu {
  renk: THREE.ColorRepresentation;
  /** Alınan yol (m): teker açısı bundan ve yarıçaptan bulunur. */
  yol: number;
  direksiyon: number;
  fren: boolean;
  geri?: boolean;
  /** Tepe lambası yanıp sönüyor mu? */
  tepe?: boolean;
  /** Tekerlerin durduğu yükseklikten kayması (süspansiyon). */
  sus?: readonly number[];
}

const TEPE = /* glsl */ `
#include <beginnormal_vertex>
  int tk = int(tur.y + .5);
  vec3 tkM = vec3(0.); mat3 tkD = mat3(1.); float tkY = 0.;
  if (tk > 0) {
    vec4 c = tekYer[tk > 4 ? 0 : tk - 1];
    float a = tk > 4 ? 0. : aDurum.x / c.w, b = tk < 3 || tk > 4 ? aDurum.y : 0.;
    tkM = c.xyz;
    tkD = mat3(cos(b), 0., -sin(b), 0., 1., 0., sin(b), 0., cos(b)) * mat3(1., 0., 0., 0., cos(a), sin(a), 0., -sin(a), cos(a));
    tkY = tk == 1 ? aSus.x : tk == 2 ? aSus.y : tk == 3 ? aSus.z : tk == 4 ? aSus.w : 0.;
    objectNormal = tkD * objectNormal;
  }
  vTur = tur.x; vDurum = aDurum.zw;
`;
const PARLAMA = /* glsl */ `
#include <emissivemap_fragment>
  if (vTur > 3.5) {
    if (vTur < 4.5) totalEmissiveRadiance += vec3(1., .87, .62) * gece * 3.;
    else if (vTur < 5.5) totalEmissiveRadiance += vec3(1., .03, .015) * max(mod(vDurum.x, 2.) * 2., gece * .45);
    else if (vTur < 6.5) totalEmissiveRadiance += vec3(1., .95, .85) * step(1.5, vDurum.x);
    else totalEmissiveRadiance += vColor.rgb * vDurum.y * step(0., sin(tepeZ * 17.) * (vColor.r > vColor.b ? 1. : -1.)) * 5.;
  }
`;

interface Tur { yakin: THREE.InstancedMesh; uzak: THREE.InstancedMesh; N: AracNoktalari; ny: number; nu: number }

/**
 * Oyuncunun kendi aracı dışındaki bütün araçları çizer: trafik, yarış rakipleri, güvenlik ve park etmiş araçlar.
 * Her tür tek geometri ve tek malzemedir; camı, kromu, lambaları gölgelendirici ayırır. Görünmeyen araç çizilmez, uzaktaki sadeleşir.
 */
export class AracKalabaligi {
  readonly grup = new THREE.Group();
  private turler = {} as Record<AracAdi, Tur>;
  private isik!: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private hale: THREE.Points;
  private haleKon = new THREE.BufferAttribute(new Float32Array(HALE * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private haleRenk = new THREE.BufferAttribute(new Float32Array(HALE * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private gece = { value: 0 };
  private tepeZ = { value: 0 };
  private h = 0;
  private ni = 0;
  private kam = new THREE.Vector3();
  private kesik = new THREE.Frustum();
  private kure = new THREE.Sphere(undefined, 3.2);
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private bir = new THREE.Vector3(1, 1, 1);
  private c = new THREE.Color();

  constructor(modeller: TopluModeller, haleMal: THREE.ShaderMaterial) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.haleKon);
    g.setAttribute('renk', this.haleRenk);
    g.setDrawRange(0, 0);
    this.hale = new THREE.Points(g, haleMal);
    this.hale.frustumCulled = false;
    this.hale.renderOrder = 5;
    this.grup.add(this.hale);
    const aga = (geo: THREE.BufferGeometry, mal: THREE.Material, golge: boolean) => {
      const im = new THREE.InstancedMesh(geo, mal, EN_COK);
      im.castShadow = im.receiveShadow = golge;
      im.frustumCulled = false;
      im.count = 0;
      im.visible = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.grup.add(im);
      return im;
    };
    for (const ad of Object.keys(ARACLAR) as AracAdi[]) {
      const T = ARACLAR[ad].teker, moto = T.yan < 0.3, ra = T.yaricapArka ?? T.yaricap, xa = T.yanArka ?? T.yan;
      const mal = this.malzeme([1, -1, 1, -1].map((s, i) => { const on = i < 2, r = on ? T.yaricap : ra; return new THREE.Vector4(moto ? 0 : s * (on ? T.yan : xa), r, on ? T.on : T.arka, r); }));
      const kur = (geo: THREE.BufferGeometry) => {
        geo.setAttribute('aBoya', new THREE.InstancedBufferAttribute(new Float32Array(EN_COK * 3), 3).setUsage(THREE.DynamicDrawUsage));
        for (const a of ['aDurum', 'aSus']) geo.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(EN_COK * 4), 4).setUsage(THREE.DynamicDrawUsage));
        return aga(geo, mal, true);
      };
      this.turler[ad] = { yakin: kur(modeller[ad].yakin), uzak: kur(modeller[ad].uzak), N: aracNoktalari(ad), ny: 0, nu: 0 };
    }
    // Farların yola düşen ışığı: yere serilen, eklenerek parlayan leke.
    this.isik = aga(new THREE.PlaneGeometry(FAR_EN, FAR_BOY).rotateX(-Math.PI / 2).translate(0, 0.035, FAR_BOY / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { gece: haleMal.uniforms.gece, sis: haleMal.uniforms.sis },
      vertexShader: 'varying vec2 vUv; varying float vU; void main(){ vUv = uv; vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.); vU = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec2 vUv; varying float vU; uniform float gece, sis;
        void main(){ float ileri = 1. - vUv.y, yan = abs(vUv.x - .5) * 2.; float en = mix(.28, .95, sqrt(ileri)); float k = smoothstep(en, en * .25, yan) * pow(1. - ileri, 1.5) * smoothstep(0., .07, ileri);
          gl_FragColor = vec4(vec3(.42, .37, .27) * k * gece * exp(-vU * sis * 1.5), 1.); }`,
    }), false) as unknown as typeof this.isik;
    this.isik.renderOrder = 4;
  }

  private malzeme(tekYer: THREE.Vector4[]): THREE.Material {
    const m = parlak(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tekYer: { value: tekYer }, gece: this.gece, tepeZ: this.tepeZ });
      s.vertexShader = `attribute vec2 tur; attribute vec3 aBoya; attribute vec4 aDurum, aSus; uniform vec4 tekYer[4]; varying float vTur; varying vec2 vDurum;\n${s.vertexShader}`
        .replace('#include <color_vertex>', '#include <color_vertex>\n  if (tur.x < .5) vColor.rgb *= aBoya;')
        .replace('#include <beginnormal_vertex>', TEPE)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (tk > 0) transformed = tkD * (transformed - tkM) + tkM + vec3(0., tkY, 0.);');
      s.fragmentShader = `varying float vTur; varying vec2 vDurum; uniform float gece, tepeZ;\nconst float PURUZ[8] = float[8](.38, .82, .26, .06, .08, .3, .22, .25);\nconst float METAL[8] = float[8](0., 0., .85, .3, .35, 0., 0., 0.);\n${s.fragmentShader}`
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = PURUZ[int(vTur + .5)];')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = METAL[int(vTur + .5)];')
        .replace('#include <emissivemap_fragment>', PARLAMA);
    };
    return m;
  }

  /** Kareye başlar: geçen karenin araçları silinir. */
  basla(gece: number, dt: number, kamera: THREE.PerspectiveCamera): void {
    this.gece.value = gece;
    this.tepeZ.value = (this.tepeZ.value + dt) % 1000;
    this.h = this.ni = 0;
    this.kam.copy(kamera.position);
    this.kesik.setFromProjectionMatrix(this.m.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
    for (const t of Object.values(this.turler)) t.ny = t.nu = 0;
  }

  /** Bir araç ekler; görünmüyorsa hiçbir şey yapmaz. */
  koy(ad: AracAdi, yer: THREE.Vector3, donus: THREE.Quaternion, g: AracGorunusu): void {
    this.kure.center.set(yer.x, yer.y + 0.8, yer.z);
    if (!this.kesik.intersectsSphere(this.kure)) return;
    const t = this.turler[ad], d = this.kam.distanceTo(yer), uzak = d > YAKIN_CIZIM, im = uzak ? t.uzak : t.yakin, i = uzak ? t.nu : t.ny;
    if (i >= EN_COK) return;
    if (uzak) t.nu++; else t.ny++;
    im.setMatrixAt(i, this.m.compose(yer, donus, this.bir));
    const A = im.geometry.attributes;
    this.c.set(g.renk);
    A.aBoya.setXYZ(i, this.c.r, this.c.g, this.c.b);
    A.aDurum.setXYZW(i, g.yol, g.direksiyon, (g.fren ? 1 : 0) + (g.geri ? 2 : 0), g.tepe ? 1 : 0);
    if (g.sus) A.aSus.setXYZW(i, g.sus[0], g.sus[1], g.sus[2], g.sus[3]); else A.aSus.setXYZW(i, 0, 0, 0, 0);
    const N = t.N, H = (x: number, y: number, z: number, r: number, ye: number, b: number, guc: number) => {
      if (this.h >= HALE) return;
      this.v.set(x, y, z).applyMatrix4(this.m);
      this.haleKon.setXYZ(this.h, this.v.x, this.v.y, this.v.z);
      this.haleRenk.setXYZW(this.h++, r, ye, b, guc);
    };
    if (g.tepe) { const s = Math.sin(this.tepeZ.value * 17) > 0 ? 1 : -1; if (s > 0) H(0.33, 1.93, -0.17, 1, 0.55, 0.12, 1.1); else H(-0.33, 1.93, -0.17, 0.12, 0.85, 0.8, 1.1); }
    if (this.gece.value < 0.02) return;
    const e = this.m.elements, on = (this.kam.x - yer.x) * e[8] + (this.kam.z - yer.z) * e[10] > 0, n = on ? N.far : N.stop;
    for (const x of n[0] ? [n[0], -n[0]] : [0]) if (on) H(x, n[1], n[2], 1, 0.9, 0.68, 1.5); else H(x, n[1], n[2], g.fren ? 1 : 0.4, 0.05, 0.03, g.fren ? 0.9 : 0.6);
    if (this.ni < EN_COK) { this.v.set(0, 0, N.far[2]).applyMatrix4(this.m); this.isik.setMatrixAt(this.ni++, this.m.setPosition(this.v)); }
  }

  /** Fizikle sürülen bir aracı (rakip, güvenlik) ekler. */
  aracKoy(a: Arac, renk: THREE.ColorRepresentation, tepe = false): void {
    const T = a.tekerler;
    this.koy(a.ad, a.konum, a.donus, { renk, yol: T[2].donme * T[2].yaricap, direksiyon: a.direksiyon, fren: a.frenliyor, geri: a.vites < 0, tepe, sus: T.map((t) => t.yer.y - t.uzunluk - t.yaricap) });
  }

  bitir(): void {
    const say = (im: THREE.InstancedMesh, n: number) => {
      im.count = n;
      im.visible = n > 0;
      if (!n) return;
      im.instanceMatrix.needsUpdate = true;
      for (const a of ['aBoya', 'aDurum', 'aSus']) { const x = im.geometry.attributes[a]; if (x) x.needsUpdate = true; }
    };
    for (const t of Object.values(this.turler)) { say(t.yakin, t.ny); say(t.uzak, t.nu); }
    say(this.isik, this.ni);
    this.hale.visible = this.h > 0;
    this.hale.geometry.setDrawRange(0, this.h);
    if (this.h) this.haleKon.needsUpdate = this.haleRenk.needsUpdate = true;
  }
}
