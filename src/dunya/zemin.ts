import * as THREE from 'three';
import { icinde } from './geo2';
import type { Fizik } from './fizik';
import { ALANLAR, doguPark, hamZeminY, icindeKir, kalede, kiyiUzakligi, koseY, KUZEY_KOPRU, KUZEY_SAHIL, ORGU, PARK, parkta, SU_Y, yolZ } from './harita';
import { yumusakAdim } from '../cekirdek/matematik';
import { kirlet } from '../grafik/malzemeler';
import { parlak } from '../grafik/yuzeyler';
import { ARAZI_ADIMI } from './yukseklik';

const { sehir: SEHIR, guney: GUNEY, dogu: DOGU } = ALANLAR, UZAK = 1700;

/** a ile b arasında eşit aralıklı, dışarı doğru seyrekleşen örgü çizgileri. */
const aralik = (a: number, b: number, adim: number): number[] => Array.from({ length: Math.round((b - a) / adim) }, (_, i) => a + ((b - a) * i) / Math.round((b - a) / adim));
function disari(bas: number, yon: 1 | -1, son: number): number[] {
  const s: number[] = [];
  for (let v = bas, d = 14; v * yon < son; d *= 1.3) s.push((v += d * yon));
  return s;
}

/** Zeminin çizilen yüksekliği; oynanan alanın dışında gerçek arazinin seyrek örneği. */
export const manzaraY = (x: number, z: number): number => (x >= DOGU.x0 && x <= DOGU.x1 && z >= DOGU.z0 && z <= DOGU.z1 && x % ORGU === 0 && z % ORGU === 0 ? koseY(x / ORGU, z / ORGU) : hamZeminY(x, z));
const disi = (x: number, z: number, a: { x0: number; x1: number; z0: number; z1: number }): number => Math.max(a.x0 - x, x - a.x1, a.z0 - z, z - a.z1);

const SAMAN = new THREE.Color(0xf3d794).multiplyScalar(1.25), SURULMUS = new THREE.Color(0xc79a6d).multiplyScalar(1.15), NADAS = new THREE.Color(0xe2cda2).multiplyScalar(1.3), KURU_OT = new THREE.Color(0xd9c98f).multiplyScalar(1.25), KAYALIK = new THREE.Color(0xc9b79a).multiplyScalar(1.15);
/** Dicle'nin doğusu: yolun güneyinde parsel parsel tarla, kuzeyinde kuru otlu tepeler. Dönen değer yeşilliktir. */
function kirRengi(x: number, z: number, c: THREE.Color): number {
  if (z > yolZ(x) - 6) {
    const a = x * 0.985 + z * 0.17, b = z * 0.985 - x * 0.17, i = Math.floor(a / 62), j = Math.floor((b + (i % 2) * 14) / 46), t = Math.abs(i * 7 + j * 5) % 5;
    // Parsellerin arasında dar ot şeridi kalır.
    const ka = Math.abs(a / 62 - Math.round(a / 62)) * 62, u = (b + (i % 2) * 14) / 46, kb = Math.abs(u - Math.round(u)) * 46;
    if (Math.min(ka, kb) < 2.6) { c.copy(KURU_OT); return 0.45; }
    c.copy(t === 0 || t === 3 ? SAMAN : t === 1 ? SURULMUS : t === 2 ? KURU_OT : NADAS);
    return t === 2 ? 0.95 : 0;
  }
  const n = Math.sin(x * 0.043 + z * 0.021) * Math.cos(z * 0.037 - x * 0.013) + 0.4 * Math.sin(x * 0.11 + z * 0.09);
  c.copy(KURU_OT).lerp(KAYALIK, yumusakAdim(0.1, 0.9, n));
  return 0.42 * yumusakAdim(0.1, -0.7, n);
}

export interface ZeminDokulari { toprak: THREE.MeshStandardMaterial; cimen: THREE.Texture; suNormal: THREE.Texture }

