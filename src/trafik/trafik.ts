import RAPIER from '@dimforge/rapier3d-compat';
import { ARACLAR, type AracAdi } from '../arac/arac';
import { yolBul } from '../dunya/harita';
import { DURAKLAR } from '../dunya/yeniYerlesim';
import veri from '../veri/trafik.json';
import { aciFarki, karistir, sinirla, tohumlu } from '../cekirdek/matematik';
import { TRAFIK_GRUBU, type Fizik } from '../dunya/fizik';
import type { HavaAdi } from '../cevre/hava';
import { bosYer, SeritAgi, type Yer } from './serit';

const ADIM = 1 / 60, KARAR_ARASI = 4;
const HIZ_SINIRI = veri.hizSiniri as Partial<Record<AracAdi, number>>, RENKLER = veri.turRenkleri as Partial<Record<AracAdi, string[]>>;
/** Yoldaki engel: oyuncu, oyuncunun aracı, yaya ya da yoldan çıkmış araç. */
export interface Engel { x: number; z: number; r: number; vx: number; vz: number }
export interface Bakis { x: number; z: number; /** Kameranın yatay bakış yönü */ yx: number; yz: number }

export class TrafikAraci {
  x = 0; z = 0; yon = 0; v = 0;
  /** Yolun yüksekliği ve burnun yukarı bakma açısı. */
  y = 0; egim = 0;
  /** Bir önceki fizik adımındaki yer; çizimde ara değer için. */
  ox = 0; oz = 0; oyon = 0; oy = 0;
  /** Şeridin ortasından sağa kayma. */
  kay = 0;
  hedefKay = 0;
  direksiyon = 0;
  /** Alınan yol; teker açısı bundan bulunur. */
  yol = 0;
  fren = false;
  govde: RAPIER.RigidBody | null = null;
  /** Bir sonraki dönüş (yol şeridinde) ya da yol (dönüşte). */
  sonraki = -1;
  ivme = 0;
  /** Durma çizgisinde geçen süre. */
  bekleme = 0;
  engelSure = 0;
  /** Çarpılınca kısa süre durup kendine gelir; dörtlüleri yanar. */
  sersem = 0;
  takilma = 0;
  yanHata = 0;
  komutX = 0; komutZ = 0;
  engelde = false;
  /** Kavşağa girmek için sıra bu araçta; yolu kesişen kimse girmez. */
  izin = false;
  /** Dolmuşun yanaştığı durak ve orada geçirdiği süre. */
  durak = -1;
  durakta = 0;
  /** Gövdenin önü, arkası ve yarı eni; önde ve arkada biraz pay vardır. */
  readonly on: number;
  readonly arka: number;
  readonly yari: number;
  readonly dingil: number;
  constructor(public serit: number, public s: number, readonly renk: string, readonly tur: AracAdi = 'sedan') {
    const V = ARACLAR[tur], O = V.olcu;
    this.on = O.on + 0.17; this.arka = -O.arka + 0.12; this.yari = O.yari; this.dingil = V.teker.on - V.teker.arka;
  }
}

/** Bir aracın kapladığı yer: boyunca dizilmiş üç daire. */
export function aracEngeli(a: { x: number; z: number; yon: number; v: number }, tur: AracAdi = 'sedan'): Engel[] {
  const s = Math.sin(a.yon), c = Math.cos(a.yon), O = ARACLAR[tur].olcu, r = O.yari + 0.09, on = O.on - r + 0.14, arka = O.arka + r - 0.09;
  return [arka, (on + arka) / 2, on].map((u) => ({ x: a.x + s * u, z: a.z + c * u, r, vx: s * a.v, vz: c * a.v }));
}

/** Tartıya göre seçilen tür; r 0..1 arası. */
function turSec(tartilar: Record<string, number>, r: number): AracAdi {
  let x = r * Object.values(tartilar).reduce((a, b) => a + b, 0);
  for (const [ad, w] of Object.entries(tartilar)) if ((x -= w) <= 0) return ad as AracAdi;
  return 'sedan';
}

