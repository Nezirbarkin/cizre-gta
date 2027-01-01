import * as THREE from 'three';
import { tohumlu } from '../cekirdek/matematik';
import type { Fizik } from '../dunya/fizik';

/** Yağmur, yerde sıçrayan damlalar ve rüzgârla savrulan toz. Yalnızca kameranın çevresinde vardır. */
const KUTU = [20, 12, 20] as const, DAMLA = 2600, SICRAMA = 40, ASAGI = new THREE.Vector3(0, -1, 0), YUKARI = new THREE.Vector3(0, 1, 0);

export class Yagis {
  readonly grup = new THREE.Group();
  private yagmur: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private toz: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sicrama: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private zaman = 0;
  private bakis = 0;
  private ortu = 0;
  private ortuHedef = 0;
  private omur = new Float32Array(SICRAMA);
  private r = tohumlu(5);
  private p = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private oran = 1;

  constructor(private fizik: Fizik) {
    const ortak = () => ({ zaman: { value: 0 }, guc: { value: 0 }, renk: { value: new THREE.Color() }, ortu: { value: 0 }, olcek: { value: 500 } });
    const sar = `const vec3 K = vec3(${KUTU.map((k) => k.toFixed(1)).join(', ')});
      vec3 sar(vec3 t, vec3 hiz, float z){ return cameraPosition + mod(t * K + hiz * z - cameraPosition + K * .5, K) - K * .5; }`;
    const n = DAMLA, tohum = new Float32Array(n * 6), uc = new Float32Array(n * 2), g = new THREE.BufferGeometry(), r = tohumlu(3);
    for (let i = 0; i < n; i++) { const t = [r(), r(), r()]; tohum.set([...t, ...t], i * 6); uc[i * 2 + 1] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(tohum, 3));
    g.setAttribute('uc', new THREE.BufferAttribute(uc, 1));
    this.yagmur = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: ortak(),
      vertexShader: `attribute float uc; uniform float zaman, ortu; varying float vA; ${sar}
        void main(){ vec3 h = vec3(1.4, -11.5 - fract(position.x * 71.) * 2.5, .7); vec3 p = sar(position, h, zaman); float u = length(p.xz - cameraPosition.xz);
          vA = smoothstep(10., 6., u) * smoothstep(.6, 2., u) * (1. - ortu * smoothstep(11., 5., u)) * (.35 + .65 * uc);
          gl_Position = projectionMatrix * viewMatrix * vec4(p - h * uc * .055, 1.); }`,
      fragmentShader: 'uniform vec3 renk; uniform float guc; varying float vA; void main(){ gl_FragColor = vec4(renk, vA * guc * .45);\n#include <colorspace_fragment>\n}',
    }));
    const tn = 260, tk = new Float32Array(tn * 3), tg = new THREE.BufferGeometry();
    for (let i = 0; i < tk.length; i++) tk[i] = r();
    tg.setAttribute('position', new THREE.BufferAttribute(tk, 3));
    this.toz = new THREE.Points(tg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: ortak(),
      vertexShader: `uniform float zaman, olcek; varying float vA; ${sar}
        void main(){ float t = fract(position.x * 53.); vec3 p = sar(position, vec3(4.2 + 2.5 * t, -.12, 1.6), zaman); p.y += sin(zaman * 1.7 + position.z * 40.) * .25;
          vec4 q = viewMatrix * vec4(p, 1.); float u = -q.z, b = t > .9 ? .85 : .022; vA = (t > .9 ? .05 : .55) * smoothstep(.5, 2.2, u) * smoothstep(10., 7., u);
          gl_Position = projectionMatrix * q; gl_PointSize = min(max(b * olcek / u, 1.3), 170.); }`,
      fragmentShader: 'uniform vec3 renk; uniform float guc; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(renk, vA * guc * smoothstep(1., .2, r));\n#include <colorspace_fragment>\n}',
    }));
    const yer = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), im = new THREE.InstancedBufferGeometry();
    im.index = yer.index;
    im.setAttribute('position', yer.attributes.position);
    im.setAttribute('omur', new THREE.InstancedBufferAttribute(this.omur, 1));
    this.sicrama = new THREE.InstancedMesh(im, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: ortak(),
      vertexShader: 'attribute float omur; varying vec2 vU; varying float vO; void main(){ vU = position.xz * 2.; vO = omur; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position * (.05 + .17 * (1. - omur)), 1.); }',
      fragmentShader: 'uniform vec3 renk; uniform float guc; varying vec2 vU; varying float vO; void main(){ float r = length(vU); gl_FragColor = vec4(renk, smoothstep(.45, .8, r) * smoothstep(1., .85, r) * vO * guc * .8);\n#include <colorspace_fragment>\n}',
    }), SICRAMA);
    for (const o of [this.yagmur, this.toz, this.sicrama]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 6; this.grup.add(o); }
  }

  /** Düşük kalitede daha az damla çizilir. */
  oranAyarla(o: number): void {
    this.oran = o;
    this.yagmur.geometry.setDrawRange(0, Math.round(DAMLA * o) * 2);
    this.toz.geometry.setDrawRange(0, Math.round(260 * o));
  }

  guncelle(dt: number, yagmur: number, toz: number, renk: THREE.Color, kamera: THREE.PerspectiveCamera, boy: number): void {
    this.zaman += dt;
    const olcek = boy / Math.tan((kamera.fov * Math.PI) / 360) / 2;
    for (const [o, g] of [[this.yagmur, yagmur], [this.toz, toz], [this.sicrama, yagmur]] as const) {
      o.visible = g > 0.02;
      const u = o.material.uniforms;
      u.zaman.value = this.zaman % 2600;
      u.guc.value = g;
      u.ortu.value = this.ortu;
      u.olcek.value = olcek;
      (u.renk.value as THREE.Color).copy(renk);
    }
    if (yagmur <= 0.02) return;
    // Çatı altındayken yakındaki damlalar görünmez.
    if ((this.bakis -= dt) <= 0) { this.bakis = 0.2; this.ortuHedef = this.fizik.isin(this.p.copy(kamera.position), YUKARI, 14) ? 1 : 0; }
    this.ortu += (this.ortuHedef - this.ortu) * Math.min(1, dt * 5);
    const n = Math.round(SICRAMA * this.oran), s = this.sicrama;
    s.count = n;
    const yon = kamera.getWorldDirection(Y2), bas = Math.atan2(yon.x, yon.z);
    for (let i = 0; i < n; i++) {
      this.omur[i] -= dt * 4.5;
      if (this.omur[i] > 0) continue;
      const a = bas + (this.r() - 0.5) * 1.7, u = 1.2 + this.r() * 8;
      this.p.set(kamera.position.x + Math.sin(a) * u, kamera.position.y + 12, kamera.position.z + Math.cos(a) * u);
      const v = this.fizik.isin(this.p, ASAGI, 24);
      this.omur[i] = v ? 0.55 + this.r() * 0.45 : 0.2;
      this.m.makeTranslation(this.p.x, v ? this.p.y - v.timeOfImpact + 0.02 : -99, this.p.z);
      s.setMatrixAt(i, this.m);
    }
    s.instanceMatrix.needsUpdate = true;
    s.geometry.attributes.omur.needsUpdate = true;
  }
}
const Y2 = new THREE.Vector3();
