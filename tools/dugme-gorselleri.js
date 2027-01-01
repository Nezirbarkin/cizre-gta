// Dokunmatik düğmelerin, tuş şeridinin ve silahçının görselleri: pedal, direksiyon, el freni, korna, kapı, mermi, dürbün, şarjör ve silahlar.
// Geliştirme sunucusunda açık oyunun içinde çalışır (window.__oyun = O; silahModeli: src/silah/silahModeli.ts); her görselin PNG verisini döndürür.
// Bütün biçimler burada kodla kurulur, dışarıdan resim kullanılmaz. Çıktı public/dugmeler altına webp olarak yazılır.
const { THREE } = O, N = 384, sonuc = {};
const cizici = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
cizici.setSize(N, N, false); cizici.setClearColor(0, 0); cizici.toneMapping = THREE.ACESFilmicToneMapping; cizici.toneMappingExposure = 1.15; cizici.shadowMap.enabled = true;
// Yansıma için küçük bir stüdyo: koyu oda, üç parlak yumuşak ışık.
const oda = new THREE.Scene(), panel = (w, h, x, y, z, g) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(g, g, g * 0.97), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); oda.add(m); };
oda.add(new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: 0x3a3d42, side: THREE.BackSide })));
panel(6, 3, -4, 6, 4, 9); panel(2.5, 6, 7, 1, 3, 5); panel(8, 1.2, 0, 0.5, 8, 2.4); panel(7, 7, 0, -8, 0, 0.35);
const ortam = new THREE.PMREMGenerator(cizici).fromScene(oda, 0.02).texture;
const mal = (color, metalness, roughness, ek = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: ortam, ...ek });
const krom = mal(0xd8dcdf, 1, 0.16), celik = mal(0x9da3a8, 1, 0.38), lastik = mal(0x1d1e20, 0, 0.62), siyah = mal(0x121314, 0.2, 0.5), deri = mal(0x26221f, 0, 0.55), pirinc = mal(0xd9a441, 1, 0.22), kirmizi = mal(0xb3281e, 0, 0.42), cam = mal(0x7fa3b4, 0.3, 0.08, { transparent: true, opacity: 0.55 }), boya = mal(0x9c1f1a, 0.35, 0.24);
const yuvarlak = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const levha = (s, kalin, pah, m, z = 0) => { const g = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: kalin, bevelEnabled: pah > 0, bevelSize: pah, bevelThickness: pah, bevelSegments: 5, curveSegments: 20 }), m); g.position.z = z; g.castShadow = g.receiveShadow = true; return g; };
const boru = (n, r, m) => { const g = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n.map((p) => new THREE.Vector3(...p))), 40, r, 14), m); g.castShadow = g.receiveShadow = true; return g; };
const cubuk = (boy, r, m, x, y, z, yatay = true) => { const g = new THREE.Mesh(new THREE.CapsuleGeometry(r, boy, 6, 14), m); if (yatay) g.rotation.z = Math.PI / 2; g.position.set(x, y, z); g.castShadow = g.receiveShadow = true; return g; };
const grup = (...l) => { const g = new THREE.Group(); g.add(...l); return g; };

