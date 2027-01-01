import veri from '../veri/yaya.json';
import { aciFarki, sinirla, tohumlu } from '../cekirdek/matematik';
import type { HavaAdi } from '../cevre/hava';
import { zeminY } from '../dunya/harita';
import { saatYogunlugu, type Bakis } from '../trafik/trafik';
import type { Doluluk } from './doluluk';
import { tasitYolunda, yayaYollariKur, type YayaHatti } from './yayaYollari';

/** misafir: görev ya da yan iş için gelen kişi; nereye gideceğini iş söyler, kalabalık sayısına girmez. */
export type Hal = 'yuru' | 'dur' | 'sohbet' | 'banka' | 'otur' | 'kac' | 'misafir';
export type YayaKlibi = 'yuru' | 'kos' | 'bekle' | 'konus' | 'otur' | 'nisan' | 'nisanYuru' | 'dus';
/** Yayanın dikkat ettiği araç. durur: bilgisayar sürüyor ve yayayı görünce duruyor. */
/** on, arka, yari: gövdenin ortadan öne, arkaya ve yana uzaklığı (artı değerler). */
export interface YayaAraci { x: number; z: number; yon: number; v: number; durur: boolean; on: number; arka: number; yari: number }
export interface Koltuk { x: number; z: number; yon: number; dolu: Yaya | null }
export interface YayaOrtami { dt: number; oyuncu: { x: number; z: number; yaya: boolean }; araclar: readonly YayaAraci[]; yarista: boolean }

const KARAR = 0.2, ITME_HIZI = 3.5;

export class Yaya {
  x = 0; y = 0; z = 0; yon = 0;
  vx = 0; vz = 0;
  hal: Hal = 'yuru';
  sure = 0;
  kay = 0;
  hedefKay = 0;
  hedefYon: number | null = null;
  es: Yaya | null = null;
  koltuk: Koltuk | null = null;
  /** Oturduğu yere kayma oranı (0 ayakta, 1 oturuyor). */
  oturus = 0;
  sohbetArasi = 6;
  karar = 0;
  kacX = 0; kacZ = 0; kacHiz = 0;
  sonBag = -1;
  takili = 0;
  klip: YayaKlibi = 'bekle';
  /** Misafirin gideceği yer ve hızı; sarsinti: itilince savrulduğu hız. */
  yol: { x: number; z: number; hiz: number } | null = null;
  sarsX = 0; sarsZ = 0;
  /** Silahlı misafirin duruşu: nişan almış ya da bayılıp yere düşmüş. */
  silah = false;
  poz: 'nisan' | 'dus' | null = null;
  constructor(readonly model: 0 | 1, readonly ust: string, readonly alt: string, readonly sac: string, /** 0 yok, 1 kasket, 2 hasır şapka */ readonly sapka: 0 | 1 | 2, readonly biyik: boolean, readonly boy: number, readonly hiz: number, public hat: number, public s: number, public dir: 1 | -1) {}
  get v(): number { return Math.hypot(this.vx, this.vz); }
}

/** Sokaklardaki insanlar: yürür, durur, sohbet eder, banka oturur, araçtan kaçar. Hiçbiri zarar görmez. */
export class Yayalar {
  readonly hatlar: YayaHatti[] = yayaYollariKur();
  readonly kisiler: Yaya[] = [];
  enCok = 16;
  private r: () => number;
  private dogumZ = 0;
  private ilk = true;
  /** Oyuncunun aracı (listedeki ilk araç) bu karede birini son anda yana kaçırdıysa onun yeri. */
  tehlikede: { x: number; z: number } | null = null;

  constructor(private dolu: Doluluk, readonly koltuklar: Koltuk[], tohum = (Math.random() * 1e9) | 0) {
    this.r = tohumlu(tohum);
  }

  bosalt(): void {
    this.kisiler.splice(0, Infinity, ...this.kisiler.filter((k) => k.hal === 'misafir'));
    for (const k of this.koltuklar) k.dolu = null;
    this.ilk = true;
    this.dogumZ = 0;
  }

  // --- Kalabalığın sayısı ---

