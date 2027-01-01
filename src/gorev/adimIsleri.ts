import * as THREE from 'three';
import fotolar from '../veri/fotolar.json';
import garaj from '../veri/garaj.json';
import { Arac, ARACLAR, PARK } from '../arac/arac';
import { Ekip } from '../aranma/ekip';
import { sinirla } from '../cekirdek/matematik';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { yolKiyisi, yoldaYer } from '../dunya/baslangic';
import { ADIM } from '../dunya/fizik';
import { yolY, zeminY } from '../dunya/harita';
import { rotaBul } from '../dunya/rota';
import { yuzeyBul } from '../dunya/yuzey';
import type { Yaya } from '../yaya/yayalar';
import { yarisNo, type Adim } from './adim';
import { AdimIsi, type AdimIstemi, type SahaOrtami, type Yer2 } from './adimIsi';
import { halatModeli, nesneModeli } from './nesneler';

const iki = (n: readonly [number, number]): Yer2 => ({ x: n[0], z: n[1] });
const YUKARI = new THREE.Vector3(0, 1, 0);

/** Bir yere git: araçla dur, yaya var ya da nasıl istersen. */
export class GitIsi extends AdimIsi {
  private y = iki(this.a.yer!);
  private r = this.a.r ?? 6;
  hedef(): Yer2 { return this.y; }
  override get isaretR(): number { return Math.min(6, this.r * 0.55); }
  override adimla(): void {
    if (this.uzak(this.y) > this.r) return;
    const nasil = this.a.nasil ?? 'her';
    // Dar yerde durmak gerekir; geniş alandan geçmek yeter.
    if (nasil === 'yaya' ? this.yaya : nasil === 'arac' ? this.surus && (this.r > 20 || this.o.arac.kmsa < 8) : this.yaya || (this.surus && this.o.arac.kmsa < 8)) this.bitti = true;
  }
}

/** Noktalardaki eşyaları yürüyerek toplama. */
export class ToplaIsi extends AdimIsi {
  private kalan = this.a.noktalar!.map((n) => {
    const m = nesneModeli(this.a.nesne ?? 'kagit'), y = zeminY(n[0], n[1]);
    m.position.set(n[0], y + 0.5, n[1]);
    this.o.sahne.add(m);
    return { x: n[0], z: n[1], y, m };
  });
  private toplam = this.kalan.length;
  private zaman = 0;
  private get enYakin() { return this.kalan.reduce((a, b) => (this.uzak(b) < this.uzak(a) ? b : a)); }
  hedef(): Yer2 | null { return this.kalan.length ? this.enYakin : null; }
  override noktalar(): Yer2[] { return this.kalan; }
  override get isaretR(): number { return 0.7; }
  override bilgi(): string { return this.toplam > 1 ? t('is.sayac', { no: this.toplam - this.kalan.length, toplam: this.toplam }) : ''; }
  override adimla(): void {
    if (!this.kalan.length || !this.yaya) return;
    const e = this.enYakin;
    if (this.uzak(e) > 1.35) return;
    e.m.removeFromParent();
    this.kalan.splice(this.kalan.indexOf(e), 1);
    this.o.ses('al');
    if (!this.kalan.length) this.bitti = true;
  }
  override kare(dt: number): void {
    this.zaman += dt;
    this.kalan.forEach((k, i) => { k.m.rotation.y = this.zaman * 1.3 + i; k.m.position.y = k.y + 0.55 + Math.sin(this.zaman * 2 + i) * 0.06; });
  }
  override temizle(): void { for (const k of this.kalan) k.m.removeFromParent(); }
}