/** Günün saatine göre 0–1 yoğunluk. */
export function saatYogunlugu(tablo: readonly (readonly number[])[], saat: number): number {
  let i = 1;
  while (i < tablo.length - 1 && tablo[i][0] < saat) i++;
  const [a, x] = tablo[i - 1], [b, y] = tablo[i];
  return karistir(x, y, sinirla((saat - a) / (b - a), 0, 1));
}

/**
 * Şehir trafiği. Uzaktaki araçlar yalnızca şerit üzerinde ilerler; oyuncunun yanındakilerin gerçek bir gövdesi vardır,
 * çarpınca itilir, durur ve toparlanıp yoluna döner.
 */
export class Trafik {
  readonly ag = new SeritAgi();
  readonly araclar: TrafikAraci[] = [];
  /** Oyunda aynı anda bulunabilecek en çok araç (kaliteye göre). */
  enCok = 8;
  private r: () => number;
  private kare = 0;
  private yer: Yer = bosYer();
  private dogumZ = 0;
  private ilk = true;
  /** Şeritteki dolmuş durakları: durağın numarası ve şeridin kaçıncı metresinde olduğu. */
  private duraklar = new Map<number, { no: number; s: number }[]>();

  constructor(private fizik: Fizik | null, tohum = (Math.random() * 1e9) | 0, /** Oyuncuyla nokta arasında bina var mı? */ private arkada: (x: number, z: number) => boolean = () => false) {
    this.r = tohumlu(tohum);
    DURAKLAR.forEach((d, no) => {
      // Durak, şeridin sağında ve gidiş yönünde durulabilecek yerdedir.
      let en: { id: number; s: number; yan: number } | null = null;
      for (const S of this.ag.seritler) if (S.tur === 'yol' && S.yol === d.ad) {
        const i = this.ag.izdusum(S.id, d.x, d.z);
        if (i.yan > 0.5 && i.yan < 7 && i.s > 8 && i.s < S.boy - 12 && (!en || i.yan < en.yan)) en = { id: S.id, s: i.s, yan: i.yan };
      }
      if (en) this.duraklar.set(en.id, [...(this.duraklar.get(en.id) ?? []), { no, s: en.s }]);
    });
  }

  /** Yarış başlarken ya da oyuncu ışınlanınca bütün araçlar kalkar; sonra çevreye yeniden dağılır. */
  bosalt(): void {
    for (const a of this.araclar) this.govdeSil(a);
    this.araclar.length = 0;
    this.ilk = true;
    this.dogumZ = 0;
  }

  /** Aracı trafikten kaldırır (oyuncu bindi ya da devriye kovalamaya katıldı). */
  cikar(a: TrafikAraci): void {
    this.govdeSil(a);
    const i = this.araclar.indexOf(a);
    if (i >= 0) this.araclar.splice(i, 1);
  }

  /** Oyuncunun binebileceği, durmuş ya da çok yavaş giden araç. Devriye aracına binilmez. */
  alinabilir(x: number, z: number): TrafikAraci | null {
    let en: TrafikAraci | null = null, d = Infinity;
    for (const a of this.araclar) {
      if (a.v > 1.4 || a.tur === 'guvenlik') continue;
      const dx = x - a.x, dz = z - a.z, s = Math.sin(a.yon), c = Math.cos(a.yon), on = dx * s + dz * c, yan = Math.abs(-dx * c + dz * s);
      // Önünde durulunca araç biraz geride bekler; oradan da el konabilir.
      if (on < a.on + 5 && on > -a.arka - 0.7 && yan < a.yari + 1.5 && Math.hypot(dx, dz) < d) { d = Math.hypot(dx, dz); en = a; }
    }
    return en;
  }

  /** Sıradaki 'yenile' çağrısı beklemeden araç ekleyebilsin. */
  dogumBekleme(): void { this.dogumZ = 0; }

