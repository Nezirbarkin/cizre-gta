import * as THREE from 'three';
import type { KarakterAdi } from '../cekirdek/ayarlar';
import type { Parca } from '../garaj/kiyafet';
import { aksesuarYap } from '../gorev/kisiler';

/*
 * Oyuncunun taktıkları: şapka, bere, gözlük ve saat. Hepsi kodla kurulur, gerçek bir markanın kopyası değildir.
 * Baştakilerde sıfır noktası baş kemiğinin biraz üstü, +z yüzün baktığı yöndür (bkz. basaKoy).
 */
const Y = Math.PI / 2;
/** Gözlerin yüksekliği, yüzün önü ve göz aralığının yarısı. */
const YUZ: Record<KarakterAdi, { y: number; z: number; ara: number; yan: number }> = { erkek: { y: 0.058, z: 0.1185, ara: 0.0325, yan: 0.075 }, ceketli: { y: 0.058, z: 0.1185, ara: 0.0325, yan: 0.075 }, kadin: { y: 0.045, z: 0.1135, ara: 0.0315, yan: 0.071 } };

const mal = (renk: string, roughness = 0.9, metalness = 0) => new THREE.MeshStandardMaterial({ color: renk, roughness, metalness, side: THREE.DoubleSide });
function koy(a: THREE.Group, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const k = new THREE.Mesh(g, m);
  k.position.set(x, y, z); k.rotation.set(rx, ry, rz); k.castShadow = true;
  a.add(k);
  return k;
}

/** Örgü bere: dikey kabartmalı, altı kıvrık. */
function bere(renk: string): THREE.Group {
  const a = new THREE.Group(), b = new THREE.Group(), profil = [[0.106, 0.085], [0.111, 0.1], [0.113, 0.13], [0.11, 0.165], [0.099, 0.2], [0.078, 0.228], [0.046, 0.246], [0.012, 0.252], [0, 0.252]].map((p) => new THREE.Vector2(p[0], p[1]));
  const kabart = (g: THREE.BufferGeometry, guc: number) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), o = 1 + guc * Math.cos(Math.atan2(x, z) * 32); p.setXYZ(i, x * o, p.getY(i), z * o * 1.13); } g.computeVertexNormals(); return g; };
  koy(a, kabart(new THREE.LatheGeometry(profil, 128), 0.014), mal(renk), 0, -0.022, 0.002, -0.07);
  const kivrim = [[0.108, 0.08], [0.118, 0.084], [0.121, 0.1], [0.12, 0.118], [0.113, 0.126], [0.106, 0.124]].map((p) => new THREE.Vector2(p[0], p[1]));
  koy(a, kabart(new THREE.LatheGeometry(kivrim, 128), 0.017), mal(renk), 0, -0.022, 0.002, -0.07);
  b.scale.set(0.95, 0.85, 1.01); b.position.set(0, -0.005, 0.004);
  b.add(...a.children);
  return a.add(b);
}

/** Siperi öne uzanan spor şapka. */
function spor(renk: string): THREE.Group {
  const a = new THREE.Group(), m = mal(renk, 0.85), koyu = mal(`#${new THREE.Color(renk).multiplyScalar(0.72).getHexString()}`, 0.85);
  koy(a, new THREE.SphereGeometry(0.113, 28, 12, 0, Math.PI * 2, 0, Y).scale(1, 0.92, 1.14), m, 0, 0.082, 0.002, -0.06);
  koy(a, new THREE.CylinderGeometry(0.1135, 0.1135, 0.016, 28, 1, true).scale(1, 1, 1.14), koyu, 0, 0.082, 0.002, -0.06);
  koy(a, new THREE.SphereGeometry(0.009, 10, 8), koyu, 0, 0.187, 0.008);
  // Siper: yanları aşağı kıvrık yarım ay
  const g = new THREE.PlaneGeometry(2, 1, 24, 6), p = g.attributes.position, on: THREE.Vector3[] = [], yer = (u: number, v: number) => { const e = Math.sqrt(Math.max(0, 1 - u * u)), x = u * 0.097, z = 0.078 * e + (0.12 * e) * v * (0.72 + 0.28 * e) - 0.012 * v * (1 - e); return new THREE.Vector3(x, 0.086 - x * x * 2.3 - v * 0.018, z + 0.018); };
  for (let i = 0; i < p.count; i++) { const q = yer(p.getX(i), p.getY(i) + 0.5); p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals();
  koy(a, g, koyu);
  for (let i = 0; i <= 24; i++) on.push(yer(i / 12 - 1, 1));
  koy(a, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(on), 48, 0.0028, 6), koyu);
  return a;
}

