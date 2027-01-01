import * as THREE from 'three';
import { tohumlu } from '../cekirdek/matematik';

interface Kus { ev: THREE.Vector3; konum: THREE.Vector3; yon: number; ucuyor: number; sure: number; faz: number; r: number; merkez: THREE.Vector3; aci: number }

/** Damlara konan, yaklaşınca havalanıp daire çizerek geri dönen güvercinler. */
export class Guvercinler {
  readonly grup = new THREE.Group();
  private kuslar: Kus[] = [];
  private govde: THREE.InstancedMesh;
  private kanat: THREE.InstancedMesh;
  private sayi = 0;
  private r = tohumlu(99);
  private m = new THREE.Matrix4();
  private k = new THREE.Matrix4();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private q = new THREE.Quaternion();
  private bir = new THREE.Vector3(1, 1, 1);
  private h = new THREE.Vector3();

  constructor(private konaklar: readonly THREE.Vector3[]) {
    const n = 24, malz = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const g = new THREE.SphereGeometry(0.075, 8, 6).scale(0.8, 0.85, 1.9);
    const bas = new THREE.SphereGeometry(0.042, 6, 5).translate(0, 0.075, 0.125);
    const kuyruk = new THREE.BoxGeometry(0.07, 0.012, 0.12).translate(0, 0.0, -0.17);
    const kon: number[] = [], nor: number[] = [];
    for (const p of [g, bas, kuyruk]) { const d = p.toNonIndexed(); kon.push(...(d.attributes.position.array as Float32Array)); nor.push(...(d.attributes.normal.array as Float32Array)); }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(kon, 3));
    b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    this.govde = new THREE.InstancedMesh(b, malz, n);
    const kg = new THREE.BufferGeometry();
    kg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.09, 0.3, 0, 0.02, 0, 0, -0.09, 0.3, 0, 0.02, 0.24, 0, -0.08, 0, 0, -0.09], 3));
    kg.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    this.kanat = new THREE.InstancedMesh(kg, malz, n * 2);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const ev = new THREE.Vector3(1e5, 0, 0);
      this.kuslar.push({ ev, konum: ev.clone(), yon: this.r() * 6.28, ucuyor: 0, sure: 4 + this.r() * 25, faz: this.r() * 6, r: 6 + this.r() * 7, merkez: ev.clone(), aci: 0 });
      c.set([0x8b919b, 0x70767f, 0xe8e6e1, 0xa1938a][i % 4]);
      this.govde.setColorAt(i, c);
      this.kanat.setColorAt(i * 2, c);
      this.kanat.setColorAt(i * 2 + 1, c);
    }
    this.govde.castShadow = true;
    this.govde.frustumCulled = this.kanat.frustumCulled = false;
    this.grup.add(this.govde, this.kanat);
    this.sayiAyarla(n);
  }

  /** Uzakta kalan kuşu oyuncunun çevresindeki bir dama taşır. */
  private yerlestir(k: Kus, oyuncu: THREE.Vector3): void {
    for (let i = 0; i < 12 && this.konaklar.length; i++) {
      const y = this.konaklar[Math.floor(this.r() * this.konaklar.length)], d = Math.hypot(y.x - oyuncu.x, y.z - oyuncu.z);
      if (d > 75 || d < 6) continue;
      k.ev.copy(y);
      k.ev.x += (this.r() - 0.5) * 0.15;
      k.konum.copy(k.ev);
      k.ucuyor = 0;
      k.sure = 3 + this.r() * 25;
      return;
    }
  }

  sayiAyarla(n: number): void {
    this.sayi = Math.min(n, this.kuslar.length);
    this.govde.count = this.sayi;
    this.kanat.count = this.sayi * 2;
  }

  guncelle(dt: number, oyuncu: THREE.Vector3): void {
    for (let i = 0; i < this.sayi; i++) {
      const k = this.kuslar[i];
      if (Math.abs(k.ev.x - oyuncu.x) > 100 || Math.abs(k.ev.z - oyuncu.z) > 100) this.yerlestir(k, oyuncu);
      k.sure -= dt;
      if (!k.ucuyor && (k.sure < 0 || k.konum.distanceToSquared(oyuncu) < 12)) {
        k.ucuyor = 1;
        k.sure = 9 + this.r() * 9;
        k.aci = this.r() * 6.28;
        k.merkez.copy(k.ev).add(this.h.set(-Math.cos(k.aci) * k.r, 5 + this.r() * 5, -Math.sin(k.aci) * k.r));
      }
      let egim = 0, kanat = 1.45;
      if (k.ucuyor) {
        k.aci += (dt * 7.5) / k.r;
        k.faz += dt * 24;
        const donus = k.sure < 3;
        if (donus) this.h.copy(k.ev); else this.h.set(k.merkez.x + Math.cos(k.aci) * k.r, k.merkez.y + Math.sin(k.aci * 2) * 0.8, k.merkez.z + Math.sin(k.aci) * k.r);
        this.h.sub(k.konum);
        const l = this.h.length(), adim = Math.min(l, 7.5 * dt * (donus && l < 2 ? 0.45 : 1));
        if (l > 1e-3) { k.yon = Math.atan2(this.h.x, this.h.z); egim = -Math.asin(this.h.y / l) * 0.6; k.konum.addScaledVector(this.h, adim / l); }
        kanat = Math.sin(k.faz) * 0.95;
        if (donus && l < 0.05) { k.ucuyor = 0; k.sure = 10 + this.r() * 40; k.konum.copy(k.ev); }
      }
      this.e.set(egim, k.yon, 0);
      this.h.copy(k.konum).setY(k.konum.y + 0.06);
      this.m.compose(this.h, this.q.setFromEuler(this.e), this.bir);
      this.govde.setMatrixAt(i, this.m);
      for (const s of [0, 1]) {
        this.k.makeRotationZ(s ? Math.PI - kanat : kanat);
        if (!k.ucuyor) this.k.makeScale(0.001, 0.001, 0.001);
        this.kanat.setMatrixAt(i * 2 + s, this.k.premultiply(this.m));
      }
    }
    this.govde.instanceMatrix.needsUpdate = this.kanat.instanceMatrix.needsUpdate = true;
  }
}