  yenile(dt: number, saat: number, hava: HavaAdi, b: Bakis): void {
    if ((this.dogumZ -= dt) > 0) return;
    this.dogumZ = 0.4;
    const L = this.kisiler, [enAz, enCok] = veri.dogum, aday: { h: number; i: number; w: number }[] = [];
    let toplam = 0, yer = 0;
    this.hatlar.forEach((h, no) => {
      const w = veri.agirlik[h.tur], K = h.kutu;
      if (b.x < K[0] - enCok || b.z < K[1] - enCok || b.x > K[2] + enCok || b.z > K[3] + enCok) return;
      for (let i = 1; i < h.x.length - 1; i++) {
        const d = Math.abs(h.x[i] - b.x) + Math.abs(h.z[i] - b.z);
        if (d > 90) continue;
        const u = Math.hypot(h.x[i] - b.x, h.z[i] - b.z);
        if (u > enCok) continue;
        yer += w;
        if (h.yolda[i] || u < (this.ilk ? 5 : enAz)) continue;
        // Yakın yerler öncelikli: aynı sayıda insanla sokak daha dolu görünür.
        const p = w * (u < (this.ilk ? 28 : 38) ? 3 : 1);
        toplam += p;
        aday.push({ h: no, i, w: p });
      }
    });
    const hedef = Math.round(this.enCok * Math.min(1, yer / 300) * saatYogunlugu(veri.saatler, saat) * veri.havaCarpani[hava]);
    const kalabalik = () => L.length - this.misafir;
    let fazla = kalabalik() - hedef;
    for (let i = L.length - 1; i >= 0; i--) {
      const k = L[i], d = Math.hypot(k.x - b.x, k.z - b.z);
      if (k.hal === 'misafir') continue;
      if (d > veri.olum || (((fazla > 0 && k.hal !== 'kac') || k.takili > 12) && d > 14 && !this.gorunur(k.x, k.z, b))) { this.birak(k); L.splice(i, 1); fazla--; }
    }
    // Ağırlıklı seçim: çarşıda daha çok insan olur.
    for (let k = 0; kalabalik() < hedef && aday.length && k < (this.ilk ? 60 : 5); k++) {
      let x = this.r() * toplam, j = 0;
      while (j < aday.length - 1 && (x -= aday[j].w) > 0) j++;
      this.dogur(aday[j].h, aday[j].i, b);
    }
    this.ilk = false;
  }

  private gorunur(x: number, z: number, b: Bakis): boolean {
    const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1;
    return (d < 6 || (dx * b.yx + dz * b.yz) / d > 0.3) && !this.dolu.arasiKapali(b.x, b.z, x, z);
  }

  private yeni(hat: number, s: number): Yaya {
    const g = veri.gorunusler[this.r() < 0.58 ? 0 : 1], sec = (l: string[]) => l[Math.floor(this.r() * l.length)], erkek = g.model === 'erkek', yasli = this.r() < g.yasli;
    // Yan yana duranlar aynı giysiyi giymesin.
    let ust = sec(g.ust);
    for (let i = 0; i < 6 && this.kisiler.some((k) => k.ust === ust); i++) ust = sec(g.ust);
    return new Yaya(erkek ? 0 : 1, ust, sec(g.alt), yasli ? '8f8a82' : sec(g.sac), !erkek ? 0 : this.r() < (yasli ? 0.75 : 0.12) ? (this.r() < 0.85 ? 1 : 2) : 0, erkek && this.r() < (yasli ? 0.8 : 0.35), 0.95 + this.r() * 0.08, (veri.yurume[0] + this.r() * (veri.yurume[1] - veri.yurume[0])) * (yasli ? 0.82 : 1), hat, s, this.r() < 0.5 ? 1 : -1);
  }

