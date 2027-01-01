import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Fizik } from '../src/dunya/fizik';
import { YOLLAR, yolY } from '../src/dunya/harita';
import { HaritaKurucu } from '../src/dunya/parcaKur';
import { parkurKur, YARIS_ADLARI } from '../src/yaris/parkur';
import { YarisHatti } from '../src/yaris/yarisHatti';

/** Her parçanın katı kutuları: konum (3), dönüş (4), yarı ölçü (3). */
let parcalar: Float32Array[];
beforeAll(() => { const k = new HaritaKurucu(0.5); parcalar = k.parcalar.map((p) => k.kur(p.id, false).engeller); }, 60000);

describe('yolların üstü', () => {
  it('hiçbir duvar, çit ya da direk araç yolunun içine girmez', () => {
    // Eski mahallenin dar sokağında kapı önü eşyaları, tarla yolunun sonunda kapanmış bir kapı ve taş kapının ayakları bilerek yoldadır.
    const yollar = YOLLAR.filter((y) => y.arac && !['eskiMahalle', 'tarlaYolu', 'kapiSokak'].includes(y.ad)), q = new THREE.Quaternion(), v = new THREE.Vector3(), kotu: string[] = [];
    for (const e of parcalar) for (let i = 0; i < e.length; i += 10) {
      // Yükseklik yol yüzeyine göre ölçülür; köprü güvertesi ortada yükselir.
      const t = yolY(e[i], e[i + 2]);
      if (e[i + 1] - t - e[i + 8] > 2 || e[i + 1] - t + e[i + 8] < 0.3) continue;
      q.set(e[i + 3], e[i + 4], e[i + 5], e[i + 6]);
      const nx = Math.ceil(e[i + 7] / 1.2), nz = Math.ceil(e[i + 9] / 1.2);
      for (let a = -nx; a <= nx; a++) for (let b = -nz; b <= nz; b++) {
        v.set((e[i + 7] * a) / nx, 0, (e[i + 9] * b) / nz).applyQuaternion(q);
        const x = v.x + e[i], z = v.z + e[i + 2];
        for (const y of yollar) {
          if (!y.hat.yakin(x, z, y.yari)) continue;
          const w = y.hat.enYakin(x, z);
          if (w.d < y.yari - 0.4 && !(y.refuj && w.d < y.refuj + 0.5) && w.s > 1 && w.s < y.hat.boy - 1) kotu.push(`${y.ad} ${w.s.toFixed(0)}. metre (${x.toFixed(0)}, ${z.toFixed(0)})`);
        }
      }
    }
    expect([...new Set(kotu)]).toEqual([]);
  }, 60000);

  it('yarış çizgisinde aracın iki yanında duvara pay kalır', async () => {
    const f = await Fizik.kur(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (const e of parcalar) f.kutular(e);
    f.adimla();
    for (const ad of YARIS_ADLARI) {
      const H = new YarisHatti(parkurKur(ad));
      for (let s = 0; s <= H.boy; s += 1) {
        const p = H.nokta(s, H.kayma(s)), q = H.nokta(s + 1.5, H.kayma(s + 1.5)), yon = Math.atan2(q.x - p.x, q.z - p.z);
        for (const t of [1, -1]) expect(f.kureKaydir(b.set(p.x, yolY(p.x, p.z) + 0.75, p.z), d.set(Math.cos(yon) * t, 0, -Math.sin(yon) * t), 0.3, 3) + 0.3 - 0.9, `${ad} ${s}. metre`).toBeGreaterThan(0.55);
      }
    }
  }, 60000);
});
