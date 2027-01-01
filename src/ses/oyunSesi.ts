import { indir } from '../cekirdek/dosya';
import type * as THREE from 'three';
import type { AracAdi } from '../arac/arac';
import type { AyarDeposu, SesKanali } from '../cekirdek/ayarlar';
import { sinirla } from '../cekirdek/matematik';
import { t, type MetinAnahtari } from '../cekirdek/metin';
import { KANALLAR, PARCALAR, type ParcaAdi } from './muzik';
import type { SesIstegi, SesYaniti } from './sesIsci';
import { HZ, type MotorAdi, type Zemin } from './uret';

/** Bir kez çalınan sesler. */
export type KisaSes = 'al' | 'halat' | 'kapi' | 'kapiKapan' | 'sinyal' | 'it' | 'adim' | 'basari' | 'olmadi' | 'tik' | 'deklansor' | 'carpma' | 'mars' | 'dovme' | 'cinla';
export const ARAC_SESI: Record<AracAdi, { motor: MotorAdi; perde: number; korna: 'kornaOto' | 'kornaBuyuk' | 'kornaMotor' }> = {
  sedan: { motor: 'benzin', perde: 1, korna: 'kornaOto' }, hatchback: { motor: 'benzin', perde: 1.12, korna: 'kornaOto' }, klasik: { motor: 'benzin', perde: 0.84, korna: 'kornaOto' }, luks: { motor: 'spor', perde: 0.82, korna: 'kornaOto' }, arazi: { motor: 'dizel', perde: 0.94, korna: 'kornaBuyuk' }, super: { motor: 'spor', perde: 1.16, korna: 'kornaOto' }, spor: { motor: 'spor', perde: 1, korna: 'kornaOto' }, suv: { motor: 'dizel', perde: 0.95, korna: 'kornaOto' },
  pikap: { motor: 'dizel', perde: 1.02, korna: 'kornaBuyuk' }, dolmus: { motor: 'dizel', perde: 0.92, korna: 'kornaBuyuk' }, motosiklet: { motor: 'tek', perde: 1.25, korna: 'kornaMotor' }, traktor: { motor: 'dizel', perde: 0.72, korna: 'kornaBuyuk' }, guvenlik: { motor: 'dizel', perde: 1.05, korna: 'kornaBuyuk' },
};
export interface SesAraci { no: object; ad: AracAdi; x: number; y: number; z: number; /** m/sn */ v: number; korna?: boolean; siren?: boolean }
/** Her karede oyundan okunan durum. */
export interface SesDurumu {
  oyunda: boolean; kamera: THREE.PerspectiveCamera;
  arac: { ad: AracAdi; x: number; y: number; z: number; /** Oyuncu içinde mi, motor çalışıyor mu? */ icinde: boolean; calisir: boolean; hiz: number; vites: number; vitesler: readonly number[]; gaz: number; kayma: number; yolda: boolean; korna: boolean };
  yaya: { x: number; y: number; z: number; hiz: number; yerde: boolean; yuzuyor: boolean; zemin: () => Zemin };
  /** Havadaki helikopterler; en çok ikisi duyulur. */
  helikopterler: readonly { x: number; y: number; z: number }[];
  digerleri: readonly SesAraci[];
  yagmur: number; ruzgar: number; /** 0 gündüz, 1 gece */ gece: number; /** Şehrin kalabalığı 0–1 */ kalabalik: number;
  /** Nehrin en yakın yeri ve uzaklığı; çarşının ortası. */
  nehir: { x: number; z: number; d: number }; carsi: { x: number; z: number };
}

/** Motorun devri: vitesin hız aralığına göre yükselir, vites büyüyünce düşer. */
export function motorDevri(kmsa: number, vites: number, vitesler: readonly number[], gaz: number): number {
  if (vites === 0) return 850 + gaz * 1900;
  if (vites < 0) return 950 + Math.min(1, kmsa / 34) * 2700;
  const ust = vitesler[Math.min(vites, vitesler.length) - 1] ?? 160, son = vites > vitesler.length ? vitesler[vitesler.length - 1] * 1.55 : ust;
  return sinirla(1000 + (kmsa / son) * 3900 + gaz * 250, 850, 5600);
}