  /** Bir fizik adımı (1/60 sn). */
  adimla(oyuncu: { x: number; z: number }, engeller: readonly Engel[]): void {
    this.kare++;
    const L = this.araclar;
    for (const a of L) { a.ox = a.x; a.oz = a.z; a.oyon = a.yon; a.oy = a.y; if (a.govde) this.govdeOku(a); }
    // Çarpılıp şeridinden çıkan araç öbürleri için yoldaki engeldir.
    const sapan = L.filter((a) => Math.abs(a.yanHata) > 0.9 || a.sersem > 0);
    for (let i = 0; i < L.length; i++) {
      const a = L[i], d = Math.hypot(a.x - oyuncu.x, a.z - oyuncu.z);
      if (this.fizik && !a.govde && d < veri.yakin) this.govdeKur(a);
      else if (a.govde && d > veri.uzak) this.govdeSil(a);
      if ((this.kare + i) % KARAR_ARASI === 0) this.karar(a, sapan.length ? [...engeller, ...sapan.filter((o) => o !== a).flatMap((o) => aracEngeli(o, o.tur))] : engeller);
      this.ilerle(a);
    }
  }

  /** Saate, havaya ve kaliteye göre araç ekler ya da çıkarır. Araçlar oyuncunun gözü önünde belirmez. */
  yenile(dt: number, saat: number, hava: HavaAdi, bakis: Bakis, engeller: readonly Engel[] = []): void {
    if ((this.dogumZ -= dt) > 0) return;
    this.dogumZ = 0.35;
    const L = this.araclar, aday = this.ag.cevresi(bakis.x, bakis.z, this.ilk ? 26 : veri.dogum[0], veri.dogum[1]);
    // Çevrede yol azsa araç da az olur: kırda ve dağ yolunda tek tük.
    const hedef = Math.round(Math.min(this.enCok, aday.length * veri.seyreklik) * saatYogunlugu(veri.saatler, saat) * veri.havaCarpani[hava]);
    for (let i = L.length - 1; i >= 0; i--) {
      const a = L[i], d = Math.hypot(a.x - bakis.x, a.z - bakis.z), gizli = d > 60 && !this.gorunur(a.x, a.z, bakis);
      if (d > veri.olum || (gizli && (L.length > hedef || a.takilma > 5)) || (a.takilma > 25 && d > 20 && !this.gorunur(a.x, a.z, bakis))) { this.govdeSil(a); L.splice(i, 1); }
    }
    for (let k = 0; aday.length && L.length < hedef && k < (this.ilk ? 60 : 6); k++) this.dogur(aday[Math.floor(this.r() * aday.length)], bakis, engeller);
    this.ilk = false;
  }

  /** Oyuncu bu noktayı şu an görebilir mi? */
  gorunur(x: number, z: number, b: Bakis): boolean {
    const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1;
    return d < 130 && (dx * b.yx + dz * b.yz) / d > 0.45 && !this.arkada(x, z);
  }