/** Zemin örgüsü: toprak, çim ve nehir yatağı. Fizik zemini de burada kurulur. */
export function zeminKur(fizik: Fizik, d: ZeminDokulari): { grup: THREE.Group; su: Su; mal: THREE.MeshStandardMaterial; /** Yan yana dörder blok; evlerin arkasında kalanlar çizilmez. */ bolgeler: { kutu: THREE.Box3; nesneler: THREE.Object3D[] }[] } {
  const grup = new THREE.Group();
  const xs = [...disari(SEHIR.x0, -1, UZAK).reverse(), ...aralik(SEHIR.x0, 60, ARAZI_ADIMI), ...aralik(60, DOGU.x1, ORGU), DOGU.x1, ...disari(DOGU.x1, 1, UZAK)];
  const zs = [...disari(DOGU.z0, -1, UZAK).reverse(), ...aralik(DOGU.z0, DOGU.z1, ORGU), ...aralik(DOGU.z1, SEHIR.z1, ARAZI_ADIMI), SEHIR.z1, ...disari(SEHIR.z1, 1, UZAK)];
  const nx = xs.length, nz = zs.length, kon = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), renk = new Float32Array(nx * nz * 3), cim = new Float32Array(nx * nz), su = new Float32Array(nx * nz);
  const c = new THREE.Color(), kum = new THREE.Color(1.25, 1.1, 0.88), islak = new THREE.Color(0.55, 0.5, 0.42), ovaR = [0xe6d3a8, 0xc4c493, 0xb3bb86, 0xe9d2ae].map((x) => new THREE.Color(x).multiplyScalar(1.35));
  const ys = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) ys[j * nx + i] = manzaraY(xs[i], zs[j]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = j * nx + i, y = ys[k];
    kon.set([x, y - (x < 95 || kiyiUzakligi(x, z).d > 11 ? 0.03 : 0), z], k * 3);
    const i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1);
    const dx = (ys[j * nx + i0] - ys[j * nx + i1]) / (xs[i1] - xs[i0]), dz = (ys[j0 * nx + i] - ys[j1 * nx + i]) / (zs[j1] - zs[j0]), l = Math.hypot(dx, dz, 1);
    nor.set([dx / l, 1 / l, dz / l], k * 3);
    const kiyi = kiyiUzakligi(x, z), alanda = Math.min(disi(x, z, SEHIR), disi(x, z, GUNEY), disi(x, z, DOGU)) < 0, sag = x > 95 && !kiyi.sol, kirda = sag && icindeKir(x, z);
    // Tepelerin arasındaki çukurlar göl olmasın.
    su[k] = kiyi.d < 14 ? SU_Y - y : -9;
    let yesil = 0;
    if (kirda) yesil = kirRengi(x, z, c) * yumusakAdim(4, 12, kiyi.d);
    else if (alanda && (!sag || doguPark(x, z))) { c.set(0xf0d9b8); if (x > 88 && kiyi.d < 7) c.lerp(kum, 1 - yumusakAdim(2, 7, kiyi.d)); } else c.copy(ovaR[Math.abs(Math.floor(x / 130) * 7 + Math.floor(z / 110) * 3) % 4]);
    if (kiyi.d < 1.4) c.copy(islak);
    c.toArray(renk, k * 3);
    // Park çimi; karşı kıyıda da yeşil bir şerit
    const p = (x > 60 && parkta(x, z)) || (x > 70 && icinde(x + 3, z, PARK)) || (x > 70 && z < -490 && icinde(x + 3, z, KUZEY_SAHIL));
    cim[k] = p ? (kalede(x, z) ? 0.3 : 1) * yumusakAdim(2.5, 7, kiyi.d) : Math.max(yesil, sag ? 0.65 * yumusakAdim(2, 7, kiyi.d) * (1 - yumusakAdim(18, 38, kiyi.d)) : 0);
  }
  const uv = new Float32Array(nx * nz * 2);
  for (let k = 0; k < nx * nz; k++) { uv[k * 2] = kon[k * 3] / 4; uv[k * 2 + 1] = -kon[k * 3 + 2] / 4; }
  const oz = { position: new THREE.BufferAttribute(kon, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(renk, 3), uv: new THREE.BufferAttribute(uv, 2), cim: new THREE.BufferAttribute(cim, 1) };
  const mal = zeminMalzemesi(d), B = 16, bolgeler = new Map<number, { kutu: THREE.Box3; nesneler: THREE.Object3D[] }>();
  // Görünmeyen yerler çizilmesin diye örgü bloklara bölünür; köşeler ortaktır.
  for (let bj = 0; bj < nz - 1; bj += B) for (let bi = 0; bi < nx - 1; bi += B) {
    const idx: number[] = [], kutu = new THREE.Box3(), p = new THREE.Vector3();
    for (let j = bj; j < Math.min(bj + B, nz - 1); j++) for (let i = bi; i < Math.min(bi + B, nx - 1); i++) {
      const a = j * nx + i, k = a + nx + 1;
      for (const q of [a, a + 1, a + nx, k]) kutu.expandByPoint(p.fromArray(kon, q * 3));
      // Arazi 10 metrede bir ölçülüdür: nehrin yamacı olmayan batıda ve güneyde dört küçük kare tek kare çizilir.
      const u = xs[i], v = zs[j], kaba = v >= DOGU.z0 && v < SEHIR.z1 && u >= SEHIR.x0 && u < DOGU.x1;
      if (kaba && u < 60) { if (v % ARAZI_ADIMI) continue; const alt = zs[j + 1] - v < ARAZI_ADIMI ? a + 2 * nx : a + nx; idx.push(a, alt, alt + 1, a, alt + 1, a + 1); continue; }
      if (kaba && v > DOGU.z1) { if (u % ARAZI_ADIMI) continue; idx.push(a, a + nx, a + nx + 2, a, a + nx + 2, a + 2); continue; }
      idx.push(a, a + nx, k, a, k, a + 1);
    }
    const g = new THREE.BufferGeometry();
    for (const [ad, o] of Object.entries(oz)) g.setAttribute(ad, o);
    g.setIndex(idx);
    kutu.min.y -= 5;
    g.boundingSphere = kutu.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mal);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    grup.add(m);
    const no = Math.floor(bj / B / 2) * 1000 + Math.floor(bi / B / 2), b = bolgeler.get(no);
    if (b) { b.kutu.union(kutu); b.nesneler.push(m); } else bolgeler.set(no, { kutu, nesneler: [m] });
  }

  // Fizik: çizilen örgünün aynısı. Şehirde 10, nehrin yamacı olan doğuda 5 metrelik kareler.
  for (const o of [fizikOrgusu(ARAZI_ADIMI, SEHIR.x0, 90, SEHIR.z0, SEHIR.z1, () => true), fizikOrgusu(ARAZI_ADIMI, 90, GUNEY.x1 + 5, GUNEY.z0, GUNEY.z1, () => true), fizikOrgusu(ORGU, 90, DOGU.x1, DOGU.z0, DOGU.z1, doguda)]) fizik.orgu(o.kon, o.idx);
  // Araç köprüsünün güvertesi hep kuruludur: oyuncunun uzağındaki yarış rakipleri ve ekipler de köprüden geçer, parça geç yüklense de kimse suya düşmez.
  const K = KUZEY_KOPRU, n = Math.ceil((K.s1 - K.s0) / 4), bir = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const s0 = K.s0 + ((K.s1 - K.s0) * i) / n, s1 = K.s0 + ((K.s1 - K.s0) * (i + 1)) / n, a = K.hat.nokta(s0), b = K.hat.nokta(s1), l = Math.hypot(b.x - a.x, b.z - a.z), y0 = K.y(s0), y1 = K.y(s1);
    // Kutunun üst yüzü güvertenin eğimini izler.
    const egim = -Math.atan2(y1 - y0, l), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(egim, Math.atan2(b.x - a.x, b.z - a.z), 0, 'YXZ'));
    const asagi = new THREE.Vector3(0, -0.5, 0).applyQuaternion(q);
    fizik.kutu(new THREE.Matrix4().compose(new THREE.Vector3((a.x + b.x) / 2, (y0 + y1) / 2, (a.z + b.z) / 2).add(asagi), q, bir), [K.dis * 2, 1, Math.hypot(l, y1 - y0) + 0.04]);
  }
  const nehir = new Su(kon, su, nx, nz, d.suNormal);
  grup.add(nehir.ag);
  return { grup, su: nehir, mal, bolgeler: [...bolgeler.values()] };
}

