import * as THREE from 'three';
import { tohumlu } from '../cekirdek/matematik';
import type { GunIsigi } from './zaman';

/** Gökyüzü: renk geçişi, güneş, ay, yıldızlar ve kayan bulutlar. En son çizilir; evlerin kapattığı yerde boşa iş yapılmaz. */
export class Gokyuzu {
  readonly grup = new THREE.Group();
  readonly ufuk = new THREE.Color();
  private mal: THREE.ShaderMaterial;
  private yildizlar: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private kayma = 0;

  constructor() {
    const V = () => ({ value: new THREE.Vector3() }), C = () => ({ value: new THREE.Color() });
    this.mal = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ust: C(), ufuk: C(), parilti: C(), bulutRenk: C(), bulutGolge: C(), gunes: V(), ay: V(), bulut: { value: 0 }, puslu: { value: 0 }, gece: { value: 0 }, kayma: { value: 0 }, doku: { value: bulutDokusu() } },
      vertexShader: /* glsl */ `varying vec3 yon;
        void main(){ yon = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `varying vec3 yon;
        uniform vec3 ust, ufuk, parilti, bulutRenk, bulutGolge, gunes, ay; uniform float bulut, puslu, gece, kayma; uniform sampler2D doku;
        void main(){
          vec3 d = normalize(yon);
          float h = max(d.y, 0.), g = max(dot(d, gunes), 0.), alcak = 1. - h;
          vec3 c = mix(ust, ufuk, pow(alcak, 5.) * (1. - puslu) + puslu * pow(alcak, 1.2));
          float acik = 1. - bulut * .75, sis = 1. - puslu * .8;
          c += parilti * (pow(g, 6.) * .22 * alcak + pow(g, 48.) * .4 + pow(g, 420.) * .9) * acik;
          c += parilti * smoothstep(.99955, .99975, g) * 9. * sis * acik;
          // Ay: hafif lekeli, soluk disk
          float a = dot(d, ay);
          if (gece > .01 && a > .998) {
            vec3 sagA = normalize(cross(ay, vec3(0., 1., 0.))), ustA = cross(sagA, ay);
            vec2 m = vec2(dot(d, sagA), dot(d, ustA)) / .0215;
            float r2 = dot(m, m), leke = texture2D(doku, m * .16 + .3).r;
            c += (vec3(.95, .97, 1.) * (.75 + .5 * leke) * 2.2 * smoothstep(1., .93, r2) + vec3(.35, .42, .6) * exp(-r2 * .22) * .35) * gece * sis * (1. - bulut * .8);
          }
          if (d.y > .015) {
            vec2 u = d.xz / (d.y + .16);
            float n = texture2D(doku, u * .075 + vec2(kayma, kayma * .4)).r * .62 + texture2D(doku, u * .21 + vec2(kayma * 1.8, -kayma * .5)).r * .38;
            float esik = mix(.68, .2, bulut), k = smoothstep(esik, esik + mix(.12, .34, bulut), n) * smoothstep(.015, .2, d.y);
            vec3 b = mix(bulutRenk, bulutGolge, smoothstep(esik + .05, esik + .45, n));
            b += parilti * pow(g, 10.) * .5 * (1. - bulut);
            c = mix(c, b, k * (1. - puslu * .75) * mix(.8, .96, bulut));
          }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 200.;
        }`,
    });
    const kubbe = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), this.mal);
    kubbe.frustumCulled = false;
    kubbe.renderOrder = 90;
    this.yildizlar = yildizKur();
    this.grup.add(kubbe, this.yildizlar);
  }

  guncelle(g: GunIsigi, bulut: number, gri: number, toz: number, dt: number): void {
    const u = this.mal.uniforms;
    this.kayma = (this.kayma + dt * (0.0011 + toz * 0.004)) % 1;
    u.kayma.value = this.kayma;
    const pariltiGuc = Math.max(0, 1 - bulut * 0.5);
    // Kapalı havada gök, aynı parlaklıkta griye döner; tozda sarıya çalar.
    const ust = u.ust.value as THREE.Color, ufuk = this.ufuk, L = (c: THREE.Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15, lu = L(g.ust), lf = L(g.ufuk);
    ust.copy(g.ust).lerp(R.setRGB(lu * 1.25 + lf * 0.18, lu * 1.32 + lf * 0.19, lu * 1.42 + lf * 0.2), gri);
    ufuk.copy(g.ufuk).lerp(R.setRGB(lf * 0.72, lf * 0.75, lf * 0.78), gri);
    if (toz > 0) { ufuk.lerp(R.setRGB(lf * 1.05, lf * 0.78, lf * 0.46), toz * 0.92); ust.lerp(R.setRGB(lf * 0.8, lf * 0.62, lf * 0.4), toz * 0.85); }
    (u.ufuk.value as THREE.Color).copy(ufuk);
    (u.parilti.value as THREE.Color).copy(g.parilti).multiplyScalar(pariltiGuc);
    // Bulutların güneş alan yüzü ve gölgeli altı
    const isikli = Math.min(1.1, L(g.isik) * g.guc * 0.24), b = u.bulutRenk.value as THREE.Color;
    b.copy(g.isik).multiplyScalar(isikli).lerp(ufuk, 0.35).lerp(R.setRGB(lf * 0.95, lf * 0.98, lf), gri);
    (u.bulutGolge.value as THREE.Color).copy(ufuk).lerp(ust, 0.4).multiplyScalar(1 - 0.35 * gri);
    (u.gunes.value as THREE.Vector3).copy(g.gunes);
    (u.ay.value as THREE.Vector3).copy(g.ay);
    u.bulut.value = bulut;
    u.puslu.value = Math.min(1, toz * 0.9 + gri * 0.25);
    u.gece.value = g.yildiz;
    const y = this.yildizlar, parlak = g.yildiz * Math.max(0, 1 - bulut * 1.05) * (1 - toz);
    y.visible = parlak > 0.02;
    y.material.uniforms.guc.value = parlak;
    y.rotation.y = this.kayma * 0.4;
  }
}
const R = new THREE.Color();

/** Kenarları birbirini tamamlayan yumuşak bulut deseni. */
function bulutDokusu(): THREE.DataTexture {
  const N = 256, d = new Uint8Array(N * N * 4), f = new Float32Array(N * N), r = tohumlu(77);
  let en = 0, az = 9;
  for (let o = 0, p = 4, g = 1; o < 6; o++, p *= 2, g *= 0.52) {
    const a = Float32Array.from({ length: p * p }, () => r());
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i / N) * p, y = (j / N) * p, x0 = Math.floor(x), y0 = Math.floor(y), u = (x - x0) ** 2 * (3 - 2 * (x - x0)), v = (y - y0) ** 2 * (3 - 2 * (y - y0)), A = (m: number, n: number) => a[((n + p) % p) * p + ((m + p) % p)];
      f[j * N + i] += g * ((A(x0, y0) * (1 - u) + A(x0 + 1, y0) * u) * (1 - v) + (A(x0, y0 + 1) * (1 - u) + A(x0 + 1, y0 + 1) * u) * v);
    }
  }
  for (const x of f) { if (x > en) en = x; if (x < az) az = x; }
  for (let i = 0; i < N * N; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = (255 * (f[i] - az)) / (en - az); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function yildizKur(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const n = 1500, r = tohumlu(19), kon = new Float32Array(n * 3), par = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const y = 0.05 + r() * 0.95, a = r() * Math.PI * 2, q = Math.sqrt(1 - y * y);
    kon.set([Math.cos(a) * q, y, Math.sin(a) * q], i * 3);
    par[i] = 0.35 + 1.5 * r() ** 5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(kon, 3));
  g.setAttribute('par', new THREE.BufferAttribute(par, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { guc: { value: 0 } },
    vertexShader: 'attribute float par; varying float vPar; void main(){ vPar = par * smoothstep(.04, .25, position.y); vec4 p = projectionMatrix * mat4(mat3(viewMatrix * modelMatrix)) * vec4(position, 1.); gl_Position = p.xyww; gl_PointSize = 1.5 + par * 1.2; }',
    fragmentShader: 'uniform float guc; varying float vPar; void main(){ gl_FragColor = vec4(vec3(.85, .92, 1.) * vPar * guc * smoothstep(1., .3, length(gl_PointCoord - .5) * 2.), 1.); }',
  }));
  p.frustumCulled = false;
  p.renderOrder = -1;
  return p;
}
