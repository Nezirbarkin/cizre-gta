import * as THREE from 'three';
import cevreVeri from '../veri/cevre.json';

/**
 * Bütün yüzeylerin paylaştığı çevre değerleri. Three.js'in hazır gölgelendiricilerine birkaç satır eklenir;
 * böylece her lamba için ayrı ışık hesaplamadan sokaklar, evler, araçlar ve insanlar birlikte aydınlanır.
 */
export const CEVRE = {
  /** rgb: gök ışığının rengi; w: yansımaların en çok parlaklığı (kapalı havada güneş yansımaz). */
  cevreOrtam: { value: new Float32Array([1, 1, 1, 100]) },
  /** x: sokak lambaları, y: ıslaklık, z: ışığı yanan pencere oranı, w: yanıp sönen küçük ışıklar için zaman. */
  cevreDurum: { value: new Float32Array([0, 0, 0, 0]) },
  /** Lamba haritasının kapladığı yer: x0, z0, 1/en, 1/boy. */
  cevreYer: { value: new Float32Array([0, 0, 1, 1]) },
  /** Oyuncunun aracının farları: yer (xyz) ve güç (w); yön (xyz). */
  farYer: { value: new Float32Array([0, -100, 0, 0]) },
  farYon: { value: new Float32Array([0, 0, 1, 0]) },
  /** rgb: sokak lambalarının ışığı (karekökü), a: lambanın yüksekliği. */
  lambaHaritasi: { value: null as THREE.DataTexture | null },
};

/** Haritada saklanan en yüksek ışık ve lamba yüksekliği aralığı. */
export const HARITA_ISIK = 3, HARITA_Y0 = -8, HARITA_Y = 32;

const TANIM = /* glsl */ `
#ifndef CEVRE_TANIMLI
#define CEVRE_TANIMLI
uniform vec4 cevreOrtam, cevreDurum, cevreYer, farYer, farYon;
uniform sampler2D lambaHaritasi;
#endif
`;

const PARLAMA = /* glsl */ `
#if defined(ISLANIR) && !defined(LAMBERT)
  if (cevreDurum.y > .01) {
    float ustY = smoothstep(.55, .92, (vNormal * mat3(viewMatrix)).y);
    float golcuk = ustY * smoothstep(.48, .74, leke) * smoothstep(.25, .9, cevreDurum.y);
    diffuseColor.rgb *= 1. - cevreDurum.y * (.12 + .3 * ustY);
    roughnessFactor = mix(roughnessFactor, mix(.36, .1, golcuk), cevreDurum.y * (.2 + .8 * ustY));
    normal = normalize(mix(normal, vNormal, golcuk * .85));
  }
#endif
#if defined(ISLANIR) && defined(LAMBERT) && defined(USE_FOG)
  // Sade yüzey: ıslak zemin koyulaşır, su birikintisi ufkun rengini eğik bakışta yansıtır.
  if (cevreDurum.y > .01) {
    float ustY = smoothstep(.55, .92, (vNormal * mat3(viewMatrix)).y), golcuk = ustY * smoothstep(.48, .74, leke) * smoothstep(.25, .9, cevreDurum.y);
    diffuseColor.rgb *= 1. - cevreDurum.y * (.12 + .3 * ustY);
    totalEmissiveRadiance += fogColor * (.04 + .96 * pow(1. - abs(dot(normalize(vViewPosition), vNormal)), 5.)) * cevreDurum.y * (.12 * ustY + .3 * golcuk);
  }
#endif
#if defined(ISIKLI) && defined(USE_COLOR_ALPHA)
  if (vColor.a > 1.5) {
    if (vColor.a < 2.5) totalEmissiveRadiance += vColor.rgb * cevreDurum.x * 5.;
    else if (vColor.a < 4.5) {
      float rs = vColor.a - 3., ton = fract(rs * 37.);
      totalEmissiveRadiance += mix(vec3(1., .56, .2), vec3(.95, .8, .55), ton) * step(rs, cevreDurum.z) * (.35 + .55 * fract(rs * 91.));
    }
    else if (vColor.a < 5.5) totalEmissiveRadiance += vec3(1., .82, .55) * (.25 + 1.6 * cevreDurum.x);
    else totalEmissiveRadiance += vec3(1., .82, .5) * cevreDurum.x * 6.;
  }
#endif
`;