interface Surekli { kaynak: AudioBufferSourceNode; guc: GainNode; suzgec: BiquadFilterNode; yer: Yer | null }
/** Sesin yeri: uzaklıkla kısılır, sağa sola dağılır. Konum, ses düzeni kurulmadan hesaplanır; böylece ses iş parçacığı az yorulur. */
interface Yer { uzaklik: GainNode; yan: StereoPannerNode; x: number; y: number; z: number; uzak: number }
/** Ses bu kadar önceden hazırlanır (sn). Kısa olursa yorulan cihazda ses kesilip çıtırdar. */
const PAY = 0.06;
/** Yerler saniyede bu kadar aralıkla tazelenir. */
const YER_ARASI = 0.05;
type GucKanali = Exclude<SesKanali, 'sesKonusma'>;
/** Kanalların kendi aralarındaki dengesi. */
const DENGE: Record<GucKanali, number> = { sesAna: 1.35, sesEfekt: 1, sesCevre: 1.9, sesRadyo: 0.85 };
/** Biri konuşurken öteki sesler bu orana iner. */
const KISIK: Record<GucKanali, number> = { sesAna: 1, sesEfekt: 0.5, sesCevre: 0.4, sesRadyo: 0.2 };
const TRAFIK_SESI = 4;

/** Oyunun sesi: ilk dokunuşta açılır, efektleri ve müziği arka planda üretir, konuma göre çalar. */
export class OyunSesi {
  private c: AudioContext | null = null;
  private isci: Worker | null = null;
  private tampon = new Map<string, AudioBuffer>();
  private kanal = {} as Record<GucKanali, GainNode>;
  private kisik = false;
  private sozCikisi: AudioNode | null = null;
  /** Her ayarın son istenen değeri; değişmeyen değer yeniden gönderilmez. */
  private son = new WeakMap<AudioParam, number>();
  private yerZ = 0;
  private yerTazele = false;
  private kulak = { x: 0, y: 0, z: 0, sx: 1, sy: 0, sz: 0, ox: 0, oy: 0, oz: -1 };
  private surekli = new Map<string, Surekli>();
  private motorNo = '';
  private devir = 900;
  private devirKorna = false;
  private adimYolu = 0;
  private adimNo = 0;
  private trafikSes: { no: object | null; ad: string }[] = Array.from({ length: TRAFIK_SESI }, () => ({ no: null, ad: '' }));
  private dovmeZ = 4;
  private carpmaZ = 0;
  private onceIcinde = false;
  /** -1: radyo kapalı. */
  kanalNo = 0;
  private parcaNo = 0;
  private calan: { ad: ParcaAdi; kaynak: AudioBufferSourceNode | null; guc: GainNode } | null = null;
  private menuMuzik = false;

