import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { Ekip } from '../aranma/ekip';
import { aciFarki, sinirla } from '../cekirdek/matematik';
import { ADIM, type Fizik } from '../dunya/fizik';
import type { N2 } from '../dunya/geo2';
import { rotaBul } from '../dunya/rota';
import type { OyunSesi } from '../ses/oyunSesi';
import type { Doluluk } from '../yaya/doluluk';
import type { Yaya, Yayalar } from '../yaya/yayalar';
import type { MermiEfekti } from './mermiEfekti';
import { CATISMA, HASIMLAR, type HasimTuru } from './silahlar';
import { silahYasak } from './yasak';

/** Ateş edilen oyuncunun hâli. govde: içinde bulunduğu araç; yaya ise null. */
export interface Hedef { x: number; y: number; z: number; vx: number; vz: number; egik: boolean; baygin: boolean; govde: RAPIER.RigidBody | null }
export interface CatismaOrtami {
  fizik: Fizik; doluluk: Doluluk; yayalar: () => Yayalar; efekt: MermiEfekti; ses: OyunSesi; oyuncuParcasi: RAPIER.Collider;
  /** Oyuncuya mermi değdi; x, z: ateş edenin yeri. */
  degdi: (hasar: number, x: number, z: number) => void;
}
type Gorunus = { model: 0 | 1; ust: string; alt: string; sac: string; sapka?: 0 | 1 | 2; biyik?: boolean };
const CETE: Gorunus[] = [
  { model: 0, ust: '2b2b2e', alt: '1f2124', sac: '15110e', biyik: true }, { model: 0, ust: '4a2f2a', alt: '26282b', sac: '1d1612' }, { model: 0, ust: '3a4034', alt: '2c2b2a', sac: '2a211b', sapka: 1, biyik: true },
  { model: 0, ust: '5a4a35', alt: '1f2124', sac: '15110e', sapka: 1 }, { model: 0, ust: '33414d', alt: '2c2b2a', sac: '241a15' },
];
const AGIR: Gorunus = { model: 0, ust: '17181a', alt: '17181a', sac: '15110e', biyik: true }, MEMUR: Gorunus[] = [{ model: 0, ust: '1c2f52', alt: '15203a', sac: '1b1512', sapka: 1 }, { model: 1, ust: '1c2f52', alt: '15203a', sac: '1c1411' }, { model: 0, ust: '1c2f52', alt: '15203a', sac: '2a211b', sapka: 1, biyik: true }];
const aralik = ([a, b]: readonly number[]) => a + Math.random() * (b - a), GOZ = 1.42;

/** Silahlı bir kişi: kalabalıktaki misafirin üstüne çatışma davranışı ekler. */
export class Savasci {
  can: number;
  /** Oyuncuyu fark etti mi? */
  uyanik = false;
  goruyor = false;
  /** Bayıldıktan sonra geçen süre; ayaktaysa -1. */
  dusme = -1;
  ekip: Ekip | null = null;
  /** Aracına dönüyor ya da işi bitti, gidiyor. */
  donus = false;
  gorZ = Math.random() * 0.3; gorduZ = 0;
  seri = 0; atisZ = 0; bekle = 0.6 + Math.random() * 1.4;
  kararZ = 0; sersem = 0; takildi = 0;
  rota: N2[] = []; rotaZ = 0;
  constructor(readonly k: Yaya, readonly tur: HasimTuru, readonly ev: { x: number; z: number }) { this.can = HASIMLAR[tur].can; }
  get V() { return HASIMLAR[this.tur]; }
  get ayakta(): boolean { return this.dusme < 0; }
}

/** Silahlı kişilerin davranışı: yaklaşır, yana kayar, kısa seriler hâlinde ateş eder, vurulunca bayılıp düşer. Kan yoktur. */
export class Catisma {
  readonly l: Savasci[] = [];
  /** Biri bayıldı. */
  dustu: (s: Savasci) => void = () => {};
  /** Güvenlik görevlileri ateş edebilir mi? Aranma kademesine göre dışarıdan verilir. */
  guvenlikAtes = false;
  private bas = new THREE.Vector3();
  private yon = new THREE.Vector3();
  private son = new THREE.Vector3();

  constructor(private o: CatismaOrtami) {}