const ISIK = /* glsl */ `
#ifndef CEVRESIZ
if (cevreDurum.x > .003 || farYer.w > .003) {
  vec3 dY = cameraPosition - vViewPosition * mat3(viewMatrix), dN = normal * mat3(viewMatrix), lamba = vec3(0.);
  if (cevreDurum.x > .003) {
    vec4 lh = texture2D(lambaHaritasi, (dY.xz - cevreYer.xy) * cevreYer.zw);
    float tepe = lh.a * ${HARITA_Y.toFixed(1)} + ${HARITA_Y0.toFixed(1)};
    lamba = lh.rgb * lh.rgb * ${HARITA_ISIK.toFixed(1)} * cevreDurum.x * 1.5 * (1. - smoothstep(tepe - 2.6, tepe + 2.6, dY.y)) * smoothstep(12., 7., tepe - dY.y) * (.5 + .5 * max(dN.y, -.6));
  }
  if (farYer.w > .003) {
    vec3 fd = dY - farYer.xyz;
    float fu = length(fd); fd /= fu;
    float yatay = dot(normalize(fd.xz + 1e-5), farYon.xz), alt = fd.y - farYon.y;
    float hz = smoothstep(.72, .97, yatay) * smoothstep(.05, -.03, alt) * smoothstep(-.75, -.2, fd.y) * smoothstep(1.2, 3.2, fu);
    lamba += vec3(1., .93, .78) * farYer.w * hz * (.5 + .5 * max(dot(dN, -fd), 0.)) * 15. / (1. + fu * fu * .03 + fu * .1);
  }
  reflectedLight.directDiffuse += diffuseColor.rgb * lamba;
}
#endif
`;

/** Açık havada sisin en çok örteceği oran. */
export const SIS_TAVANI = 0.42;

/** Gölgelendirici parçalarını bir kez yamalar; ilk malzeme derlenmeden önce çağrılmalıdır. */
export function golgelendiricileriYamala(): void {
  const P = THREE.ShaderChunk as Record<string, string>;
  // Açık havada sis uzaktaki araziyi bütünüyle örtmez, arkasındaki gerçek dağlarla birleşir; yağmurda ve tozda tavan kalkar.
  P.fog_fragment = `#ifdef USE_FOG
  float sisTavan = clamp(${SIS_TAVANI.toFixed(2)} + (fogDensity - ${cevreVeri.sis}) * 150., ${SIS_TAVANI.toFixed(2)}, 1.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, sisTavan * (1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth / sisTavan)));
#endif`;
  if (P.envmap_physical_pars_fragment.includes('CEVRE_TANIMLI')) return;
  const parca = P.envmap_physical_pars_fragment
    .replaceAll('return PI * envMapColor.rgb * envMapIntensity;', 'return PI * envMapColor.rgb * envMapIntensity * cevreOrtam.rgb;')
    .replaceAll('return envMapColor.rgb * envMapIntensity;', 'return min(envMapColor.rgb, vec3(cevreOrtam.w)) * envMapIntensity * cevreOrtam.rgb;');
  if (!parca.includes('cevreOrtam.w')) throw new Error('Three.js gölgelendiricisi değişmiş; çevre ışığı eklenemedi.');
  P.envmap_physical_pars_fragment = TANIM + parca;
  P.emissivemap_fragment += PARLAMA;
  P.lights_fragment_end += ISIK;
  // Doku, kopyalanmadan bütün malzemelerce paylaşılsın diye değer nesneleri doğrudan eklenir.
  for (const ad of ['physical', 'standard', 'lambert'] as const) Object.assign(THREE.ShaderLib[ad].uniforms, CEVRE);
}
