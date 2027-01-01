import * as THREE from 'three';
import veri from '../veri/yaya.json';
import type { Grafik } from '../grafik/grafik';
import type { Varliklar } from '../grafik/varliklar';
import { modelPisir, type PismisModel } from './pisir';
import type { Yaya, Yayalar, YayaKlibi } from './yayalar';

const EN_COK = 48, GECIS = 0.22;
interface Hareket { klip: YayaKlibi; faz: number; eski: YayaKlibi; eskiFaz: number; gecis: number }
interface Kume { ag: THREE.InstancedMesh; ust: THREE.InstancedBufferAttribute; alt: THREE.InstancedBufferAttribute; sac: THREE.InstancedBufferAttribute; kare: THREE.InstancedBufferAttribute; n: number }

const KOSE = `
attribute vec4 skinIndex, skinWeight; attribute float bolum; attribute vec4 iKare;
uniform highp sampler2D kemikler;
mat4 yK;
mat4 kemikAl(int y, int k){ vec4 a = texelFetch(kemikler, ivec2(k, y), 0), b = texelFetch(kemikler, ivec2(k + 1, y), 0), c = texelFetch(kemikler, ivec2(k + 2, y), 0); return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
void yayaKur(){ yK = mat4(0.); int s0 = int(iKare.x + .5), s1 = int(iKare.y + .5);
  for (int i = 0; i < 4; i++) { float w = skinWeight[i]; if (w < .004) continue; int k = int(skinIndex[i] + .5) * 3; yK += kemikAl(s0, k) * (w * (1. - iKare.z)) + kemikAl(s1, k) * (w * iKare.z); }
  yK /= yK[3][3]; }
bool aksesuarYok(){ float sapka = mod(iKare.w, 4.); return bolum > .5 && (bolum < 1.5 ? sapka != 1. : bolum < 2.9 ? sapka != 2. : bolum < 3.5 ? mod(iKare.w, 8.) < 3.5 : iKare.w < 7.5); }
`;
const KONUM = '#include <begin_vertex>\ntransformed = aksesuarYok() ? vec3(0., -20., 0.) : (yK * vec4(position, 1.)).xyz;';

/** Bütün yayaları model ve uzaklık başına tek çizimle gösterir; hareket ekran kartında dokudan okunur. */
export class YayaGorunusu {
  readonly grup = new THREE.Group();
  private modeller: PismisModel[] = [];
  private kumeler: { yakin: Kume; uzak: Kume }[] = [];
  private hareket = new WeakMap<Yaya, Hareket>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private o = new THREE.Vector3();
  private c = new THREE.Color();
  private kesik = new THREE.Frustum();
  private kure = new THREE.Sphere(undefined, 1.15);

  constructor(private yayalar: Yayalar) {}
  get hazir(): boolean { return this.kumeler.length > 0; }

  async yukle(varlik: Varliklar, grafik: Grafik): Promise<void> {
    const l: { yakin: Kume; uzak: Kume }[] = [];
    for (const ad of ['erkek', 'kadin'] as const) {
      const p = await modelPisir(varlik, ad), mal = this.malzeme(p), derinlik = this.derinlik(p);
      this.modeller.push(p);
      l.push({ yakin: this.kume(p.yakin, mal, derinlik), uzak: this.kume(p.uzak, mal, derinlik) });
    }
    // İlk görüldüklerinde oyun takılmasın diye çizim programları önceden hazırlanır.
    for (const k of l) this.grup.add(k.yakin.ag, k.uzak.ag);
    await grafik.ekle(this.grup);
    this.kumeler = l;
  }