  private dogur(no: number, i: number, b: Bakis): void {
    const h = this.hatlar[no], kay = (this.r() * 2 - 1) * h.en, x = h.x[i] - h.yz[i] * kay, z = h.z[i] + h.yx[i] * kay;
    if (!this.ilk && this.gorunur(x, z, b) && Math.hypot(x - b.x, z - b.z) < 55) return;
    if ((!h.yuksekte && this.dolu.dolu(x, z)) || this.kisiler.some((k) => Math.hypot(k.x - x, k.z - z) < 1.3)) return;
    const k = this.yeni(no, i * h.adim), L = this.kisiler;
    k.x = x; k.z = z; k.y = h.y[i];
    k.kay = k.hedefKay = kay;
    k.yon = Math.atan2(h.yx[i] * k.dir, h.yz[i] * k.dir);
    // Bir kısmı baştan bankta oturur ya da sohbet eder.
    const koltuk = this.koltuklar.find((q) => !q.dolu && Math.hypot(q.x - x, q.z - z) < 9 && Math.hypot(q.x - b.x, q.z - b.z) > 5);
    if (koltuk && this.r() < 0.5 && (this.ilk || !this.gorunur(koltuk.x, koltuk.z, b))) { koltuk.dolu = k; k.koltuk = koltuk; k.hal = 'otur'; k.oturus = 1; k.sure = 25 + this.r() * 90; k.yon = koltuk.yon; k.x = koltuk.x; k.z = koltuk.z; k.klip = 'otur'; }
    else if (this.r() < 0.3 && h.tur !== 'kopru') {
      L.push(k);
      const o = this.yeni(no, k.s), a = this.r() * 6.28;
      o.x = x + Math.sin(a) * 0.95; o.z = z + Math.cos(a) * 0.95; o.y = k.y;
      if (!this.dolu.dolu(o.x, o.z) && !tasitYolunda(o.x, o.z, 0.1)) { L.push(o); this.sohbetKur(k, o); }
      return;
    }
    L.push(k);
  }

  /** Aracından inen sürücü: (ux, uz) yönüne birkaç adım kaçar, sonra kaldırımdan yürüyüp gider. */
  indir(x: number, z: number, ux: number, uz: number, kim: Yaya | null = null): void {
    let no = -1, i = 0, en = 14 ** 2;
    this.hatlar.forEach((h, n) => { if (!h.yuksekte) for (let j = 0; j < h.x.length; j += 2) { const u = (h.x[j] - x) ** 2 + (h.z[j] - z) ** 2; if (u < en) { en = u; no = n; i = j; } } });
    if (no < 0) return;
    const h = this.hatlar[no], k = kim ?? this.yeni(no, i * h.adim);
    k.hat = no; k.s = i * h.adim;
    k.x = x; k.z = z; k.y = h.y[i];
    k.hal = 'kac'; k.kacX = ux; k.kacZ = uz; k.kacHiz = 3.4; k.sure = 1.3;
    k.yon = Math.atan2(ux, uz);
    this.kisiler.push(k);
  }

  private get misafir(): number { let n = 0; for (const k of this.kisiler) if (k.hal === 'misafir') n++; return n; }

  /** Görev için bir kişi getirir; işi bitince 'gonder' ile kalabalığa karışır ya da 'kaldir' ile gider. */
  misafirGetir(x: number, z: number, yon: number, g: { model: 0 | 1; ust: string; alt: string; sac: string; sapka?: 0 | 1 | 2; biyik?: boolean } | null = null): Yaya {
    const o = this.yeni(0, 0), k = g ? new Yaya(g.model, g.ust, g.alt, g.sac, g.sapka ?? 0, g.biyik ?? false, 1, o.hiz, 0, 0, 1) : o;
    k.x = x; k.z = z; k.y = k.kay = this.yuzeyY(x, z); k.yon = yon;
    k.hal = 'misafir';
    this.kisiler.push(k);
    return k;
  }

  kaldir(k: Yaya): void {
    const i = this.kisiler.indexOf(k);
    if (i >= 0) this.kisiler.splice(i, 1);
  }

  /** Misafir en yakın kaldırıma karışır; yakında kaldırım yoksa kalkar. */
  gonder(k: Yaya): void {
    this.kaldir(k);
    const n = this.kisiler.length, h = k.yon;
    this.indir(k.x, k.z, Math.sin(h), Math.cos(h), k);
    if (this.kisiler.length === n) return;
    this.kisiler[n].kacHiz = 1.4;
  }

  /** Oyuncunun önündeki en yakın kişi; itme için. */
  onundeki(x: number, z: number, yon: number, uzak: number): Yaya | null {
    let en: Yaya | null = null, d = uzak;
    for (const k of this.kisiler) {
      if (k.hal === 'otur' || k.oturus > 0) continue;
      const dx = k.x - x, dz = k.z - z, u = Math.hypot(dx, dz);
      if (u < d && (u < 0.4 || (dx * Math.sin(yon) + dz * Math.cos(yon)) / u > 0.45)) { d = u; en = k; }
    }
    return en;
  }

