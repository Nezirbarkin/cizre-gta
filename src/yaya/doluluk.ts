import { zeminY } from '../dunya/harita';

const HUCRE = 0.25, GOZ = 128, X0 = -2048, Z0 = -2048;
/** Yaya, önündeki engele bedeninin yarısı kadar yaklaşabilir. */
const PAY = 0.2;
const ENGEL = 1, DUVAR = 2;

/**
 * Haritanın kuş bakışı doluluk haritası: her 25 santimde bir, orada yürünür mü ve arkası görünür mü bilgisi.
 * Yayalar engelleri fizik motoruna sormadan bununla aşar; araçlar ve yayalar oyuncunun gözü önünde belirmez.
 * Harita büyük olduğundan yalnızca kurulmuş yerler için 32 metrelik gözler açılır.
 */
export class Doluluk {
  private gozler = new Map<number, Uint8Array>();

  /** Harita parçasının kutu engelleri: konum (3), dönüş (4), yarı boy (3). */
  isaretle(d: Float32Array): void {
    for (let i = 0; i < d.length; i += 10) {
      const x = d[i], y = d[i + 1], z = d[i + 2], qx = d[i + 3], qy = d[i + 4], qz = d[i + 5], qw = d[i + 6], a = d[i + 7], b = d[i + 8], c = d[i + 9];
      // Kutunun yerel eksenleri dünyada
      const E = [
        1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qw * qz), 2 * (qx * qz - qw * qy),
        2 * (qx * qy - qw * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz + qw * qx),
        2 * (qx * qz + qw * qy), 2 * (qy * qz - qw * qx), 1 - 2 * (qx * qx + qy * qy),
      ], yari = Math.abs(E[1]) * a + Math.abs(E[4]) * b + Math.abs(E[7]) * c, taban = zeminY(x, z);
      if (y + yari < taban + 0.3 || y - yari > taban + 1.75) continue;
      if (Math.abs(E[4]) > 0.985) { this.dik(x, z, E[0], E[2], E[6], E[8], a, c, ENGEL | (y + yari > taban + 2.6 && Math.min(a, c) > 0.12 && Math.max(a, c) > 1 ? DUVAR : 0)); continue; }
      // Eğik kutu: içinden örnek noktalar alınır.
      const n = [a, b, c].map((u) => Math.max(1, Math.ceil(u / 0.12)));
      for (let p = -n[0]; p <= n[0]; p++) for (let q = -n[1]; q <= n[1]; q++) for (let r = -n[2]; r <= n[2]; r++) {
        const u = (p / n[0]) * a, v = (q / n[1]) * b, w = (r / n[2]) * c, yy = y + E[1] * u + E[4] * v + E[7] * w;
        if (yy > taban + 0.3 && yy < taban + 1.75) this.daire(x + E[0] * u + E[3] * v + E[6] * w, z + E[2] * u + E[5] * v + E[8] * w, PAY);
      }
    }
  }

  private yaz(i: number, j: number, deger: number): void {
    const a = Math.floor(i / GOZ) * 4096 + Math.floor(j / GOZ);
    let g = this.gozler.get(a);
    if (!g) this.gozler.set(a, (g = new Uint8Array(GOZ * GOZ)));
    g[(j % GOZ) * GOZ + (i % GOZ)] |= deger;
  }

  private dik(x: number, z: number, ax: number, az: number, cx: number, cz: number, a: number, c: number, deger: number): void {
    const A = a + PAY, C = c + PAY, ex = Math.abs(ax) * A + Math.abs(cx) * C, ez = Math.abs(az) * A + Math.abs(cz) * C;
    for (let j = Math.floor((z - ez - Z0) / HUCRE); j <= (z + ez - Z0) / HUCRE; j++) for (let i = Math.floor((x - ex - X0) / HUCRE); i <= (x + ex - X0) / HUCRE; i++) {
      const dx = X0 + (i + 0.5) * HUCRE - x, dz = Z0 + (j + 0.5) * HUCRE - z;
      if (Math.abs(dx * ax + dz * az) < A && Math.abs(dx * cx + dz * cz) < C) this.yaz(i, j, deger);
    }
  }

  daire(x: number, z: number, r: number): void {
    for (let j = Math.floor((z - r - Z0) / HUCRE); j <= (z + r - Z0) / HUCRE; j++) for (let i = Math.floor((x - r - X0) / HUCRE); i <= (x + r - X0) / HUCRE; i++) if (Math.hypot(X0 + (i + 0.5) * HUCRE - x, Z0 + (j + 0.5) * HUCRE - z) < r + 0.1) this.yaz(i, j, ENGEL);
  }

  private oku(x: number, z: number): number {
    const i = Math.floor((x - X0) / HUCRE), j = Math.floor((z - Z0) / HUCRE), g = this.gozler.get(Math.floor(i / GOZ) * 4096 + Math.floor(j / GOZ));
    return g ? g[(j % GOZ) * GOZ + (i % GOZ)] : 0;
  }

  /** Yaya burada duramaz mı? */
  dolu(x: number, z: number): boolean { return (this.oku(x, z) & ENGEL) !== 0; }

  /** İki nokta arasında bina ya da yüksek duvar var mı? */
  arasiKapali(ax: number, az: number, bx: number, bz: number): boolean {
    const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.3);
    let ust = 0;
    for (let i = 1; i < n; i++) { const t = i / n; if (this.oku(ax + (bx - ax) * t, az + (bz - az) * t) & DUVAR) { if (++ust > 1) return true; } else ust = 0; }
    return false;
  }

  /** İki nokta arasında dümdüz yürünür mü? */
  yurunur(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
    for (let i = 1; i <= n; i++) if (this.dolu(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
    return true;
  }
}
