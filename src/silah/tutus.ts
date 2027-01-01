import * as THREE from 'three';
import { sinirla } from '../cekirdek/matematik';
import { dunyadaDondur, ikiKemikIK } from '../oyuncu/ik';
import type { SilahOlcusu } from './silahModeli';

type Kemikler = Record<string, THREE.Object3D>;
/** El kemiğinin kendi eksenleri: parmakların uzandığı ve avcun baktığı yön. */
export interface ElEksenleri { sol: THREE.Quaternion; sag: THREE.Quaternion }
export interface TutusDurumu {
  olcu: SilahOlcusu;
  /** Karakterin baktığı yatay yön (birim) ve nişanın yukarı açısı. */
  ileri: THREE.Vector3; egim: number;
  /** 1: omuzda nişan; 0: silah aşağıda, hazır. agirlik: kolların silaha uyma oranı. */
  nisan: number; agirlik: number;
  /** Geri tepme ve şarjör değiştirme (0–1). */
  tepme: number; dolma: number;
}

const PARMAKLAR = [1, 2, 3, 4].flatMap((n) => ['', '1', '2'].map((e) => `Finger${n}${e}`)), BUKUM = [0.85, 1.05, 0.7];
const Z = new THREE.Vector3(0, 0, 1), YUKARI = new THREE.Vector3(0, 1, 0);
const yer = (k: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(k.matrixWorld);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
/** x ekseni parmakların, y ekseni avcun yönü olan dönüş. */
function taban(parmak: THREE.Vector3, avuc: THREE.Vector3): THREE.Quaternion {
  const f = parmak.clone().normalize(), n = avuc.clone().addScaledVector(f, -avuc.dot(f)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(f, n, f.clone().cross(n)));
}

/** Duruş pozundaki ellerden eksenleri bulur: parmak bükülünce ucun gittiği yön avcun içidir. Bir kez, kurulurken çağrılır. */
export function elEksenleri(K: Kemikler): ElEksenleri {
  const bul = (y: 'L_' | 'R_') => {
    const el = K[`${y}Hand`], kok = K[`${y}Finger2`], uc = K[`${y}Finger22`], eski = kok.quaternion.clone(), a = yer(uc), f = yer(kok).sub(yer(el));
    kok.quaternion.multiply(q.setFromAxisAngle(Z, 0.5));
    kok.updateWorldMatrix(false, true);
    const n = yer(uc).sub(a);
    kok.quaternion.copy(eski);
    kok.updateWorldMatrix(false, true);
    return el.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(taban(f, n));
  };
  return { sol: bul('L_'), sag: bul('R_') };
}

/** Avucu verilen noktaya, parmakları ve avcu verilen yönlere getirir. */
export function elKoy(K: Kemikler, y: 'L_' | 'R_', eksen: THREE.Quaternion, nokta: THREE.Vector3, parmak: THREE.Vector3, avuc: THREE.Vector3, kutup: THREE.Vector3, w: number, bukum = 1): void {
  const hedef = taban(parmak, avuc), f = new THREE.Vector3(1, 0, 0).applyQuaternion(hedef), n = new THREE.Vector3(0, 1, 0).applyQuaternion(hedef), el = K[`${y}Hand`];
  ikiKemikIK(K[`${y}UpperArm`], K[`${y}Forearm`], el, nokta.clone().addScaledVector(f, -0.082).addScaledVector(n, -0.03), kutup, w);
  el.parent!.getWorldQuaternion(q2);
  el.quaternion.slerp(q2.invert().multiply(hedef.multiply(q.copy(eksen).invert())), w);
  PARMAKLAR.forEach((ad, i) => K[y + ad]?.quaternion.multiply(q.setFromAxisAngle(Z, BUKUM[i % 3] * w * bukum)));
  el.updateWorldMatrix(false, true);
}

/** Silahın dünyadaki yerini ve dönüşünü hesaplar, gövdeyi eğer, iki eli silaha götürür. */
export function silahTut(K: Kemikler, E: ElEksenleri, d: TutusDurumu, konum: THREE.Vector3, donus: THREE.Quaternion): void {
  const { ileri, nisan: w, olcu, agirlik } = d, sag = new THREE.Vector3(-ileri.z, 0, ileri.x), don = (k: string, eksen: THREE.Vector3, a: number) => dunyadaDondur(K[k], q.setFromAxisAngle(eksen, a));
  // Gövde nişan yönüne hafifçe eğilir; uzun silahta sol omuz öne gelir.
  const egim = sinirla(d.egim, -1, 0.9) * w;
  don('Spine1', sag, (egim * 0.45 - 0.1) * agirlik);
  if (olcu.uzun) don('Spine1', YUKARI, -0.34 * w * agirlik);
  don('Neck', YUKARI, (olcu.uzun ? 0.34 : 0) * w * agirlik);
  don('Head', sag, (egim * 0.4 + 0.05) * agirlik);
  const orta = yer(K.R_UpperArm).add(yer(K.L_UpperArm)).multiplyScalar(0.5);
  const yon = ileri.clone().multiplyScalar(Math.cos(d.egim)).addScaledVector(YUKARI, Math.sin(d.egim)), ust = sag.clone().cross(yon);
  // Nişandaki ve hazırdaki yer; aradaki geçiş yumuşaktır.
  const A = orta.clone().addScaledVector(sag, olcu.uzun ? 0.105 : 0.02).addScaledVector(yon, (olcu.uzun ? 0.25 : 0.53) - 0.05 * d.tepme).addScaledVector(ust, olcu.uzun ? 0.05 : 0.11);
  const B = orta.clone().addScaledVector(sag, olcu.uzun ? 0.12 : 0.1).addScaledVector(ileri, olcu.uzun ? 0.2 : 0.3).addScaledVector(YUKARI, olcu.uzun ? -0.27 : -0.3);
  const bYon = ileri.clone().multiplyScalar(olcu.uzun ? 0.66 : 0.72).addScaledVector(sag, olcu.uzun ? -0.5 : -0.12).addScaledVector(YUKARI, olcu.uzun ? -0.52 : -0.8);
  const bak = (v: THREE.Vector3) => { const z = v.clone().normalize(), x = YUKARI.clone().cross(z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(x, z.clone().cross(x), z)); };
  donus.copy(bak(bYon)).slerp(bak(yon), w);
  konum.copy(B).lerp(A, w);
  if (d.tepme > 0) donus.multiply(q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.07 * d.tepme * w));
  // Şarjör değişirken silah yana yatar, namlu kalkar.
  const s = Math.sin(Math.min(1, d.dolma) * Math.PI), K2 = Math.min(1, s * 2.2);
  if (K2 > 0) { donus.multiply(q.setFromEuler(new THREE.Euler(-0.3 * K2, 0, 0.55 * K2))); konum.addScaledVector(YUKARI, -0.06 * K2); }
  if (agirlik < 0.01) return;
  const Zs = new THREE.Vector3(0, 0, 1).applyQuaternion(donus), Ys = new THREE.Vector3(0, 1, 0).applyQuaternion(donus), Xs = new THREE.Vector3(1, 0, 0).applyQuaternion(donus), nokta = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]).applyQuaternion(donus).add(konum);
  // Sağ el kabzayı sarar: parmaklar öne, avuç sola (silahın +x'i) bakar.
  elKoy(K, 'R_', E.sag, nokta([0, -0.022, -0.012]), Zs.clone().addScaledVector(Ys, -0.32), Xs, sag.clone().multiplyScalar(0.7).addScaledVector(YUKARI, -1), agirlik);
  // Sol el: uzun silahta el kundağını alttan tutar; tabancada sağ elin üstüne kapanır. Şarjör değişirken kemere iner.
  const kutup = sag.clone().multiplyScalar(-0.55).addScaledVector(YUKARI, -1), destek = nokta(olcu.destek);
  if (K2 > 0) destek.lerp(orta.clone().addScaledVector(sag, -0.16).addScaledVector(ileri, 0.16).addScaledVector(YUKARI, -0.5), Math.max(0, Math.sin(Math.min(1, d.dolma * 1.25) * Math.PI * 2)) * 0.9).addScaledVector(Ys, -0.07 * K2);
  if (olcu.uzun) elKoy(K, 'L_', E.sol, destek.addScaledVector(Ys, -0.012), Xs.clone().multiplyScalar(-0.75).addScaledVector(Zs, 0.55).addScaledVector(Ys, 0.12), Ys, kutup, agirlik, 0.8);
  else elKoy(K, 'L_', E.sol, destek.addScaledVector(Xs, 0.012), Zs.clone().addScaledVector(Ys, -0.45), Xs.clone().multiplyScalar(-1), kutup, agirlik);
}
