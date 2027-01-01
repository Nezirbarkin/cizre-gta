import * as THREE from 'three';
import { yolY } from '../dunya/harita';
import { t } from '../cekirdek/metin';
import type { Yaris } from './yaris';

const DIREK = 5.2, SIRADAKI = new THREE.Color(0x4fc3a1), SONRAKI = new THREE.Color(0x9fb8ae);

/** Yarışın kontrol noktaları: iki almaşık taş direk ve aralarındaki ışıklı eşik. Başlangıçta ve bitişte yolun üstünde pankart durur. */
export class Kapilar {
  readonly grup = new THREE.Group();
  private direkler: THREE.InstancedMesh;
  private esikler: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private pankart: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private yazi = '';
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private son = -2;
  private zaman = 0;

  constructor() {
    this.direkler = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 1, 0.34).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ map: tasSirasi(), roughness: 0.8 }), 6);
    this.direkler.castShadow = true;
    this.direkler.frustumCulled = false;
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), r = new Float32Array(16);
    for (let i = 0; i < 4; i++) r.set([1, 1, 1, g.attributes.position.getY(i) > 0.5 ? 0 : 0.75], i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(r, 4));
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
      m.renderOrder = 2;
      this.esikler.push(m);
    }
    this.pankart = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }));
    this.pankart.castShadow = true;
    this.grup.add(this.direkler, ...this.esikler, this.pankart);
    this.grup.visible = false;
  }

  private pankartYaz(ad: string, alt: string): void {
    const yazi = `${ad.toLocaleUpperCase('tr')}  ·  ${alt}`, m = this.pankart.material;
    if (yazi === this.yazi) return;
    this.yazi = yazi;
    m.map?.dispose();
    const ilk = !m.map;
    m.map = pankartDokusu(yazi);
    if (ilk) m.needsUpdate = true;
  }

  gizle(): void {
    this.grup.visible = false;
    this.son = -2;
  }

  guncelle(y: Yaris, dt: number): void {
    if (!y.suruyor) return;
    this.zaman += dt;
    this.esikler[0].material.opacity = 0.8 + Math.sin(this.zaman * 5) * 0.15;
    const no = y.durum === 'bitti' ? -1 : y.siradakiKapi;
    if (no === this.son) return;
    this.son = no;
    this.grup.visible = true;
    // 0 ve 1: sıradaki iki kontrol noktası, 2: başlangıç çizgisi; açık parkurda ilk noktadan sonra bitiş çizgisi
    const { kapi, tur } = y.veri, bitiste = !y.hat.kapali && (no > 1 || no < 0), cizgiNo = bitiste ? tur * kapi : 0;
    this.pankartYaz(t(y.veri.ad), t(y.hat.kapali ? 'yaris.basBit' : bitiste ? 'yaris.bitis' : 'yaris.baslangic'));
    [no, no + 1, cizgiNo].forEach((k, i) => {
      const cizgi = i === 2, acik = cizgi || (no >= 0 && y.kapiVar(k)), s = y.kapiYeri(k), p = y.hat.nokta(s, 0), h = yolY(p.x, p.z), boy = cizgi ? DIREK + 0.9 : DIREK * 0.55, W = y.hat.yari(s) * 2 + 1.3;
      this.q.setFromEuler(this.e.set(0, p.yon, 0));
      const cx = Math.cos(p.yon), cz = -Math.sin(p.yon), ustuste = !cizgi && (y.hat.kapali ? k % kapi === 0 : k === cizgiNo);
      for (const s of [0, 1]) {
        const o = (s ? 1 : -1) * (W / 2);
        this.m.compose(new THREE.Vector3(p.x + cx * o, h, p.z + cz * o), this.q, new THREE.Vector3(1, acik && !ustuste ? boy : 1e-4, 1));
        this.direkler.setMatrixAt(i * 2 + s, this.m);
      }
      if (cizgi) { this.pankart.position.set(p.x, h + DIREK + 0.25, p.z); this.pankart.rotation.set(0, p.yon + Math.PI, 0); this.pankart.scale.set(W, 1.25, 1); return; }
      const e = this.esikler[i];
      e.visible = acik;
      e.position.set(p.x, h, p.z);
      e.rotation.set(0, p.yon, 0);
      e.scale.set(W, i ? 1.2 : 2.2, 1);
      e.material.color.copy(i ? SONRAKI : SIRADAKI);
      if (i) e.material.opacity = 0.4;
    });
    this.direkler.instanceMatrix.needsUpdate = true;
  }
}

/** Bir açık bir koyu taş sırası; arayüzdeki şeridin aynısı. */
function tasSirasi(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 16;
  c.height = 128;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3b352f' : '#e8d7b4'; g.fillRect(0, i * 16, 16, 15); g.fillStyle = '#1b1917'; g.fillRect(0, i * 16 + 15, 16, 1); }
  const d = new THREE.CanvasTexture(c);
  d.colorSpace = THREE.SRGBColorSpace;
  return d;
}

function pankartDokusu(yazi: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 1024;
  c.height = 128;
  g.fillStyle = '#7d2417';
  g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 64; i++) for (const y of [0, 116]) { g.fillStyle = i % 2 ? '#1b1917' : '#e8d7b4'; g.fillRect(i * 16, y, 16, 12); }
  g.fillStyle = '#f3e6c8';
  g.font = '700 66px "Palatino Linotype", Palatino, Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(yazi, 512, 68, 940);
  const d = new THREE.CanvasTexture(c);
  d.colorSpace = THREE.SRGBColorSpace;
  d.anisotropy = 4;
  return d;
}