/** Saklı eşyayı "soğuk, ılık, sıcak" ipucuyla bulma. */
export class AraIsi extends AdimIsi {
  private y = iki(this.a.noktalar![0]);
  private m = nesneModeli(this.a.nesne ?? 'canta');
  private zaman = 0;
  private sinyal = 0;
  constructor(a: Adim, o: SahaOrtami) { super(a, o); this.m.position.set(this.y.x, zeminY(this.y.x, this.y.z) + 0.3, this.y.z); this.m.visible = false; o.sahne.add(this.m); }
  /** Aranacak alanın ortası uzaktayken yol gösterilir; alana girince yalnız ipucu kalır. */
  hedef(): Yer2 | null { const m = iki(this.a.yer!); return this.uzak(m) > 75 ? m : null; }
  override get isaretR(): number { return 0; }
  private get derece(): 0 | 1 | 2 | 3 { const u = this.uzak(this.y); return u < 9 ? 3 : u < 22 ? 2 : u < 48 ? 1 : 0; }
  override bilgi(): string { return t(`is.sicak${this.derece}` as 'is.sicak0'); }
  override adimla(): void {
    const u = this.uzak(this.y);
    if ((this.sinyal -= ADIM) <= 0 && u < 48) { this.sinyal = sinirla(u / 14, 0.25, 2.6); this.o.ses('sinyal'); }
    if (this.yaya && u < 1.4) { this.o.ses('al'); this.bitti = true; }
  }
  override kare(dt: number): void { this.zaman += dt; this.m.visible = this.uzak(this.y) < 10; this.m.rotation.y = this.zaman; this.m.position.y = zeminY(this.y.x, this.y.z) + 0.35 + Math.sin(this.zaman * 2) * 0.05; }
  override temizle(): void { this.m.removeFromParent(); }
}

/** Yanında bekleyen, sonra oyuncunun aracının arkasına takılan araç. */
export class CekIsi extends AdimIsi {
  private y = iki(this.a.yer!);
  private cekilen: Arac;
  private bagli = false;
  private ip = halatModeli();
  private yon = new THREE.Vector3();
  private p = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();

  constructor(a: Adim, o: SahaOrtami) {
    super(a, o);
    const c = a.cekilen!, y = yoldaYer(c.yer[0], c.yer[1]);
    this.cekilen = new Arac(o.fizik, c.tur, { konum: y.konum, yon: y.yon });
    this.cekilen.durum.hasar = 60;
    this.araclar.push({ arac: this.cekilen, renk: c.renk ?? ARACLAR[c.tur].boya });
    this.ip.visible = false;
    o.sahne.add(this.ip);
  }
  /** Çekilen aracın ön ucu (bağlı değilken pikabın yanaşacağı yer). */
  private get onu(): THREE.Vector3 { return this.cekilen.nokta(0, 0, this.cekilen.veri.olcu.on + 0.35 - this.o.arac.veri.olcu.arka + 1.2, this.v); }
  hedef(): Yer2 { if (this.bagli) return this.y; const k = this.onu; return { x: k.x, z: k.z }; }
  override metin(): MetinAnahtari { return (this.bagli ? this.a.hedef2 : this.a.hedef) as MetinAnahtari; }
  override get isaretR(): number { return this.bagli ? 4 : 1.6; }
  override get gazPayi(): number { return this.bagli ? 0.8 : 1; }
  override get kameraPayi(): number { const O = this.cekilen.veri.olcu; return this.bagli ? O.on - O.arka + 1.6 : 0; }
  /** Pikabın arkası, çekilen aracın burnuna yeterince yakın mı? */
  private get baglanir(): boolean {
    const A = this.o.arac, k = A.nokta(0, 0, A.veri.olcu.arka, new THREE.Vector3()), b = this.cekilen.nokta(0, 0, this.cekilen.veri.olcu.on, new THREE.Vector3());
    return this.surus && A.kmsa < 4 && Math.hypot(k.x - b.x, k.z - b.z) < 5.5;
  }
  override istem(): AdimIstemi | null { return !this.bagli && this.baglanir ? { yazi: t('is.bagla'), simge: 'halat', is: () => this.bagla() } : null; }
  private bagla(): void {
    this.bagli = true;
    this.cekilen.govde.setEnabled(false);
    this.p.copy(this.cekilen.govde.translation() as THREE.Vector3);
    this.o.ses('halat');
  }
  /** Çekilen aracın dingilinden bağlantı yerine uzaklık. */
  private get boy(): number { return this.cekilen.veri.olcu.on + 1.7; }
  override adimla(): void {
    const C = this.cekilen;
    if (!this.bagli) { C.adimla(PARK, yuzeyBul); return; }
    const A = this.o.arac, g = A.govde.translation(), qa = this.q.copy(A.govde.rotation() as THREE.Quaternion), kanca = this.v.set(0, 0, A.veri.olcu.arka - 0.05).applyQuaternion(qa).add(g as THREE.Vector3), ileriX = Math.sin(A.yon), ileriZ = Math.cos(A.yon), once = this.p.clone();
    let dx = kanca.x - this.p.x, dz = kanca.z - this.p.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    // Geri giderken çekilen araç katlanıp pikabın içine girmesin.
    const uyum = dx * ileriX + dz * ileriZ;
    if (uyum < 0.25) { const yan = Math.sign(ileriX * dz - ileriZ * dx) || 1, a = Math.atan2(ileriX, ileriZ) - yan * 1.31; dx = Math.sin(a); dz = Math.cos(a); }
    this.p.set(kanca.x - dx * this.boy, 0, kanca.z - dz * this.boy);
    const T = C.veri.teker, on = yolY(this.p.x + dx * T.on, this.p.z + dz * T.on), arka = yolY(this.p.x + dx * T.arka, this.p.z + dz * T.arka);
    this.p.y = (on * -T.arka + arka * T.on) / (T.on - T.arka) + 0.01;
    this.yon.set(dx, 0, dz);
    const q = new THREE.Quaternion().setFromAxisAngle(YUKARI, Math.atan2(dx, dz)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan2(on - arka, T.on - T.arka)));
    C.surukle(this.p, q, (this.p.x - once.x) * dx + (this.p.z - once.z) * dz);
    if (this.surus && A.kmsa < 5 && this.uzak(this.y) < (this.a.r ?? 8)) { this.bitti = true; this.o.ses('halat'); }
  }
  override kare(_dt: number, ara: number): void {
    this.cekilen.araDeger(ara);
    this.ip.visible = this.bagli;
    if (!this.bagli) return;
    const A = this.o.arac, a = A.nokta(0, 0.5, A.veri.olcu.arka), b = this.cekilen.nokta(0, 0.45, this.cekilen.veri.olcu.on);
    this.ip.position.copy(a).add(b).multiplyScalar(0.5);
    this.ip.lookAt(b);
    this.ip.scale.set(1, 1, a.distanceTo(b));
  }
  override temizle(): void { this.ip.removeFromParent(); this.o.fizik.dunya.removeRigidBody(this.cekilen.govde); }
}