function fren() {
  const g = grup(levha(yuvarlak(1.72, 1.16, 0.2), 0.07, 0.035, krom), levha(yuvarlak(1.56, 1.0, 0.15), 0.07, 0.03, lastik, 0.1));
  for (let i = 0; i < 5; i++) g.add(cubuk(1.18, 0.052, lastik, 0, (i - 2) * 0.185, 0.215));
  g.add(boru([[0, 0.1, -0.06], [0.02, 0.62, -0.34], [0.06, 1.2, -0.52], [0.08, 1.9, -0.5]], 0.115, celik));
  g.rotation.set(-0.36, 0.3, 0); g.scale.setScalar(1.36); g.position.y = -0.48; return g;
}
function gaz() {
  const s = yuvarlak(0.84, 1.95, 0.2); for (let j = 0; j < 5; j++) for (const x of [-0.19, 0.19]) { const h = new THREE.Path(); h.absarc(x, (j - 2) * 0.35, 0.075, 0, 7); s.holes.push(h); }
  const g = grup(levha(s, 0.08, 0.03, celik));
  for (let j = 0; j < 6; j++) g.add(cubuk(0.5, 0.045, lastik, 0, (j - 2.5) * 0.35, 0.13));
  for (const x of [-0.36, 0.36]) g.add(cubuk(1.55, 0.032, lastik, x, 0, 0.12, false));
  g.add(boru([[0, 0.5, -0.05], [0.02, 0.95, -0.3], [0.04, 1.5, -0.42], [0.05, 2.1, -0.36]], 0.09, celik));
  g.rotation.set(-0.34, 0.34, 0); g.scale.setScalar(1.22); g.position.y = -0.3; return g;
}
function direksiyon(don) {
  const simit = new THREE.Mesh(new THREE.TorusGeometry(1, 0.115, 22, 72), deri), g = new THREE.Group();
  simit.castShadow = simit.receiveShadow = true; g.add(simit);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.007, 6, 18), mal(0x5b5148, 0, 0.8)); d.position.set(Math.cos(a), Math.sin(a), 0); d.rotation.set(Math.PI / 2, 0, 0); d.rotateY(-a); d.rotation.set(Math.PI / 2, a, 0, 'ZXY'); g.add(d); }
  for (const a of [0.12, Math.PI - 0.12, -Math.PI / 2]) { const s = levha(yuvarlak(0.82, a < 0 ? 0.24 : 0.2, 0.06), 0.04, 0.02, celik, -0.03); const k = new THREE.Group(); s.position.x = 0.56; k.add(s); k.rotation.z = a; g.add(k); }
  const gobek = levha(yuvarlak(0.62, 0.5, 0.17), 0.12, 0.05, siyah, 0); g.add(gobek, levha(yuvarlak(0.2, 0.2, 0.1), 0.03, 0.01, krom, 0.17));
  const b = grup(g); g.rotation.z = don; b.rotation.x = -0.3; b.scale.setScalar(1.16); return b;
}
function elFreni() {
  const g = grup(boru([[-1.15, -0.62, 0], [-0.5, -0.3, 0], [0.1, 0.08, 0]], 0.1, celik), boru([[0.02, 0.03, 0], [0.55, 0.4, 0], [1.08, 0.78, 0]], 0.2, deri));
  for (let i = 0; i < 6; i++) { const t = i / 5, h = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 28), mal(0x3a342f, 0, 0.7)); h.position.set(0.16 + t * 0.78, 0.13 + t * 0.55, 0); h.lookAt(h.position.x + 0.53, h.position.y + 0.38, 0); g.add(h); }
  const bas = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 20), krom); bas.position.set(1.24, 0.9, 0); bas.rotation.z = -0.95; g.add(bas);
  const korukB = new THREE.Mesh(new THREE.LatheGeometry([[0.62, 0], [0.55, 0.1], [0.56, 0.16], [0.42, 0.24], [0.43, 0.3], [0.28, 0.38], [0.16, 0.44]].map((p) => new THREE.Vector2(...p)), 36), deri); korukB.position.set(-1.0, -0.98, 0); korukB.rotation.z = -0.35; g.add(korukB);
  g.position.set(0.02, 0.06, 0); g.rotation.set(0.12, -0.3, 0); g.scale.setScalar(0.94); return g;
}
function korna() {
  const huni = new THREE.Mesh(new THREE.LatheGeometry([[0.07, 0], [0.075, 0.5], [0.1, 0.85], [0.17, 1.1], [0.32, 1.3], [0.56, 1.42], [0.6, 1.43], [0.6, 1.46], [0.54, 1.45], [0.3, 1.34], [0.14, 1.12], [0.05, 0.8]].map((p) => new THREE.Vector2(...p)), 48), pirinc);
  huni.material.side = 2; huni.rotation.z = Math.PI / 2; huni.castShadow = huni.receiveShadow = true;
  const kivrim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.07, 16, 48), pirinc); kivrim.position.set(0.14, -0.27, 0); kivrim.castShadow = true;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), kirmizi); top.scale.set(1.18, 0.95, 0.95); top.position.set(1.02, 0, 0); top.castShadow = true;
  const bilezik = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 24), krom); bilezik.rotation.z = Math.PI / 2; bilezik.position.set(0.55, 0, 0);
  const g = grup(huni, kivrim, top, bilezik, cubuk(0.55, 0.07, pirinc, 0.28, 0, 0)); g.rotation.set(0.1, 0.62, 0.32); g.position.set(0.12, 0.02, 0); g.scale.setScalar(0.96); return g;
}
function kapi() {
  const s = new THREE.Shape(); s.moveTo(-0.95, -0.85); s.lineTo(0.72, -0.85); s.quadraticCurveTo(0.95, -0.82, 0.98, -0.4); s.lineTo(0.98, 0.12); s.lineTo(-1.02, 0.12); s.quadraticCurveTo(-1.08, -0.5, -0.95, -0.85);
  const c = new THREE.Shape(); c.moveTo(-1.02, 0.12); c.lineTo(0.98, 0.12); c.lineTo(0.92, 0.92); c.lineTo(-0.2, 0.92); c.quadraticCurveTo(-0.6, 0.86, -1.02, 0.12);
  const ic = new THREE.Path(); ic.moveTo(-0.84, 0.2); ic.lineTo(0.88, 0.2); ic.lineTo(0.84, 0.82); ic.lineTo(-0.16, 0.82); ic.quadraticCurveTo(-0.5, 0.78, -0.84, 0.2);
  const cv = new THREE.Shape(ic.getPoints(16)); c.holes.push(ic);
  const kol = grup(levha(yuvarlak(0.42, 0.12, 0.06), 0.05, 0.015, krom, 0)); kol.position.set(0.66, -0.1, 0.12);
  const serit = cubuk(1.78, 0.03, siyah, -0.02, -0.46, 0.13);
  const ayna = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), siyah); ayna.scale.set(1.15, 0.8, 0.8); ayna.position.set(-0.86, 0.3, 0.22);
  const g = grup(levha(s, 0.08, 0.03, boya), levha(c, 0.05, 0.015, boya, 0.02), levha(cv, 0.01, 0, cam, 0.04), kol, serit, ayna); g.rotation.set(0.06, -0.55, 0); g.scale.setScalar(1.16); return g;
}

