import * as THREE from 'three';

/** Sabit sayıda yumuşak yuvarlaktan oluşan bulut: lastik tozu ve motor dumanı. En eskisinin yerine yenisi gelir. */
export class Parcaciklar {
  readonly nokta: THREE.Points;
  private kon: Float32Array;
  /** Boy ve saydamlık */
  private bilgi: Float32Array;
  private hiz: Float32Array;
  private omur: Float32Array;
  private sira = 0;
  private olcek = { value: 600 };

  constructor(private adet: number, renk: number, private a: { buyume: number; enCok: number; sonum: number }) {
    this.kon = new Float32Array(adet * 3);
    this.bilgi = new Float32Array(adet * 2);
    this.hiz = new Float32Array(adet * 3);
    this.omur = new Float32Array(adet);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.kon, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('bilgi', new THREE.BufferAttribute(this.bilgi, 2).setUsage(THREE.DynamicDrawUsage));
    this.nokta = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { olcek: this.olcek, renk: { value: new THREE.Color(renk) } },
      vertexShader: 'attribute vec2 bilgi; uniform float olcek; varying float a; void main(){ a = bilgi.y; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = a > 0. ? min(bilgi.x * olcek / -p.z, 260.) : 0.; }',
      fragmentShader: 'uniform vec3 renk; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .1, d) * a; if (k < .004) discard; gl_FragColor = vec4(renk, k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    this.nokta.frustumCulled = false;
    this.nokta.renderOrder = 3;
  }

  sifirla(): void {
    this.omur.fill(0);
    this.bilgi.fill(0);
    this.nokta.geometry.attributes.bilgi.needsUpdate = true;
  }

  ekle(x: number, y: number, z: number, vx: number, vy: number, vz: number, omur: number, boy: number): void {
    const i = this.sira = (this.sira + 1) % this.adet;
    this.kon.set([x, y, z], i * 3);
    this.hiz.set([vx, vy, vz], i * 3);
    this.omur[i] = omur;
    this.bilgi[i * 2] = boy;
  }

  guncelle(ekranBoyu: number, gorus: number, dt: number): void {
    this.olcek.value = ekranBoyu / (2 * Math.tan((gorus * Math.PI) / 360));
    const { buyume, enCok, sonum } = this.a, s = Math.exp(-1.6 * dt);
    for (let i = 0; i < this.adet; i++) {
      if (this.omur[i] <= 0) continue;
      this.omur[i] -= dt;
      const o = Math.max(0, this.omur[i]);
      for (let k = 0; k < 3; k++) { this.hiz[i * 3 + k] *= s; this.kon[i * 3 + k] += this.hiz[i * 3 + k] * dt; }
      this.bilgi[i * 2] += dt * buyume;
      this.bilgi[i * 2 + 1] = o > 0 ? Math.min(enCok, o * sonum) : 0;
    }
    for (const ad of ['position', 'bilgi']) this.nokta.geometry.attributes[ad].needsUpdate = true;
  }
}