  get ayakta(): Savasci[] { return this.l.filter((s) => s.ayakta && !s.donus); }

  /** En yakın boş yere bir silahlı koyar. */
  ekle(tur: HasimTuru, x: number, z: number, yon: number): Savasci {
    const [bx, bz] = this.bosYer(x, z), g = tur === 'agir' ? AGIR : tur === 'guvenlik' ? MEMUR[this.l.length % MEMUR.length] : CETE[this.l.length % CETE.length];
    const k = this.o.yayalar().misafirGetir(bx, bz, yon, g), s = new Savasci(k, tur, { x: bx, z: bz });
    k.silah = true;
    this.l.push(s);
    return s;
  }

  private bosYer(x: number, z: number): N2 {
    for (let i = 0; i < 60; i++) {
      const r = i * 0.13, a = i * 2.4, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
      if (!this.o.doluluk.dolu(X, Z) && !this.l.some((s) => Math.hypot(s.k.x - X, s.k.z - Z) < 0.8)) return [X, Z];
    }
    return [x, z];
  }

  kaldir(s: Savasci): void {
    const i = this.l.indexOf(s);
    if (i >= 0) this.l.splice(i, 1);
    this.o.yayalar().kaldir(s.k);
  }
  temizle(sec: (s: Savasci) => boolean = () => true): void { for (const s of this.l.slice()) if (sec(s)) this.kaldir(s); }

  // --- Vurulma ---

  /** Işının değdiği ilk silahlı kişi. kafa: başına geldi. */
  isin(bas: THREE.Vector3, yon: THREE.Vector3, enCok: number): { s: Savasci; t: number; kafa: boolean } | null {
    let en: { s: Savasci; t: number; kafa: boolean } | null = null;
    const a = yon.x * yon.x + yon.z * yon.z;
    for (const s of this.l) {
      if (!s.ayakta || a < 1e-6) continue;
      const k = s.k, dx = bas.x - k.x, dz = bas.z - k.z, b = dx * yon.x + dz * yon.z, c = dx * dx + dz * dz - 0.3 ** 2, D = b * b - a * c;
      if (D < 0) continue;
      const t = (-b - Math.sqrt(D)) / a, y = bas.y + yon.y * t - k.y;
      if (t < 0 || t > (en?.t ?? enCok) || y < 0.02 || y > 1.8) continue;
      en = { s, t, kafa: y > 1.5 };
    }
    return en;
  }

  vur(s: Savasci, hasar: number, yx: number, yz: number): void {
    if (!s.ayakta) return;
    s.can -= hasar;
    s.sersem = 0.32;
    s.seri = 0;
    s.bekle = Math.max(s.bekle, 0.55);
    s.k.sarsX += yx * 1.1; s.k.sarsZ += yz * 1.1;
    this.uyandir(s.k.x, s.k.z, 32, s.tur === 'guvenlik');
    this.o.ses.cal('isabet', { x: s.k.x, y: s.k.y + 1.2, z: s.k.z, guc: 0.8 });
    if (s.can > 0) return;
    s.dusme = 0;
    Object.assign(s.k, { poz: 'dus', yol: null, hedefYon: null, sarsX: yx * 1.8, sarsZ: yz * 1.8 });
    this.dustu(s);
  }

  /** Silah sesini duyan ya da arkadaşı vurulan herkes oyuncuyu fark eder. */
  uyandir(x: number, z: number, r: number, guvenlik: boolean | null = null): void { for (const s of this.l) if ((guvenlik === null || (s.tur === 'guvenlik') === guvenlik) && Math.hypot(s.k.x - x, s.k.z - z) < r) s.uyanik = true; }

  // --- Davranış ---

