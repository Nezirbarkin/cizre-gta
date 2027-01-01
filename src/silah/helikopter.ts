import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { aciFarki, sinirla, yumusat } from '../cekirdek/matematik';
import { ADIM, type Fizik } from '../dunya/fizik';
import { zeminY } from '../dunya/harita';
import { Kurucu } from '../gorev/nesneler';
import type { Hedef } from './catisma';
import type { MermiEfekti } from './mermiEfekti';
import { silahYasak } from './yasak';

const LACIVERT = '#1c2f52', BEYAZ = '#dfe3e6', KOYU = '#16181b', CAM = '#27404c', TURUNCU = '#d9782f', CELIK = '#70767b', Y = Math.PI / 2;
export const HELI = { can: 620, /** Yakıtı bitip ayrılmadan önce izlediği ve sonra uzak kaldığı süre (sn). */ yakit: 38, dinlenme: 50, yukseklik: 27, cember: 25, enHiz: 27, ates: { hasar: 6, isabet: 0.3, seri: 7, atim: 9, ara: [2.2, 3.8] } } as const;

/** Kurgusal güvenlik ekibinin helikopteri; gerçek bir modele ait değildir. Burun +z'dedir. */
function govde(): THREE.BufferGeometry {
  const k = new Kurucu().kure(LACIVERT, [0, 0, 0.2], 1, [1.02, 1.04, 1.75]).kure(CAM, [0, 0.14, 0.95], 0.93, [0.95, 0.88, 1.2]).kutu(BEYAZ, [0, -0.3, 0.1], [2.02, 0.16, 2.5]).kutu(LACIVERT, [0, 0.86, -0.1], [0.95, 0.42, 1.9]).kutu(KOYU, [0, 0.95, 0.86], [0.62, 0.2, 0.1]);
  k.boru(LACIVERT, [0, 0.28, -2.9], 0.46, 3.8, [-Y, 0, 0], 0.15, 16).boru(BEYAZ, [0, 0.3, -3.5], 0.335, 0.35, [-Y, 0, 0], 0.305, 16);
  k.kutu(LACIVERT, [0, 0.85, -4.75], [0.1, 1.35, 0.62], [-0.42, 0, 0]).kutu(LACIVERT, [0, 0.3, -4.35], [1.9, 0.07, 0.46]).kutu(TURUNCU, [0, 1.42, -5.02], [0.11, 0.18, 0.56], [-0.42, 0, 0]);
  k.boru(KOYU, [0, 1.2, 0], 0.13, 0.5).kure(CELIK, [0, 1.46, 0], 0.17, [1, 0.6, 1]);
  for (const s of [-1, 1]) {
    k.boru(KOYU, [s * 0.95, -1.42, 0.25], 0.055, 3.1, [Y, 0, 0], 0.055, 8).boru(KOYU, [s * 0.95, -1.36, 1.86], 0.055, 0.34, [0.75, 0, 0], 0.055, 8);
    for (const z of [-0.55, 0.95]) k.boru(KOYU, [s * 0.76, -1.05, z], 0.045, 0.85, [0, 0, s * 0.5], 0.045, 8);
    k.kutu(KOYU, [s * 1.01, 0.12, -0.15], [0.03, 0.85, 1.05]).kutu(CAM, [s * 1.0, 0.34, 0.72], [0.06, 0.42, 0.5]).boru(CELIK, [s * 0.36, 0.9, -1.12], 0.12, 0.34, [Y, 0, 0]);
  }
  k.boru(KOYU, [0, -0.98, 1.25], 0.2, 0.26).kure('#fff3cf', [0, -1.12, 1.3], 0.17);
  return k.bitir();
}
const pal = (): THREE.BufferGeometry => { const k = new Kurucu(); for (let i = 0; i < 4; i++) { const a = i * Y; k.kutu(KOYU, [Math.cos(a) * 2.45, 0, -Math.sin(a) * 2.45], [4.7, 0.035, 0.24], [0, a, 0]).kutu(TURUNCU, [Math.cos(a) * 4.68, 0.002, -Math.sin(a) * 4.68], [0.3, 0.036, 0.241], [0, a, 0]); } return k.bitir(); };
const kuyrukPali = (): THREE.BufferGeometry => new Kurucu().kutu(KOYU, [0, 0, 0], [0.03, 1.5, 0.13]).kutu(KOYU, [0, 0, 0], [0.03, 0.13, 1.5]).boru(CELIK, [0, 0, 0], 0.07, 0.16, [0, 0, Y]).bitir();
const ICIN = new Map<string, THREE.BufferGeometry>();
const gecici = (no: string, kur: () => THREE.BufferGeometry) => { let g = ICIN.get(no); if (!g) ICIN.set(no, (g = kur())); return g; };

