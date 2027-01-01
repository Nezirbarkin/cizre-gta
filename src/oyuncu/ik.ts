import * as THREE from 'three';

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), h = new THREE.Vector3();
const ab = new THREE.Vector3(), ac = new THREE.Vector3(), eksen = new THREE.Vector3(), kutup2 = new THREE.Vector3();
const q = new THREE.Quaternion(), ust = new THREE.Quaternion(), ucQ = new THREE.Quaternion();

/** Kemiği dünya ekseninde döndürür, diğer eklemlere dokunmaz. */
export function dunyadaDondur(kemik: THREE.Object3D, d: THREE.Quaternion): void {
  kemik.parent!.getWorldQuaternion(ust);
  kemik.quaternion.premultiply(ust).premultiply(d).premultiply(ust.invert());
  kemik.updateWorldMatrix(false, true);
}

/**
 * İki kemikli zincir (kalça-diz-ayak ya da omuz-dirsek-el): ucu hedefe götürür.
 * 'kutup' dizin ya da dirseğin bakacağı yöndür. Uç kemiğin dünya dönüşü korunur.
 */
export function ikiKemikIK(kok: THREE.Object3D, orta: THREE.Object3D, uc: THREE.Object3D, hedef: THREE.Vector3, kutup: THREE.Vector3, agirlik = 1): void {
  if (agirlik <= 0.001) return;
  uc.getWorldQuaternion(ucQ);
  a.setFromMatrixPosition(kok.matrixWorld);
  b.setFromMatrixPosition(orta.matrixWorld);
  c.setFromMatrixPosition(uc.matrixWorld);
  h.copy(c).lerp(hedef, agirlik);
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  const l = THREE.MathUtils.clamp(a.distanceTo(h), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);

  // Kök-uç doğrultusunu hedefe çevir.
  ac.copy(c).sub(a).normalize();
  h.sub(a).normalize();
  dunyadaDondur(kok, q.setFromUnitVectors(ac, h));

  // Orta eklemi kutup yönüne getir ve açıyı uzunluğa göre ayarla.
  const cosA = THREE.MathUtils.clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1);
  kutup2.copy(kutup).addScaledVector(h, -kutup.dot(h));
  if (kutup2.lengthSq() < 1e-6) return;
  kutup2.normalize();
  const istenen = eksen.copy(h).multiplyScalar(cosA).addScaledVector(kutup2, Math.sqrt(1 - cosA * cosA));
  b.setFromMatrixPosition(orta.matrixWorld);
  ab.copy(b).sub(a).normalize();
  dunyadaDondur(kok, q.setFromUnitVectors(ab, istenen));
  b.setFromMatrixPosition(orta.matrixWorld);
  c.setFromMatrixPosition(uc.matrixWorld);
  ac.copy(c).sub(b).normalize();
  ab.copy(a).addScaledVector(h, l).sub(b).normalize();
  dunyadaDondur(orta, q.setFromUnitVectors(ac, ab));

  uc.parent!.getWorldQuaternion(ust);
  uc.quaternion.copy(ust.invert().multiply(ucQ));
  uc.updateWorldMatrix(false, true);
}