  adimla(p: Hedef, gorunur: (x: number, z: number) => boolean): void {
    let atan = 0;
    for (const s of this.l) if (s.seri > 0) atan++;
    for (const s of this.l.slice()) {
      const k = s.k, d = Math.hypot(p.x - k.x, p.z - k.z);
      if (!s.ayakta) { if ((s.dusme += ADIM) > 6 && (s.dusme > 14 || d > 45 || !gorunur(k.x, k.z))) this.kaldir(s); continue; }
      if (s.donus) { k.poz = null; k.hedefYon = null; continue; }
      if ((s.gorZ -= ADIM) <= 0) { s.gorZ = 0.22 + Math.random() * 0.08; s.goruyor = d < s.V.menzil * 1.25 && this.gorur(s, p); if (s.goruyor && d < s.V.menzil) s.uyanik = true; }
      s.gorduZ = s.goruyor ? s.gorduZ + ADIM : 0;
      s.sersem = Math.max(0, s.sersem - ADIM);
      this.ayir(s);
      if (!s.uyanik || p.baygin) { s.seri = 0; k.poz = null; k.hedefYon = null; k.yol = Math.hypot(k.x - s.ev.x, k.z - s.ev.z) > 1 && !p.baygin ? { ...s.ev, hiz: 1.4 } : null; continue; }
      if ((s.kararZ -= ADIM) <= 0) { s.kararZ = 0.35 + Math.random() * 0.25; this.yuru(s, p, d); }
      if (s.goruyor || k.poz === 'nisan') k.hedefYon = Math.atan2(p.x - k.x, p.z - k.z);
      if (this.ates(s, p, d, atan)) atan++;
    }
  }

  /** Yan yana duranlar birbirinden ayrılır. */
  private ayir(s: Savasci): void {
    for (const q of this.l) {
      if (q === s || !q.ayakta) continue;
      const dx = s.k.x - q.k.x, dz = s.k.z - q.k.z, d = Math.hypot(dx, dz);
      if (d < 1.1 && d > 1e-3) { s.k.sarsX += (dx / d) * 4 * ADIM; s.k.sarsZ += (dz / d) * 4 * ADIM; }
    }
  }

  private yuru(s: Savasci, p: Hedef, d: number): void {
    const k = s.k, [az, cok] = s.V.ideal, ux = (p.x - k.x) / (d || 1), uz = (p.z - k.z) / (d || 1), git = (x: number, z: number, hiz: number) => { k.yol = { x, z, hiz }; };
    s.rotaZ -= 0.45;
    if (s.goruyor) {
      s.rota = [];
      if (d > cok * 1.7) { k.poz = null; git(k.x + ux * 6, k.z + uz * 6, s.V.hiz); return; }
      k.poz = 'nisan';
      if (d > cok) git(k.x + ux * 3, k.z + uz * 3, 2);
      else if (d < az * 0.6) git(k.x - ux * 2.5, k.z - uz * 2.5, 1.7);
      // Uygun uzaklıkta ara sıra yana kayar; seri atarken durur.
      else if (s.seri === 0 && Math.random() < 0.32) { const y = Math.random() < 0.5 ? 1 : -1, m = 1.5 + Math.random() * 2; git(k.x - uz * y * m, k.z + ux * y * m, 1.9); }
      else if (s.seri > 0) k.yol = null;
      return;
    }
    // Göremiyorsa koşarak gelir: yakındaysa dümdüz, uzaktaysa sokaklardan dolaşarak.
    k.poz = null;
    k.hedefYon = null;
    s.takildi = k.takili > 0.4 ? 1.6 : Math.max(0, s.takildi - 0.45);
    if (s.takildi === 1.6) { const a = Math.atan2(ux, uz) + (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 0.8); git(k.x + Math.sin(a) * 5, k.z + Math.cos(a) * 5, s.V.hiz); return; }
    if (s.takildi > 0 && k.yol) return;
    if (d > 9 && s.rotaZ <= 0) { s.rotaZ = 3 + Math.random(); s.rota = rotaBul([k.x, k.z], [p.x, p.z], false).noktalar.slice(1); }
    while (s.rota.length && Math.hypot(s.rota[0][0] - k.x, s.rota[0][1] - k.z) < 2) s.rota.shift();
    const h = s.rota[0] ?? [p.x, p.z];
    git(h[0], h[1], s.V.hiz);
  }

  private gorur(s: Savasci, p: Hedef): boolean {
    const k = s.k;
    if (this.o.doluluk.arasiKapali(k.x, k.z, p.x, p.z)) return false;
    this.bas.set(k.x, k.y + GOZ, k.z);
    this.yon.set(p.x - k.x, p.y + (p.govde ? 0.9 : p.egik ? 0.85 : 1.3) - this.bas.y, p.z - k.z);
    const l = this.yon.length();
    return l < 1 || !this.carp(this.yon.divideScalar(l), l - 0.3, p);
  }
  private carp(yon: THREE.Vector3, enCok: number, p: Hedef) { return p.govde ? this.o.fizik.isinGovdesiz(this.bas, yon, enCok, p.govde, this.o.oyuncuParcasi) : this.o.fizik.isin(this.bas, yon, enCok, this.o.oyuncuParcasi); }

