import * as THREE from 'three';
import { ARACLAR, type AracAdi } from './arac';
import type { TopluModeller } from './topluVeri';

const EN = 208, BOY = 104;
const TEPE = /* glsl */ `attribute vec3 color; attribute vec2 tur; uniform vec3 boya; varying vec3 vRenk, vN, vYer; varying float vTur;
void main(){ vRenk = tur.x < .5 ? color * boya : color; vTur = tur.x; vN = normalize(normal); vYer = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const PIKSEL = /* glsl */ `uniform vec3 goz; varying vec3 vRenk, vN, vYer; varying float vTur;
void main(){
  vec3 n = normalize(vN), b = normalize(goz - vYer), g = normalize(vec3(.45, .8, .55)), y = reflect(-b, n);
  float cilali = vTur < .5 || (vTur > 1.5 && vTur < 3.5) ? 1. : 0., f = pow(1. - max(dot(n, b), 0.), 4.);
  vec3 r = vRenk * (.34 + .3 * n.y + 1.5 * max(dot(n, g), 0.));
  r += cilali * (vec3(.75, .86, 1.) * smoothstep(-.05, .8, y.y) * (.06 + .5 * f) + vec3(1., .95, .85) * pow(max(dot(y, g), 0.), 60.) * .9);
  if (vTur > 3.5 && vTur < 4.5) r += .25;
  r = clamp(r, 0., 1.);
  gl_FragColor = vec4(mix(r * 12.92, 1.055 * pow(r, vec3(1. / 2.4)) - .055, step(.0031308, r)), 1.);
}`;

/** Oyuncunun araçlarını kendi renkleriyle küçük resimlere çizer. Her resim bir kez çizilir, sonra saklanır. */
export class AracResimleri {
  private hazir = new Map<string, ImageData>();
  private sira: { tur: AracAdi; renk: string; anahtar: string }[] = [];
  private bekleyen = new Map<string, HTMLCanvasElement[]>();
  private suren = false;
  private ag?: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sahne = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(20, EN / BOY, 1, 60);

  constructor(private cizici: THREE.WebGLRenderer, private modeller: TopluModeller) {}

  /** Resim hazırsa hemen, değilse çizilince tuvale koyar. */
  iste(tur: AracAdi, renk: string, tuval: HTMLCanvasElement): void {
    tuval.width = EN; tuval.height = BOY;
    const k = tur + renk, r = this.hazir.get(k);
    if (r) { tuval.getContext('2d')!.putImageData(r, 0, 0); return; }
    const b = this.bekleyen.get(k);
    if (b) { b.push(tuval); return; }
    this.bekleyen.set(k, [tuval]);
    this.sira.push({ tur, renk, anahtar: k });
  }

  /** Karede en çok bir resim çizer; menü takılmaz. */
  kare(): void {
    const is = this.suren ? undefined : this.sira.shift();
    if (!is) return;
    this.suren = true;
    void this.ciz(is.tur, is.renk).then((r) => {
      this.hazir.set(is.anahtar, r);
      for (const c of this.bekleyen.get(is.anahtar) ?? []) c.getContext('2d')!.putImageData(r, 0, 0);
    }).catch((h) => console.warn('Araç resmi çizilemedi', h)).finally(() => { this.bekleyen.delete(is.anahtar); this.suren = false; });
  }

  private async ciz(tur: AracAdi, renk: string): Promise<ImageData> {
    const c = this.cizici, g = this.modeller[tur].yakin, K = this.kamera;
    if (!this.ag) this.sahne.add((this.ag = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { boya: { value: new THREE.Color() }, goz: { value: new THREE.Vector3() } }, vertexShader: TEPE, fragmentShader: PIKSEL, side: THREE.DoubleSide }))));
    this.ag.geometry = g;
    (this.ag.material.uniforms.boya.value as THREE.Color).set(renk);
    // Önden ve sağdan bakılır; aracın kendisi resmi doldurana kadar yaklaşılır.
    const P = g.attributes.position, v = new THREE.Vector3(), yon = new THREE.Vector3(0.82, 0.34, 0.72).normalize(), orta = new THREE.Vector3(0, ARACLAR[tur].olcu.boy / 2, 0);
    let uz = 14;
    for (let i = 0; i < 4; i++) {
      K.position.copy(orta).addScaledVector(yon, uz);
      K.lookAt(orta);
      K.updateMatrixWorld(true);
      let sol = 1e9, sag = -1e9, alt = 1e9, ust = -1e9;
      for (let n = 0; n < P.count; n += 5) { v.fromBufferAttribute(P, n).project(K); sol = Math.min(sol, v.x); sag = Math.max(sag, v.x); alt = Math.min(alt, v.y); ust = Math.max(ust, v.y); }
      // Bakılan nokta, görünen alanın ortasına kayar.
      const t = uz * Math.tan((K.fov * Math.PI) / 360);
      orta.addScaledVector(v.set(1, 0, 0).applyQuaternion(K.quaternion), ((sol + sag) / 2) * t * K.aspect).addScaledVector(v.set(0, 1, 0).applyQuaternion(K.quaternion), ((alt + ust) / 2) * t);
      uz *= (Math.max(sag - sol, ust - alt) / 2) * 1.04;
    }
    (this.ag.material.uniforms.goz.value as THREE.Vector3).copy(K.position);
    const hedef = new THREE.WebGLRenderTarget(EN, BOY, { samples: 4 }), onceki = c.getRenderTarget(), renk0 = c.getClearColor(new THREE.Color()), saydam = c.getClearAlpha(), golge = c.shadowMap.needsUpdate;
    try {
      c.shadowMap.needsUpdate = false;
      c.setRenderTarget(hedef);
      c.setClearColor(0, 0);
      c.clear();
      c.render(this.sahne, K);
      c.setRenderTarget(onceki);
      c.setClearColor(renk0, saydam);
      c.shadowMap.needsUpdate = golge;
      const ham = new Uint8Array(EN * BOY * 4), son = new ImageData(EN, BOY);
      await c.readRenderTargetPixelsAsync(hedef, 0, 0, EN, BOY, ham);
      for (let y = 0; y < BOY; y++) son.data.set(ham.subarray((BOY - 1 - y) * EN * 4, (BOY - y) * EN * 4), y * EN * 4);
      // Kenarlar siyahla karıştığı için renk, saydamlığa bölünüp geri açılır.
      for (let i = 0; i < son.data.length; i += 4) { const a = son.data[i + 3] / 255; if (a > 0 && a < 1) for (let k = 0; k < 3; k++) son.data[i + k] = Math.min(255, son.data[i + k] / a); }
      return son;
    } finally { hedef.dispose(); }
  }
}