export type FotoKonusu = keyof typeof fotolar;
/** Yapıların fotoğrafını çekme; sıra serbesttir. */
export class FotoIsi extends AdimIsi {
  private kalan = (this.a.konular as FotoKonusu[]).slice();
  private toplam = this.kalan.length;
  yildiz = 0;
  private uz(k: FotoKonusu): number { return this.uzak({ x: fotolar[k].x, z: fotolar[k].z }) - fotolar[k].yaricap; }
  private get enYakin(): FotoKonusu | undefined { return this.kalan.slice().sort((a, b) => this.uz(a) - this.uz(b))[0]; }
  hedef(): Yer2 | null { const k = this.enYakin; return k ? iki(fotolar[k].yer as [number, number]) : null; }
  override noktalar(): Yer2[] { return this.kalan.map((k) => iki(fotolar[k].yer as [number, number])); }
  override bilgi(): string { const k = this.enYakin; return `${k ? t(fotolar[k].ad as MetinAnahtari) : ''}  ${t('is.sayac', { no: this.toplam - this.kalan.length, toplam: this.toplam })}`; }
  override istem(): AdimIstemi | null {
    const k = this.enYakin;
    if (!k || !this.yaya || this.uz(k) > fotolar[k].enCok - fotolar[k].yaricap) return null;
    return { yazi: t('is.fotoCek', { ad: t(fotolar[k].ad as MetinAnahtari) }), simge: 'foto', is: () => this.o.foto.ac(k, (y) => this.cekildi(k, y)) };
  }
  private cekildi(k: FotoKonusu, yildiz: number): void {
    this.yildiz += yildiz;
    this.kalan.splice(this.kalan.indexOf(k), 1);
    if (!this.kalan.length) this.bitti = true;
  }
  override temizle(): void { this.o.foto.kapat(); }
}