  constructor(private ayar: AyarDeposu, private bildir: (yazi: string) => void) {
    const ilk = () => this.baslat();
    for (const o of ['pointerup', 'keydown', 'touchend'] as const) addEventListener(o, ilk, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.c?.suspend(); else void this.c?.resume(); });
    // Menü düğmeleri tıklar.
    document.addEventListener('click', (e) => { if ((e.target as Element | null)?.closest?.('.menu button, .menu input, .menu select')) this.cal('tik'); });
    ayar.dinle(() => this.kanallariAyarla());
  }

  /** Biri konuşurken öteki sesler kısılır. */
  kis(kisik: boolean): void { this.kisik = kisik; this.kanallariAyarla(); }
  private kanalGucu(k: GucKanali): number { return this.ayar.deger[k] ** 1.6 * DENGE[k] * (this.kisik ? KISIK[k] : 1); }
  private kanallariAyarla(): void { for (const k in this.kanal) this.ata(this.kanal[k as GucKanali].gain, this.kanalGucu(k as GucKanali), 0.12); }

  /** Değeri yumuşakça değiştirir. Duyulmayacak kadar küçük değişiklikler gönderilmez: her karede yüzlerce istek sesi çıtırdatır. */
  private ata(p: AudioParam, v: number, yumusak: number): void {
    const o = this.son.get(p);
    if (o !== undefined && Math.abs(v - o) <= Math.max(0.0008, Math.abs(o) * 0.012) && (v !== 0 || o === 0)) return;
    this.son.set(p, v);
    p.setTargetAtTime(v, this.c!.currentTime, yumusak);
  }

  /** Tarayıcı, sesi ancak bir tıklama ya da dokunuştan sonra açar. */
  private baslat(): void {
    if (this.c) { if (this.c.state === 'suspended' && !document.hidden) void this.c.resume(); return; }
    const Baglam = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Baglam) return;
    try { this.c = new Baglam({ latencyHint: PAY }); } catch { return; }
    const c = this.c, sikistir = c.createDynamicsCompressor(), sinir = c.createDynamicsCompressor();
    sikistir.threshold.value = -14; sikistir.ratio.value = 5; sikistir.release.value = 0.2;
    // En sondaki sınırlayıcı: sesler üst üste binince hoparlör cızırdamasın.
    sinir.threshold.value = -4; sinir.ratio.value = 20; sinir.knee.value = 2; sinir.attack.value = 0.002; sinir.release.value = 0.12;
    sikistir.connect(sinir); sinir.connect(c.destination);
    this.sozCikisi = sinir;
    for (const k of ['sesAna', 'sesEfekt', 'sesCevre', 'sesRadyo'] as const) { const g = c.createGain(); g.gain.value = this.kanalGucu(k); g.connect(k === 'sesAna' ? sikistir : this.kanal.sesAna); this.kanal[k] = g; }
    void c.resume();
    this.isci = new Worker(new URL('./sesIsci.ts', import.meta.url), { type: 'module' });
    this.isci.onerror = (h) => console.warn('Ses üretilemedi', h.message);
    this.isci.onmessage = (e: MessageEvent<SesYaniti>) => {
      const y = e.data;
      if (y.tur === 'hazir') return;
      const b = c.createBuffer(1, y.ses.length, HZ);
      b.copyToChannel(y.ses, 0);
      if (y.tur === 'efekt') this.tampon.set(y.ad, b); else this.muzikGeldi(y.ad, b);
    };
    this.iste({ tur: 'efekt' });
  }
  private iste(d: SesIstegi): void { this.isci?.postMessage(d); }
  get acik(): boolean { return this.c?.state === 'running'; }
  /** Üretilmiş efektler; denetim için. */
  get hazirSayisi(): number { return this.tampon.size; }

  private yerKur(x: number, y: number, z: number, uzak: number): Yer {
    const uzaklik = this.c!.createGain(), yan = this.c!.createStereoPanner(), Y: Yer = { uzaklik, yan, x, y, z, uzak }, [g, p] = this.duyum(Y);
    uzaklik.gain.value = g; yan.pan.value = p;
    uzaklik.connect(yan);
    return Y;
  }
  /** Kulağa göre güç (uzaklıkla azalır) ve yan (-1 sol, 1 sağ). */
  private duyum(Y: Yer): [number, number] {
    const k = this.kulak, x = Y.x - k.x, y = Y.y - k.y, z = Y.z - k.z, yan = x * k.sx + y * k.sy + z * k.sz, on = x * k.ox + y * k.oy + z * k.oz, yatay = Math.hypot(yan, on);
    return [Y.uzak / (Y.uzak + 1.1 * Math.max(0, Math.hypot(x, y, z) - Y.uzak)), yatay < 0.01 ? 0 : (Math.asin(sinirla(yan / yatay, -1, 1)) / (Math.PI / 2)) * Math.min(1, yatay / 1.5)];
  }

  /** Bir kez çalar. yer verilirse ses oradan gelir. */
  cal(ad: KisaSes | string, o: { x?: number; y?: number; z?: number; guc?: number; hiz?: number } = {}): void {
    const c = this.c, b = this.tampon.get(ad);
    if (!c || !b || c.state !== 'running') return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b;
    s.playbackRate.value = o.hiz ?? 1;
    g.gain.value = o.guc ?? 0.7;
    s.connect(g);
    if (o.x !== undefined) { const y = this.yerKur(o.x, o.y ?? 0, o.z!, 4); g.connect(y.uzaklik); y.yan.connect(this.kanal.sesEfekt); } else g.connect(this.kanal.sesEfekt);
    s.start();
  }
  /** İndirilmiş sözler; en son kullanılanlar kalır. */
  private sozler = new Map<string, Promise<AudioBuffer | null>>();
  /** Bir sözün ses dosyasını indirip açar; olmazsa null. */
  sozAl(yol: string): Promise<AudioBuffer | null> {
    const c = this.c, hazir = this.sozler.get(yol);
    if (!c) return Promise.resolve(null);
    if (hazir) return hazir;
    const is = indir(yol, 2).then((b) => c.decodeAudioData(b)).catch((h) => { console.warn('Söz yüklenemedi', yol, h); this.sozler.delete(yol); return null; });
    this.sozler.set(yol, is);
    if (this.sozler.size > 16) this.sozler.delete(this.sozler.keys().next().value!);
    return is;
  }
  /** Sözü çalar; kısılan kanallara bağlı değildir. Susturan işlevi verir, ses kapalıysa null. */
  sozCal(yol: string, guc: number, hiz: number, bitti: () => void): (() => void) | null {
    const c = this.c;
    if (!c || c.state !== 'running') return null;
    let kaynak: AudioBufferSourceNode | null = null, sustu = false;
    const g = c.createGain();
    g.gain.value = guc; g.connect(this.sozCikisi!);
    void this.sozAl(yol).then((b) => {
      if (sustu) return;
      if (!b) { bitti(); return; }
      kaynak = c.createBufferSource();
      kaynak.buffer = b; kaynak.playbackRate.value = hiz; kaynak.onended = bitti;
      kaynak.connect(g); kaynak.start();
    });
    return () => { sustu = true; if (!kaynak) return; kaynak.onended = null; g.gain.setTargetAtTime(0, c.currentTime, 0.02); kaynak.stop(c.currentTime + 0.12); };
  }
  cinla(x: number, z: number): void { this.cal('cinla', { x, y: 1, z, guc: 0.8 }); }

  /** Sürekli ses: yoksa kurulur; sessizken durdurulur ki işlemci yormasın. */
  private sur(no: string, ses: string, guc: number, o: { hiz?: number; kes?: number; x?: number; y?: number; z?: number; uzak?: number; kanal?: GucKanali; tur?: BiquadFilterType } = {}): void {
    const c = this.c!, s = this.surekli.get(no);
    if (guc < 0.002) {
      if (!s) return;
      s.guc.gain.setTargetAtTime(0, c.currentTime, 0.12);
      s.kaynak.stop(c.currentTime + 0.7);
      this.surekli.delete(no);
      return;
    }
    const b = this.tampon.get(ses);
    if (!b) return;
    let k = s;
    if (!k) {
      const kaynak = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), yer = o.x === undefined ? null : this.yerKur(o.x, o.y ?? 0, o.z!, o.uzak ?? 6);
      kaynak.buffer = b; kaynak.loop = true; f.type = o.tur ?? 'lowpass'; f.frequency.value = o.kes ?? 11000; g.gain.value = 0;
      kaynak.connect(f); f.connect(g);
      if (yer) { g.connect(yer.uzaklik); yer.yan.connect(this.kanal[o.kanal ?? 'sesEfekt']); } else g.connect(this.kanal[o.kanal ?? 'sesEfekt']);
      kaynak.playbackRate.value = o.hiz ?? 1;
      kaynak.start(0, Math.random() * b.duration);
      this.surekli.set(no, (k = { kaynak, guc: g, suzgec: f, yer }));
    }
    this.ata(k.guc.gain, guc, 0.06);
    if (o.hiz !== undefined) this.ata(k.kaynak.playbackRate, o.hiz, 0.05);
    if (o.kes !== undefined) this.ata(k.suzgec.frequency, o.kes, 0.08);
    if (k.yer && o.x !== undefined && this.yerTazele) { const Y = k.yer; Y.x = o.x; Y.y = o.y ?? 0; Y.z = o.z!; const [g, p] = this.duyum(Y); this.ata(Y.uzaklik.gain, g, 0.05); this.ata(Y.yan.pan, p, 0.05); }
  }

  /** Silah sesi: yakında keskin, uzakta boğuk ve kısık duyulur. */
  ates(ad: string, x: number, y: number, z: number, kendi: boolean): void { this.cal(`ates-${ad}`, kendi ? { guc: 0.62, hiz: 0.96 + Math.random() * 0.08 } : { x, y, z, guc: 0.95, hiz: 0.92 + Math.random() * 0.12 }); }

  /** Her karede bir kez. */
  kare(dt: number, d: SesDurumu): void {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    // Yerler her karede değil, saniyede 20 kez tazelenir; kulak farkı seçmez.
    this.yerTazele = (this.yerZ -= dt) <= 0;
    if (this.yerTazele) { this.yerZ = YER_ARASI; const e = d.kamera.matrixWorld.elements; Object.assign(this.kulak, { x: e[12], y: e[13], z: e[14], sx: e[0], sy: e[1], sz: e[2], ox: -e[8], oy: -e[9], oz: -e[10] }); }
    this.aracSesi(dt, d);
    this.yayaSesi(dt, d);
    this.trafikSesi(d);
    this.cevreSesi(dt, d);
    this.radyo(d);
  }

  private aracSesi(dt: number, d: SesDurumu): void {
    const a = d.arac, V = ARAC_SESI[a.ad], calisir = d.oyunda && a.calisir, kmsa = Math.abs(a.hiz) * 3.6;
    if (d.oyunda && a.calisir && !this.onceIcinde) { this.cal('mars', { guc: 0.55, hiz: V.perde }); this.devir = 500; }
    this.onceIcinde = a.calisir;
    if (this.motorNo !== V.motor) { for (const i of [0, 1]) this.sur(`motor${i}`, '', 0); this.motorNo = V.motor; }
    const hedef = motorDevri(kmsa, a.vites, a.vitesler, a.gaz);
    // Vites büyürken devir hızla düşer, gazda ağır yükselir.
    this.devir += (hedef - this.devir) * (1 - Math.exp(-(hedef < this.devir ? 9 : 6) * dt));
    const y = sinirla((this.devir - 1300) / 1500, 0, 1), g = calisir ? 0.2 + a.gaz * 0.22 + y * 0.1 : 0, kes = 500 + this.devir * 0.42 + a.gaz * 1900;
    this.sur('motor0', `motor-${V.motor}-0`, g * Math.cos((y * Math.PI) / 2), { hiz: (this.devir / 1000) * V.perde, kes });
    this.sur('motor1', `motor-${V.motor}-1`, g * Math.sin((y * Math.PI) / 2), { hiz: (this.devir / 3000) * V.perde, kes: kes * 1.2 });
    const hizK = calisir ? sinirla(Math.abs(a.hiz) / 34, 0, 1) : 0;
    this.sur('yol', 'pembe', hizK * (a.yolda ? 0.2 : 0.42), { kes: a.yolda ? 700 + hizK * 1500 : 420 + hizK * 600, hiz: 0.8 + hizK * 0.5 });
    this.sur('lastik', 'lastik', d.oyunda && a.yolda && Math.abs(a.hiz) > 3 ? sinirla((a.kayma - 0.35) * 0.55, 0, 0.34) : 0, { hiz: 0.88 + Math.min(0.3, Math.abs(a.hiz) * 0.01) });
    this.sur('korna', V.korna, d.oyunda && a.korna ? 0.42 : 0);
    this.devirKorna = a.korna;
    this.carpmaZ -= dt;
  }

  /** Oyuncunun kornası çalıyor mu? */
  get kornada(): boolean { return this.devirKorna; }

  /** Araç bir yere vurdu; siddet m/sn. */
  carp(siddet: number, x: number, y: number, z: number): void {
    if (this.carpmaZ > 0 || siddet < 1.6) return;
    this.carpmaZ = 0.18;
    this.cal('carpma', { x, y, z, guc: sinirla(siddet / 11, 0.12, 1), hiz: 1.25 - sinirla(siddet / 30, 0, 0.45) });
  }

  private yayaSesi(dt: number, d: SesDurumu): void {
    const y = d.yaya;
    this.sur('yuzme', 'nehir', d.oyunda && y.yuzuyor ? 0.12 + Math.min(0.3, y.hiz * 0.16) : 0, { kes: 1500, hiz: 1.3 });
    if (!d.oyunda || !y.yerde || y.hiz < 0.35) { this.adimYolu = 0.45; return; }
    this.adimYolu += y.hiz * dt;
    const adim = y.hiz > 2.8 ? 1.32 : 0.74;
    if (this.adimYolu < adim) return;
    this.adimYolu = 0;
    this.adimNo = (this.adimNo + 1 + Math.floor(Math.random() * 2)) % 4;
    this.cal(`adim-${y.zemin()}-${this.adimNo}`, { guc: y.hiz > 2.8 ? 0.42 : y.hiz > 1.2 ? 0.24 : 0.12, hiz: 0.93 + Math.random() * 0.14 });
  }

  private trafikSesi(d: SesDurumu): void {
    const e = d.kamera.matrixWorld.elements, uz = (a: SesAraci) => Math.hypot(a.x - e[12], a.z - e[14]);
    const l = d.oyunda ? d.digerleri.filter((a) => uz(a) < 60).sort((a, b) => uz(a) - uz(b)).slice(0, TRAFIK_SESI) : [];
    // Her araç, sesini aldığı kanalda kalır.
    this.trafikSes.forEach((k, i) => { if (k.no && !l.some((a) => a.no === k.no)) { this.sur(`trafik${i}`, '', 0); this.sur(`trafikKorna${i}`, '', 0); k.no = null; } });
    for (const a of l) {
      let i = this.trafikSes.findIndex((k) => k.no === a.no);
      if (i < 0) { i = this.trafikSes.findIndex((k) => !k.no); if (i < 0) continue; this.trafikSes[i] = { no: a.no, ad: a.ad }; }
      const V = ARAC_SESI[a.ad], v = Math.abs(a.v), devir = 850 + ((v * 3.6) % 34) * 46 + v * 40, yer = { x: a.x, y: a.y + 0.6, z: a.z };
      this.sur(`trafik${i}`, `motor-${V.motor}-0`, 0.26 + Math.min(0.2, v * 0.02), { hiz: (devir / 1000) * V.perde, kes: 700 + v * 90, uzak: 4.5, ...yer });
      this.sur(`trafikKorna${i}`, V.korna, a.korna ? 0.6 : 0, { uzak: 7, ...yer });
    }
    const s = d.oyunda ? d.digerleri.filter((a) => a.siren).sort((a, b) => uz(a) - uz(b))[0] : undefined;
    for (const i of [0, 1]) { const h = d.oyunda ? d.helikopterler[i] : undefined; this.sur(`pervane${i}`, 'pervane', h ? 0.75 : 0, h ? { uzak: 16, x: h.x, y: h.y, z: h.z, hiz: 0.94 + i * 0.07 } : {}); }
    this.sur('siren', 'siren', s ? 0.34 : 0, s ? { uzak: 9, x: s.x, y: s.y + 1.6, z: s.z } : {});
  }

  private cevreSesi(dt: number, d: SesDurumu): void {
    // Araca binince dışarısı susar: yalnızca motor, yol, radyo, korna ve siren duyulur.
    const e = d.kamera.matrixWorld.elements, disarida = d.arac.icinde ? 0 : 1, K: GucKanali = 'sesCevre';
    const n = this.c!.currentTime, esinti = 0.7 + 0.3 * Math.sin(n * 0.37) * Math.sin(n * 0.93 + 1);
    this.sur('ruzgar', 'pembe', (0.05 + d.ruzgar * 0.34) * esinti * disarida, { kanal: K, kes: 320 + d.ruzgar * 700 * esinti, hiz: 0.7 });
    this.sur('yagmur', 'yagmur', d.yagmur * 0.5 * disarida, { kanal: K, kes: 9500 });
    this.sur('nehir', 'nehir', d.nehir.d < 90 ? 0.55 * disarida : 0, { kanal: K, kes: 5200, x: d.nehir.x, y: 0, z: d.nehir.z, uzak: 9 });
    const cu = Math.hypot(d.carsi.x - e[12], d.carsi.z - e[14]);
    this.sur('carsi', 'carsi', cu < 150 ? 0.62 * d.kalabalik * disarida : 0, { kanal: K, kes: 7000, x: d.carsi.x, y: 2, z: d.carsi.z, uzak: 26 });
    const acik = 1 - Math.min(1, d.yagmur * 2);
    this.sur('kuslar', 'kuslar', (1 - d.gece) * acik * 0.16 * disarida, { kanal: K });
    this.sur('cirlaklar', 'cirlaklar', d.gece * acik * 0.17 * disarida, { kanal: K });
    // Çarşıdaki bakırcı arada bir döver.
    if (d.oyunda && (this.dovmeZ -= dt) <= 0) {
      this.dovmeZ = Math.random() < 0.72 ? 0.42 + Math.random() * 0.12 : 4 + Math.random() * 9;
      if (disarida && cu < 70 && d.gece < 0.4) this.cal('dovme', { x: d.carsi.x + 9, y: 1.5, z: d.carsi.z - 16, guc: 0.5, hiz: 0.94 + Math.random() * 0.12 });
    }
  }

  // --- Radyo ---

  /** Sıradaki kanala geçer; sonuncudan sonra kapanır. Araç dışındayken çağrılmaz. */
  radyoDegistir(): void {
    this.kanalNo = this.kanalNo + 1 >= KANALLAR.length ? -1 : this.kanalNo + 1;
    this.parcaNo = 0;
    this.muzikKes();
    if (this.kanalNo < 0) this.bildir(t('radyo.kapali'));
  }

  private muzikKes(): void {
    const m = this.calan;
    this.calan = null;
    if (!m || !this.c) return;
    m.guc.gain.setTargetAtTime(0, this.c.currentTime, 0.12);
    m.kaynak?.stop(this.c.currentTime + 0.8);
  }

  private radyo(d: SesDurumu): void {
    const menude = !d.oyunda && !d.arac.calisir, aracta = d.arac.calisir, istenen = menude || (aracta && this.kanalNo >= 0);
    if (menude !== this.menuMuzik && istenen) { this.menuMuzik = menude; this.muzikKes(); this.parcaNo = 0; }
    if (!istenen) { if (this.calan) this.muzikKes(); return; }
    if (!this.calan) {
      const k = menude ? KANALLAR[2] : KANALLAR[this.kanalNo], ad = k.parcalar[menude ? 1 - (this.parcaNo % 2) : this.parcaNo % k.parcalar.length];
      const guc = this.c!.createGain();
      guc.gain.value = 0;
      guc.connect(this.kanal.sesRadyo);
      this.calan = { ad, kaynak: null, guc };
      this.iste({ tur: 'muzik', ad });
      if (!menude) this.bildir(t('radyo.calan', { kanal: t(k.ad as MetinAnahtari), parca: t(PARCALAR[ad].ad as MetinAnahtari) }));
    }
    if (this.calan.kaynak) this.ata(this.calan.guc.gain, d.oyunda || menude ? (menude ? 0.4 : 0.6) : 0.2, 0.4);
  }

  private muzikGeldi(ad: ParcaAdi, b: AudioBuffer): void {
    const m = this.calan;
    if (!m || m.ad !== ad || m.kaynak) return;
    const s = this.c!.createBufferSource();
    s.buffer = b;
    s.connect(m.guc);
    s.onended = () => { if (this.calan === m) { this.calan = null; this.parcaNo++; } };
    m.kaynak = s;
    s.start();
  }
}
