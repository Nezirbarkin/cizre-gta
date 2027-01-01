// Rocketbox karakterini (FBX ve TGA) oyunun kullandığı küçük GLB dosyasına çevirir.
// İskelet öteki oyuncularla aynıdır; animasyonlar public/modeller/erkek.glb dosyasından alınır.
// Kullanım: node tools/karakter-ekle.mjs <klasör> <fbx adı> <doku ön eki> <çıktı adı>
//   örnek: node tools/karakter-ekle.mjs /tmp/m07 Male_Adult_07 m013 ceketli
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { Matrix4 } from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

globalThis.window ??= globalThis;
globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const [klasor, fbxAdi, onEk, cikti] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** Sıkıştırılmamış TGA. Satırlar alttan üste durur; öteki karakterlerin dokuları da böyle saklandığı için çevrilmez. */
async function doku(ad, boy, kalite) {
  const b = readFileSync(join(klasor, `${onEk}_${ad}_color.tga`)), en = b.readUInt16LE(12), yuk = b.readUInt16LE(14), k = b[16] / 8, bas = 18 + b[0];
  if (b[2] !== 2 || b[17] & 32) throw new Error(`Beklenmeyen TGA: ${ad}`);
  const p = Buffer.from(b.subarray(bas, bas + en * yuk * k));
  for (let i = 0; i < p.length; i += k) { const m = p[i]; p[i] = p[i + 2]; p[i + 2] = m; }
  return sharp(p, { raw: { width: en, height: yuk, channels: k } }).resize(boy, boy).webp({ quality: kalite }).toBuffer();
}

const ham = readFileSync(join(klasor, `${fbxAdi}.fbx`));
const grup = new FBXLoader().parse(ham.buffer.slice(ham.byteOffset, ham.byteOffset + ham.byteLength), '');
const ag = grup.getObjectByProperty('isSkinnedMesh', true), kaynak = await io.read('public/modeller/erkek.glb');
const belge = new Document(), tampon = belge.createBuffer(), sahne = belge.createScene();
belge.createExtension(EXTTextureWebP).setRequired(true);

const dugumler = new Map();
const kemikEkle = (o, ust) => {
  const n = belge.createNode(o.name).setTranslation(o.position.toArray()).setRotation(o.quaternion.toArray()).setScale(o.scale.toArray());
  dugumler.set(o.name, n);
  ust.addChild(n);
  for (const c of o.children) if (c.isBone) kemikEkle(c, n);
};
const kok = belge.createNode();
sahne.addChild(kok);
for (const c of grup.children) if (c.isBone) kemikEkle(c, kok);

const ters = new Float32Array(ag.skeleton.bones.length * 16);
ag.skeleton.boneInverses.forEach((m, i) => new Matrix4().multiplyMatrices(m, ag.bindMatrix).toArray(ters, i * 16));
const deri = belge.createSkin().setInverseBindMatrices(belge.createAccessor().setType('MAT4').setArray(ters).setBuffer(tampon));
for (const k of ag.skeleton.bones) deri.addJoint(dugumler.get(k.name));

const malzemeler = [];
for (const m of ag.material) {
  const ad = m.name.slice(m.name.lastIndexOf('_') + 1), sac = ad === 'opacity';
  const t = belge.createTexture(m.name).setMimeType('image/webp').setImage(await doku(ad, sac ? 512 : 1024, sac ? 88 : 82));
  const y = belge.createMaterial(m.name).setBaseColorTexture(t).setRoughnessFactor(0.82).setMetallicFactor(0);
  if (sac) y.setAlphaMode('MASK').setAlphaCutoff(0.45).setDoubleSided(true);
  malzemeler.push(y);
}
// Aynı malzemeli parçalar tek çizimde toplanır.
const orgu = belge.createMesh(ag.name), G = ag.geometry;
malzemeler.forEach((mal, no) => {
  const sira = G.groups.filter((g) => g.materialIndex === no).flatMap((g) => Array.from({ length: g.count }, (_, i) => g.start + i));
  const al = (ad, boy, tur, Dizi) => { const a = G.attributes[ad], d = new Dizi(sira.length * boy); sira.forEach((s, i) => { for (let k = 0; k < boy; k++) d[i * boy + k] = a.array[s * boy + k]; }); return belge.createAccessor().setType(tur).setArray(d).setBuffer(tampon); };
  orgu.addPrimitive(belge.createPrimitive().setMaterial(mal)
    .setAttribute('POSITION', al('position', 3, 'VEC3', Float32Array)).setAttribute('NORMAL', al('normal', 3, 'VEC3', Float32Array)).setAttribute('TEXCOORD_0', al('uv', 2, 'VEC2', Float32Array))
    .setAttribute('JOINTS_0', al('skinIndex', 4, 'VEC4', Uint16Array)).setAttribute('WEIGHTS_0', al('skinWeight', 4, 'VEC4', Float32Array)));
});
kok.addChild(belge.createNode(ag.name).setRotation(ag.quaternion.toArray()).setMesh(orgu).setSkin(deri));

for (const a of kaynak.getRoot().listAnimations()) {
  const yeni = belge.createAnimation(a.getName());
  for (const c of a.listChannels()) {
    const hedef = dugumler.get(c.getTargetNode().getName()), s = c.getSampler();
    if (!hedef) throw new Error(`Kemik yok: ${c.getTargetNode().getName()}`);
    const kopya = (x) => { const d = [], e = []; for (let i = 0; i < x.getCount(); i++) d.push(...x.getElement(i, e)); return belge.createAccessor().setType(x.getType()).setArray(new Float32Array(d)).setBuffer(tampon); };
    const o = belge.createAnimationSampler().setInput(kopya(s.getInput())).setOutput(kopya(s.getOutput())).setInterpolation(s.getInterpolation());
    yeni.addSampler(o).addChannel(belge.createAnimationChannel().setTargetNode(hedef).setTargetPath(c.getTargetPath()).setSampler(o));
  }
}
await belge.transform(weld(), resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
const yol = `public/modeller/${cikti}.glb`;
await io.write(yol, belge);
console.log(yol, belge.getRoot().listAnimations().map((a) => a.getName()).join(', '), (statSync(yol).size / 1024).toFixed(0) + ' KB');