/** Bilgisayarın sürdüğü aracı fark edilmeden izleme. */
export class TakipIsi extends AdimIsi {
  private ekip: Ekip;
  private son = iki(this.a.takip!.son);
  private uzakZ = 0;
  private yakinZ = 0;
  constructor(a: Adim, o: SahaOrtami) {
    super(a, o);
    const T = a.takip!, y = yoldaYer(T.bas[0], T.bas[1]), r = rotaBul(T.bas, T.son, true).noktalar, n = r.find((p) => Math.hypot(p[0] - y.konum.x, p[1] - y.konum.z) > 12);
    // Gideceği yöne bakarak durur.
    if (n && (n[0] - y.konum.x) * Math.sin(y.yon) + (n[1] - y.konum.z) * Math.cos(y.yon) < 0) y.yon += Math.PI;
    const arac = new Arac(o.fizik, T.tur, y);
    this.ekip = new Ekip(arac);
    this.ekip.hedef = this.son;
    this.araclar.push({ arac, renk: T.renk ?? arac.veri.boya });
  }
  private get mesafe(): number { const k = this.ekip.arac.konum; return this.uzak({ x: k.x, z: k.z }); }
  hedef(): Yer2 { const k = this.ekip.arac.konum; return { x: k.x, z: k.z }; }
  override get isaretR(): number { return 0; }
  override get kotu(): boolean { const m = this.mesafe; return m < 13 || m > 85; }
  override bilgi(): string { const m = this.mesafe; return t(m < 13 ? 'is.cokYakin' : m > 85 ? 'is.kaciyor' : 'is.iyiUzaklik'); }
  override adimla(): void {
    const m = this.mesafe, a = this.ekip.arac, k = a.konum, engel = this.o.yasam().trafik.araclar.filter((q) => Math.abs(q.x - k.x) + Math.abs(q.z - k.z) < 40);
    // Oyuncu geride kalınca yavaşlar, sıkıştırınca hızlanır.
    a.adimla(this.ekip.komut(null, false, m > 75 ? 2.5 : m > 50 ? 6 : m < 16 ? 14 : 11, 0, engel), yuzeyBul);
    if (!this.ekip.hedef) { this.bitti = true; return; }
    this.uzakZ = m > 130 ? this.uzakZ + ADIM : 0;
    this.yakinZ = m < 9 ? this.yakinZ + ADIM : Math.max(0, this.yakinZ - ADIM);
    if (this.uzakZ > 9) this.neden = 'kacti';
    if (this.yakinZ > 3) this.neden = 'farkedildi';
  }
  override kare(_dt: number, ara: number): void { this.ekip.arac.araDeger(ara); }
  override temizle(): void { this.o.fizik.dunya.removeRigidBody(this.ekip.arac.govde); }
}

const HURDACILAR = [{ model: 0 as const, ust: '5c4a3a', alt: '2c2b2a', sac: '1d1612', sapka: 1 as const, biyik: true }, { model: 0 as const, ust: '3b4a56', alt: '37322c', sac: '2a211b', biyik: false }, { model: 0 as const, ust: '6b5f3a', alt: '26282b', sac: '15110e', sapka: 1 as const }];
/** Yolu kesenleri iterek uzaklaştırma. Kansızdır: itilen geri çekilir, sonunda vazgeçip gider. */
export class ItIsi extends AdimIsi {
  private l = this.a.noktalar!.map((n, i) => ({ k: this.o.yasam().yayalar.misafirGetir(n[0], n[1], 0, HURDACILAR[i % HURDACILAR.length]), ev: iki(n), guc: 3, bekle: 1 + i * 0.6, kacti: false }));
  private toplam = this.l.length;
  private get ayakta() { return this.l.filter((h) => !h.kacti); }
  hedef(): Yer2 | null { const h = this.ayakta[0]; return h ? { x: h.k.x, z: h.k.z } : null; }
  override noktalar(): Yer2[] { return this.ayakta.map((h) => ({ x: h.k.x, z: h.k.z })); }
  override get isaretR(): number { return 0.8; }
  override bilgi(): string { return t('is.sayac', { no: this.toplam - this.ayakta.length, toplam: this.toplam }); }
  /** Oyuncu birini itti. */
  itildi(k: Yaya): void {
    const h = this.l.find((x) => x.k === k);
    if (!h || h.kacti) return;
    h.bekle = 2;
    if (--h.guc > 0) return;
    h.kacti = true;
    this.o.bildir(t('is.vazgecti'));
    if (!this.ayakta.length) this.bitti = true;
  }
  override adimla(): void {
    const o = this.o.oyuncu;
    for (const h of this.l) {
      const k = h.k, dx = o.konum.x - k.x, dz = o.konum.z - k.z, d = Math.hypot(dx, dz) || 1;
      h.bekle -= ADIM;
      if (h.kacti) { if (!k.yol && k.v < 0.3) k.yol = { x: h.ev.x - (dx / d) * 9, z: h.ev.z - (dz / d) * 9, hiz: 3.2 }; k.hedefYon = null; continue; }
      const gelir = this.yaya && d < 11 && Math.hypot(k.x - h.ev.x, k.z - h.ev.z) < 12;
      k.hedefYon = d < 14 ? Math.atan2(dx, dz) : null;
      k.yol = gelir ? (d > 1.15 ? { x: o.konum.x - (dx / d) * 0.95, z: o.konum.z - (dz / d) * 0.95, hiz: 2 } : null) : Math.hypot(k.x - h.ev.x, k.z - h.ev.z) > 0.5 ? { ...h.ev, hiz: 1.5 } : null;
      if (!gelir || d > 1.35 || h.bekle > 0) continue;
      h.bekle = 2.8;
      o.savrul((dx / d) * 4.2, (dz / d) * 4.2, 1.6);
      o.hasar(5);
      this.o.ses('it');
    }
  }
  override temizle(): void { for (const h of this.l) this.o.yasam().yayalar.gonder(h.k); }
}