/** Başa takılan parça; yoksa boş döner. */
export function baslik(p: Parca): THREE.Group {
  if (p.bicim === 'bere') return bere(p.renk);
  if (p.bicim === 'spor') return spor(p.renk);
  return p.bicim ? aksesuarYap({ sapka: p.bicim, sapkaRenk: p.renk }) : new THREE.Group();
}

const CAM: Record<string, readonly (readonly [number, number])[]> = {
  kose: [[-0.024, 0.016], [0.022, 0.017], [0.026, 0.008], [0.021, -0.016], [0.01, -0.02], [-0.012, -0.019], [-0.022, -0.012]],
  damla: [[-0.018, 0.017], [0.018, 0.018], [0.027, 0.01], [0.027, -0.006], [0.016, -0.023], [0.002, -0.026], [-0.012, -0.018], [-0.021, -0.002]],
};
/** Camın çevresi: ok yönü dışarıdır. */
function camSekli(bicim: string): THREE.Vector2[] {
  if (bicim === 'yuvarlak') return Array.from({ length: 28 }, (_, i) => new THREE.Vector2(Math.cos((i / 28) * Math.PI * 2) * 0.0235, Math.sin((i / 28) * Math.PI * 2) * 0.0235));
  return new THREE.SplineCurve([...CAM[bicim], CAM[bicim][0]].map((p) => new THREE.Vector2(p[0], p[1]))).getPoints(36).slice(0, -1);
}

/** Gözlük: iki cam, köprü ve kulağa giden saplar. */
export function gozluk(p: Parca, k: KarakterAdi): THREE.Group {
  const a = new THREE.Group(), F = YUZ[k], ince = p.bicim === 'damla' || p.bicim === 'yuvarlak', cer = mal(p.renk, ince ? 0.3 : 0.45, ince ? 0.9 : 0), r = ince ? 0.0012 : 0.0026;
  const cam = p.renk2 ? new THREE.MeshStandardMaterial({ color: p.renk2, roughness: 0.06, metalness: 0.75, envMapIntensity: 1.5, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: '#dfeaf0', roughness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const boru = (l: THREE.Vector3[], kal = r, kapali = false) => koy(a, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l, kapali), l.length * 3, kal, 6, kapali), cer);
  /** Yüzün yuvarlaklığı: yana gidildikçe cam geriye kaçar. */
  const arka = (x: number) => x * x * 4.2;
  if (p.bicim === 'serit') {
    const g = new THREE.PlaneGeometry(0.132, 0.034, 24, 4), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); q.setXYZ(i, x, y * (1 - Math.abs(x) * 4) + (y < 0 ? Math.max(0, 0.009 - Math.abs(x) * 0.7) : 0), -x * x * 7.5); }
    g.computeVertexNormals();
    koy(a, g, cam, 0, F.y, F.z + 0.006);
    boru(Array.from({ length: 11 }, (_, i) => { const x = -0.066 + i * 0.0132; return new THREE.Vector3(x, F.y + 0.017 * (1 - Math.abs(x) * 4), F.z + 0.006 - x * x * 7.5); }), 0.0026);
  } else for (const s of [-1, 1]) {
    const l = camSekli(p.bicim!).map((n) => new THREE.Vector2(n.x * s, n.y)), sekil = new THREE.ShapeGeometry(new THREE.Shape(l)), q = sekil.attributes.position, x0 = F.ara * s;
    for (let i = 0; i < q.count; i++) q.setZ(i, -arka(q.getX(i) + x0));
    sekil.computeVertexNormals();
    koy(a, sekil, cam, x0, F.y, F.z + 0.002);
    boru(l.map((n) => new THREE.Vector3(n.x + x0, n.y + F.y, F.z + 0.002 - arka(n.x + x0))), r, true);
  }
  if (p.bicim !== 'serit') boru([-0.011, 0, 0.011].map((x) => new THREE.Vector3(x, F.y + (x ? 0.005 : 0.0085), F.z + 0.003)), r * 1.1);
  if (p.bicim === 'damla') boru([-0.014, 0, 0.014].map((x) => new THREE.Vector3(x, F.y + 0.016, F.z + 0.002)), r);
  // Saplar: şakaktan kulağın arkasına
  for (const s of [-1, 1]) { const u = p.bicim === 'serit' ? 0.066 : F.ara + 0.025, z = F.z - (p.bicim === 'serit' ? u * u * 7.5 - 0.006 : arka(u)); boru([new THREE.Vector3(u * s, F.y + 0.009, z), new THREE.Vector3(F.yan * s, F.y + 0.009, z - 0.03), new THREE.Vector3((F.yan + 0.003) * s, F.y + 0.006, 0.0), new THREE.Vector3((F.yan + 0.002) * s, F.y - 0.016, -0.02)], r); }
  return a;
}