  /** İtilen kişi birkaç adım geri gider; sokaktan geçen biriyse uzaklaşır. Kimse yaralanmaz. */
  itil(k: Yaya, ux: number, uz: number): void {
    if (k.hal === 'misafir') { k.sarsX = ux * 5.2; k.sarsZ = uz * 5.2; return; }
    this.birak(k);
    k.hal = 'kac'; k.kacX = ux; k.kacZ = uz; k.kacHiz = 3; k.sure = 0.9;
    k.hedefYon = null;
  }

  /** Silah sesini duyan herkes oradan uzağa koşar; mermi kimseye değmez. */
  kacir(x: number, z: number, r: number): void {
    for (const k of this.kisiler) {
      if (k.hal === 'misafir' || k.oturus > 0.5) { if (k.hal === 'otur' && Math.hypot(k.x - x, k.z - z) < r) k.sure = 0; continue; }
      const dx = k.x - x, dz = k.z - z, d = Math.hypot(dx, dz);
      if (d > r || (k.hal === 'kac' && k.sure > 0.8)) continue;
      const a = Math.atan2(dx, dz) + (this.r() - 0.5) * 0.9;
      // Duvara doğru koşmasın: açık olan ilk yön seçilir.
      const yon = [0, 0.7, -0.7, 1.4, -1.4].map((s) => a + s).find((s) => !this.dolu.dolu(k.x + Math.sin(s) * 1.6, k.z + Math.cos(s) * 1.6)) ?? a;
      this.birak(k);
      k.hal = 'kac'; k.kacX = Math.sin(yon); k.kacZ = Math.cos(yon); k.kacHiz = veri.kosma; k.sure = 1.8 + this.r() * 1.6;
      k.hedefYon = null;
    }
  }

  private birak(k: Yaya): void {
    if (k.koltuk) k.koltuk.dolu = null;
    k.koltuk = null;
    if (k.es) { k.es.es = null; if (k.es.hal === 'sohbet') { k.es.hal = 'yuru'; k.es.sohbetArasi = 20; } k.es = null; }
  }

  // --- Davranış ---

  guncelle(o: YayaOrtami): void {
    const { dt } = o;
    this.tehlikede = null;
    for (const k of this.kisiler) {
      this.tehlike(k, o);
      if (k.hal === 'misafir') { this.misafirHareketi(k, dt); continue; }
      if ((k.karar -= dt) <= 0) { k.karar = KARAR * (0.8 + this.r() * 0.4); this.kararVer(k, o); }
      this.hareket(k, o);
      this.aralik(k, o);
    }
  }

  /** Üstüne gelen araçtan yana kaçar. Araç yine de yetişirse kenara itilir; kimse çarpılmaz. */
  private tehlike(k: Yaya, o: YayaOrtami): void {
    for (const a of o.araclar) {
      const dx = k.x - a.x, dz = k.z - a.z;
      if (Math.abs(dx) + Math.abs(dz) > 60) continue;
      const g = a.v < 0 ? -1 : 1, s = Math.sin(a.yon) * g, c = Math.cos(a.yon) * g, v = Math.abs(a.v), ileri = dx * s + dz * c, yan = -dx * c + dz * s;
      const [on, arka] = g > 0 ? [a.on, a.arka] : [a.arka, a.on], YARI_EN = a.yari;
      if (v > 0.4 && Math.abs(yan) < YARI_EN + 0.42 && ileri > -arka - 0.2 && ileri < on + 0.35 + v * 0.05 && !this.hatlar[k.hat].yuksekte) {
        const y = this.kacisYonu(k, a, s, c, yan), it = (YARI_EN + 0.45 - Math.abs(yan) * (Math.sign(yan) === y ? 1 : -1)) * Math.min(1, o.dt * (12 + v * 2.6));
        k.x += -c * y * it; k.z += s * y * it;
        if (a === o.araclar[0] && v > ITME_HIZI && !o.oyuncu.yaya) this.tehlikede = { x: k.x, z: k.z };
      }
      if (v < 2.2 || Math.abs(yan) > YARI_EN + 0.75 || k.hal === 'misafir') continue;
      const u = ileri - on;
      if (u < -on - arka || u > (a.durur ? (v * v) / 13 + 0.6 : v * 1.5 + 2)) continue;
      if (k.hal === 'kac' && k.sure > 0.15) continue;
      const y = this.kacisYonu(k, a, s, c, yan), yol = YARI_EN + 1.25 - Math.abs(yan) * (Math.sign(yan) === y ? 1 : -1);
      this.birak(k);
      k.hal = 'kac';
      k.kacX = -c * y; k.kacZ = s * y;
      k.kacHiz = sinirla(yol / Math.max(0.18, u / v - 0.1), veri.kosma, 8.5);
      k.sure = Math.max(0.35, yol / k.kacHiz + 0.12);
      k.hedefYon = null;
    }
  }