  private dogur([no, metre]: [number, number], b: Bakis, engeller: readonly Engel[]): void {
    const s = this.ag.seritler[no], u = Math.min(s.boy - 13, metre + this.r() * 9), p = this.ag.yer(no, u, this.yer);
    if (!this.ilk && this.gorunur(p.x, p.z, b)) return;
    if (this.araclar.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 13) || engeller.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 14)) return;
    const kir = !!s.yol && yolBul(s.yol).kirsal, tur = turSec(kir ? veri.kirTurleri : veri.turler, this.r()), renkler = RENKLER[tur] ?? veri.renkler;
    const a = new TrafikAraci(s.id, u, renkler[Math.floor(this.r() * renkler.length)], tur);
    a.sonraki = this.sec(s.id);
    a.v = this.ag.enHiz(s.id, u) * 0.7;
    a.x = a.ox = p.x; a.z = a.oz = p.z; a.yon = a.oyon = Math.atan2(p.yx, p.yz); a.y = a.oy = p.y; a.egim = Math.atan(p.egim);
    this.araclar.push(a);
  }

  private sec(serit: number): number {
    const l = this.ag.seritler[serit].sonraki;
    // Caddede düz gitmek, sokağa sapmaktan daha olasıdır.
    const agirlik = l.map((i) => (this.ag.seritler[i].oncelik === 2 ? 2.2 : 1));
    let x = this.r() * agirlik.reduce((a, b) => a + b, 0);
    for (let i = 0; i < l.length; i++) if ((x -= agirlik[i]) <= 0) return l[i];
    return l[l.length - 1];
  }

  /** Yolun u metre ilerisi; şerit bitince sıradaki şeritten sürer. */
  private ileri(a: TrafikAraci, u: number): Yer {
    let id = a.serit, s = a.s + u, son = a.sonraki;
    for (let k = 0; k < 3; k++) {
      const boy = this.ag.seritler[id].boy;
      if (s <= boy || son < 0) break;
      s -= boy; id = son;
      son = this.ag.seritler[id].tur === 'donus' ? this.ag.seritler[id].sonraki[0] : -1;
    }
    return this.ag.yer(id, s, this.yer);
  }

  /** Verilen kaymayla gidilirse önündeki ilk engel: ön tampondan uzaklığı ve yol yönündeki hızı. */
  private engelBul(a: TrafikAraci, engeller: readonly Engel[], kay: number, uz: number): { u: number; v: number } | null {
    const yakin = engeller.filter((e) => Math.abs(e.x - a.x) + Math.abs(e.z - a.z) < uz * 1.5 + 8);
    if (!yakin.length) return null;
    for (let u = a.on - 0.4; u <= uz + a.on; u += 1) {
      const p = this.ileri(a, u), t = sinirla(u / 7, 0, 1), k = karistir(a.kay + a.yanHata, kay, t), x = p.x - p.yz * k, z = p.z + p.yx * k;
      for (const e of yakin) if ((e.x - x) ** 2 + (e.z - z) ** 2 < (e.r + a.yari + 0.19) ** 2) return { u: Math.max(0, u - a.on), v: e.vx * p.yx + e.vz * p.yz };
    }
    return null;
  }

  private karar(a: TrafikAraci, engeller: readonly Engel[]): void {
    const ag = this.ag, S = ag.seritler[a.serit], v = Math.max(0, a.v);
    // Viraja ve dönüşe göre istenen hız
    let v0 = HIZ_SINIRI[a.tur] ?? Infinity;
    for (let u = 0; u <= 28; u += 4) {
      const s = a.s + u, h = s <= S.boy ? ag.enHiz(a.serit, s) : a.sonraki >= 0 ? ag.enHiz(a.sonraki, s - S.boy) : 9;
      v0 = Math.min(v0, Math.sqrt(h * h + 2 * 1.7 * u));
    }
    let ivme = veri.hizlanma * (1 - (v / Math.max(0.5, v0)) ** 4);
    const izle = (u: number, vo: number, bosluk = veri.bosluk) => {
      const istenen = bosluk + Math.max(0, v * veri.sureBoslugu + (v * (v - vo)) / (2 * Math.sqrt(veri.hizlanma * veri.fren)));
      ivme = Math.min(ivme, veri.hizlanma * (1 - (v / Math.max(0.5, v0)) ** 4 - (istenen / Math.max(0.15, u)) ** 2));
    };
    // Öndeki araç
    const on = this.ondeki(a);
    if (on) izle(on.u, on.v);
    // Yoldaki engel
    const uz = 5 + v + (v * v) / (2 * veri.fren), e = this.engelBul(a, engeller, a.hedefKay, uz);
    a.engelde = !!e;
    if (e) {
      izle(e.u, Math.max(0, e.v), 2.6);
      if (e.u < v * 0.45) ivme = -veri.sertFren;
      a.engelSure = v < 0.6 && Math.abs(e.v) < 0.5 ? a.engelSure + KARAR_ARASI * ADIM : 0;
      // Yol uzun süre kapalıysa yanından geçilecek yer aranır.
      if (a.engelSure > 3.5 && S.tur === 'yol') {
        for (const k of [-1.5, -2.6, -3.6, 0.9]) {
          if (k < 0 && !this.karsiBos(a, 34)) continue;
          if (!this.engelBul(a, engeller, k, 13)) { a.hedefKay = k; a.engelSure = 0; break; }
        }
      }
    } else a.engelSure = 0;
    if (a.hedefKay && !a.durakta && !this.engelBul(a, engeller, 0, 12) && !this.yanimda(a, engeller)) a.hedefKay = 0;
    // Kavşak
    const kalan = S.boy - a.s;
    if (S.tur === 'yol' && a.sonraki >= 0) {
      const dur = kalan - a.on;
      if (dur < 3 && v < 0.35) a.bekleme += KARAR_ARASI * ADIM;
      // Önü kapanıp duran araç sırasını bırakır.
      if (a.izin && v < 0.3 && (a.engelde || (on && on.u < 4))) a.izin = false;
      else if (!a.izin && dur < 6 + v + (v * v) / (2 * veri.fren)) a.izin = this.gecebilir(a);
      if (!a.izin && dur < 6 + v + (v * v) / (2 * veri.fren)) izle(Math.max(0.05, dur + veri.bosluk - 0.6), 0);
    } else a.bekleme = 0;
    if (a.tur === 'dolmus' && S.tur === 'yol') for (const d of this.duraklar.get(a.serit) ?? []) {
      const u = d.s - a.s;
      if (d.no === a.durak || u < -1 || u > 8 + v + (v * v) / (2 * veri.fren)) continue;
      // Durağa sağa yanaşır, yolcu alacak kadar bekler, sonra yola döner.
      izle(Math.max(0.05, u + veri.bosluk), 0);
      if (!a.hedefKay && !e) a.hedefKay = 0.55;
      if (v < 0.3 && u < 3 && (a.durakta += KARAR_ARASI * ADIM) > veri.durakSuresi) { a.durak = d.no; a.durakta = a.hedefKay = 0; }
    }
    if (a.sersem > 0) ivme = -5;
    a.ivme = sinirla(ivme, -veri.sertFren, veri.hizlanma);
    a.fren = a.ivme < -0.7 || v < 0.15;
  }

  /** Aynı yoldaki en yakın öndeki araç. */
  private ondeki(a: TrafikAraci): { u: number; v: number } | null {
    const S = this.ag.seritler;
    let uz = Infinity, v = 0;
    // Aradaki boşluk: öndekinin arka tamponu ile bu aracın ön tamponu
    const boy = (o: TrafikAraci) => a.on + o.arka;
    const bak = (id: number, ek: number) => { for (const o of this.araclar) if (o !== a && o.serit === id) { const u = ek + o.s - a.s - boy(o); if (ek + o.s - a.s > 0.01 && u < uz && !(o.kay < -1.2 && a.kay > -0.6 && o.v > 1)) { uz = u; v = o.v; } } };
    bak(a.serit, 0);
    if (uz === Infinity && a.sonraki >= 0) {
      const b = S[a.serit].boy;
      bak(a.sonraki, b);
      if (uz === Infinity && S[a.sonraki].tur === 'donus') bak(S[a.sonraki].sonraki[0], b + S[a.sonraki].boy);
      // Aynı girişten başka yöne ayrılan araç kavşağı boşaltana kadar beklenir.
      if (S[a.serit].tur === 'yol') for (const d of S[a.serit].sonraki) if (d !== a.sonraki) for (const o of this.araclar) if (o.serit === d && o.s < 6) { const u = b + o.s - a.s - boy(o); if (u < uz) { uz = u; v = o.v; } }
    }
    return uz < 40 ? { u: uz, v } : null;
  }

  /** Karşı şerit u metre boyunca boş mu? */
  private karsiBos(a: TrafikAraci, u: number): boolean {
    const p = this.ag.yer(a.serit, a.s, bosYer());
    return !this.araclar.some((o) => { if (o === a) return false; const dx = o.x - a.x, dz = o.z - a.z, on = dx * p.yx + dz * p.yz, yan = -dx * p.yz + dz * p.yx; return on > -6 && on < u + 10 && yan < -1.2 && yan > -8 && Math.sin(o.yon) * p.yx + Math.cos(o.yon) * p.yz < 0.3; });
  }

  private yanimda(a: TrafikAraci, engeller: readonly Engel[]): boolean {
    const p = this.ag.yer(a.serit, a.s, this.yer);
    return engeller.some((e) => { const dx = e.x - a.x, dz = e.z - a.z; return Math.abs(dx * p.yx + dz * p.yz) < a.arka + e.r + 0.6 && Math.abs(-dx * p.yz + dz * p.yx + a.kay) < a.yari + 0.47 + e.r; });
  }

  /** Kavşağa girilebilir mi? Sokaktan çıkan önce durur; caddedekine ve karşıdan gelene yol verir. */
  private gecebilir(a: TrafikAraci): boolean {
    const S = this.ag.seritler, d = S[a.sonraki], cikis = S[d.sonraki[0]];
    if (d.oncelik === 0 && a.bekleme < 0.7) return false;
    for (const o of this.araclar) {
      if (o === a) continue;
      if (d.cakisan.has(o.serit) || (o.izin && d.cakisan.has(o.sonraki))) return false;
      // Çıkış doluysa kavşağın ortasında kalınmaz.
      if (o.serit === cikis.id && o.s < a.on + o.arka + 3 && o.v < 2) return false;
      if (a.bekleme > 9 || o.sonraki < 0 || !d.cakisan.has(o.sonraki)) continue;
      const od = S[o.sonraki], u = S[o.serit].boy - o.s;
      if (od.oncelik > d.oncelik && u < 6 + o.v * 4.2) return false;
      if (od.oncelik === d.oncelik && od.oncelik < 2 && u < 3 && o.bekleme > a.bekleme) return false;
    }
    return true;
  }

  private ilerle(a: TrafikAraci): void {
    a.sersem = Math.max(0, a.sersem - ADIM);
    a.v = Math.max(0, a.v + a.ivme * ADIM);
    if (a.v < 0.02 && a.ivme < 0.05) a.v = 0;
    a.kay += sinirla(a.hedefKay - a.kay, -1, 1) * Math.min(1, a.v * 0.5) * ADIM * 1.6;
    a.yol = (a.yol + a.v * ADIM) % 8000;
    const p = this.ag.yer(a.serit, a.govde ? a.s : (a.s += a.v * ADIM), this.yer);
    a.y = p.y;
    a.egim += (Math.atan(p.egim) - a.egim) * Math.min(1, a.v * ADIM * 0.6);
    if (a.govde) this.govdeYaz(a);
    else {
      a.yanHata *= 0.98;
      const k = a.kay + a.yanHata, eski = a.yon;
      a.x = p.x - p.yz * k; a.z = p.z + p.yx * k;
      a.yon += sinirla(aciFarki(Math.atan2(p.yx, p.yz), a.yon) * Math.min(1, 0.02 + a.v * 0.03), -0.04, 0.04);
      if (a.v > 0.5) a.direksiyon += (sinirla((aciFarki(a.yon, eski) / ADIM) * (a.dingil / a.v), -0.6, 0.6) - a.direksiyon) * 0.12;
    }
    // Yol bitince sıradakine geç
    const S = this.ag.seritler;
    if (a.s >= S[a.serit].boy && a.sonraki >= 0) { a.s -= S[a.serit].boy; a.serit = a.sonraki; a.sonraki = this.sec(a.serit); a.bekleme = 0; a.izin = false; }
    const duruyor = a.v < 0.25 && !a.durakta && (a.engelde || Math.abs(a.yanHata) > 1.5);
    a.takilma = duruyor || Math.abs(a.yanHata) > 3 ? a.takilma + ADIM : Math.max(0, a.takilma - ADIM * 3);
  }

  // --- Oyuncunun yanındaki araçların fizik gövdesi ---

  private govdeKur(a: TrafikAraci): void {
    const D = this.fizik!.dunya, t = ARACLAR[a.tur], y = Math.sin(a.yon / 2), w = Math.cos(a.yon / 2);
    a.govde = D.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(a.x, a.y, a.z).setRotation({ x: 0, y, z: 0, w }).setLinvel(Math.sin(a.yon) * a.v, 0, Math.cos(a.yon) * a.v)
      .enabledTranslations(true, false, true).enabledRotations(false, true, false).setGravityScale(0).setCanSleep(false));
    for (const k of t.govde) D.createCollider(RAPIER.ColliderDesc.cuboid(k.boy[0] / 2, k.boy[1] / 2, k.boy[2] / 2).setTranslation(k.yer[0], k.yer[1], k.yer[2]).setMass(t.kutle / t.govde.length).setFriction(0.25).setRestitution(0.05).setCollisionGroups(TRAFIK_GRUBU), a.govde);
    a.komutX = Math.sin(a.yon) * a.v; a.komutZ = Math.cos(a.yon) * a.v;
  }

  private govdeSil(a: TrafikAraci): void {
    if (a.govde) this.fizik!.dunya.removeRigidBody(a.govde);
    a.govde = null;
  }

  /** Fizik adımından sonra gövdenin gerçek yerini ve hızını okur. */
  private govdeOku(a: TrafikAraci): void {
    const g = a.govde!, p = g.translation(), q = g.rotation(), h = g.linvel();
    a.x = p.x; a.z = p.z;
    a.yon = 2 * Math.atan2(q.y, q.w);
    const fx = Math.sin(a.yon), fz = Math.cos(a.yon);
    a.v = Math.max(-3, h.x * fx + h.z * fz);
    if (Math.hypot(h.x - a.komutX, h.z - a.komutZ) > 0.9) a.sersem = Math.max(a.sersem, 1.8);
    const i = this.ag.izdusum(a.serit, a.x, a.z, a.s);
    a.s = Math.max(a.s - 0.5, Math.min(a.s + 1.5, i.s));
    a.yanHata = i.yan - a.kay;
  }

  /** Lastiklerin gücü sınırlıdır: çarpılan araç kayar, sonra toparlanır. */
  private govdeYaz(a: TrafikAraci): void {
    const g = a.govde!, h = g.linvel(), fx = Math.sin(a.yon), fz = Math.cos(a.yon), yan = -h.x * fz + h.z * fx, yanY = yan - sinirla(yan, -9 * ADIM, 9 * ADIM);
    const uz = 3.4 + a.v * 0.42, p = this.ileri(a, uz), hx = p.x - p.yz * a.kay - a.x, hz = p.z + p.yx * a.kay - a.z, l = Math.max(2.5, Math.hypot(hx, hz)), aci = aciFarki(Math.atan2(hx, hz), a.yon);
    a.direksiyon += sinirla(sinirla(Math.atan((2 * a.dingil * Math.sin(sinirla(aci, -1.5, 1.5))) / l), -0.62, 0.62) - a.direksiyon, -2.6 * ADIM, 2.6 * ADIM);
    const donus = (a.v * Math.tan(a.direksiyon)) / a.dingil, w = g.angvel().y;
    a.komutX = fx * a.v - fz * yanY; a.komutZ = fz * a.v + fx * yanY;
    // Gövde düşey yönde kilitlidir; yokuşta yolun yüksekliğine taşınır.
    const t = g.translation();
    if (Math.abs(t.y - a.y) > 0.004) g.setTranslation({ x: t.x, y: a.y, z: t.z }, true);
    g.setLinvel({ x: a.komutX, y: 0, z: a.komutZ }, true);
    g.setAngvel({ x: 0, y: w + sinirla(donus - w, -14 * ADIM, 14 * ADIM), z: 0 }, true);
  }
}