/** Kol saati: kol +y yönünde uzanır, kadran +z'ye bakar. */
export function saat(p: Parca): THREE.Group {
  const a = new THREE.Group(), maden = p.bicim === 'halka', bant = mal(p.renk, maden ? 0.28 : 0.75, maden ? 1 : 0), govde = p.bicim === 'kayis' ? mal('#c9a24a', 0.25, 1) : maden ? bant : mal('#232529', 0.5), kadran = mal(p.renk2!, 0.35), RX = 0.031, RZ = 0.0245;
  const N = maden ? 26 : 1;
  if (maden) for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2; koy(a, new THREE.BoxGeometry(0.0072, 0.0165, 0.003), bant, Math.sin(t) * RX, 0, Math.cos(t) * RZ, 0, Math.atan2(Math.sin(t) * RZ, Math.cos(t) * RX)); }
  else koy(a, new THREE.CylinderGeometry(1, 1, 0.0165, 36, 1, true).scale(RX, 1, RZ), bant);
  // Kayış kolu dolandığı için kadranın on ikisi kola değil, kayışa bakar.
  const d = new THREE.Group(), z = RZ + 0.003;
  d.rotation.z = Y;
  a.add(d);
  if (p.bicim === 'dijital') {
    koy(d, new THREE.BoxGeometry(0.034, 0.036, 0.011), govde, 0, 0, z); koy(d, new THREE.BoxGeometry(0.024, 0.017, 0.001), kadran, 0, 0, z + 0.006);
    const s = mal('#1a2018'); for (const [x, w] of [[-0.0075, 0.0015], [-0.0042, 0.0032], [0.0036, 0.0032], [0.0078, 0.0032]] as const) koy(d, new THREE.BoxGeometry(w, 0.008, 0.0004), s, x, 0, z + 0.0068);
  } else {
    koy(d, new THREE.CylinderGeometry(0.0205, 0.0215, 0.01, 40), govde, 0, 0, z, Y); koy(d, new THREE.TorusGeometry(0.0188, 0.0018, 10, 44), govde, 0, 0, z + 0.005);
    koy(d, new THREE.CircleGeometry(0.0178, 36), kadran, 0, 0, z + 0.0053);
    const ib = mal(maden && p.no !== 'altin' ? '#f0ece0' : '#3a2c14', 0.3);
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; koy(d, new THREE.BoxGeometry(0.0012, i % 3 ? 0.002 : 0.0038, 0.0004), ib, Math.sin(t) * 0.0148, Math.cos(t) * 0.0148, z + 0.0056, 0, 0, -t); }
    for (const [boy, t] of [[0.0125, 0.9], [0.0088, -1.05]] as const) koy(d, new THREE.BoxGeometry(0.0013, boy, 0.0005), ib, (Math.sin(t) * boy) / 2, (Math.cos(t) * boy) / 2, z + 0.006, 0, 0, -t);
    koy(d, new THREE.CylinderGeometry(0.0022, 0.0022, 0.005, 12), govde, 0.0235, 0, z, 0, 0, Y);
  }
  return a;
}

/** İçindekileri kaldırıp belleğini bırakır. */
export function bosalt(g: THREE.Group): void {
  for (const s of g.children.slice()) { s.removeFromParent(); s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