  /** 1: aracın sağı, -1: solu. Duvara doğru kaçılmaz. */
  private kacisYonu(k: Yaya, a: YayaAraci, s: number, c: number, yan: number): 1 | -1 {
    const ilk = yan >= 0 ? 1 : -1, kapali = (y: number) => { const u = a.yari + 0.75, ileri = (k.x - a.x) * s + (k.z - a.z) * c; return this.dolu.dolu(a.x + s * ileri - c * y * u, a.z + c * ileri + s * y * u); };
    return kapali(ilk) && !kapali(-ilk) ? (-ilk as 1 | -1) : ilk;
  }

  private bos(x: number, z: number, h: YayaHatti, o: YayaOrtami): boolean {
    if (!h.yuksekte && this.dolu.dolu(x, z)) return false;
    if (o.oyuncu.yaya && Math.hypot(x - o.oyuncu.x, z - o.oyuncu.z) < 0.7) return false;
    return !o.araclar.some((a) => { const dx = x - a.x, dz = z - a.z; if (Math.abs(dx) + Math.abs(dz) > 5 || Math.abs(a.v) > 1) return false; const s = Math.sin(a.yon), c = Math.cos(a.yon), i = dx * s + dz * c; return i > -a.arka - 0.35 && i < a.on + 0.35 && Math.abs(-dx * c + dz * s) < a.yari + 0.35; });
  }

  private sira(h: YayaHatti, s: number): number {
    const n = h.x.length - 1, i = Math.round(s / h.adim);
    return h.dongu ? ((i % n) + n) % n : sinirla(i, 0, n);
  }

