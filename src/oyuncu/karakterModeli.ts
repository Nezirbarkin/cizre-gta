import * as THREE from 'three';
import type { Varliklar } from '../grafik/varliklar';
import type { KarakterAdi } from '../cekirdek/ayarlar';
import { basaKoy, boya, sacBoya, tenMi } from '../gorev/kisiler';
import { parca, type Giysi, type Parca } from '../garaj/kiyafet';
import { baslik, bosalt, gozluk, saat } from './aksesuar';
import { aciFarki, sinirla, yumusakAdim, yumusat } from '../cekirdek/matematik';
import { dunyadaDondur, ikiKemikIK } from './ik';
import type { Beden } from './gosteri';
import type { OturusPozu } from '../arac/binis';
import { SILAH_OLCU, silahModeli } from '../silah/silahModeli';
import type { SilahAdi } from '../silah/silahlar';
import { elEksenleri, elKoy, silahTut, type ElEksenleri } from '../silah/tutus';

const DONGU = ['idle', 'walk', 'run', 'egik_bekle'] as const;
const TEK = ['egil', 'dogrul'] as const;
type Klip = (typeof DONGU)[number] | (typeof TEK)[number];

/** Kareli ve çizgili kumaşın o noktadaki rengi; dokudaki yere göre değişir. */
function desenli(p: Parca, u: number, v: number): string | null {
  if (!p.desen) return p.renk || null;
  if (p.desen === 'cizgi') return (u * 62) % 1 < 0.3 ? p.renk2! : p.renk;
  const a = (u * 34) % 1 < 0.46, b = (v * 34) % 1 < 0.46;
  return a && b ? p.renk2! : a || b ? karisik(p.renk, p.renk2!) : p.renk;
}
const karisimlar = new Map<string, string>();
function karisik(a: string, b: string): string {
  const k = a + b;
  let r = karisimlar.get(k);
  if (!r) karisimlar.set(k, (r = `#${new THREE.Color().setStyle(a, THREE.LinearSRGBColorSpace).lerp(new THREE.Color().setStyle(b, THREE.LinearSRGBColorSpace), 0.5).getHexString(THREE.LinearSRGBColorSpace)}`));
  return r;
}

/** Direksiyonu kavrarken bükülen parmak kemikleri (başparmak hariç). */
const PARMAK = [1, 2, 3, 4].flatMap((n) => ['', '1', '2'].map((e) => `Finger${n}${e}`));
const PARMAK_ACISI = [0.75, 0.95, 0.6];
const Z_EKSENI = new THREE.Vector3(0, 0, 1);

/** Elindeki silah ve duruşu. nisan: omza dayamış mı; egim: nişanın yukarı açısı; dolma: şarjör değişiminin neresinde (0–1). */
export interface SilahPozu { ad: SilahAdi; nisan: boolean; egim: number; dolma: number }

interface Yuruyus { hiz: number; faz: number; sure: number }

/** Karakterin görünen gövdesi: hazır animasyonları harmanlar, zıplama ve tırmanmayı hesapla pozlar. */
export class KarakterModeli {
  readonly kok = new THREE.Group();
  private karistirici: THREE.AnimationMixer;
  private eylem = new Map<Klip, THREE.AnimationAction>();
  private agirlik = new Map<Klip, number>();
  private kemik: Record<string, THREE.Object3D> = {};
  /** Hesaplanan pozun değiştirdiği kemiklerin animasyondaki hali; her karede geri yüklenir. */
  private yedek: { k: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];
  private yur: Yuruyus;
  private kosu: Yuruyus;
  private faz = 0;
  private hava = 0;
  private egikYuru = 0;
  private tirman = 0;
  private yuzme = 0;
  private yuzuk = 0;
  private kulac = 0;
  private yay = 0;
  private yayHizi = 0;
  private oncekiEgik = false;
  private tek: { ad: Klip; t: number } | null = null;
  private dusme = 0;
  /** Başın ileri baktığı duruş; sürerken bekleme animasyonundaki sağa sola bakış bastırılır. */
  private duzBas: [string, THREE.Quaternion][] = [];
  /** Gövde parçaları ve boyanmamış malzemeleri; kıyafet değişince yeniden boyanır. */
  private govde: { ag: THREE.Mesh; ham: THREE.MeshStandardMaterial }[] = [];
  private kafa: { ag: THREE.Mesh; ham: THREE.MeshStandardMaterial }[] = [];
  private sapka = new THREE.Group();
  private gozluk = new THREE.Group();
  private saat = new THREE.Group();
  private giyilen = '';
  private sacRengi = '';
  private takilan = '';
  private eller!: ElEksenleri;
  private silah: { ad: SilahAdi; m: THREE.Mesh } | null = null;
  /** Kolların silaha uyma oranı, nişana kalkma oranı ve geri tepme. */
  private silahW = 0;
  private nisanW = 0;
  private tepme = 0;
  /** Nişan alırken bacakların gövdeden sapması ve geri geri yürüyüş. */
  private bacak = 0;
  private geriYuru = false;
  private sallama = 0;
  private adim = 0;
  private silahK = new THREE.Vector3();
  private silahD = new THREE.Quaternion();

