import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const TEPE = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Yalnızca Yüksek kalitede çalışır: ortam gölgelemesi (AO) + parlama (bloom) + ton eşleme. */
export class SonIslem {
  private sahneHedef: THREE.WebGLRenderTarget;
  /** Sahnenin çizildiği hedef; gölgelendiriciler buna göre derlenir. */
  get hedef(): THREE.WebGLRenderTarget { return this.sahneHedef; }
  private aoHedef: THREE.WebGLRenderTarget;
  private birlesik: THREE.WebGLRenderTarget;
  private bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.5, 1.0);
  private cikis = new OutputPass();
  private ao: FullScreenQuad;
  private birlestir: FullScreenQuad;
  private aoMalzeme: THREE.ShaderMaterial;
  private birMalzeme: THREE.ShaderMaterial;

  constructor(private cizici: THREE.WebGLRenderer) {
    const yarim = { type: THREE.HalfFloatType };
    this.sahneHedef = new THREE.WebGLRenderTarget(1, 1, { ...yarim, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.aoHedef = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.birlesik = new THREE.WebGLRenderTarget(1, 1, { ...yarim, depthBuffer: false });
    this.aoMalzeme = new THREE.ShaderMaterial({
      uniforms: { derinlik: { value: this.sahneHedef.depthTexture }, ters: { value: new THREE.Matrix4() }, izdusum: { value: new THREE.Matrix4() }, boy: { value: new THREE.Vector2() } },
      vertexShader: TEPE,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D derinlik; uniform mat4 ters, izdusum; uniform vec2 boy;
        vec3 konum(vec2 uv){ vec4 p = ters * vec4(vec3(uv, texture2D(derinlik, uv).x) * 2. - 1., 1.); return p.xyz / p.w; }
        void main(){
          vec3 p = konum(vUv); if (-p.z > 90.) { gl_FragColor = vec4(1.); return; }
          vec2 e = 1. / boy;
          vec3 sag = konum(vUv + vec2(e.x, 0.)) - p, sol = p - konum(vUv - vec2(e.x, 0.));
          vec3 ust = konum(vUv + vec2(0., e.y)) - p, alt = p - konum(vUv - vec2(0., e.y));
          vec3 n = normalize(cross(abs(sag.z) < abs(sol.z) ? sag : sol, abs(ust.z) < abs(alt.z) ? ust : alt));
          float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
          float yaricap = .75, ekran = clamp(yaricap * izdusum[1][1] * .5 / -p.z, .004, .16), o = 0.;
          for (int i = 0; i < 12; i++) {
            float r = (float(i) + .5) / 12., t = a + float(i) * 2.39996;
            vec3 v = konum(vUv + vec2(cos(t) * boy.y / boy.x, sin(t)) * ekran * sqrt(r)) - p;
            float d2 = dot(v, v);
            o += max(0., dot(v, n) - .02 - .0015 * -p.z) / (d2 + .02) * smoothstep(yaricap * yaricap * 2., 0., d2);
          }
          gl_FragColor = vec4(vec3(clamp(1. - o * .085, .35, 1.)), 1.);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.birMalzeme = new THREE.ShaderMaterial({
      uniforms: { renk: { value: this.sahneHedef.texture }, ao: { value: this.aoHedef.texture }, boy: { value: new THREE.Vector2() } },
      vertexShader: TEPE,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D renk, ao; uniform vec2 boy;
        void main(){ float o = 0.; for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) o += texture2D(ao, vUv + (vec2(x, y) - 1.5) / boy).r;
          gl_FragColor = vec4(texture2D(renk, vUv).rgb * (o / 16.), 1.); }`,
      depthTest: false, depthWrite: false,
    });
    this.ao = new FullScreenQuad(this.aoMalzeme);
    this.birlestir = new FullScreenQuad(this.birMalzeme);
    this.cikis.renderToScreen = true;
  }

  boyutla(g: number, y: number): void {
    const ag = Math.max(1, g >> 1), ay = Math.max(1, y >> 1);
    this.sahneHedef.setSize(g, y);
    this.birlesik.setSize(g, y);
    this.aoHedef.setSize(ag, ay);
    this.bloom.setSize(g, y);
    (this.aoMalzeme.uniforms.boy.value as THREE.Vector2).set(ag, ay);
    (this.birMalzeme.uniforms.boy.value as THREE.Vector2).set(ag, ay);
  }

  ciz(sahne: THREE.Scene, kamera: THREE.PerspectiveCamera, dt: number): void {
    const c = this.cizici;
    c.setRenderTarget(this.sahneHedef);
    c.clear();
    c.render(sahne, kamera);
    this.aoMalzeme.uniforms.ters.value = kamera.projectionMatrixInverse;
    this.aoMalzeme.uniforms.izdusum.value = kamera.projectionMatrix;
    c.setRenderTarget(this.aoHedef);
    this.ao.render(c);
    c.setRenderTarget(this.birlesik);
    this.birlestir.render(c);
    this.bloom.render(c, this.birlesik, this.birlesik, dt, false);
    this.cikis.render(c, this.birlesik, this.birlesik, dt, false);
    c.setRenderTarget(null);
  }

  birak(): void {
    this.sahneHedef.depthTexture?.dispose();
    [this.sahneHedef, this.aoHedef, this.birlesik, this.bloom, this.cikis, this.ao, this.birlestir, this.aoMalzeme, this.birMalzeme].forEach((x) => x.dispose());
  }
}