  private kararVer(k: Yaya, o: YayaOrtami): void {
    k.sure -= KARAR;
    k.sohbetArasi -= KARAR;
    // Banktan kalkmasını bitirmeden başka işe başlamaz.
    if (k.oturus > 0 && k.hal !== 'otur') return;
    const h = this.hatlar[k.hat], i = this.sira(h, k.s);
    if (k.hal === 'kac') { if (k.sure <= 0) { k.hal = 'dur'; k.sure = 1.6 + this.r() * 1.6; k.hedefYon = Math.atan2(-k.kacX, -k.kacZ); } return; }
    if (k.hal === 'otur') { if (k.sure <= 0) { k.hal = 'yuru'; k.sohbetArasi = 15; } return; }
    if (k.hal === 'sohbet') { if (k.sure <= 0 || !k.es || k.es.hal !== 'sohbet') { if (k.es) { k.es.es = null; k.es.hal = 'yuru'; k.es.sohbetArasi = 25; k.es = null; } k.hal = 'yuru'; k.sohbetArasi = 25; } return; }
    if (k.hal === 'banka') { if (k.sure <= 0) { this.birak(k); k.hal = 'yuru'; } return; }
    if (k.hal === 'dur') { if (k.sure > 0) return; k.hal = 'yuru'; k.hedefYon = null; }

    // Taşıt yoluna adım atmadan önce gelen araca bakar.
    const j = this.sira(h, k.s + k.dir * 1.4);
    if (!h.yolda[i] && h.yolda[j]) {
      if (o.yarista) { k.dir = -k.dir as 1 | -1; return; }
      const X = h.x[this.sira(h, k.s + k.dir * 4)], Z = h.z[this.sira(h, k.s + k.dir * 4)];
      if (o.araclar.some((a) => { const dx = X - a.x, dz = Z - a.z, d = Math.hypot(dx, dz); return Math.abs(a.v) > 0.7 && d < 6 + Math.abs(a.v) * 2.6 && (d < 5 || (dx * Math.sin(a.yon) + dz * Math.cos(a.yon)) * Math.sign(a.v) > 0); })) { k.hal = 'dur'; k.sure = 0.7; return; }
    }
    if (!h.yolda[i]) {
      if (this.r() < 0.005) { k.hal = 'dur'; k.sure = 3 + this.r() * 6; const y = k.hedefKay >= 0 ? 1 : -1; k.hedefYon = Math.atan2(-h.yz[i] * y, h.yx[i] * y) + (this.r() - 0.5) * 0.8; return; }
      if (this.r() < 0.12) { const q = this.koltuklar.find((q) => !q.dolu && Math.hypot(q.x - k.x, q.z - k.z) < 3.4), on = q && this.koltukOnu(q); if (q && on && this.dolu.yurunur(k.x, k.z, on.x, on.z)) { q.dolu = k; k.koltuk = q; k.hal = 'banka'; k.sure = 8; return; } }
      if (k.sohbetArasi <= 0) for (const e of this.kisiler) if (e !== k && e.hal === 'yuru' && e.sohbetArasi <= 0 && !this.hatlar[e.hat].yolda[this.sira(this.hatlar[e.hat], e.s)] && Math.hypot(e.x - k.x, e.z - k.z) < 1.9) { if (this.r() < 0.3) { this.sohbetKur(k, e); return; } k.sohbetArasi = 8; }
    }
    // Önü kapalıysa çizginin öbür yanından geçer, hiç yer yoksa geri döner.
    const bak = (kay: number) => [1.1, 1.9].every((u) => { const q = this.sira(h, k.s + k.dir * u); return this.bos(h.x[q] - h.yz[q] * kay, h.z[q] + h.yx[q] * kay, h, o); });
    if (!bak(k.hedefKay)) {
      const l = [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7].map((d) => k.hedefKay + d).filter((d) => Math.abs(d) <= h.en + 0.05), y = l.find(bak);
      if (y !== undefined) k.hedefKay = y; else { k.dir = -k.dir as 1 | -1; k.takili += 0.6; }
    } else if (this.r() < 0.02) k.hedefKay = sinirla(k.hedefKay + (this.r() - 0.5) * 0.7, -h.en, h.en);
    // Başka çizgiye geçiş
    const uc = !h.dongu && (k.dir > 0 ? k.s > h.boy - 0.9 : k.s < 0.9);
    const b = h.baglar.filter((q) => Math.abs(q.s - k.s) < 0.9);
    if (b.length && (uc || (k.sonBag !== k.hat * 1000 + Math.round(b[0].s) && this.r() < 0.45))) {
      const q = b[Math.floor(this.r() * b.length)], y = this.hatlar[q.hat];
      k.sonBag = q.hat * 1000 + Math.round(q.s2);
      k.hat = q.hat; k.s = q.s2;
      k.dir = y.dongu ? (this.r() < 0.5 ? 1 : -1) : q.s2 < 1.5 ? 1 : q.s2 > y.boy - 1.5 ? -1 : this.r() < 0.5 ? 1 : -1;
      k.hedefKay = sinirla(k.hedefKay, -y.en, y.en);
    } else if (uc) k.dir = -k.dir as 1 | -1;
    else if (b.length) k.sonBag = k.hat * 1000 + Math.round(b[0].s);
  }

  /** Ayağın bastığı yükseklik: kaldırım çizgisi yakınsa onunki, değilse zemin. */
  private yuzeyY(x: number, z: number): number {
    let y = zeminY(x, z) + 0.02, en = 1.4 ** 2;
    for (const h of this.hatlar) {
      const K = h.kutu;
      if (h.yuksekte || x < K[0] - 2 || z < K[1] - 2 || x > K[2] + 2 || z > K[3] + 2) continue;
      for (let j = 0; j < h.x.length; j++) { const u = (h.x[j] - x) ** 2 + (h.z[j] - z) ** 2; if (u < en) { en = u; y = h.y[j]; } }
    }
    return y;
  }

