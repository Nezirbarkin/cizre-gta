// Ham dosyaları oyunun kullandığı küçük dosyalara çevirir.
// Kullanım: node tools/varliklari-hazirla.mjs <eski-oyun-klasoru> <indirilen-klasoru> [doku]
// Sona 'doku' yazılırsa karakterler yeniden işlenmez.
import { mkdirSync, readFileSync, copyFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { resample, prune, dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

globalThis.window ??= globalThis;
globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };

const [eski, indirilen, yalniz] = process.argv.slice(2);
const cikti = 'public';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});

const KONUM_KEMIKLERI = new Set(['Bip01', 'Bip01_Pelvis', 'Bip01_Spine', 'Bip01_L_Thigh', 'Bip01_R_Thigh']);

/** FBX içindeki tek animasyonu, istenen zaman aralığını keserek GLB'ye ekler. */
function animasyonEkle(belge, fbxYolu, ad, bas = 0, son = Infinity, hiz = 1) {
  const ham = readFileSync(fbxYolu);
  const grup = new FBXLoader().parse(ham.buffer.slice(ham.byteOffset, ham.byteOffset + ham.byteLength), '');
  const klip = grup.animations[0];
  const dugumler = new Map(belge.getRoot().listNodes().map((n) => [n.getName(), n]));
  const tampon = belge.getRoot().listBuffers()[0];
  const anim = belge.createAnimation(ad);
  let iz = 0;
  for (const t of klip.tracks) {
    const nokta = t.name.lastIndexOf('.');
    const kemik = t.name.slice(0, nokta);
    const alan = t.name.slice(nokta + 1);
    const hedef = dugumler.get(kemik);
    if (!hedef || alan === 'scale') continue;
    if (alan === 'position' && !KONUM_KEMIKLERI.has(kemik)) continue;
    const boy = t.getValueSize();
    const zaman = [];
    const deger = [];
    for (let i = 0; i < t.times.length; i++) {
      const z = t.times[i];
      if (z < bas - 1e-4 || z > son + 1e-4) continue;
      zaman.push((z - bas) / hiz);
      for (let k = 0; k < boy; k++) {
        // Kök kemiğin yatay hareketi oyunun kendi hareketiyle çakışmasın diye atılır.
        const yatay = kemik === 'Bip01' && alan === 'position' && k !== 1;
        deger.push(yatay ? 0 : t.values[i * boy + k]);
      }
    }
    if (zaman.length < 2) continue;
    zaman[0] = 0;
    const giris = belge.createAccessor().setType('SCALAR').setArray(new Float32Array(zaman)).setBuffer(tampon);
    const cikis = belge.createAccessor().setType(boy === 4 ? 'VEC4' : 'VEC3').setArray(new Float32Array(deger)).setBuffer(tampon);
    const ornek = belge.createAnimationSampler().setInput(giris).setOutput(cikis).setInterpolation('LINEAR');
    anim.addSampler(ornek).addChannel(
      belge.createAnimationChannel().setTargetNode(hedef).setTargetPath(alan === 'position' ? 'translation' : 'rotation').setSampler(ornek),
    );
    iz++;
  }
  console.log(`  + ${ad}: ${iz} iz`);
}

