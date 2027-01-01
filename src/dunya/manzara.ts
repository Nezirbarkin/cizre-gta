import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dosyaYolu, indir } from '../cekirdek/dosya';
import { EV_BOYU } from './uzakEvler';
import type { ManzaraIsigi } from '../cevre/cevre';
import { SIS_TAVANI } from '../cevre/ortak';
import { manzaraY } from './zemin';

/** Dağ dosyasının ortası ve dokusunun kapsadığı uzaklıklar (tools/yukseklik-uret.ts ile aynı). */
const ORTA = [150, -100], DOKU_YAKIN = 900, DOKU_UZAK = 18300;

/** Resmi arka planda çözer; bunu bilmeyen eski tarayıcıda olağan yolla yükler. */
async function resimAl(yol: string): Promise<ImageBitmap | HTMLImageElement> {
  try { return await createImageBitmap(new Blob([await indir(yol)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return new THREE.ImageLoader().loadAsync(dosyaYolu(yol)); }
}

/** Ufuktaki gerçek dağlar: Cudi, Gabar ve Dicle'nin batısındaki yamaç. Yükseklik verisinden üretilmiş tek örgüdür; dosyalar inince görünür. */
export function manzaraKur(isik: ManzaraIsigi): THREE.Group {
  const g = new THREE.Group();
  void Promise.all([indir('manzara/daglar.bin'), resimAl('manzara/daglar.webp')]).then(([v, resim]) => {
    const [kose, adet] = new Uint32Array(v, 0, 2), ham = new Int16Array(v, 8, kose * 3), d = new THREE.BufferGeometry(), doku = new THREE.Texture(resim);
    d.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(ham, (s, i) => (i % 3 === 1 ? s / 20 : s)), 3));
    d.setIndex(new THREE.BufferAttribute(new Uint16Array(v.slice(8 + kose * 6), 0, adet), 1));
    doku.wrapS = THREE.RepeatWrapping;
    doku.flipY = false;
    doku.anisotropy = 4;
    doku.needsUpdate = true;
    const dag = new THREE.Mesh(d, dagMalzemesi(isik, doku));
    dag.frustumCulled = dag.matrixAutoUpdate = false;
    // Her şeyden sonra, gökyüzünden önce çizilir.
    dag.renderOrder = 80;
    g.add(dag);
  }).catch((h) => console.warn('dağlar yüklenemedi', h));
  return g;
}

const TONLAR = [0xe9ddc6, 0xdcc3a0, 0xf0e8da, 0xd2ab8c, 0xc9cabf, 0xe7cf9f, 0xe4d2bd, 0xd9b79b].map((c) => new THREE.Color(c));
/** Sade ev: pencereli gövde, damda merdiven kulübesi ve su deposu. */
function evGovdesi(): THREE.BufferGeometry {
  const kutu = (en: number, boy: number, der: number, x: number, y: number, z: number, ton: number, pencere: boolean) => {
    const b = new THREE.BoxGeometry(en, boy, der).translate(x, y + boy / 2, z), n = b.getAttribute('normal'), u = b.getAttribute('uv'), renk = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { const ust = Math.abs(n.getY(i)) > 0.5; if (ust || !pencere) u.setXY(i, -1, 0); renk.fill(ust ? ton * 0.86 : ton, i * 3, i * 3 + 3); }
    b.setAttribute('color', new THREE.BufferAttribute(renk, 3));
    return b;
  };
  return mergeGeometries([kutu(1, 1, 1, 0, 0, 0, 1, true), kutu(0.3, 0.2, 0.34, -0.28, 1, -0.24, 0.94, false), kutu(0.1, 0.11, 0.1, 0.3, 1, 0.26, 0.8, false)])!;
}

/** Kasabanın yanına gidilemeyen evleri; 240 metrelik kümeler hâlinde çizilir, görünmeyen küme atlanır. d: harita işçisinin hesapladığı liste. */
export function uzakEvleriKur(d: Float32Array): THREE.Group {
  const g = new THREE.Group(), govde = evGovdesi(), mal = evMalzemesi(), kume = new Map<number, number[]>();
  for (let i = 0; i < d.length; i += EV_BOYU) { const k = Math.floor(d[i] / 240) * 100 + Math.floor(d[i + 1] / 240), l = kume.get(k); if (l) l.push(i); else kume.set(k, [i]); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  for (const l of kume.values()) {
    const im = new THREE.InstancedMesh(govde, mal, l.length);
    l.forEach((i, n) => {
      // Yamaçta en alçak köşesine kadar iner, damı yokuşun üst yanına göredir.
      const [x, z, yx, yz, en, der] = d.subarray(i, i + 6), y = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => manzaraY(x + yx * en * p - yz * der * q, z + yz * en * p + yx * der * q)), alt = Math.min(...y) - 0.6;
      m.compose(new THREE.Vector3(x, alt, z), q.setFromAxisAngle(Y, -Math.atan2(d[i + 3], d[i + 2])), new THREE.Vector3(en * 2, Math.max(...y) - alt + d[i + 6] * 3.3, der * 2));
      im.setMatrixAt(n, m);
      im.setColorAt(n, TONLAR[d[i + 7]]);
    });
    im.computeBoundingBox();
    im.computeBoundingSphere();
    im.matrixAutoUpdate = false;
    g.add(im);
  }
  return g;
}

/** Yamacın eğimine, yüksekliğine ve güneşe göre renk; uzaklık ve ova pusu. Yağmurda ve tozda ufukla birleşip kaybolur. */
function dagMalzemesi(i: ManzaraIsigi, doku: THREE.Texture): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { dagDoku: { value: doku }, dagUfuk: i.ufuk, dagPus: i.pus, dagGunes: i.gunes, dagIsik: i.isik, dagGolge: i.golge });
    // Görüş uzaklığı ne olursa olsun kesilmez, hep en arkada kalır; kendi içinde yakındaki sırt uzaktakini örter.
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDag;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvDag = position;\ngl_Position.z = gl_Position.w * (1. - 2.4e-5 * (1. - log(max(1., length(mvPosition.xyz))) / 10.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vDag; uniform sampler2D dagDoku; uniform vec3 dagUfuk, dagGunes, dagIsik, dagGolge; uniform float dagPus;
      float dagGurultu(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1., 0.), vec2(12.99, 78.23)), dot(i + vec2(0., 1.), vec2(12.99, 78.23)), dot(i + 1., vec2(12.99, 78.23)))) * 4375.85); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`)
      .replace('#include <color_fragment>', `
        vec3 bakis = vDag - cameraPosition; float uz = length(bakis);
        // Yakındaki zemini asıl örgü çizer.
        if (uz < 420.) discard;
        vec2 k = vDag.xz - vec2(${ORTA[0].toFixed(1)}, ${ORTA[1].toFixed(1)}); float r = length(k), aci = atan(k.x, -k.y) / 6.2831853;
        // Kuzeydeki ek yerinde dokunun küçültme basamağı bozulmasın.
        vec2 u = vec2(aci, clamp(log(r / ${DOKU_YAKIN.toFixed(1)}) / ${Math.log(DOKU_UZAK / DOKU_YAKIN).toFixed(5)}, .002, .998)), u2 = vec2(fract(aci + 1.), u.y), dx = dFdx(u), dy = dFdy(u), ex = dFdx(u2), ey = dFdy(u2);
        vec3 t = abs(dx.x) + abs(dy.x) < abs(ex.x) + abs(ey.x) ? textureGrad(dagDoku, u, dx, dy).xyz : textureGrad(dagDoku, u2, ex, ey).xyz;
        float var_ = smoothstep(500., 900., r);
        vec2 e = (t.xy * 2. - 1.) * var_; float kab = (t.z * 2. - 1.) * var_;
        vec3 n = vec3(e.x, sqrt(max(.05, 1. - dot(e, e))), e.y);
        // Uzaklaştıkça küçük ayrıntı titreşmesin diye gürültü büyür.
        float ol = exp2(floor(log2(uz / 700.))), kar = fract(log2(uz / 700.));
        vec2 yer = vDag.xz / ol;
        float ince = mix(dagGurultu(yer / 34.) * .5 + dagGurultu(yer / 11.) * .5, dagGurultu(yer / 68.) * .5 + dagGurultu(yer / 22.) * .5, kar), iri = dagGurultu(vDag.xz / 310.) * .6 + dagGurultu(vDag.xz / 120.) * .4;
        float dik = 1. - n.y, yuk = vDag.y / 600.;
        // Kuru ot ve toprak, dik yerde kaya, derelerde ve kuzey yamaçlarında meşe çalılığı
        vec3 renk = mix(vec3(.40, .305, .17), vec3(.31, .235, .15), iri);
        renk = mix(renk, vec3(.33, .295, .25), clamp(smoothstep(.015, .11, dik + (ince - .5) * .05) * .8 + smoothstep(.5, 1.1, yuk) * .3, 0., 1.));
        float cali = smoothstep(.15, -.55, kab) * .55 + smoothstep(.05, .5, -n.z) * .4 + smoothstep(.15, .7, yuk) * .22;
        renk = mix(renk, vec3(.085, .095, .045), smoothstep(.62, .8, cali + ince * .62) * .85);
        renk *= 1. + kab * .55;
        vec3 c = renk * (dagIsik * max(0., dot(n, dagGunes)) + dagGolge * (.72 + .28 * n.y));
        // Yakında zeminin sisiyle aynı; uzaklaştıkça mavileşen pus
        float yat = bakis.y / uz, tavan = mix(${SIS_TAVANI.toFixed(2)}, 1., dagPus), uzak = 1. - exp(-max(0., uz - 1200.) / 42000.);
        float pus = tavan + (1. - tavan) * max(uzak, .5 * exp(-max(0., yat) / .012) * smoothstep(2500., 7000., uz));
        diffuseColor.rgb = mix(c, dagUfuk * mix(vec3(1.), vec3(.52, .7, .98), smoothstep(1500., 8000., uz) * smoothstep(.0, .03, yat) * (1. - dagPus)), pus);`);
  };
  m.customProgramCacheKey = () => 'dag';
  return m;
}

/** Uzak evler: gece her evin ayrı pencereleri yanar. */
function evMalzemesi(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map: pencereDokusu(), vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vEv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEv = instanceMatrix[3].x + dot(normal, vec3(.21, 0., .47));').replace('#include <uv_vertex>', `#include <uv_vertex>
      // Her kat aynı boyda pencere alır.
      if (uv.x < 0.) vMapUv = vec2(.012, .988); else vMapUv = vec2(uv.x * floor(length(instanceMatrix[abs(normal.x) > .5 ? 2 : 0].xyz) / 2.9 + .5) / 4., uv.y * length(instanceMatrix[1].xyz) / 3.3 / 3.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEv;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (cevreDurum.z > .01) {
        vec2 pu = vMapUv * vec2(4., 3.), pg = floor(pu), pk = pu - pg;
        float pr = fract(sin(dot(vec3(pg, vEv), vec3(12.9, 78.2, 37.7))) * 43758.5);
        if (pk.x > .27 && pk.x < .73 && pk.y > .3 && pk.y < .76) totalEmissiveRadiance += mix(vec3(1., .6, .25), vec3(.95, .8, .6), fract(pr * 31.)) * step(pr, cevreDurum.z) * .8;
      }`);
  };
  m.customProgramCacheKey = () => 'uzakEv';
  return m;
}

function pencereDokusu(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 126;
  const k = c.getContext('2d')!;
  k.fillStyle = '#fff';
  k.fillRect(0, 0, 128, 126);
  // Dört pencere, üç kat; her yönde kesintisiz yinelenir.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { k.fillStyle = '#5f6567'; k.fillRect(9 + i * 32, 10 + j * 42, 14, 19); k.fillStyle = '#d9cfbd'; k.fillRect(7 + i * 32, 30 + j * 42, 18, 3); }
  k.fillStyle = '#fff';
  k.fillRect(0, 0, 4, 4);
  const d = new THREE.CanvasTexture(c);
  d.wrapS = d.wrapT = THREE.RepeatWrapping;
  d.colorSpace = THREE.SRGBColorSpace;
  return d;
}
