// Yüzeylere yansıyan gökyüzünü önceden hazırlar: açık oyunun içinde, geliştirme sunucusunda çalışır (window.__oyun = O).
// Girdi 2:1 bir gök fotoğrafıdır (HDR). Çıktı public/gokyuzu/yansima.bin: küp yansımanın bütün pürüzlülük basamakları, piksel başına 4 bayt (RGB9E5).
// Oyun açılırken bu hesap yapılmadığı için hem ekran kartı beklemez hem de fotoğrafın kendisi indirilmez.
// Basamakların düzeni Three.js sürümüne bağlıdır; Three.js güncellenirse dosya yeniden üretilmelidir.
export default async function pisir(O, hdrYolu, boy) {
  const { THREE } = O, c = O.grafik.cizici, gl = c.getContext();
  const h = hdrOku(new Uint8Array(await (await fetch(hdrYolu)).arrayBuffer()));
  const doku = new THREE.DataTexture(h.veri, h.en, h.yuk, THREE.RGBAFormat, THREE.FloatType);
  Object.assign(doku, { colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: true, mapping: THREE.EquirectangularReflectionMapping, needsUpdate: true });
  const uretici = new THREE.PMREMGenerator(c);
  uretici._setSize = () => { uretici._cubeSize = boy; };
  const hedef = uretici.fromEquirectangular(doku), w = c.properties.get(hedef.texture).__webglTexture, fb = gl.createFramebuffer(), parcalar = [];
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  for (let lod = 0; lod < hedef.texture.mipmaps.length; lod++) for (let yuz = 0; yuz < 6; yuz++) {
    const n = boy >> lod, v = new Float32Array(n * n * 4), s = new Uint32Array(n * n);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + yuz, w, lod);
    gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, v);
    for (let i = 0; i < n * n; i++) s[i] = rgb9e5(v[i * 4], v[i * 4 + 1], v[i * 4 + 2]);
    parcalar.push(s);
  }
  gl.deleteFramebuffer(fb);
  c.resetState();
  return new Blob(parcalar);
}

/** Üç rengin 9'ar bitlik kesri ve 5 bitlik ortak üssü. */
function rgb9e5(...renk) {
  const [r, g, b] = renk.map((x) => Math.min(65408, Math.max(0, x))), en = Math.max(r, g, b);
  let us = Math.max(-16, Math.floor(Math.log2(en || 1e-9))) + 16, k = 2 ** (us - 24);
  if (Math.floor(en / k + 0.5) === 512) { k *= 2; us++; }
  return ((us << 27) | (Math.floor(b / k + 0.5) << 18) | (Math.floor(g / k + 0.5) << 9) | Math.floor(r / k + 0.5)) >>> 0;
}

/** Radiance (.hdr) dosyasını okur; her satırda dört kanal ayrı ayrı sıkıştırılmıştır. */
function hdrOku(d) {
  let i = 0, satir = '', boyut;
  while (!boyut) { satir = ''; while (d[i] !== 10) satir += String.fromCharCode(d[i++]); i++; boyut = satir.match(/^-Y (\d+) \+X (\d+)/); }
  const yuk = Number(boyut[1]), en = Number(boyut[2]), veri = new Float32Array(en * yuk * 4), s = new Uint8Array(en * 4);
  for (let y = 0; y < yuk; y++) {
    i += 4;
    for (let p = 0; p < en * 4;) { let n = d[i++]; if (n > 128) { s.fill(d[i++], p, (p += n - 128)); } else { while (n--) s[p++] = d[i++]; } }
    for (let x = 0; x < en; x++) { const k = s[x + en * 3] ? 2 ** (s[x + en * 3] - 136) : 0, o = (y * en + x) * 4; veri.set([s[x] * k, s[x + en] * k, s[x + en * 2] * k, 1], o); }
  }
  return { en, yuk, veri };
}
