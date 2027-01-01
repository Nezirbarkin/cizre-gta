import * as THREE from 'three';
import { t } from '../cekirdek/metin';
import { TABELA, TABELA_ADLARI, TABELALAR, tabelaYeri } from '../dunya/tabelaDuzeni';
import type { MalzemeAdi } from '../dunya/yigin';
import type { Varliklar } from './varliklar';
import { parlak } from './yuzeyler';

export type Malzemeler = Record<MalzemeAdi, THREE.MeshStandardMaterial>;
/** Yüzeylerin pürüzlülüğü; yalnızca bazaltınki dokudan gelir, öbürlerinde fark seçilmez. */
const PURUZ = { siva: 0.92, briket: 0.94, parke: 0.82, beton: 0.52, toprak: 0.83, kumtasi: 0.83, asfalt: 1, carsi: 1, tugla: 1, bazalt: 1, moloz: 1 };

/** Duvar diplerine toz ve nem lekesi, geniş yüzeylere hafif ton farkı ekler; tekrar eden doku hissini kırar. */
export function kirlet(m: THREE.MeshStandardMaterial, dip: number, ton: number): void {
  // Ayar sayıları dışarıdan verilir; bütün yüzeyler aynı programı paylaşır ve oyun çabuk açılır.
  const ayar = { value: new THREE.Vector2(dip, ton) };
  m.onBeforeCompile = (g) => {
    g.uniforms.kirAyar = ayar;
    g.vertexShader = g.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDunya;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDunya = (modelMatrix * vec4(position, 1.)).xyz;');
    g.fragmentShader = g.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vDunya;
        uniform vec2 kirAyar;
        float kr(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float kn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(kr(i), kr(i + vec3(1,0,0)), f.x), mix(kr(i + vec3(0,1,0)), kr(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(kr(i + vec3(0,0,1)), kr(i + vec3(1,0,1)), f.x), mix(kr(i + vec3(0,1,1)), kr(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef SADE
          float leke = .5 + .25 * sin(vDunya.x * .9 + vDunya.y * 1.3) * sin(vDunya.z * 1.1 - vDunya.y * .7);
        #else
          float leke = kn(vDunya * .55) * .6 + kn(vDunya * 2.3) * .4;
        #endif
        diffuseColor.rgb *= 1. + (leke - .5) * kirAyar.y;
        float dip = smoothstep(.95, 0., vDunya.y + (leke - .5) * .9) * kirAyar.x;
        diffuseColor.rgb *= mix(vec3(1.), vec3(.62, .54, .45), dip);`);
  };
  m.customProgramCacheKey = () => 'kir';
  m.defines = { ...m.defines, ISLANIR: '' };
}

/** Kameraya bu uzaklıktan (m) yakın yapraklar seyrelir; araçla ağacın altından geçerken görüş kapanmaz. */
export const yaprakSeyrelme = { value: 2 };

/** İki yüzü de görünen yaprak, arkadan bakınca da önden aldığı ışığı korur; taç parça parça karanlık görünmez. */
function yaprakIsigi(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (g) => { g.fragmentShader = g.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    g.uniforms.seyrelme = yaprakSeyrelme;
    g.fragmentShader = g.fragmentShader.replace('#include <common>', '#include <common>\nuniform float seyrelme;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      if (length(vViewPosition) < seyrelme * (.55 + .45 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))))) discard;`);
  };
  m.customProgramCacheKey = () => 'yaprak';
  return m;
}

/** Lamba camı ve pencere gibi, gece kendi ışığını veren yüzeyler içerir. */
export function isikli<T extends THREE.Material>(m: T): T {
  m.defines = { ...m.defines, ISIKLI: '' };
  return m;
}

/** Bütün dükkân tabelalarını ve yol levhalarını tek dokuya yazar; böylece hepsi tek seferde çizilir. */
function tabelaDokusu(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = TABELA.en;
  c.height = TABELA.boy;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const ad of TABELA_ADLARI) {
    const { x, y, en, boy } = tabelaYeri(ad), v = TABELALAR[ad], yazi = t(`tabela.${ad}`);
    g.fillStyle = v.zemin;
    g.fillRect(x, y, en, boy);
    g.strokeStyle = g.fillStyle = v.renk;
    g.lineWidth = 3;
    g.strokeRect(x + 9, y + 9, en - 18, boy - 18);
    g.font = `800 ${Math.round(boy * 0.54)}px "Trebuchet MS", "Segoe UI", sans-serif`;
    g.fillText(yazi, x + en / 2, y + boy * 0.54, en * 0.82);
    for (const k of [x + 34, x + en - 34]) { g.save(); g.translate(k, y + boy / 2); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore(); }
  }
  const d = new THREE.CanvasTexture(c);
  d.colorSpace = THREE.SRGBColorSpace;
  d.anisotropy = 4;
  return d;
}

/** Renk dokularıyla malzemeleri kurar. 'ayrinti' pürüz dokularını sonradan indirir; Düşük kalitede hiç indirilmezler. */
export async function malzemeleriYukle(v: Varliklar): Promise<{ mal: Malzemeler; ayrinti: () => Promise<void> }> {
  const puruzlu: { ad: string; m: THREE.MeshStandardMaterial }[] = [];
  const pbr = async (ad: keyof typeof PURUZ, dip: number, ton: number, normal = 1) => {
    const m = new THREE.MeshStandardMaterial({ map: await v.doku(`${ad}_renk`, true), roughness: PURUZ[ad], vertexColors: true });
    puruzlu.push({ ad, m });
    m.normalScale.setScalar(normal);
    kirlet(m, dip, ton);
    return m;
  };
  const [siva, briket, parke, beton, toprak, bazalt, kumtasi, asfalt, carsi, kilimD, yaprakD, otD, cimenD, tugla, ciniD, moloz, ferforjeD] = await Promise.all([
    pbr('siva', 0.75, 0.26), pbr('briket', 0.5, 0.2), pbr('parke', 0, 0.34), pbr('beton', 0.3, 0.2), pbr('toprak', 0, 0.35),
    pbr('bazalt', 0.35, 0.25, 1.2), pbr('kumtasi', 0.4, 0.15), pbr('asfalt', 0, 0.3, 0.8), pbr('carsi', 0, 0.28, 0.8), v.doku('kilim', true), v.doku('yaprak', true, false), v.doku('ot', true, false), v.doku('cimen_renk', true),
    pbr('tugla', 0.35, 0.22, 0.8), v.doku('cini_renk', true), pbr('moloz', 0.35, 0.18, 1.1), v.doku('ferforje', true),
  ]);
  const duz = (ayar: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...ayar });
  const ayrinti = async () => {
    await Promise.all(puruzlu.map(async ({ ad, m }) => {
      [m.normalMap, m.roughnessMap] = await Promise.all([v.doku(`${ad}_normal`, false), ad === 'bazalt' ? v.doku('bazalt_puruz', false) : null]);
      m.needsUpdate = true;
    }));
  };
  return { ayrinti, mal: {
    siva, briket, parke, beton, toprak, bazalt, kumtasi, asfalt, carsi, tugla,
    cini: duz({ map: ciniD, roughness: 0.35 }),
    moloz,
    ferforje: duz({ map: ferforjeD, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 }),
    metal: duz({ roughness: 0.55, metalness: 0.45 }),
    ahsap: duz({ roughness: 0.85 }),
    plastik: isikli(duz({ roughness: 0.45 })),
    cam: parlak(isikli(duz({ roughness: 0.08, metalness: 0.1, envMapIntensity: 1.6 }))),
    kumas: duz({ roughness: 1, side: THREE.DoubleSide }),
    kilim: duz({ map: kilimD, roughness: 1 }),
    ot: yaprakIsigi(duz({ map: otD, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 })),
    cimen: duz({ map: cimenD, roughness: 1 }),
    tabela: duz({ map: tabelaDokusu(), roughness: 0.6 }),
    yaprak: yaprakIsigi(duz({ map: yaprakD, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 })),
  } };
}
