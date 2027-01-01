import * as THREE from 'three';

/**
 * Işıkların çevresindeki yumuşak parıltı. Sokak lambaları ve araç farları aynı malzemeyi paylaşır;
 * 'renk' özelliğinin dördüncü değeri parıltının metre olarak boyudur.
 */
export function haleMalzemesi(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { gece: { value: 0 }, olcek: { value: 500 }, sis: { value: 0.002 } },
    vertexShader: `attribute vec4 renk; uniform float olcek, sis; varying vec3 vRenk; varying float vNokta;
      void main(){ vec4 p = viewMatrix * vec4(position, 1.); float u = -p.z; p.xyz *= 1. - min(.5, .45 / max(u, .1)); gl_Position = projectionMatrix * p;
        gl_PointSize = max(renk.w * olcek / u, 1.6); vNokta = smoothstep(5., 2., gl_PointSize); vRenk = renk.rgb * exp(-u * sis * 1.4) * smoothstep(1.5, 5., u); }`,
    fragmentShader: `uniform float gece; varying vec3 vRenk; varying float vNokta;
      void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(vRenk * mix(k * k * k * .55 + smoothstep(.22, .0, r) * .7, k, vNokta) * gece, 1.); }`,
  });
}