/** Oynanan alanın dışında kalan kareler (Dicle'nin çok kuzeyi, Banehane'nin güneydoğusu) fiziğe girmez. */
const doguda = (x: number, z: number): boolean => !((z < -845 && x < 320) || (z > -140 && x > 660) || (z >= 250 && x < 400));
function fizikOrgusu(adim: number, x0: number, x1: number, z0: number, z1: number, var_: (x: number, z: number) => boolean): { kon: Float32Array; idx: Uint32Array } {
  const kon: number[] = [], idx: number[] = [], no = new Map<number, number>(), nx = Math.round((x1 - x0) / adim), nz = Math.round((z1 - z0) / adim);
  const al = (i: number, j: number) => { const k = j * (nx + 1) + i; let v = no.get(k); if (v === undefined) { no.set(k, (v = kon.length / 3)); const x = x0 + i * adim, z = z0 + j * adim; kon.push(x, koseY(x / ORGU, z / ORGU), z); } return v; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!var_(x0 + i * adim, z0 + j * adim)) continue;
    const a = al(i, j), b = al(i, j + 1), c = al(i + 1, j + 1), d = al(i + 1, j);
    idx.push(a, b, c, a, c, d);
  }
  return { kon: new Float32Array(kon), idx: new Uint32Array(idx) };
}