async function karakter(kaynak, hedef, klipler) {
  const belge = await io.read(kaynak);
  for (const k of klipler) animasyonEkle(belge, ...k);
  await belge.transform(resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(hedef, belge);
  console.log(hedef, belge.getRoot().listAnimations().map((a) => a.getName()).join(', '), (statSync(hedef).size / 1024).toFixed(0) + ' KB');
}

for (const k of ['modeller', 'dokular', 'gokyuzu']) mkdirSync(join(cikti, k), { recursive: true });
const rb = (a) => join(indirilen, 'rb', a + '.fbx');
const egilme = (c) => [
  [rb(`${c}_crouch_in`), 'egil', 1.4, 2.7, 2.6],
  [rb(`${c}_crouch_idle`), 'egik_bekle'],
  [rb(`${c}_crouch_out`), 'dogrul', 1.0, 2.35, 2.6],
];
if (yalniz !== 'doku') await karakter(join(eski, 'models/characters/player.glb'), join(cikti, 'modeller/erkek.glb'), egilme('m'));
if (yalniz !== 'doku') await karakter(join(eski, 'models/characters/civilian_b.glb'), join(cikti, 'modeller/kadin.glb'), [
  [rb('f_run_neutral'), 'run'],
  ...egilme('f'),
]);

for (const [k, h] of [
  ['street/plastic_monobloc_chair_01', 'sandalye'],
  ['street/exterior_aircon_unit', 'klima'],
  ['street/utility_box_01', 'elektrik_kutusu'],
  ['street/metal_trash_can', 'cop_kovasi'],
  ['street/old_tyre', 'lastik'],
]) copyFileSync(join(eski, `models/${k}.glb`), join(cikti, `modeller/${h}.glb`));
// Gökyüzü fotoğrafı oyuna konmaz; yansıması tools/yansima-pisir.js ile public/gokyuzu/yansima.bin dosyasına işlenir.

const eskiDoku = (t) => (m) => join(eski, `textures/${t}/${m}_1k.jpg`);
const yeniDoku = (t) => (m) => join(indirilen, `ph/${t}_${m}_1k.jpg`);
await Promise.all(
  Object.entries({
    siva: eskiDoku('painted_plaster_wall'),
    beton: eskiDoku('concrete_floor_02'),
    toprak: eskiDoku('dry_ground_01'),
    kumtasi: yeniDoku('sandstone_blocks_05'),
    bazalt: yeniDoku('white_sandstone_bricks'),
  }).map(async ([ad, yol]) => {
    // Bazalt: açık taş dokusu griye çekilip koyulaştırılır.
    let renk = sharp(yol('diff'));
    if (ad === 'bazalt') renk = renk.modulate({ saturation: 0.22, brightness: 0.78 }).linear(1.1, 0);
    // Beton zemin fotoğrafı çok koyu ve yeşilimsi; sokaktaki açık betona yaklaştır.
    if (ad === 'beton') renk = renk.modulate({ saturation: 0.35, brightness: 1.45 }).linear(0.62, 62);
    if (ad === 'siva') renk = renk.modulate({ saturation: 0.5 }).linear(1.0, 52);
    await renk.webp({ quality: 82 }).toFile(join(cikti, `dokular/${ad}_renk.webp`));
    await sharp(yol('nor_gl')).webp({ quality: 88 }).toFile(join(cikti, `dokular/${ad}_normal.webp`));
    // Öteki malzemelerin pürüzlülüğü sabit sayıdır (src/grafik/malzemeler.ts, PURUZ).
    if (ad === 'bazalt') await sharp(yol('rough')).greyscale().webp({ quality: 80 }).toFile(join(cikti, `dokular/${ad}_puruz.webp`));
  }),
);

// Gökyüzünde güneşin yönünü bul ki gölgeler görüntüdeki güneşle aynı yöne düşsün.
const { HDRLoader } = await import('three/examples/jsm/loaders/HDRLoader.js');
const { FloatType } = await import('three');
const h = readFileSync(join(eski, 'textures/hdri/sky_2k.hdr'));
const g = new HDRLoader().setDataType(FloatType).parse(h.buffer.slice(h.byteOffset, h.byteOffset + h.byteLength));
let en = -1, ei = 0;
for (let i = 0; i < g.data.length; i += 4) {
  const p = g.data[i] + g.data[i + 1] + g.data[i + 2];
  if (p > en) { en = p; ei = i / 4; }
}
const u = ((ei % g.width) + 0.5) / g.width, v = 1 - (Math.floor(ei / g.width) + 0.5) / g.height;
const enlem = (v - 0.5) * Math.PI, boylam = (u - 0.5) * 2 * Math.PI;
const yon = [Math.cos(boylam) * Math.cos(enlem), Math.sin(enlem), Math.sin(boylam) * Math.cos(enlem)].map((x) => +x.toFixed(4));
mkdirSync('src/veri', { recursive: true });
writeFileSync('src/veri/gokyuzu.json', JSON.stringify({ dosya: 'gokyuzu/yansima.bin', boy: 128, gunesYonu: yon }, null, 2) + '\n');
console.log('güneş yönü', yon, 'yükseklik°', ((enlem * 180) / Math.PI).toFixed(1));