/** Güvenlikten kaçma: aranma kademesi verilir, iz kaybolunca biter. */
export class KacIsi extends AdimIsi {
  constructor(a: Adim, o: SahaOrtami) { super(a, o); o.aranma.gorevIcin(a.kademe ?? 1); }
  /** En yakın garaj: orada saklanan izini kaybettirir. */
  hedef(): Yer2 { const o = this.o.oyuncu.konum; return Object.values(garaj.yerler).reduce((a, b) => (Math.hypot(b.x - o.x, b.z - o.z) < Math.hypot(a.x - o.x, a.z - o.z) ? b : a)); }
  override get isaretR(): number { return 1.6; }
  override bilgi(): string { return t('is.garajda'); }
  override adimla(): void { if (!this.o.aranma.araniyor && !this.o.aranma.yakalandi) this.bitti = true; }
  override temizle(): void { if (!this.bitti) this.o.aranma.guvenlik.temizle(); }
}

/** Bir yarışta istenen dereceyi alma. */
export class YarisIsi extends AdimIsi {
  hedef(): Yer2 { return this.o.yaris.basvuruYeri(yarisNo(this.a)); }
  override get isaretR(): number { return 2.3; }
  override bilgi(): string { return t('is.sira', { sira: this.a.sira ?? 3 }); }
  override istem(): AdimIstemi | null {
    const y = this.hedef(), k = this.o.arac.konum;
    if (Math.hypot(y.x - k.x, y.z - k.z) > 6 || this.o.arac.kmsa > 40) return null;
    return this.surus ? { yazi: t('is.yarisaGir'), simge: 'yaris', is: () => this.o.yarisAc(yarisNo(this.a)) } : null;
  }
  /** Yarış bitti; null: dereceye giremedi. */
  sonuc(ad: string, sira: number | null): void { if (ad === this.a.yaris) { if (sira !== null && sira <= (this.a.sira ?? 3)) this.bitti = true; else this.neden = 'sira'; } }
}

/** Bekleyen kişiye bir şey verme: araçla önünde durulur ya da yanına yürünür. */
export class TeslimIsi extends AdimIsi {
  private yurur = this.a.nasil === 'yaya';
  private yer = this.yurur ? null : yolKiyisi(this.a.yer![0], this.a.yer![1], (x, z) => !this.o.doluluk.dolu(x, z));
  private y: Yer2 = this.yer ? { x: this.yer.arac.konum.x, z: this.yer.arac.konum.z } : iki(this.a.yer!);
  private kisi = this.o.yasam().yayalar.misafirGetir(this.yer?.kaldirim.x ?? this.y.x, this.yer?.kaldirim.z ?? this.y.z, this.yer?.kaldirim.yon ?? 0);
  private sure = 0;
  hedef(): Yer2 { return this.y; }
  override get isaretR(): number { return this.yurur ? 0.9 : 2.2; }
  override adimla(): void {
    const k = this.o.oyuncu.konum, u = Math.hypot(k.x - this.kisi.x, k.z - this.kisi.z);
    this.kisi.hedefYon = u < 25 ? Math.atan2(k.x - this.kisi.x, k.z - this.kisi.z) : this.yer?.kaldirim.yon ?? null;
    const oldu = this.yurur ? this.yaya && u < 2 : this.surus && this.o.arac.kmsa < 4 && this.uzak(this.y) < 7;
    if (!oldu) { this.sure = 0; return; }
    if ((this.sure += ADIM) > (this.yurur ? 0.2 : 0.9) && !this.bitti) { this.bitti = true; this.o.ses('al'); }
  }
  override temizle(): void { this.o.yasam().yayalar.gonder(this.kisi); }
}

