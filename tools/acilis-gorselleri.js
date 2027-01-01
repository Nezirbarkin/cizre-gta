// Açılış ekranındaki oyuncu kartlarının ve "Eşya" sekmesindeki aletlerin resimleri.
// Geliştirme sunucusunda açık oyunun içinde çalışır: O = window.__oyun, aletModeli: src/gorev/nesneler.ts. { ad: webp verisi } döndürür.
// Karakterler ve aletler oyunun kendi modelleridir, dışarıdan resim kullanılmaz. Çıktı public/dugmeler altına yazılır.
const { THREE } = O, sonuc = {}, cizici = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
cizici.toneMapping = THREE.ACESFilmicToneMapping; cizici.shadowMap.enabled = true;
const sahne = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(24, 1, 0.05, 50), ana = new THREE.DirectionalLight(0xffe6c4, 4), arka = new THREE.DirectionalLight(0xffc890, 2.4), dolgu = new THREE.HemisphereLight(0xdfe8f5, 0x9a7a55, 1.5);
ana.castShadow = true; ana.shadow.mapSize.set(2048, 2048); ana.shadow.bias = -0.0004; ana.shadow.normalBias = 0.01;
Object.assign(ana.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8, near: 0.5, far: 12 });
sahne.add(ana, ana.target, arka, arka.target, dolgu);
// Dört kat büyük çizilip küçültülür; saç tellerinin kenarı böyle yumuşar.
const al = async (en, boy, ad) => {
  cizici.setSize(en * 4, boy * 4, false); kamera.aspect = en / boy; kamera.updateProjectionMatrix(); cizici.render(sahne, kamera);
  let k = cizici.domElement;
  for (const n of [2, 1]) { const c = document.createElement('canvas'); c.width = en * n; c.height = boy * n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, c.width, c.height); k = c; }
  sonuc[ad] = await new Promise((r) => k.toBlob(r, 'image/webp', 0.88));
};

// Oyuncu: göğüsten yukarısı, hafif yandan, arkasında ışığın düştüğü taş rengi duvar.
async function oyuncu(model) {
  const m = model.kok, ust = m.parent, yer = m.position.clone(), don = m.quaternion.clone(), v = (k) => model.kemik[k].getWorldPosition(new THREE.Vector3());
  m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.32); m.updateMatrixWorld(true);
  const bas = v('Head'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
  const g = x.createRadialGradient(26, 20, 4, 32, 30, 52); g.addColorStop(0, '#a4917a'); g.addColorStop(1, '#3d342c'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  sahne.background = new THREE.CanvasTexture(c); sahne.background.colorSpace = THREE.SRGBColorSpace; sahne.environment = O.grafik.sahne.environment; sahne.environmentIntensity = 0.4;
  ana.position.copy(bas).add(new THREE.Vector3(-1.6, 1.5, 2.6)); ana.target.position.copy(bas); arka.position.copy(bas).add(new THREE.Vector3(1.8, 1.2, -2)); arka.target.position.copy(bas);
  kamera.position.set(bas.x, bas.y + 0.03, bas.z + 1.42); kamera.lookAt(bas.x, bas.y - 0.055, bas.z);
  cizici.toneMappingExposure = 0.92;
  sahne.add(m); await al(360, 480, `karakter-${model.ad}`); ust.add(m); m.position.copy(yer); m.quaternion.copy(don);
}
// Alet: saydam zeminde, çapraz durur.
async function alet(ad) {
  const m = aletModeli(ad), d = new THREE.Group(); d.add(m); sahne.background = null; sahne.add(d);
  m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, s = b.getSize(new THREE.Vector3()); b.getCenter(m.position).negate(); m.position.applyQuaternion(m.quaternion);
  // Uzun kenar yatay durur, geniş yüz kameraya bakar.
  const e = [['x', s.x], ['y', s.y], ['z', s.z]].sort((p, q) => q[1] - p[1]), ek = (k) => new THREE.Vector3(+(k === 'x'), +(k === 'y'), +(k === 'z')), X = ek(e[0][0]), Y = ek(e[1][0]), Z = X.clone().cross(Y);
  const dik = s.y > s.x * 0.8 && s.y > s.z * 0.8 && !/cekic|anahtar|tornavida|pense|ege|testere/.test(ad);
  if (dik) d.rotation.set(0.28, -0.6, 0); else { d.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z).transpose()); d.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, -0.35, 0.3))); }
  d.updateMatrixWorld(true);
  const k = new THREE.Box3().setFromObject(d, true), o = k.getCenter(new THREE.Vector3()), r = k.getSize(new THREE.Vector3()), T = Math.tan((kamera.fov * Math.PI) / 360), uz = Math.max(r.y, r.x / 1.6) / 2 / T * 1.12 + r.z / 2;
  ana.position.copy(o).add(new THREE.Vector3(-1.2, 2, 2.2)); ana.target.position.copy(o); arka.position.copy(o).add(new THREE.Vector3(1.5, 0.8, -1.6)); arka.target.position.copy(o);
  kamera.position.set(o.x, o.y, o.z + uz); kamera.lookAt(o); cizici.toneMappingExposure = 1.05;
  await al(384, 240, `alet-${ad}`); sahne.remove(d);
}
