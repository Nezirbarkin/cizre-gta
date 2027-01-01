import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import garaj from '../src/veri/garaj.json';
import { ARACLAR, SATILIK, type AracAdi } from '../src/arac/arac';
import { pisir, topluUret, type TopluModeller } from '../src/arac/topluVeri';
import { Fizik } from '../src/dunya/fizik';
import { HaritaKurucu } from '../src/dunya/parcaKur';
import { sadelestiriciHazir } from '../src/grafik/sadelestir';

describe('araç modelleri ve garaj', () => {
  it('hazır model dosyası araçların bugünkü biçimiyle aynıdır (değilse tools/araclari-pisir.ts çalıştırılmalı)', async () => {
    await sadelestiriciHazir;
    const m = {} as TopluModeller;
    for (const ad of Object.keys(ARACLAR) as AracAdi[]) m[ad] = topluUret(ad);
    const { readFileSync } = (await import('node:fs' as string)) as { readFileSync: (yol: string) => Uint8Array }, dosya = readFileSync('public/modeller/araclar.bin'), yeni = pisir(m);
    expect(yeni.length).toBe(dosya.length);
    expect(yeni.findIndex((v, i) => v !== dosya[i])).toBe(-1);
  }, 60000);

  it('garajların sergi yerine bütün araçlar duvara değmeden sığar', async () => {
    const f = await Fizik.kur(), k = new HaritaKurucu(0.5), yerler = Object.entries(garaj.yerler);
    for (const p of k.parcalar) if (yerler.some(([, g]) => g.sergi[0] > p.kutu[0] - 12 && g.sergi[0] < p.kutu[2] + 12 && g.sergi[1] > p.kutu[1] - 12 && g.sergi[1] < p.kutu[3] + 12)) f.kutular(k.kur(p.id, false).engeller);
    f.adimla();
    for (const [ad, { sergi: [x, z, yon] }] of yerler) for (const tur of SATILIK) {
      const O = ARACLAR[tur].olcu, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yon), m = new THREE.Vector3(0, 0.25 + O.boy / 2, (O.on + O.arka) / 2).applyQuaternion(q);
      const carpan = f.dunya.intersectionWithShape({ x: x + m.x, y: m.y, z: z + m.z }, q, new RAPIER.Cuboid(O.yari + 0.05, O.boy / 2 - 0.05, (O.on - O.arka) / 2 + 0.05));
      expect(carpan, `${ad}: ${tur}`).toBeNull();
    }
  }, 60000);
});