function zeminMalzemesi(d: ZeminDokulari): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: d.toprak.map, roughness: 1, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 });
  kirlet(m, 0, 0.35);
  const eski = m.onBeforeCompile;
  m.onBeforeCompile = (g, c) => {
    eski.call(m, g, c);
    g.uniforms.cimen = { value: d.cimen };
    g.vertexShader = g.vertexShader.replace('#include <common>', '#include <common>\nattribute float cim;\nvarying float vCim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCim = cim;');
    g.fragmentShader = g.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cimen;\nvarying float vCim;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 cr = texture2D(cimen, vMapUv * .8).rgb;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, cr * 1.25, smoothstep(.15, .6, vCim + (cr.g - .2) * .5 * step(.02, vCim)));');
  };
  m.customProgramCacheKey = () => 'zemin';
  return m;
}

/** Dicle: derinliğe göre renk ve saydamlık, akıntı yönünde kayan küçük dalgalar. */
export class Su {
  readonly ag: THREE.Mesh;
  private zaman = { value: 0 };

  constructor(kon: Float32Array, derin: Float32Array, nx: number, nz: number, normal: THREE.Texture) {
    const yeni = new Map<number, number>(), p: number[] = [], h: number[] = [], idx: number[] = [];
    const al = (k: number) => { let v = yeni.get(k); if (v === undefined) { yeni.set(k, (v = h.length)); p.push(kon[k * 3], SU_Y, kon[k * 3 + 2]); h.push(derin[k]); } return v; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, k = [a, a + nx, a + nx + 1, a + 1];
      if (kon[a * 3] < 60 || !k.some((q) => derin[q] > -0.3)) continue;
      const [A, B, C, D] = k.map(al);
      idx.push(A, B, C, A, C, D);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('derin', new THREE.Float32BufferAttribute(h, 1));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(idx);
    const m = parlak(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, transparent: true, depthWrite: false }));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { zaman: this.zaman, dalga: { value: normal } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float derin;\nvarying float vDerin;\nvarying vec2 vYer;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDerin = derin;\nvYer = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float zaman;\nuniform sampler2D dalga;\nvarying float vDerin;\nvarying vec2 vYer;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 akis = vec2(.45, 1.) * zaman;
          vec3 d1 = texture2D(dalga, (vYer - akis * .55) / 9.).xyz * 2. - 1., d2 = texture2D(dalga, (vYer.yx - akis.yx * .32) / 3.7 + .37).xyz * 2. - 1., d3 = texture2D(dalga, (vYer - akis * .8) / 47.).xyz * 2. - 1.;
          vec2 dal = d1.xy * .5 + d2.xy * .4 + d3.xy * .7;
          float dr = vDerin + (d1.x + d3.y) * .1;
          float kopuk = smoothstep(.16, .02, abs(dr - .05 - .05 * sin(zaman * .9 + vYer.y * .35))) * .45;
          diffuseColor.rgb = mix(mix(vec3(.20, .21, .13), vec3(.04, .105, .078), smoothstep(.1, 2.6, dr)), vec3(.75), kopuk);
          diffuseColor.a = max(smoothstep(-.02, 1.5, dr) * .93, kopuk);`)
        // Gök yansıması biraz kısılır; yoksa öğle güneşinde nehir süt gibi görünür.
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= .62;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat yk = 1. / (1. + length(vViewPosition) * .012);\nnormal = normalize((viewMatrix * vec4(normalize(vec3(dal.x * .22 * (.35 + yk), 1., dal.y * .22 * (.35 + yk))), 0.)).xyz);');
    };
    m.customProgramCacheKey = () => 'su';
    this.ag = new THREE.Mesh(g, m);
    this.ag.receiveShadow = true;
    this.ag.matrixAutoUpdate = false;
    this.ag.renderOrder = 1;
  }

  guncelle(dt: number): void {
    this.zaman.value = (this.zaman.value + dt) % 3600;
  }
}