  private constructor(readonly ad: KarakterAdi, sahne: THREE.Object3D, klipler: THREE.AnimationClip[]) {
    this.kok.add(sahne);
    sahne.scale.setScalar(0.01);
    sahne.traverse((o) => {
      if (o.name.startsWith('Bip01')) this.kemik[o.name.slice(6) || 'kok'] = o;
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const h = m.material as THREE.MeshStandardMaterial; (h.name?.endsWith('body') ? this.govde : this.kafa).push({ ag: m, ham: h }); }
    });
    this.karistirici = new THREE.AnimationMixer(sahne);
    for (const ad of [...DONGU, ...TEK]) {
      const klip = klipler.find((k) => k.name === ad);
      if (!klip) throw new Error(`Animasyon eksik: ${ad}`);
      const e = this.karistirici.clipAction(klip);
      e.play();
      e.setEffectiveWeight(ad === 'idle' ? 1 : 0);
      this.agirlik.set(ad, ad === 'idle' ? 1 : 0);
      this.eylem.set(ad, e);
    }
    const degisen = ['kok', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L_', 'R_'].flatMap((y) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0', ...PARMAK].map((k) => y + k))];
    this.yedek = degisen.map((a) => this.kemik[a]).filter(Boolean).map((k) => ({ k, q: k.quaternion.clone(), p: k.position.clone() }));
    this.eylem.get('idle')!.time = 0;
    this.karistirici.update(0);
    this.duzBas = ['Neck', 'Head'].map((k) => [k, this.kemik[k].quaternion.clone()]);
    this.kok.updateMatrixWorld(true);
    this.eller = elEksenleri(this.kemik);
    for (const g of [this.sapka, this.gozluk]) basaKoy(g, this.kemik.Head, this.kok);
    this.saatKoy();
    this.yur = this.adimOlc('walk');
    this.kosu = this.adimOlc('run');
  }

  static async yukle(v: Varliklar, ad: KarakterAdi): Promise<KarakterModeli> {
    const g = await v.model(ad);
    return new KarakterModeli(ad, g.scene, g.animations);
  }

  /** Klipteki ayak basışından gerçek yürüme hızını ve sol ayağın öne geldiği anı bulur; ayak kaymasını önler. */
  private adimOlc(ad: 'walk' | 'run'): Yuruyus {
    for (const [k, e] of this.eylem) e.setEffectiveWeight(k === ad ? 1 : 0);
    const e = this.eylem.get(ad)!, sure = e.getClip().duration, N = 48;
    const sol = new THREE.Vector3(), sag = new THREE.Vector3();
    const iz: { z: number; y: number }[] = [];
    let enOn = -Infinity, faz = 0;
    for (let i = 0; i < N; i++) {
      e.time = (i / N) * sure;
      this.karistirici.update(0);
      this.kok.updateMatrixWorld(true);
      sol.setFromMatrixPosition(this.kemik.L_Toe0.matrixWorld);
      sag.setFromMatrixPosition(this.kemik.R_Toe0.matrixWorld);
      iz.push({ z: sol.z, y: sol.y });
      if (sol.z - sag.z > enOn) { enOn = sol.z - sag.z; faz = i / N; }
    }
    const taban = Math.min(...iz.map((p) => p.y));
    const hizlar = iz.map((p, i) => ({ y: Math.max(p.y, iz[(i + 1) % N].y), h: ((p.z - iz[(i + 1) % N].z) / sure) * N })).filter((p) => p.y < taban + 0.025 && p.h > 0).map((p) => p.h).sort((x, y) => x - y);
    const hiz = hizlar[Math.floor(hizlar.length / 2)] || (ad === 'walk' ? 1.4 : 3.8);
    this.eylem.forEach((x, k) => x.setEffectiveWeight(k === 'idle' ? 1 : 0));
    return { hiz, faz, sure };
  }

  /** Saatin yeri: sol bileğin biraz gerisi; kadran elin üstüne bakar. */
  private saatKoy(): void {
    const el = this.kemik.L_Hand, kol = this.kemik.L_Forearm, A = new THREE.Vector3().setFromMatrixPosition(el.matrixWorld), B = new THREE.Vector3().setFromMatrixPosition(kol.matrixWorld), y = A.clone().sub(B).normalize();
    // Avucun yönü elin eksenlerinden gelir; kadran tersine bakar.
    const avuc = new THREE.Vector3(0, 1, 0).applyQuaternion(el.getWorldQuaternion(new THREE.Quaternion()).multiply(this.eller.sol)), z = avuc.negate().addScaledVector(y, -avuc.dot(y)).normalize(), x = y.clone().cross(z).normalize();
    z.copy(x).cross(y);
    this.saat.applyMatrix4(kol.matrixWorld.clone().invert().multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.addScaledVector(y, -0.022))));
    kol.add(this.saat);
  }
  /** Vitrinde yakından gösterilecek yer: yüz ya da bilek (dünyada) ve bakılacak yön. */
  vitrin(tur: 'bas' | 'kol', yer: THREE.Vector3, yon: THREE.Vector3): void {
    this.kok.updateMatrixWorld(true);
    const n = tur === 'bas' ? this.gozluk : this.saat;
    n.getWorldPosition(yer);
    yon.set(0, 0, 1).applyQuaternion(n.getWorldQuaternion(new THREE.Quaternion()));
    if (tur === 'bas') yer.y += 0.07;
  }

  /** Seçilen kıyafeti gövde dokusuna boyar; saçı boyar; şapka, gözlük ve saati takar. */
  giydir(g: Giysi): void {
    this.tak(g);
    const no = `${g.ust},${g.alt}`, U = parca('ust', g.ust), A = parca('alt', g.alt), ust = U.renk || null, alt = A.renk || null, erkek = this.ad === 'erkek', ceketli = this.ad === 'ceketli';
    if (no !== this.giyilen) {
      this.giyilen = no;
      // Gövdenin parçaları aynı malzemeyi kullanır; boyalı hâli de bir kez üretilip paylaşılır.
      const boyali = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      for (const { ag, ham } of this.govde) {
        const eski = ag.material as THREE.MeshStandardMaterial;
        if (eski !== ham) { eski.map?.dispose(); eski.dispose(); }
        if (!ust && !alt) { ag.material = ham; continue; }
        const hazir = boyali.get(ham);
        if (hazir) { ag.material = hazir; continue; }
        const m = ham.clone();
        boyali.set(ham, m);
        // Pantolon, dokunun iki yanındadır: erkekte alt yarıda, kadında üst yarıda.
        if (U.parlak || A.parlak) { m.roughness = 0.42; m.roughnessMap = null; m.envMapIntensity = 1.2; }
        m.map = boya(ham.map!, (r, y, b, isik, u, v) => {
          if (tenMi(r, y, b)) return null;
          const yan = u < 0.31 || u > 0.69;
          // Ceketlide gri ceket ve kot boyanır; kiremit gömlek, kemer ve ayakkabı kendi renginde kalır.
          if (ceketli) return r - b > 24 || (Math.abs(u - 0.5) < 0.29 && Math.abs(u - 0.5) > (v < 0.23 ? 0.09 : 0.19) && v < 0.3) ? null : yan && v > 0.56 ? alt : desenli(U, u, v);
          if (erkek) return yan && v > 0.53 && isik < 82 ? alt : isik < (v < 0.3 ? 82 : 40) || (v < 0.1 && u > 0.43 && u < 0.57) ? null : desenli(U, u, v);
          return yan && v < 0.485 ? alt : isik < 26 || isik > 150 || v > 0.73 || r - b < 9 ? null : desenli(U, u, v);
        }, 1024);
        ag.material = m;
      }
    }
  }

  private tak(g: Giysi): void {
    const no = `${g.bas},${g.goz},${g.kol}`;
    if (no !== this.takilan) {
      this.takilan = no;
      for (const k of [this.sapka, this.gozluk, this.saat]) bosalt(k);
      if (g.bas !== 'yok') this.sapka.add(baslik(parca('bas', g.bas)));
      // Erkeklerin dik saç telleri şapkanın içinden çıkmasın.
      if (this.ad !== 'kadin') for (const { ag, ham } of this.kafa) if (!ham.name.endsWith('head')) ag.visible = g.bas === 'yok';
      if (g.goz !== 'yok') this.gozluk.add(gozluk(parca('goz', g.goz), this.ad));
      if (g.kol !== 'yok') this.saat.add(saat(parca('kol', g.kol)));
    }
    if (g.sac === this.sacRengi || (!this.sacRengi && g.sac === 'ilk')) return;
    this.sacRengi = g.sac;
    const renk = parca('sac', g.sac).renk, boyali = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    for (const { ag, ham } of this.kafa) {
      const eski = ag.material as THREE.MeshStandardMaterial;
      if (eski !== ham) { if (eski.map !== ham.map) eski.map?.dispose(); eski.dispose(); }
      if (!renk) { ag.material = ham; continue; }
      let m = boyali.get(ham);
      if (!m) boyali.set(ham, (m = sacBoya(ham, renk, 1024, true)));
      ag.material = m;
    }
  }

  get olcum(): { yurume: number; kosma: number } {
    return { yurume: this.yur.hiz, kosma: this.kosu.hiz };
  }

  /** Ateş edildi: silah geri teper. */
  tep(guc: number): void { this.tepme = Math.min(1.6, this.tepme + 0.55 + guc * 0.3); }

  /** Namlunun ucu (dünyada). Silah elde değilse null. */
  namlu(h: THREE.Vector3): THREE.Vector3 | null {
    if (!this.silah || this.silahW < 0.5) return null;
    return this.silah.m.localToWorld(h.set(...SILAH_OLCU[this.silah.ad].namlu));
  }

  sifirla(): void {
    this.silahW = this.nisanW = this.tepme = this.bacak = 0;
    this.hava = this.yuzme = this.tirman = this.egikYuru = this.yay = this.yayHizi = this.dusme = 0;
    this.tek = null;
    this.oncekiEgik = false;
  }

  /** oturus: araca binerken, sürerken ve inerken verilen poz; ellerNerede direksiyondaki el noktasını yazar. */
  guncelle(o: Beden, dt: number, oturus: OturusPozu | null = null, ellerNerede?: (sol: boolean, hedef: THREE.Vector3) => void, silah: SilahPozu | null = null): void {
    for (const y of this.yedek) { y.k.quaternion.copy(y.q); y.k.position.copy(y.p); }
    this.adim = dt;
    this.kok.position.copy(o.konum);
    this.silahHazirla(o, dt, oturus ? null : silah);
    // Nişan alırken bacaklar gidilen yana döner, gövde nişanda kalır; arkaya doğru giderken adımlar geriye atılır.
    let sapma = 0;
    if (o.nisan && o.gercekHiz > 0.35) { sapma = aciFarki(Math.atan2(o.hiz.x, o.hiz.z), o.yon); this.geriYuru = Math.abs(sapma) > (this.geriYuru ? 1.45 : 1.75); if (this.geriYuru) sapma -= Math.sign(sapma) * Math.PI; } else if (!o.nisan) this.geriYuru = false;
    this.bacak += (sapma * 0.85 - this.bacak) * yumusat(11, dt);
    this.kok.rotation.set(0, o.yon + this.bacak, 0);

    const suda = o.durum === 'yuzuyor', hiz = suda ? 0 : o.gercekHiz, yerde = o.durum === 'yerde';
    if (o.egik !== this.oncekiEgik) {
      this.oncekiEgik = o.egik;
      this.tek = hiz < 0.3 && yerde ? { ad: o.egik ? 'egil' : 'dogrul', t: 0 } : null;
    }
    if (o.inisHizi > 0) { this.yayHizi -= sinirla(o.inisHizi * 0.22, 0.3, 2.6); o.inisHizi = 0; }

    // Hıza göre bekleme, yürüme ve koşma ağırlıkları
    const yuru = yumusakAdim(0.1, 0.9, hiz), kos = o.egik ? 0 : yumusakAdim(2.2, 4.2, hiz);
    const hedef: Record<Klip, number> = { idle: 0, walk: yuru * (1 - kos), run: yuru * kos, egik_bekle: 0, egil: 0, dogrul: 0 };
    if (o.egik) hedef.egik_bekle = 1 - yuru; else hedef.idle = 1 - yuru;
    let gecis = 11;
    if (this.tek) {
      const e = this.eylem.get(this.tek.ad)!, sure = e.getClip().duration;
      this.tek.t += dt;
      if (this.tek.t >= sure || hiz > 0.5 || !yerde) this.tek = null;
      else {
        for (const k of DONGU) hedef[k] = 0;
        hedef[this.tek.ad] = 1;
        e.time = this.tek.t;
        gecis = 22;
      }
    }
    let toplam = 0;
    for (const [k, w] of this.agirlik) { const y = w + (hedef[k] - w) * yumusat(gecis, dt); this.agirlik.set(k, y); toplam += y; }
    for (const [k, e] of this.eylem) e.setEffectiveWeight(this.agirlik.get(k)! / Math.max(toplam, 1e-4));

    // Yürüme ve koşma aynı adımda kalsın diye ortak faz kullanılır.
    const adimBoyu = this.yur.hiz * this.yur.sure * (1 - kos) + this.kosu.hiz * this.kosu.sure * kos;
    const fazHizi = yerde ? Math.max(hiz, 0.25) / adimBoyu : 0.35;
    this.faz = (this.faz + 1 + (this.geriYuru ? -1 : 1) * sinirla(fazHizi, 0, 2.4) * dt) % 1;
    this.eylem.get('walk')!.time = ((this.faz + this.yur.faz) % 1) * this.yur.sure;
    this.eylem.get('run')!.time = ((this.faz + this.kosu.faz) % 1) * this.kosu.sure;
    for (const k of ['idle', 'egik_bekle'] as const) { const e = this.eylem.get(k)!; e.time = (e.time + dt) % e.getClip().duration; }
    this.karistirici.update(0);
    for (const y of this.yedek) { y.q.copy(y.k.quaternion); y.p.copy(y.k.position); }

    // Hesaplanan poz katmanları
    this.hava += ((o.durum === 'havada' ? 1 : 0) - this.hava) * yumusat(13, dt);
    this.yuzme += ((suda ? 1 : 0) - this.yuzme) * yumusat(6, dt);
    this.yuzuk += ((suda ? sinirla(o.gercekHiz / 1.1, 0, 1) : 0) - this.yuzuk) * yumusat(3.5, dt);
    this.kulac = (this.kulac + dt * (0.45 + 0.4 * this.yuzuk + sinirla(o.gercekHiz - 1.3, 0, 1) * 0.35)) % 1;
    this.tirman += ((o.tirmanis ? 1 : 0) - this.tirman) * yumusat(16, dt);
    this.egikYuru += ((o.egik ? yuru : 0) - this.egikYuru) * yumusat(10, dt);
    this.dusme += ((o.durum === 'baygin' ? 1 : 0) - this.dusme) * yumusat(o.durum === 'baygin' ? 5 : 60, dt);
    const alt = Math.min(dt, 0.033);
    this.yayHizi += (-this.yay * 190 - this.yayHizi * 19) * alt;
    this.yay = sinirla(this.yay + this.yayHizi * alt, -0.34, 0.05);
    if (oturus) { this.otur(oturus, ellerNerede!); return; }
    this.kok.updateMatrixWorld(true);
    this.pozla(o);
  }

  /** Eldeki silahın modelini ve duruş oranlarını günceller. Yüzerken, tırmanırken ve araçta silah görünmez. */
  private silahHazirla(o: Beden, dt: number, s: SilahPozu | null): void {
    const acik = !!s && !o.tirmanis && o.durum !== 'yuzuyor' && o.durum !== 'baygin';
    if (s && s.ad !== this.silah?.ad) {
      this.silah?.m.removeFromParent();
      this.silah = { ad: s.ad, m: silahModeli(s.ad) };
      this.kok.add(this.silah.m);
      this.silahW = Math.min(this.silahW, 0.4);
    }
    this.silahW += ((acik ? 1 : 0) - this.silahW) * yumusat(acik ? 12 : 20, dt);
    this.nisanW += ((s?.nisan ? 1 : 0) - this.nisanW) * yumusat(s?.nisan ? 17 : 7, dt);
    this.tepme += -this.tepme * yumusat(15, dt);
    this.silahPozu = s;
    if (this.silah) this.silah.m.visible = this.silahW > 0.35;
  }
  private silahPozu: SilahPozu | null = null;

  /** Gövdeyi nişana çevirir, silahı yerine koyar, elleri silaha götürür. */
  private silahla(o: Beden): void {
    if (!this.silah || this.silahW < 0.02) return;
    const olcu = SILAH_OLCU[this.silah.ad], p = this.silahPozu, ileri = new THREE.Vector3(Math.sin(o.yon), 0, Math.cos(o.yon));
    silahTut(this.kemik, this.eller, { olcu, ileri, egim: p?.egim ?? 0, nisan: this.nisanW * (1 - this.hava * 0.3), agirlik: this.silahW, tepme: this.tepme, dolma: p?.dolma ?? 0 }, this.silahK, this.silahD);
    const ters = this.kok.quaternion.clone().invert();
    this.silah.m.position.copy(this.silahK).sub(this.kok.position).applyQuaternion(ters);
    this.silah.m.quaternion.copy(ters.multiply(this.silahD));
  }

  private otur(p: OturusPozu, ellerNerede: (sol: boolean, hedef: THREE.Vector3) => void): void {
    const K = this.kemik, w = p.w, yer = (k: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(k.matrixWorld);
    const don = (k: THREE.Object3D, eksen: THREE.Vector3, aci: number) => dunyadaDondur(k, new THREE.Quaternion().setFromAxisAngle(eksen, aci));
    // Önce ayakta duruş: ayakların yerden kalktığı noktalar buradan alınır.
    this.kok.position.copy(p.ayakta);
    this.kok.rotation.set(0, p.ayaktaYon, 0);
    this.kok.updateMatrixWorld(true);
    const yerSol = yer(K.L_Foot), yerSag = yer(K.R_Foot), kalca0 = yer(K.kok), ters = this.kok.quaternion.clone().invert();
    const kalcaYerel = kalca0.clone().sub(this.kok.position).applyQuaternion(ters);
    this.kok.quaternion.slerp(p.donus, w);
    this.kok.position.copy(kalca0).lerp(p.kalca, Math.min(1, w * 12)).sub(kalcaYerel.applyQuaternion(this.kok.quaternion));
    this.kok.updateMatrixWorld(true);
    const eksen = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(this.kok.quaternion);
    const ileri = eksen(0, 0, 1), sag = eksen(-1, 0, 0), yukari = eksen(0, 1, 0);
    // Artı açı geriye yaslar, eksi açı öne eğer.
    don(K.Spine, sag, p.yaslan * w - 0.68 * p.egil);
    don(K.Spine1, sag, p.yaslan * 0.46 * w - 0.3 * p.egil);
    for (const [k, q] of this.duzBas) K[k].quaternion.slerp(q, w * 0.85);
    don(K.Neck, sag, -1.08 * p.yaslan * w + 0.35 * p.egil);

    const diz = ileri.clone().multiplyScalar(0.55).add(yukari);
    for (const [y, bas, son, k, s] of [['L_', yerSol, p.ayaklar.sol, p.ayaklar.solK, -1], ['R_', yerSag, p.ayaklar.sag, p.ayaklar.sagK, 1]] as const) {
      const h = bas.clone().lerp(son, k);
      h.y += Math.sin(k * Math.PI) * 0.16;
      ikiKemikIK(K[y + 'Thigh'], K[y + 'Calf'], K[y + 'Foot'], h, diz.clone().addScaledVector(sag, s * 0.12), 1);
    }
    const el = (y: 'L_' | 'R_', hedef: THREE.Vector3, kutup: THREE.Vector3, g: number) => {
      const bilek = K[y + 'Hand'].quaternion.clone();
      ikiKemikIK(K[y + 'UpperArm'], K[y + 'Forearm'], K[y + 'Hand'], hedef, kutup, g);
      K[y + 'Hand'].quaternion.copy(bilek);
      K[y + 'Hand'].updateWorldMatrix(false, true);
    };
    if (p.kapiEl > 0.01) el(p.kapiSagEl ? 'R_' : 'L_', p.kapiKolu, new THREE.Vector3(0, -1, 0), p.kapiEl);
    if (p.simit > 0.01) {
      for (const [y, s] of [['L_', -1], ['R_', 1]] as const) {
        const h = new THREE.Vector3();
        ellerNerede(s < 0, h);
        h.addScaledVector(ileri, -0.05).addScaledVector(yukari, 0.012);
        el(y, h, yukari.clone().multiplyScalar(-1).addScaledVector(sag, s * 0.55), p.simit);
        PARMAK.forEach((ad, i) => K[y + ad]?.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(Z_EKSENI, PARMAK_ACISI[i % 3] * p.simit)));
      }
    }
  }

  /** Kurbağalama yüzüş; dururken dik durup elleriyle suyu iter. */
  private yuzPozu(w: number, ileri: THREE.Vector3, sag: THREE.Vector3, yer: (k: THREE.Object3D) => THREE.Vector3, don: (k: THREE.Object3D, e: THREE.Vector3, a: number) => void): void {
    const K = this.kemik, y = this.yuzuk, f = this.kulac, aci = (0.16 + 1.12 * y) * w, GOGUS = 1.36;
    // Gövde göğüs hizasından öne yatar; göğüs su yüzeyinin hemen altında kalır.
    const ust = new THREE.Vector3(0, Math.cos(aci), 0).addScaledVector(ileri, Math.sin(aci)), on = ileri.clone().multiplyScalar(Math.cos(aci)).add(new THREE.Vector3(0, -Math.sin(aci), 0));
    const cekis = Math.sin(f * Math.PI * 2);
    this.kok.position.y += (GOGUS + 0.02 + 0.03 * cekis) * w;
    this.kok.position.addScaledVector(ust, -GOGUS * w);
    this.kok.rotation.order = 'YXZ';
    this.kok.rotation.x = aci;
    this.kok.updateMatrixWorld(true);
    don(K.Neck, sag, 0.42 * aci);
    don(K.Head, sag, 0.34 * aci);
    // Kol: ileri uzan → yana aç → göğse topla. Bacak: topla → it → uzat.
    const ar = (n: readonly (readonly [number, number, number])[]) => { const t = f * n.length, i = Math.floor(t), a = n[i % n.length], b = n[(i + 1) % n.length], k = yumusakAdim(0, 1, t - i); return a.map((x, j) => x + (b[j] - x) * k); };
    const kolY = ar([[0.08, 0.56, 0.1], [0.42, 0.34, 0.12], [0.36, 0.02, 0.3], [0.06, 0.02, 0.34]]), kolD = ar([[0.3, -0.12, 0.42], [0.5, -0.16, 0.26], [0.42, -0.24, 0.3], [0.24, -0.16, 0.42]]);
    const bacY = ar([[0.09, -0.84, 0], [0.09, -0.84, 0.02], [0.24, -0.46, 0.02], [0.36, -0.62, 0.02]]), bacD = ar([[0.14, -0.78, 0.12], [0.2, -0.7, 0.1], [0.16, -0.76, -0.04], [0.12, -0.8, 0.02]]);
    const nokta = (m: THREE.Vector3, s: number, a: number[], b: number[]) => { const q = a.map((x, i) => b[i] + (x - b[i]) * y); return m.addScaledVector(sag, s * q[0]).addScaledVector(ust, q[1]).addScaledVector(on, q[2]); };
    for (const [ad, s] of [['L_', -1], ['R_', 1]] as const) {
      ikiKemikIK(K[ad + 'UpperArm'], K[ad + 'Forearm'], K[ad + 'Hand'], nokta(yer(K[ad + 'UpperArm']), s, kolY, kolD), on.clone().multiplyScalar(0.4).addScaledVector(sag, s).addScaledVector(ust, -0.5), w);
      ikiKemikIK(K[ad + 'Thigh'], K[ad + 'Calf'], K[ad + 'Foot'], nokta(yer(K[ad + 'Thigh']), s, bacY, bacD), on.clone().addScaledVector(sag, s * 0.9), w);
      don(K[ad + 'Foot'], sag, -0.75 * y * w);
    }
  }

  /** Gard ve dört yumruk: sol, sağ, sol, sağ. p: hareketin neresinde (0–1). */
  private yumrukPozu(p: number, ileri: THREE.Vector3, sag: THREE.Vector3, yer: (k: THREE.Object3D) => THREE.Vector3, don: (k: THREE.Object3D, e: THREE.Vector3, a: number) => void): void {
    const K = this.kemik, DIK = new THREE.Vector3(0, 1, 0), w = yumusakAdim(0, 0.14, p) * (1 - yumusakAdim(0.86, 1, p)), f = sinirla((p - 0.16) / 0.66, 0, 0.999) * 4, no = Math.floor(f), v = Math.sin(yumusakAdim(0.05, 0.95, f - no) * Math.PI) ** 1.5, sol = no % 2 === 0;
    const ayakSol = yer(K.L_Foot).addScaledVector(ileri, 0.17 * w), ayakSag = yer(K.R_Foot).addScaledVector(ileri, -0.15 * w);
    K.kok.position.y -= 6.5 * w;
    K.kok.updateWorldMatrix(true, true);
    don(K.Spine1, sag, -0.16 * w);
    don(K.Spine1, DIK, (sol ? -1 : 1) * 0.42 * v * w);
    don(K.Neck, DIK, (sol ? 1 : -1) * 0.34 * v * w);
    ikiKemikIK(K.L_Thigh, K.L_Calf, K.L_Foot, ayakSol, ileri);
    ikiKemikIK(K.R_Thigh, K.R_Calf, K.R_Foot, ayakSag, ileri);
    const gogus = yer(K.R_UpperArm).add(yer(K.L_UpperArm)).multiplyScalar(0.5);
    for (const [y, s, e] of [['L_', -1, this.eller.sol], ['R_', 1, this.eller.sag]] as const) {
      const atan = sol === s < 0 ? v : 0, yan = sag.clone().multiplyScalar(s), hedef = gogus.clone().addScaledVector(yan, 0.075 - 0.045 * atan).addScaledVector(ileri, 0.29 + 0.34 * atan + (s < 0 ? 0.05 : 0)).addScaledVector(DIK, 0.13 + 0.02 * atan);
      // Gardda yumruklar çeneyi korur, avuçlar birbirine bakar; vururken avuç yere döner.
      elKoy(K, y, e, hedef, ileri.clone().addScaledVector(DIK, 0.9 * (1 - atan)), yan.clone().multiplyScalar(-(1 - atan)).addScaledVector(DIK, -atan * 1.2), yan.clone().multiplyScalar(0.5).addScaledVector(DIK, -1), w, 1.75);
    }
  }

  /** Öne takla: çömelir, toplanıp bir tam tur döner, ayağa kalkar. p: hareketin neresinde (0–1). */
  private yuvarlanPozu(p: number, ileri: THREE.Vector3, sag: THREE.Vector3, yer: (k: THREE.Object3D) => THREE.Vector3, don: (k: THREE.Object3D, e: THREE.Vector3, a: number) => void): void {
    const K = this.kemik, w = yumusakAdim(0, 0.24, p) * (1 - yumusakAdim(0.74, 1, p)), aci = Math.PI * 2 * yumusakAdim(0.14, 0.8, p), taban = this.kok.position.y, kalca = yer(K.kok);
    const ust = new THREE.Vector3(0, Math.cos(aci), 0).addScaledVector(ileri, Math.sin(aci)), on = ileri.clone().multiplyScalar(Math.cos(aci)).add(new THREE.Vector3(0, -Math.sin(aci), 0));
    this.kok.rotation.order = 'YXZ';
    this.kok.rotation.x = aci;
    this.kok.updateMatrixWorld(true);
    // Toplanmış beden, ortası yerden 40 cm yukarıda duran bir top gibi döner.
    const hedef = kalca.clone().lerp(new THREE.Vector3(kalca.x, taban + 0.4, kalca.z).addScaledVector(ust, -0.13).addScaledVector(on, -0.12), w);
    this.kok.position.add(hedef.sub(yer(K.kok)));
    this.kok.updateMatrixWorld(true);
    for (const [k, a] of [['Spine', 0.5], ['Spine1', 0.5], ['Spine2', 0.25], ['Neck', 0.55], ['Head', 0.35]] as const) if (K[k]) don(K[k], sag, -a * w);
    for (const [y, s] of [['L_', -1], ['R_', 1]] as const) {
      const bacak = yer(K[y + 'Thigh']);
      ikiKemikIK(K[y + 'Thigh'], K[y + 'Calf'], K[y + 'Foot'], bacak.clone().addScaledVector(on, 0.17).addScaledVector(ust, -0.2).addScaledVector(sag, s * 0.02), on.clone().addScaledVector(ust, 0.9).addScaledVector(sag, s * 0.15), w);
      ikiKemikIK(K[y + 'UpperArm'], K[y + 'Forearm'], K[y + 'Hand'], bacak.addScaledVector(on, 0.4).addScaledVector(ust, 0.0).addScaledVector(sag, s * 0.07), on.clone().multiplyScalar(0.3).addScaledVector(sag, s).addScaledVector(ust, -0.3), w);
    }
  }

  private pozla(o: Beden): void {
    const K = this.kemik, ileri = new THREE.Vector3(Math.sin(o.yon), 0, Math.cos(o.yon)), sag = new THREE.Vector3(-ileri.z, 0, ileri.x);
    const yer = (k: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(k.matrixWorld);
    const don = (k: THREE.Object3D, eksen: THREE.Vector3, aci: number) => dunyadaDondur(k, new THREE.Quaternion().setFromAxisAngle(eksen, aci));
    const ayakSol = yer(K.L_Foot), ayakSag = yer(K.R_Foot);
    if (Math.abs(this.bacak) > 0.01) don(K.Spine, new THREE.Vector3(0, 1, 0), -this.bacak);

    // Eğik yürüyüş ve yere iniş: kalça alçalır, ayaklar yerinde kalır.
    const alcal = this.egikYuru * 0.27 - Math.min(0, this.yay) * (1 - this.hava);
    if (alcal > 0.002) {
      K.kok.position.y -= alcal * 100;
      K.kok.updateWorldMatrix(true, true);
      don(K.Spine1, sag, -(this.egikYuru * 0.5 + alcal * 0.35));
      don(K.Neck, sag, this.egikYuru * 0.38);
      ikiKemikIK(K.L_Thigh, K.L_Calf, K.L_Foot, ayakSol, ileri);
      ikiKemikIK(K.R_Thigh, K.R_Calf, K.R_Foot, ayakSag, ileri);
    }

    if (this.yuzme > 0.01) this.yuzPozu(this.yuzme * (1 - this.tirman), ileri, sag, yer, don);

    if (this.hava > 0.01) {
      const w = this.hava * (1 - this.tirman), kalca = yer(K.kok), duser = yumusakAdim(0.1, 0.9, o.havaSuresi);
      const hedef = (yan: number, on: number, asagi: number) => kalca.clone().addScaledVector(sag, yan).addScaledVector(ileri, on).add(new THREE.Vector3(0, -asagi, 0));
      ikiKemikIK(K.L_Thigh, K.L_Calf, K.L_Foot, hedef(-0.11, 0.2 - duser * 0.1, 0.6 + duser * 0.14), ileri, w);
      ikiKemikIK(K.R_Thigh, K.R_Calf, K.R_Foot, hedef(0.11, -0.16 + duser * 0.12, 0.74 + duser * 0.03), ileri, w);
      don(K.Spine1, sag, -0.13 * w);
      don(K.L_UpperArm, ileri, -(0.42 + duser * 0.3) * w);
      don(K.R_UpperArm, ileri, (0.42 + duser * 0.3) * w);
      don(K.L_Forearm, sag, 0.45 * w);
      don(K.R_Forearm, sag, 0.45 * w);
    }

    if (o.itme > 0 && this.hava < 0.5) {
      // İtme: eller göğüs hizasından öne uzanır, gövde hafifçe eğilir.
      const w = Math.sin(Math.min(1, (1 - o.itme) * 1.15) * Math.PI), gogus = yer(K.Spine1);
      don(K.Spine1, sag, -0.22 * w);
      for (const [y, s] of [['L_', -1], ['R_', 1]] as const) ikiKemikIK(K[y + 'UpperArm'], K[y + 'Forearm'], K[y + 'Hand'], gogus.clone().addScaledVector(ileri, 0.28 + 0.36 * w).addScaledVector(sag, s * 0.17).add(new THREE.Vector3(0, 0.14, 0)), sag.clone().multiplyScalar(s).add(new THREE.Vector3(0, -0.8, 0)), Math.min(1, w * 1.6));
    }

    if (o.belde && o.belde > 0.01) {
      // Eller belde: avuçlar kalçaya, dirsekler yana ve biraz arkaya bakar.
      for (const [y, s, e] of [['L_', -1, this.eller.sol], ['R_', 1, this.eller.sag]] as const) {
        const yan = sag.clone().multiplyScalar(s);
        elKoy(K, y, e, yer(K.kok).addScaledVector(yan, 0.165).addScaledVector(ileri, 0.075).add(new THREE.Vector3(0, 0.1, 0)), ileri.clone().addScaledVector(yan, -0.25).add(new THREE.Vector3(0, -0.45, 0)), yan.clone().negate(), yan.clone().addScaledVector(ileri, -0.45), o.belde, 0.35);
      }
    }
    if (o.selam && o.selam > 0.01) {
      // El sallama: sağ el baş hizasında iki yana gider gelir, avuç öne bakar.
      this.sallama += this.adim * 8.5;
      const a = Math.sin(this.sallama) * 0.42, ust = new THREE.Vector3(0, Math.cos(a), 0).addScaledVector(sag, Math.sin(a));
      const dirsek = yer(K.R_UpperArm).addScaledVector(sag, 0.2).addScaledVector(ileri, 0.1).add(new THREE.Vector3(0, -0.06, 0));
      elKoy(K, 'R_', this.eller.sag, dirsek.addScaledVector(ust, 0.36), ust, ileri, sag.clone().add(new THREE.Vector3(0, -1.2, 0)), o.selam, 0.08);
      don(K.Head, ileri, 0.07 * o.selam);
    }

    if (o.yumruk) this.yumrukPozu(o.yumruk, ileri, sag, yer, don);
    if (o.yuvarlan) this.yuvarlanPozu(o.yuvarlan, ileri, sag, yer, don);

    if (this.tirman > 0.01 && o.tirmanis) {
      const { kenar, yon, t } = o.tirmanis, w = this.tirman;
      const yan = new THREE.Vector3(-yon.z, 0, yon.x), asagi = new THREE.Vector3(0, -1, 0);
      don(K.Spine1, yan, -0.35 * w * yumusakAdim(0.2, 0.55, t) * (1 - yumusakAdim(0.75, 1, t)));
      const birak = 1 - yumusakAdim(0.72, 0.92, t);
      for (const [y, s] of [['L_', -1], ['R_', 1]] as const) {
        const el = kenar.clone().addScaledVector(yan, s * 0.24).addScaledVector(yon, 0.05).add(new THREE.Vector3(0, 0.05, 0));
        ikiKemikIK(K[y + 'UpperArm'], K[y + 'Forearm'], K[y + 'Hand'], el, asagi.clone().addScaledVector(yan, s * 0.8).addScaledVector(yon, -0.5), w * birak);
      }
      // Önce ayaklar duvara basar, sonra sırayla üste çıkar.
      const duvarda = (s: number, h: number) => { const p = kenar.clone().addScaledVector(yan, s * 0.12).addScaledVector(yon, -0.14); p.y = Math.max(o.tirmanis!.bas.y + 0.1, Math.min(kenar.y - 0.12, o.konum.y + h)); return p; };
      const ustte = (s: number, d: number) => kenar.clone().addScaledVector(yan, s * 0.11).addScaledVector(yon, d).add(new THREE.Vector3(0, 0.11, 0));
      const dizYonu = yon.clone().add(new THREE.Vector3(0, 0.35, 0));
      const kSag = yumusakAdim(0.42, 0.68, t), kSol = yumusakAdim(0.68, 0.95, t);
      const kavis = (p: THREE.Vector3, k: number) => { p.y += Math.sin(k * Math.PI) * 0.16; return p; };
      ikiKemikIK(K.R_Thigh, K.R_Calf, K.R_Foot, kavis(duvarda(1, 0.32).lerp(ustte(1, 0.2), kSag), kSag), dizYonu, w * (1 - yumusakAdim(0.9, 1, t)));
      ikiKemikIK(K.L_Thigh, K.L_Calf, K.L_Foot, kavis(duvarda(-1, 0.12).lerp(ustte(-1, 0.16), kSol), kSol), dizYonu, w * (1 - yumusakAdim(0.94, 1, t)));
    }

    if (!o.yumruk && !o.yuvarlan) this.silahla(o);

    if (this.dusme > 0.01) {
      this.kok.rotation.x = -this.dusme * 1.45;
      this.kok.position.y += this.dusme * 0.12;
      this.kok.rotation.order = 'YXZ';
      this.kok.updateMatrixWorld(true);
    }
  }
}