  /** Misafir, işin gösterdiği yere yürür; engele takılınca kenarından kayar. */
  private misafirHareketi(k: Yaya, dt: number): void {
    const s = 1 - Math.exp(-5 * dt);
    let ix = 0, iz = 0;
    if (k.yol) {
      const dx = k.yol.x - k.x, dz = k.yol.z - k.z, d = Math.hypot(dx, dz);
      if (d < 0.12) k.yol = null; else { const v = Math.min(k.yol.hiz, Math.max(0.6, d * 3)); ix = (dx / d) * v; iz = (dz / d) * v; }
    }
    k.vx += (ix - k.vx) * (1 - Math.exp(-9 * dt)); k.vz += (iz - k.vz) * (1 - Math.exp(-9 * dt));
    const x0 = k.x, z0 = k.z, nx = k.x + (k.vx + k.sarsX) * dt, nz = k.z + (k.vz + k.sarsZ) * dt;
    if (!this.dolu.dolu(nx, nz) || this.dolu.dolu(k.x, k.z)) { k.x = nx; k.z = nz; } else if (!this.dolu.dolu(nx, k.z)) k.x = nx; else if (!this.dolu.dolu(k.x, nz)) k.z = nz;
    k.sarsX -= k.sarsX * s; k.sarsZ -= k.sarsZ * s;
    k.takili = k.yol && Math.hypot(k.x - x0, k.z - z0) < 0.2 * dt ? k.takili + dt : 0;
    const bak = k.hedefYon ?? (k.v > 0.25 ? Math.atan2(k.vx, k.vz) : k.yon);
    k.yon += aciFarki(bak, k.yon) * (1 - Math.exp(-8 * dt));
    // Misafirde 'kay', saniyede beş kez bakılan ayak yüksekliğini tutar.
    if ((k.karar -= dt) <= 0) { k.karar = KARAR; k.kay = this.yuzeyY(k.x, k.z); }
    k.y += (k.kay - k.y) * (1 - Math.exp(-12 * dt));
    k.klip = k.poz === 'dus' ? 'dus' : k.poz === 'nisan' ? (k.v > 0.3 ? 'nisanYuru' : 'nisan') : k.v > 2.4 ? 'kos' : k.v > 0.22 ? 'yuru' : 'bekle';
  }

  private koltukOnu(q: Koltuk): { x: number; z: number } { return { x: q.x + Math.sin(q.yon) * 0.62, z: q.z + Math.cos(q.yon) * 0.62 }; }

  private sohbetKur(a: Yaya, b: Yaya): void {
    a.hal = b.hal = 'sohbet';
    a.sure = b.sure = 9 + this.r() * 18;
    a.es = b; b.es = a;
    a.hedefYon = b.hedefYon = null;
  }