  private kume(g: THREE.BufferGeometry, mal: THREE.Material, derinlik: THREE.Material): Kume {
    const ek = (ad: string, boy: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(EN_COK * boy), boy).setUsage(THREE.DynamicDrawUsage); g.setAttribute(ad, a); return a; };
    const k = { ust: ek('iUst', 3), alt: ek('iAlt', 3), sac: ek('iSac', 3), kare: ek('iKare', 4), n: 0 }, ag = new THREE.InstancedMesh(g, mal, EN_COK);
    ag.customDepthMaterial = derinlik;
    ag.castShadow = ag.receiveShadow = true;
    ag.frustumCulled = false;
    ag.count = 0;
    ag.visible = false;
    ag.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return { ag, ...k };
  }

  private malzeme(p: PismisModel): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ map: p.renk, roughness: 0.86, alphaTest: 0.45, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.kemikler = { value: p.kemik };
      s.uniforms.maske = { value: p.maske };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 iUst, iAlt, iSac; varying vec3 vUst, vAlt, vSac; varying vec4 vBoya;${KOSE}`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nyayaKur(); vUst = iUst; vAlt = iAlt; vSac = iSac; vBoya = bolum < .5 ? vec4(0.) : vec4(bolum < 1.5 ? iAlt * 1.35 + .012 : bolum < 2.2 ? vec3(.65, .445, .184) : bolum < 2.9 ? vec3(.102, .023, .016) : bolum < 3.5 ? iSac : vec3(.028, .031, .034), 1.);')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(yK) * normal;')
        .replace('#include <begin_vertex>', KONUM);
      s.fragmentShader = `uniform sampler2D maske; varying vec3 vUst, vAlt, vSac; varying vec4 vBoya;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 k = texture2D(maske, vMapUv).rgb, g = diffuseColor.rgb; float y = g.r * 3.21;
          g = mix(mix(mix(g, vUst * y, k.r), vAlt * y, k.g), vSac * y, k.b);
          diffuseColor = vec4(mix(g, vBoya.rgb, vBoya.a), max(diffuseColor.a, vBoya.a)); }`);
    };
    m.customProgramCacheKey = () => 'yaya';
    return m;
  }

  private derinlik(p: PismisModel): THREE.MeshDepthMaterial {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = (s) => {
      s.uniforms.kemikler = { value: p.kemik };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${KOSE}`).replace('#include <begin_vertex>', `yayaKur();\n${KONUM}`);
    };
    m.customProgramCacheKey = () => 'yayaGolge';
    return m;
  }

  /** Klibin fazına (0–1) göre dokudaki iki komşu satır ve aradaki oran. */
  private satir(p: PismisModel, klip: YayaKlibi, faz: number): [number, number, number] {
    // Düşme bir kez oynar, sonunda yerde kalır.
    if (klip === 'dus') { const k = p.klipler.dus, u = Math.min(1, faz) * (k.adet - 1), i = Math.min(k.adet - 2, Math.floor(u)); return [k.bas + i, k.bas + i + 1, u - i]; }
    const k = p.klipler[klip], u = (((faz % 1) + 1) % 1) * k.adet, i = Math.floor(u) % k.adet;
    return [k.bas + i, k.bas + ((i + 1) % k.adet), u - Math.floor(u)];
  }

  guncelle(dt: number, kamera: THREE.PerspectiveCamera): void {
    if (!this.hazir) return;
    this.kesik.setFromProjectionMatrix(this.m.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
    for (const k of this.kumeler) k.yakin.n = k.uzak.n = 0;
    for (const y of this.yayalar.kisiler) {
      const p = this.modeller[y.model], K = p.klipler;
      let h = this.hareket.get(y);
      if (!h) this.hareket.set(y, (h = { klip: y.klip, faz: Math.random(), eski: y.klip, eskiFaz: 0, gecis: 1 }));
      if (h.klip !== y.klip) {
        // Yürüyüşten koşuya geçerken adım bozulmaz.
        const adim = (h.klip === 'yuru' || h.klip === 'kos') && (y.klip === 'yuru' || y.klip === 'kos');
        h.eski = h.klip; h.eskiFaz = h.faz; h.klip = y.klip; h.gecis = 0;
        if (!adim) h.faz = y.klip === 'bekle' || y.klip === 'otur' ? Math.random() : 0;
      }
      h.gecis = Math.min(1, h.gecis + dt / (h.klip === 'otur' || h.eski === 'otur' ? 0.55 : GECIS));
      // Nişan alırken geri çekilen, adımlarını geriye atar.
      const yurur = h.klip === 'yuru' || h.klip === 'kos' || h.klip === 'nisanYuru', geri = h.klip === 'nisanYuru' && y.vx * Math.sin(y.yon) + y.vz * Math.cos(y.yon) < -0.1 ? -1 : 1;
      const hizla = yurur ? (geri * Math.max(0.35, y.v)) / (p.hiz[h.klip === 'kos' ? 'kos' : 'yuru'] * y.boy) : 1;
      h.faz = h.klip === 'dus' ? Math.min(1, h.faz + dt / K.dus.sure) : (h.faz + (dt * hizla) / K[h.klip].sure) % 1;
      this.kure.center.set(y.x, y.y + 0.9, y.z);
      if (!this.kesik.intersectsSphere(this.kure)) continue;
      const uzak = this.v.set(y.x, y.y + 1, y.z).distanceTo(kamera.position), kume = this.kumeler[y.model][uzak < veri.uzaklik.yakinModel ? 'yakin' : 'uzak'], n = kume.n;
      // Kameranın dibindeki kişi çizilmez; yoksa ekranı kapatır.
      if (n >= EN_COK || uzak < 1.1) continue;
      kume.n++;
      let [a, b, w] = this.satir(p, h.klip, h.faz);
      if (h.gecis < 1) { const e = this.satir(p, h.eski, h.eskiFaz); b = w < 0.5 ? a : b; a = e[0]; w = h.gecis * h.gecis * (3 - 2 * h.gecis); }
      kume.kare.setXYZW(n, a, b, w, y.sapka + (y.biyik ? 4 : 0) + (y.silah && h.klip !== 'dus' ? 8 : 0));
      for (const ad of ['ust', 'alt', 'sac'] as const) { this.c.set(`#${y[ad]}`); kume[ad].setXYZ(n, this.c.r, this.c.g, this.c.b); }
      kume.ag.setMatrixAt(n, this.m.compose(this.v.set(y.x, y.y, y.z), this.q.setFromAxisAngle(DIKEY, y.yon), this.o.setScalar(y.boy)));
    }
    for (const { yakin, uzak } of this.kumeler) for (const k of [yakin, uzak]) {
      k.ag.count = k.n;
      k.ag.visible = k.n > 0;
      if (k.n) for (const a of [k.ag.instanceMatrix, k.ust, k.alt, k.sac, k.kare]) a.needsUpdate = true;
    }
  }
}
const DIKEY = new THREE.Vector3(0, 1, 0);