  /** true: yeni bir seri başladı. */
  private ates(s: Savasci, p: Hedef, d: number, atan: number): boolean {
    const k = s.k, V = s.V;
    if (s.tur === 'guvenlik' && !this.guvenlikAtes) { s.seri = 0; return false; }
    if (!s.goruyor || k.poz !== 'nisan' || s.sersem > 0 || d > V.menzil) { s.seri = 0; return false; }
    s.bekle -= ADIM;
    let yeni = false;
    if (s.seri === 0) {
      if (s.bekle > 0 || atan >= CATISMA.ayniAnda || Math.abs(aciFarki(Math.atan2(p.x - k.x, p.z - k.z), k.yon)) > 0.2) return false;
      if (silahYasak(p.x, p.z) || silahYasak(k.x, k.z)) { s.bekle = 1; return false; }
      s.seri = Math.round(aralik(V.seri));
      s.atisZ = 0.16;
      yeni = true;
    }
    if ((s.atisZ -= ADIM) > 0) return yeni;
    s.atisZ = 1 / V.atim;
    if (--s.seri === 0) s.bekle = aralik(V.ara);
    this.bas.set(k.x + Math.sin(k.yon) * 0.72 - Math.cos(k.yon) * 0.12, k.y + GOZ, k.z + Math.cos(k.yon) * 0.72 + Math.sin(k.yon) * 0.12);
    this.atis(p, V.hasar, V.isabet * (s.gorduZ < 1 ? 0.55 : 1), V.menzil, 'piyade');
    return yeni;
  }

  /** Helikopterdeki nişancı da aynı kurallarla ateş eder. */
  havadan(bas: THREE.Vector3, p: Hedef, hasar: number, isabet: number): void { this.bas.copy(bas); this.atis(p, hasar, isabet, 90, 'makineli'); }

  /** Bir mermi: yakındakine, durana ve ayaktakine değmesi daha olasıdır; önündeki duvar ve araç siperdir. */
  private atis(p: Hedef, hasar: number, isabet: number, menzil: number, ses: string): void {
    const { efekt, ses: S } = this.o, hiz = Math.hypot(p.vx, p.vz), d = Math.hypot(p.x - this.bas.x, p.z - this.bas.z), olasi = isabet * (1 - 0.55 * sinirla((d - 8) / menzil, 0, 1)) * (hiz > 3 ? 0.6 : hiz > 1.2 ? 0.8 : 1) * (p.egik ? 0.7 : 1), vurur = Math.random() < olasi;
    this.son.set(p.x, p.y + (p.govde ? 0.9 : p.egik ? 0.8 : 1.15), p.z);
    if (!vurur) { const a = Math.random() * Math.PI * 2, r = 0.45 + Math.random() * 0.9; this.son.x += Math.cos(a) * r; this.son.z += Math.sin(a) * r; this.son.y += (Math.random() - 0.35) * 0.9; }
    this.yon.copy(this.son).sub(this.bas);
    const l = this.yon.length();
    this.yon.divideScalar(l);
    const u = vurur ? l : l + 25, v = this.carp(this.yon, u, p), t = v ? v.timeOfImpact : u;
    this.son.copy(this.bas).addScaledVector(this.yon, t);
    efekt.at(this.bas, this.son);
    S.ates(ses, this.bas.x, this.bas.y, this.bas.z, false);
    if (v) { const arac = !!v.collider.parent()?.isDynamic(); efekt.degdi(this.son, v.normal, arac); S.cal(arac ? 'mermiMadeni' : 'mermiDuvar', { x: this.son.x, y: this.son.y, z: this.son.z, guc: 0.45, hiz: 0.9 + Math.random() * 0.25 }); }
    if (vurur && (!v || t > l - 0.35)) this.o.degdi(hasar, this.bas.x, this.bas.z);
    else if (!v || t > l) S.cal('mermiGecis', { x: p.x, y: p.y + 1.5, z: p.z, guc: 0.35, hiz: 0.85 + Math.random() * 0.4 });
  }
}
