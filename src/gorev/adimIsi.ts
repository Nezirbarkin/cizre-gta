import type * as THREE from 'three';
import type { Arac } from '../arac/arac';
import type { Binis } from '../arac/binis';
import type { MetinAnahtari } from '../cekirdek/metin';
import type { Fizik } from '../dunya/fizik';
import type { IsSimgesi } from '../girdi/dokunmatik';
import type { YarisAdi } from '../kayit/kayit';
import type { Oyuncu } from '../oyuncu/oyuncu';
import type { AranmaAkisi } from '../oyun/aranmaAkisi';
import type { FotoMakinesi } from '../oyun/fotoMakinesi';
import type { Yasam } from '../oyun/yasam';
import type { Catisma } from '../silah/catisma';
import type { SilahAdi } from '../silah/silahlar';
import type { Yaris } from '../yaris/yaris';
import type { Doluluk } from '../yaya/doluluk';
import type { Adim, Basarisizlik } from './adim';

/** Bir adımın dünyada iş görmek için kullandıkları. */
export interface SahaOrtami {
  fizik: Fizik; sahne: THREE.Object3D; oyuncu: Oyuncu; arac: Arac; binis: Binis; doluluk: Doluluk; yasam: () => Yasam; aranma: AranmaAkisi; yaris: Yaris; foto: FotoMakinesi;
  bildir: (yazi: string) => void;
  /** Kısa ses: eşya alma, halat, yolcu kapısı, sinyal. */
  ses: (ad: 'al' | 'halat' | 'kapi' | 'sinyal' | 'it') => void;
  yarisAc: (ad: YarisAdi) => void;
  catisma: Catisma;
  /** Silah yoksa verir, mermisi azsa tamamlar. */
  mermisiz: () => boolean; silahVer: (ad: SilahAdi, mermi: number) => void;
}
/** Ekranda gösterilen "E: …" yazısı; is: tuşa basılınca yapılır. */
export interface AdimIstemi { yazi: string; simge: IsSimgesi; is: () => void }
export interface Yer2 { x: number; z: number }

/** Bir görev adımının dünyadaki işi. 'bitti' ya da 'neden' dolunca adım kapanır. */
export abstract class AdimIsi {
  bitti = false;
  neden: Basarisizlik | null = null;
  /** Şehrin geri kalanının göreceği ve çizeceği araçlar. */
  readonly araclar: { arac: Arac; renk: string }[] = [];
  constructor(protected a: Adim, protected o: SahaOrtami) {}
  /** Sabit adım; fizik motoru ilerlemeden önce. */
  adimla(): void {}
  /** Her karede, çizimden önce. ara: iki fizik adımı arasındaki oran. */
  kare(_dt: number, _ara: number): void {}
  istem(): AdimIstemi | null { return null; }
  /** Yol tarifinin gideceği yer; yoksa null. */
  abstract hedef(): Yer2 | null;
  /** Yerdeki işaretin yarıçapı; 0: işaret çizilmez. */
  get isaretR(): number { return 1.5; }
  /** Panoda hedef yazısının altındaki kısa bilgi (sayı, yük, uzaklık). */
  bilgi(): string { return ''; }
  /** Bilgi kötüyse kırmızı yazılır. */
  get kotu(): boolean { return false; }
  metin(): MetinAnahtari { return this.a.hedef as MetinAnahtari; }
  /** Haritada hedefle birlikte görünen öteki noktalar. */
  noktalar(): Yer2[] { return []; }
  /** Çekerken motor zorlanır. */
  get gazPayi(): number { return 1; }
  /** Aracın arkasında uzun bir şey varsa kamera bu kadar geri çekilir. */
  get kameraPayi(): number { return 0; }
  temizle(): void {}

  protected get surus(): boolean { return this.o.binis.durum === 'surus'; }
  protected get yaya(): boolean { return this.o.binis.durum === 'yaya' && this.o.oyuncu.durum === 'yerde'; }
  protected uzak(y: Yer2): number { const k = this.o.oyuncu.konum; return Math.hypot(k.x - y.x, k.z - y.z); }
}