/** Havadan izleyen ekip: oyuncunun çevresinde döner, ışık tutar, üst kademelerde ateş eder. Çok vurulunca dumanlar içinde geri çekilir. */
export class Helikopter {
  readonly kok = new THREE.Group();
  readonly konum = new THREE.Vector3();
  can: number = HELI.can;
  goruyor = false;
  private izleZ = 0;
  /** izle: oyuncunun peşinde; git: uzaklaşıyor. */
  durum: 'izle' | 'git' = 'izle';
  /** Uzaklaşıp kaldırılabilir. */
  bitti = false;
  private hiz = new THREE.Vector3();
  private yon = 0;
  private egim = { on: 0, yan: 0 };
  private aci = Math.random() * 6.28;
  private donus = Math.random() < 0.5 ? 1 : -1;
  private pal: THREE.Mesh;
  private kuyruk: THREE.Mesh;
  private isik: THREE.Mesh<THREE.ConeGeometry, THREE.ShaderMaterial>;
  private leke: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private isikYeri = new THREE.Vector3();
  private gorZ = 0;
  private seri = 0;
  private atisZ = 0;
  private bekle = 3;
  private gitZ = 0;
  private dumanZ = 0;
  private onceki = new THREE.Vector3();
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector3();

  constructor(sahne: THREE.Object3D, private fizik: Fizik, private efekt: MermiEfekti, x: number, z: number, hedef: { x: number; z: number }) {
    const mal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.3 }), g = new THREE.Mesh(gecici('govde', govde), mal);
    this.pal = new THREE.Mesh(gecici('pal', pal), mal);
    this.kuyruk = new THREE.Mesh(gecici('kuyruk', kuyrukPali), mal);
    this.pal.position.y = 1.5;
    this.kuyruk.position.set(0.14, 1.02, -4.85);
    g.castShadow = this.pal.castShadow = true;
    this.kok.add(g, this.pal, this.kuyruk);
    // Işık hüzmesi ve yerdeki aydınlık: gerçek ışık değil, eklenen parlaklıktır; telefonu yormaz.
    const ek = (frag: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { guc: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float guc; void main(){ ${frag} }` });
    this.isik = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0), ek('gl_FragColor = vec4(1., .95, .8, 1.) * guc * .16 * pow(u.y, 1.6);'));
    this.leke = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Y), ek('float d = length(u - .5) * 2.; gl_FragColor = vec4(1., .95, .8, 1.) * guc * .55 * smoothstep(1., .55, d);'));
    this.isik.frustumCulled = this.leke.frustumCulled = false;
    this.leke.renderOrder = this.isik.renderOrder = 4;
    sahne.add(this.kok, this.isik, this.leke);
    this.konum.set(x, zeminY(x, z) + HELI.yukseklik + 16, z);
    this.onceki.copy(this.konum);
    this.aci = Math.atan2(z - hedef.z, x - hedef.x);
    this.yon = Math.atan2(hedef.x - x, hedef.z - z);
    this.isikYeri.set(hedef.x, 0, hedef.z);
  }

  temizle(): void { this.kok.removeFromParent(); this.isik.removeFromParent(); this.leke.removeFromParent(); this.isik.geometry.dispose(); this.leke.geometry.dispose(); }

  /** Işının gövdeye değdiği uzaklık; değmiyorsa null. */
  isin(bas: THREE.Vector3, yon: THREE.Vector3, enCok: number): number | null {
    if (this.durum === 'git') return null;
    let en: number | null = null;
    for (const [z, r] of [[0.3, 1.5], [-2.6, 0.7], [-4.5, 0.8]] as const) {
      this.v.copy(this.konum).add(this.v2.set(Math.sin(this.yon) * z, 0, Math.cos(this.yon) * z)).sub(bas);
      const t = this.v.dot(yon), d2 = this.v.lengthSq() - t * t;
      if (t > 0 && d2 < r * r) { const u = t - Math.sqrt(r * r - d2); if (u < (en ?? enCok)) en = u; }
    }
    return en;
  }

  /** true: bu vuruşla düşecek kadar hasar aldı ve geri çekiliyor. */
  vur(hasar: number): boolean {
    if (this.durum === 'git') return false;
    this.can -= hasar;
    if (this.can > 0) return false;
    this.cekil();
    return true;
  }
  /** Yakıtı bitti mi? Ayrılınca oyuncuya izini kaybettirecek zaman kalır. */
  get yakitBitti(): boolean { return this.izleZ > HELI.yakit; }
  cekil(): void { this.durum = 'git'; this.seri = 0; this.goruyor = false; }

  /** ates: bu kademede nişancı ateş edebilir mi? atis: merminin çıktığı yer. */
  adimla(p: Hedef, parca: RAPIER.Collider, ates: boolean, atis: (bas: THREE.Vector3) => void): void {
    this.onceki.copy(this.konum);
    const yasak = silahYasak(p.x, p.z, 10), r = HELI.cember + (yasak ? 22 : 0);
    this.aci += this.donus * 0.3 * ADIM;
    if (Math.random() < 0.0006) this.donus = -this.donus;
    if (this.durum === 'git') this.gitZ += ADIM;
    else this.izleZ += ADIM;
    const h = this.durum === 'git' ? this.v.set(this.konum.x + Math.sin(this.yon) * 60, this.konum.y + 8, this.konum.z + Math.cos(this.yon) * 60) : this.v.set(p.x + Math.cos(this.aci) * r, Math.max(p.y, zeminY(this.konum.x, this.konum.z)) + HELI.yukseklik, p.z + Math.sin(this.aci) * r);
    const ist = h.sub(this.konum).multiplyScalar(0.55), l = ist.length(), enHiz = HELI.enHiz;
    if (l > enHiz) ist.multiplyScalar(enHiz / l);
    const ax = ist.x - this.hiz.x, az = ist.z - this.hiz.z, k = yumusat(1.1, ADIM);
    this.hiz.x += ax * k; this.hiz.z += az * k; this.hiz.y += (ist.y - this.hiz.y) * yumusat(0.9, ADIM);
    this.konum.addScaledVector(this.hiz, ADIM);
    // Uzaktayken gidilen yöne, yakındayken oyuncuya bakar; ivmelenince o yana yatar.
    const dx = p.x - this.konum.x, dz = p.z - this.konum.z, d = Math.hypot(dx, dz), bak = this.durum === 'git' ? this.yon : d > 60 ? Math.atan2(this.hiz.x, this.hiz.z) : Math.atan2(dx, dz) + this.donus * 0.7;
    this.yon += aciFarki(bak, this.yon) * yumusat(1.6, ADIM);
    const s = Math.sin(this.yon), c = Math.cos(this.yon), iv = yumusat(2.5, ADIM);
    this.egim.on += (sinirla((this.hiz.x * s + this.hiz.z * c) * 0.011 + (ax * s + az * c) * 0.012, -0.3, 0.34) - this.egim.on) * iv;
    this.egim.yan += (sinirla((-ax * c + az * s) * 0.02, -0.35, 0.35) - this.egim.yan) * iv;
    if (this.durum === 'git') { this.bitti = this.gitZ > 9; return; }
    if ((this.gorZ -= ADIM) <= 0) {
      this.gorZ = 0.3;
      this.v.set(this.konum.x, this.konum.y - 1.2, this.konum.z);
      const y = this.v2.set(p.x, p.y + 1.3, p.z).sub(this.v), u = y.length();
      this.goruyor = u < 110 && !(p.govde ? this.fizik.isinGovdesiz(this.v, y.divideScalar(u), u - 1.2, p.govde, parca) : this.fizik.isin(this.v, y.divideScalar(u), u - 1.2, parca));
    }
    const A = HELI.ates;
    if (!ates || !this.goruyor || d > 62 || yasak || p.baygin) { this.seri = 0; return; }
    if (this.seri === 0) { if ((this.bekle -= ADIM) > 0) return; this.seri = A.seri; this.atisZ = 0; }
    if ((this.atisZ -= ADIM) > 0) return;
    this.atisZ = 1 / A.atim;
    if (--this.seri === 0) this.bekle = A.ara[0] + Math.random() * (A.ara[1] - A.ara[0]);
    atis(this.v.set(this.konum.x - c * 1.1, this.konum.y - 0.2, this.konum.z + s * 1.1));
  }

  kare(dt: number, ara: number, p: { x: number; y: number; z: number }, gece: number): void {
    this.kok.position.lerpVectors(this.onceki, this.konum, ara);
    this.kok.rotation.set(this.egim.on, this.yon, this.egim.yan, 'YXZ');
    this.pal.rotation.y += dt * 31;
    this.kuyruk.rotation.x += dt * 47;
    const H = HELI.can;
    if (this.can < H * 0.45 && (this.dumanZ -= dt) <= 0) { this.dumanZ = this.durum === 'git' ? 0.03 : 0.11; this.efekt.tut(this.kok.position.x, this.kok.position.y + 0.9, this.kok.position.z, this.durum === 'git' ? 0.9 : 0.5); }
    const acik = this.durum === 'izle' ? (0.1 + 0.9 * gece) * sinirla(1.6 - Math.hypot(p.x - this.konum.x, p.z - this.konum.z) / 70, 0, 1) : 0;
    this.isik.visible = this.leke.visible = acik > 0.02;
    if (!this.isik.visible) return;
    // Işık oyuncuyu biraz gecikerek izler.
    this.isikYeri.x += (p.x - this.isikYeri.x) * yumusat(2.4, dt); this.isikYeri.z += (p.z - this.isikYeri.z) * yumusat(2.4, dt); this.isikYeri.y = p.y;
    const bas = this.v.set(0, -1.1, 1.3).applyEuler(this.kok.rotation).add(this.kok.position), y = this.v2.copy(this.isikYeri).sub(bas), u = y.length(), R = 4.2;
    this.isik.position.copy(bas);
    this.isik.quaternion.setFromUnitVectors(ASAGI, y.divideScalar(u));
    this.isik.scale.set(R, u, R);
    this.leke.position.set(this.isikYeri.x, this.isikYeri.y + 0.07, this.isikYeri.z);
    this.leke.scale.setScalar(R * 1.05);
    this.isik.material.uniforms.guc.value = this.leke.material.uniforms.guc.value = acik;
  }
}
const ASAGI = new THREE.Vector3(0, -1, 0);