function ates() {
  const govde = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.31, 0.03], [0.31, 0.09], [0.26, 0.13], [0.26, 0.19], [0.305, 0.24], [0.29, 1.5], [0.205, 1.78], [0.2, 2.02], [0.185, 2.03]].map((p) => new THREE.Vector2(...p)), 56), pirinc);
  const uc = new THREE.Mesh(new THREE.LatheGeometry([[0.186, 2.0], [0.186, 2.2], [0.172, 2.42], [0.135, 2.66], [0.08, 2.86], [0.03, 2.95], [0, 2.96]].map((p) => new THREE.Vector2(...p)), 48), mal(0xb5673a, 1, 0.26));
  const g = new THREE.Group(); for (const [x, y, z, r] of [[-0.42, -1.5, -0.3, 0.13], [0.36, -1.32, 0.12, -0.17]]) { const m = grup(govde.clone(), uc.clone()); m.traverse((o) => { o.castShadow = o.receiveShadow = true; }); m.position.set(x, y, z); m.rotation.z = r; g.add(m); }
  const b = grup(g); b.rotation.set(0.12, 0.3, -0.5); b.scale.setScalar(0.8); b.position.set(0.02, -0.06, 0); return b;
}
function nisan() {
  const g = new THREE.Group(), halka = (r, k, m, z = 0) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, k, 20, 72), m); t.position.z = z; t.castShadow = t.receiveShadow = true; g.add(t); return t; };
  const tup = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.86, 1.1, 64, 1, true), mal(0x1b1d1f, 0.55, 0.36, { side: 2 })); tup.rotation.x = Math.PI / 2; tup.position.z = -0.52; tup.castShadow = tup.receiveShadow = true; g.add(tup);
  halka(1.02, 0.085, celik, 0.03); halka(0.9, 0.035, siyah, 0.02); halka(0.52, 0.016, mal(0xe2452e, 0.1, 0.4), -0.16);
  const c = new THREE.Mesh(new THREE.CircleGeometry(0.93, 64), mal(0x5f97a6, 0.2, 0.04, { transparent: true, opacity: 0.5 })); c.position.z = -0.2; g.add(c);
  const k = mal(0xe2452e, 0.1, 0.4, { emissive: 0x7a1208 }); for (const a of [0, 1, 2, 3]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.03), k); m.position.set(Math.sin(a * Math.PI / 2) * 0.55, Math.cos(a * Math.PI / 2) * 0.55, -0.15); m.rotation.z = -a * Math.PI / 2; g.add(m); }
  const n = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), k); n.position.z = -0.14; g.add(n);
  for (const [x, y, r] of [[0, 1.16, 0], [1.16, 0, -Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 28), siyah); m.position.set(x, y, -0.5); m.rotation.z = r; m.castShadow = true; g.add(m); }
  const b = grup(g); b.rotation.set(-0.1, -0.34, 0); b.scale.setScalar(1.06); b.position.set(-0.06, -0.06, 0); return b;
}
function doldur() {
  const s = new THREE.Shape(); s.moveTo(-0.42, 1.0); s.lineTo(0.42, 1.0); s.quadraticCurveTo(0.44, 0.1, 0.68, -0.98); s.lineTo(-0.2, -1.2); s.quadraticCurveTo(-0.42, -0.1, -0.42, 1.0);
  const g = grup(levha(s, 0.34, 0.04, mal(0x3a3e42, 0.75, 0.4), -0.17));
  for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.03), siyah); k.position.set(0.02 + i * i * 0.022, 0.55 - i * 0.38, 0.215); k.rotation.z = -i * 0.07; g.add(k); }
  const taban = levha(yuvarlak(1.02, 0.14, 0.05), 0.42, 0.03, siyah, -0.21); taban.position.set(0.25, -1.16, -0.21); taban.rotation.z = -0.24; g.add(taban);
  for (const [y, x] of [[1.1, 0.02], [1.3, -0.02]]) { const k = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.42, 8, 20), pirinc); k.rotation.z = Math.PI / 2; k.position.set(x - 0.04, y, 0); k.castShadow = true; const u = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 24), mal(0xb5673a, 1, 0.26)); u.rotation.z = -Math.PI / 2; u.position.set(x + 0.36, y, 0); g.add(k, u); }
  const b = grup(g); b.rotation.set(0.14, -0.5, 0.16); b.scale.setScalar(0.94); b.position.y = -0.06; return b;
}
/** Silahlar oyundaki modelin kendisidir; yandan, hafif önden görünür. */
function silah(ad) {
  const m = silahModeli(ad), g = new THREE.Group(); m.material = mal(0xffffff, 0.45, 0.42, { vertexColors: true }); m.castShadow = m.receiveShadow = true; g.add(m);
  m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = b.getCenter(new THREE.Vector3()), u = b.getSize(new THREE.Vector3()); m.position.set(-c.x, -c.y, -c.z);
  const d = grup(g); g.rotation.y = Math.PI / 2; d.rotation.set(0.1, -0.3, 0.08); d.scale.setScalar(Math.min(4.35 / u.z, 2.3 / u.y)); return d;
}

