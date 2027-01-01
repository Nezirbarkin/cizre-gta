import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { dosyaYolu, indir } from '../cekirdek/dosya';
import type { Grafik } from './grafik';

const AYAR: ImageBitmapOptions = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
/** Tarayıcı, resmi arka planda ters çevirerek çözebiliyor mu? Eski sürümler bu ayarı yok sayar. */
let bitmapOlur: Promise<boolean> | undefined;
async function bitmapDene(): Promise<boolean> {
  try {
    const c = document.createElement('canvas');
    c.width = 1; c.height = 2;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.fillStyle = '#f00'; g.fillRect(0, 0, 1, 1);
    g.fillStyle = '#00f'; g.fillRect(0, 1, 1, 1);
    const b = await createImageBitmap(await new Promise<Blob>((t, r) => c.toBlob((x) => (x ? t(x) : r(new Error('blob'))))), AYAR);
    g.clearRect(0, 0, 1, 2);
    g.drawImage(b, 0, 0);
    return g.getImageData(0, 0, 1, 1).data[2] > 200;
  } catch { return false; }
}

/** Dosyaları bir kez indirir, ilerlemeyi bildirir. */
export class Varliklar {
  private istenen = 0;
  private biten = 0;
  private gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private dokuY = new THREE.TextureLoader();
  private modeller = new Map<string, Promise<GLTF>>();

  constructor(private grafik: Grafik, private ilerleme: (oran: number) => void) {}

  private async izle<T>(p: Promise<T>): Promise<T> {
    this.istenen++;
    const s = await p;
    this.biten++;
    this.ilerleme(this.biten / this.istenen);
    return s;
  }

  model(ad: string): Promise<GLTF> {
    let p = this.modeller.get(ad);
    if (!p) {
      p = this.izle(indir(`modeller/${ad}.glb`).then((b) => this.gltf.parseAsync(b, '')));
      p.catch(() => this.modeller.delete(ad));
      this.modeller.set(ad, p);
    }
    return p;
  }

  async doku(ad: string, renk: boolean, tekrar = true): Promise<THREE.Texture> {
    const d = await this.izle(this.resim(`dokular/${ad}.webp`));
    if (renk) d.colorSpace = THREE.SRGBColorSpace;
    if (tekrar) d.wrapS = d.wrapT = THREE.RepeatWrapping;
    this.grafik.dokuKaydet(d);
    return d;
  }

  /** Resim arka planda çözülür; ekran kartına giderken oyun takılmaz. */
  private async resim(yol: string): Promise<THREE.Texture> {
    if (!(await (bitmapOlur ??= bitmapDene()))) return this.dokuY.loadAsync(dosyaYolu(yol));
    const d = new THREE.Texture(await createImageBitmap(new Blob([await indir(yol)], { type: 'image/webp' }), AYAR));
    d.flipY = false;
    d.needsUpdate = true;
    return d;
  }

  ikili(yol: string): Promise<ArrayBuffer> {
    return this.izle(indir(yol));
  }
}