const GELIN = { model: 1 as const, ust: 'f4f1ea', alt: 'f4f1ea', sac: '241a15' }, DAMAT = { model: 0 as const, ust: '23262b', alt: '1d1f23', sac: '1d1612', biyik: false };
/** Yolcu alma ve indirme: araç durağın önünde durur, yolcular biner ya da iner. */
export class YolcuIsi extends AdimIsi {
  private yer = yolKiyisi(this.a.yer![0], this.a.yer![1], (x, z) => !this.o.doluluk.dolu(x, z));
  private y: Yer2 = { x: this.yer.arac.konum.x, z: this.yer.arac.konum.z };
  private bekleyen: Yaya[] = [];
  private inen: Yaya[] = [];
  private inecek = this.a.indir ?? 0;
  private z = 0;
  private sure = 0;
  constructor(a: Adim, o: SahaOrtami) {
    super(a, o);
    const K = this.yer.kaldirim;
    for (let i = 0; i < (a.al ?? 0); i++) {
      const u = (i - ((a.al ?? 1) - 1) / 2) * 0.85;
      this.bekleyen.push(o.yasam().yayalar.misafirGetir(K.x + Math.cos(K.yon) * u, K.z - Math.sin(K.yon) * u, K.yon, a.gelin ? (i ? DAMAT : GELIN) : null));
    }
  }
  hedef(): Yer2 { return this.y; }
  override get isaretR(): number { return 2.4; }
  override adimla(): void {
    const A = this.o.arac, durdu = this.surus && A.kmsa < 4 && this.uzak(this.y) < 7.5, Y = this.o.yasam().yayalar;
    this.z -= ADIM;
    for (const k of this.bekleyen) k.hedefYon = this.uzak(this.y) < 30 ? Math.atan2(A.konum.x - k.x, A.konum.z - k.z) : this.yer.kaldirim.yon;
    if (!durdu) { for (const k of this.bekleyen) k.yol = null; this.sure = 0; return; }
    this.sure += ADIM;
    // Kapı, aracın kaldırım yanındadır.
    const K = this.yer.kaldirim, yan = Math.sign((K.x - A.konum.x) * Math.cos(A.yon) - (K.z - A.konum.z) * Math.sin(A.yon)) || -1, kapi = A.nokta(yan * (A.veri.olcu.yari + 0.4), 0, -0.3);
    if (this.inecek > 0) {
      if (this.z > 0) return;
      this.z = 0.75;
      const i = this.a.indir! - this.inecek--, k = Y.misafirGetir(kapi.x, kapi.z, A.yon + (yan * Math.PI) / 2, this.a.gelin ? (i ? DAMAT : GELIN) : null);
      k.yol = { x: K.x + Math.cos(K.yon) * (i - 0.5), z: K.z - Math.sin(K.yon) * (i - 0.5), hiz: 1.4 };
      this.inen.push(k);
      this.o.ses('kapi');
      return;
    }
    for (const k of this.bekleyen.slice()) {
      k.hedefYon = null;
      k.yol = { x: kapi.x, z: kapi.z, hiz: 1.9 };
      if (Math.hypot(k.x - kapi.x, k.z - kapi.z) > 0.55 && this.sure < 7 && k.takili < 1.2) continue;
      if (this.z > 0) continue;
      this.z = 0.45;
      Y.kaldir(k);
      this.bekleyen.splice(this.bekleyen.indexOf(k), 1);
      this.o.ses('kapi');
    }
    if (!this.bekleyen.length && this.z < -0.5) this.bitti = true;
  }
  override temizle(): void { const Y = this.o.yasam().yayalar; for (const k of [...this.bekleyen, ...this.inen]) Y.gonder(k); }
}