function ciz(ad, nesne, { kam = [0, 0.35, 7.2], bak = [0, 0, 0], fov = 24, isik = 2.6, oran = 1 } = {}) {
  cizici.setSize(N * oran, N, false);
  const s = new THREE.Scene(), k = new THREE.PerspectiveCamera(fov, oran, 0.05, 60), g = new THREE.DirectionalLight(0xfff1dc, isik); g.position.set(-2.5, 4.5, 5); g.castShadow = true; g.shadow.mapSize.set(1024, 1024); g.shadow.radius = 5; g.shadow.normalBias = 0.02; Object.assign(g.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 });
  s.environment = ortam; s.add(nesne, g, g.target); g.target.position.set(...bak); k.position.set(...kam); k.lookAt(...bak); cizici.render(s, k); s.remove(nesne);
  sonuc[ad] = cizici.domElement.toDataURL('image/png');
}
ciz('fren', fren()); ciz('gaz', gaz()); ciz('sol', direksiyon(0.62)); ciz('sag', direksiyon(-0.62)); ciz('elFreni', elFreni()); ciz('korna', korna()); ciz('kapi', kapi());
ciz('ates', ates()); ciz('nisan', nisan()); ciz('doldur', doldur());
for (const ad of ['tabanca', 'seri', 'pompali', 'piyade', 'makineli', 'keskin']) ciz(`silah-${ad}`, silah(ad), { oran: 1.7 });
cizici.dispose();
return sonuc;