  private hareket(k: Yaya, o: YayaOrtami): void {
    const { dt } = o, h = this.hatlar[k.hat];
    let ix = 0, iz = 0, ivme = 7, yon = k.hedefYon;
    if (k.hal === 'otur' || k.oturus > 0) {
      // Otururken bankın önünden koltuğa kayar, kalkarken geri gelir.
      const q = k.koltuk, oturuyor = k.hal === 'otur';
      k.oturus = sinirla(k.oturus + (oturuyor ? dt : -dt) / 0.7, 0, 1);
      if (q) {
        const p = this.koltukOnu(q), t = k.oturus * k.oturus * (3 - 2 * k.oturus);
        k.x = p.x + (q.x - p.x) * t; k.z = p.z + (q.z - p.z) * t;
        k.yon += aciFarki(q.yon, k.yon) * Math.min(1, dt * 9);
        if (!oturuyor && k.oturus === 0) { q.dolu = null; k.koltuk = null; }
        k.vx = k.vz = 0;
        k.klip = k.oturus > 0.25 ? 'otur' : 'bekle';
        return;
      }
      k.oturus = 0;
    }
    if (k.hal === 'kac') { ix = k.kacX * k.kacHiz; iz = k.kacZ * k.kacHiz; ivme = 16; }
    else if (k.hal === 'banka' && k.koltuk) {
      const p = this.koltukOnu(k.koltuk), dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz);
      if (d < 0.14) { yon = k.koltuk.yon; if (Math.abs(aciFarki(k.koltuk.yon, k.yon)) < 0.25) { k.hal = 'otur'; k.sure = 25 + this.r() * 80; } } else { const v = Math.min(k.hiz, d * 3); ix = (dx / d) * v; iz = (dz / d) * v; }
    } else if (k.hal === 'sohbet' && k.es) {
      const e = k.es, dx = e.x - k.x, dz = e.z - k.z, d = Math.hypot(dx, dz) || 1, f = d - 0.92;
      yon = Math.atan2(dx, dz);
      if (Math.abs(f) > 0.12) { ix = (dx / d) * sinirla(f * 1.6, -0.7, 0.9); iz = (dz / d) * sinirla(f * 1.6, -0.7, 0.9); }
    } else if (k.hal === 'yuru') {
      k.kay += sinirla(k.hedefKay - k.kay, -0.9 * dt, 0.9 * dt);
      const j = this.sira(h, k.s + k.dir * 1.5), tx = h.x[j] - h.yz[j] * k.kay - k.x, tz = h.z[j] + h.yx[j] * k.kay - k.z, l = Math.hypot(tx, tz) || 1, v = k.hiz * (h.yolda[this.sira(h, k.s)] ? 1.35 : 1) * (l > 3 ? 1.1 : 1);
      ix = (tx / l) * v; iz = (tz / l) * v;
      if (l > 7) k.takili += dt;
    }
    const t = 1 - Math.exp(-ivme * dt);
    k.vx += (ix - k.vx) * t; k.vz += (iz - k.vz) * t;
    const nx = k.x + k.vx * dt, nz = k.z + k.vz * dt, x0 = k.x, z0 = k.z;
    if (h.yuksekte || !this.dolu.dolu(nx, nz) || this.dolu.dolu(k.x, k.z)) { k.x = nx; k.z = nz; } else if (!this.dolu.dolu(nx, k.z)) k.x = nx; else if (!this.dolu.dolu(k.x, nz)) k.z = nz;
    const v = k.v, gercek = Math.hypot(k.x - x0, k.z - z0) / Math.max(dt, 1e-4);
    if (k.hal === 'yuru' && gercek < 0.25) k.takili += dt; else if (k.hal !== 'yuru' || gercek > 0.8) k.takili = Math.max(0, k.takili - dt * 0.5);
    // Çizgideki yerini izler.
    if (k.hal === 'yuru' || k.hal === 'kac') {
      let en = Infinity, s = k.s;
      for (let u = -3; u <= 3; u++) { const j = this.sira(h, k.s + u * h.adim), d = (h.x[j] - k.x) ** 2 + (h.z[j] - k.z) ** 2; if (d < en) { en = d; const p = (k.x - h.x[j]) * h.yx[j] + (k.z - h.z[j]) * h.yz[j]; s = j * h.adim + sinirla(p, -0.6, 0.6) * h.adim; } }
      k.s = s;
    }
    const bak = yon ?? (v > 0.25 ? Math.atan2(k.vx, k.vz) : k.yon);
    k.yon += aciFarki(bak, k.yon) * (1 - Math.exp(-(k.hal === 'kac' ? 14 : 6) * dt));
    const y = h.y[this.sira(h, k.s)];
    k.y += (y - k.y) * (1 - Math.exp(-12 * dt));
    k.klip = v > 2.4 ? 'kos' : v > 0.22 ? 'yuru' : k.hal === 'sohbet' && Math.floor((k.sure + 100) / 3.6) % 2 === (k.es && k.es.x + k.es.z > k.x + k.z ? 0 : 1) ? 'konus' : 'bekle';
  }

  /** İnsanlar iç içe geçmez; oyuncu yaklaşınca hafifçe yol verirler. */
  private aralik(k: Yaya, o: YayaOrtami): void {
    if (k.hal === 'otur' || k.oturus > 0) return;
    const it = (x: number, z: number, r: number, guc: number) => {
      const dx = k.x - x, dz = k.z - z, d = Math.hypot(dx, dz);
      if (d >= r || d < 1e-3) return;
      const f = (r - d) * guc, nx = k.x + (dx / d) * f, nz = k.z + (dz / d) * f;
      if (this.hatlar[k.hat].yuksekte || !this.dolu.dolu(nx, nz)) { k.x = nx; k.z = nz; }
    };
    for (const e of this.kisiler) if (e !== k && Math.abs(e.x - k.x) < 0.7) it(e.x, e.z, 0.62, Math.min(1, o.dt * 11));
    if (o.oyuncu.yaya) it(o.oyuncu.x, o.oyuncu.z, 0.62, Math.min(1, o.dt * 14));
  }
}
