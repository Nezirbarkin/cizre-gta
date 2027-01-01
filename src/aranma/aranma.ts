import veri from '../veri/aranma.json';

export type Suc = keyof typeof veri.suclar;
/** takip: güvenlik yeri biliyor. arama: gözden kaybetti, son gördüğü yerin çevresini arıyor. */
export type AranmaDurumu = 'yok' | 'takip' | 'arama';
export type AranmaOlayi = 'basladi' | 'artti' | 'kayboldu' | 'goruldu' | 'kurtuldu' | 'yakalandi';
export const EN_COK_KADEME = 5;

export interface Gozlem {
  x: number; z: number;
  /** Bir ekip oyuncuyu görüyor mu? */
  goruluyor: boolean;
  /** Oyuncuyu gören en yakın ekibin uzaklığı (m). */
  enYakin: number;
  /** Oyuncunun hızı (m/sn) ve yaya olup olmadığı. */
  hiz: number; yaya: boolean;
  /** Dinî ve tarihî yapıların avlusunda kimse yakalanmaz. */
  dokunulmaz: boolean;
}

/** Beş kademeli aranma kuralları. Araçları ve haritayı bilmez; ne görüldüğü dışarıdan söylenir. */
export class Aranma {
  /** Biriken suç; tam kısmı kademedir. */
  puan = 0;
  durum: AranmaDurumu = 'yok';
  /** Aramada izini kaybettirmeye kalan süre (sn). */
  kalan = 0;
  /** Son görüldüğü yer: arama çemberinin ortası. */
  readonly son = { x: 0, z: 0 };
  /** 0–1: yakalanmaya ne kadar kaldı. */
  yakalanma = 0;
  private bekleme: Partial<Record<Suc, number>> = {};
  private ihbar = 0;
  /** Yıldız yeni arttı: bu süre dolmadan bir daha artmaz. */
  private artisZ = 0;

  get kademe(): number { return Math.min(EN_COK_KADEME, Math.floor(this.puan + 1e-6)); }
  /** Daha yıldız yokken biriken hatalar (0–1); 1 olunca ilk yıldız gelir. */
  get uyari(): number { return this.durum === 'yok' ? Math.min(1, this.puan) : 0; }
  get araniyor(): boolean { return this.durum !== 'yok'; }
  get cember(): number { return veri.cember[this.kademe]; }
  get ekipSayisi(): number { return veri.ekip[this.kademe]; }
  get enHiz(): number { return veri.enHiz[this.kademe]; }
  get ceza(): number { return veri.ceza[this.kademe]; }
  /** İzi kaybettirmek için gözden uzak geçirilecek toplam süre. */
  get kacisSuresi(): number { return veri.kacis[this.kademe]; }

  sifirla(): void {
    this.puan = this.kalan = this.yakalanma = this.ihbar = this.artisZ = 0;
    this.durum = 'yok';
    this.bekleme = {};
  }

  /** Kayıttaki kademeden sürer. */
  kur(kademe: number, x: number, z: number): void {
    this.sifirla();
    if (kademe > 0) { this.puan = kademe; this.basla(x, z); }
  }

  private basla(x: number, z: number): void {
    this.durum = 'takip';
    this.artisZ = veri.artisArasi;
    this.ihbar = veri.ihbar;
    this.kalan = this.kacisSuresi;
    this.son.x = x; this.son.z = z;
  }

  /** Bir suç işlendi. Tek bir hata yıldız getirmez, hatalar birikince gelir; aynı suç art arda sayılmaz. Yıldızlar da art arda değil, en az artisArasi saniye arayla artar. */
  suc(tur: Suc, x: number, z: number): AranmaOlayi | null {
    if ((this.bekleme[tur] ?? 0) > 0) return null;
    this.bekleme[tur] = veri.tekrar[tur];
    const once = this.kademe;
    this.puan = Math.min(EN_COK_KADEME, this.artisZ > 0 ? once + 0.99 : Infinity, this.puan + veri.suclar[tur]);
    if (this.kademe === once) return null;
    if (!once) { this.basla(x, z); return 'basladi'; }
    this.artisZ = veri.artisArasi;
    if (this.durum === 'arama') this.kalan = this.kacisSuresi;
    return 'artti';
  }

  adimla(dt: number, g: Gozlem): AranmaOlayi | null {
    for (const s in this.bekleme) this.bekleme[s as Suc]! -= dt;
    if (this.durum === 'yok') { this.puan = Math.max(0, this.puan - veri.unutma * dt); return null; }
    this.ihbar -= dt;
    this.artisZ -= dt;
    // Kazanılmış yıldız durur, üstüne biriken hatalar zamanla unutulur.
    this.puan = Math.max(this.kademe, this.puan - veri.unutma * dt);
    // İlk saniyelerde ihbar edenler yeri söyler; ekipler daha yoldadır.
    const biliniyor = g.goruluyor || this.ihbar > 0;
    if (biliniyor) {
      this.son.x = g.x; this.son.z = g.z;
      this.kalan = this.kacisSuresi;
      if (this.durum === 'arama') { this.durum = 'takip'; return 'goruldu'; }
      const yakin = g.goruluyor && !g.dokunulmaz && (g.yaya ? g.enYakin < 5.5 : g.enYakin < 8 && g.hiz < 1.6);
      this.yakalanma = Math.max(0, this.yakalanma + (yakin ? dt / veri.yakalama : -dt * 0.8));
      if (this.yakalanma >= 1) return 'yakalandi';
      return null;
    }
    this.yakalanma = Math.max(0, this.yakalanma - dt);
    if (this.durum === 'takip') { this.durum = 'arama'; return 'kayboldu'; }
    // Arama çemberinin dışında iz daha çabuk soğur.
    const disarida = Math.hypot(g.x - this.son.x, g.z - this.son.z) > this.cember;
    if ((this.kalan -= dt * (disarida ? 2 : 1)) > 0) return null;
    this.sifirla();
    return 'kurtuldu';
  }
}
