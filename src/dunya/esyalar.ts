import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import { tohumlu } from '../cekirdek/matematik';
import { duzY, kiyiUzakligi } from './harita';
import type { Etkilesim } from './lotlar';
import type { V3, Yigin } from './yigin';
import { parkEsyasi } from './parkEsyalari';
import { sahilEsyasi } from './sahilEsyalari';
import { inceLamba, kiyiEsyasi } from './kiyiParkEsyalari';
import { duvarGovde, parkGirisEsyasi } from './parkGirisleri';
import { kemerliGecit, sehirEsyasi } from './sehirEsyalari';
import type { YapiKiti } from './yapiKiti';
import { ISKELE, type Duvar, type Esya } from './yerlesim';

const KARE = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const KAYA = new THREE.IcosahedronGeometry(1, 1);
const YESIL = 0x2f5d46, KOYU = 0x2b2a28;

/** Sokak, çarşı ve park eşyaları. Yerel eksen: z eşyanın baktığı yön. */
export function esyaKur(kit: YapiKiti, e: Esya, etk: Etkilesim[]): void {
  const Y = kit.y, r = tohumlu(e.tohum + 17), y = duzY(e.x, e.z);
  Y.cerceve.copy(new THREE.Matrix4().makeRotationY(e.yon)).setPosition(e.x, y, e.z);
  const dunya = () => Y.cerceve.identity();
  switch (e.tur) {
    case 'agac': dunya(); kit.agac(e.x, e.z, e.boy, y, 0.85 + r() * 0.3); if (y === 0 && kiyiUzakligi(e.x, e.z).sol) Y.kutu('toprak', [e.x, 0.135, e.z], [0.95, 0.03, 0.95], { renk: 0xa58a6c, seviye: 'orta' }); break;
    case 'selvi': dunya(); kit.selvi(e.x, e.z, e.boy, y); break;
    case 'palmiye': dunya(); kit.palmiye(e.x, e.z, e.boy, y); break;
    case 'cali': dunya(); kit.cali(e.x, e.z, e.boy, y, e.x > 60); break;
    case 'cimen': case 'cicek': ot(Y, r, e.boy, e.tur === 'cicek'); break;
    case 'kamis': for (let i = 0; i < 6; i++) Y.geo('ot', KARE, Y.yerel([(r() - 0.5) * 0.8, -0.1, (r() - 0.5) * 0.8], [0, r() * 3.14, (r() - 0.5) * 0.2]).scale(new THREE.Vector3(0.7, 1.3 + r() * 0.9, 1)), { renk: new THREE.Color(0.42, 0.41, 0.26), tekDoku: true, merkez: [0, -2, 0] }); break;
    case 'tas': Y.geo('bazalt', KAYA, Y.yerel([0, e.boy * 0.18, 0], [r() * 3, r() * 3, 0]).scale(new THREE.Vector3(e.boy, e.boy * (0.55 + r() * 0.3), e.boy * (0.7 + r() * 0.5))), { renk: 0xd8d0c2 }); if (e.boy > 0.3) Y.engel([0, e.boy * 0.12, 0], [e.boy * 1.4, e.boy * 1.0, e.boy * 1.3]); break;
    case 'lamba': lamba(Y); break;
    case 'parkLamba': parkLamba(Y); break;
    case 'direk': direk(Y, e, r); break;
    case 'bank': bank(Y); break;
    case 'cop': kit.model('cop_kovasi', [-0.43, y === 0 ? 0.13 : 0, 0], 0); Y.engel([0, 0.5, 0], [0.75, 1, 0.55]); break;
    case 'duba': Y.silindir('metal', [0, 0.42, 0], 0.085, 0.84, { renk: 0x34383a, kenar: 9 }); Y.silindir('metal', [0, 0.68, 0], 0.09, 0.09, { renk: 0xd9c24a, kenar: 9 }); Y.silindir('metal', [0, 0.87, 0], 0.085, 0.07, { ust: 0.03, renk: 0x34383a, kenar: 9 }); Y.engel([0, 0.45, 0], [0.18, 0.9, 0.18]); break;
    case 'saksiAgac': saksiAgac(kit, e, r); break;
    case 'masa': masaTakimi(kit, r, etk); break;
    case 'seyyar': seyyar(kit, r); break;
    case 'ortu': ortu(Y, e, r); break;
    case 'bayrak': ipler(Y, e, r); break;
    case 'cesme': cesme(Y, etk); break;
    case 'iskele': iskele(Y); break;
    case 'kayik': kayik(Y, r, y); break;
    case 'moloz': for (let i = 0; i < 9; i++) { const h = 1.7 - Math.abs(i - 3) * 0.24 + r() * 0.2; Y.kutu('bazalt', [i * 1.15 - 5, h / 2, i * 0.12], [1.16, h, 0.5], { engel: true, donus: [0, -0.1, 0] }); } break;
    case 'kapi': kemerliGecit(Y); break;
    case 'cardak': case 'caprazCit': case 'susluLamba': case 'sekizCardak': case 'mangal': case 'piknikMasa': case 'kilim': case 'sogut': case 'projektor': case 'bufe': case 'oyunAlani': parkEsyasi(kit, e.tur, e.boy, r, e.en, e.renk); break;
    case 'demirKapi': case 'kemerKapi': case 'demirKemer': case 'ferforje': case 'tasSerit': case 'basamak': case 'basketSahasi': case 'voleybolSahasi': case 'havuzKademe': case 'golgelik': case 'ahsapCop': case 'hazne': case 'cizreYazi': case 'cicekTuneli': case 'dikeyDuvar': case 'kayaDolgu': case 'sazlik': case 'tasMerdiven': kiyiEsyasi(kit, e, r); break;
    case 'parkDuvari': case 'memDuvari': case 'demirCit': case 'surDuvari': case 'yolDuvari': case 'kabartma': case 'bircaKapi': case 'surKapi': case 'parkKemeri': case 'memKapi': case 'otoKapi': case 'konakKapi': case 'melayeKapi': case 'stadKapi': case 'salincak': parkGirisEsyasi(kit, e); break;
    case 'inceLamba': inceLamba(Y); break;
    case 'yesilCardak': case 'oturmaDuvari': case 'beyazCit': case 'korkuluk': case 'yesilLamba': case 'fitness': case 'suKulesi': case 'kafe': case 'parkEvi': case 'sekizKosk': case 'kubbeliYapi': case 'semsiyeliMasa': case 'haliSaha': case 'futbolSahasi': case 'tribun': case 'parkCizgisi': case 'kayaCesme': case 'tuglaSaksi': case 'kaplama': sahilEsyasi(kit, e, r); break;
    case 'zebra': for (let k = -e.boy + 0.7; k < e.boy - 0.3; k += 0.95) Y.dortgen('plastik', [[-1.5, 0.012, k + 0.24], [1.5, 0.012, k + 0.24], [1.5, 0.012, k - 0.24], [-1.5, 0.012, k - 0.24]], { renk: 0xd9d6cc, seviye: 'hep' }); break;
    default: sehirEsyasi(kit, e, r);
  }
}

function ot(Y: Yigin, r: () => number, boy: number, cicek: boolean): void {
  for (let i = 0; i < 5; i++) {
    const x = (r() - 0.5) * 1.5, z = (r() - 0.5) * 1.5, t = 0.5 + r() * 0.3;
    Y.geo('ot', KARE, Y.yerel([x, -0.04, z], [0, r() * 3.14, 0]).scale(new THREE.Vector3(0.75, 0.42 * boy, 1)), { renk: new THREE.Color(t, t, t * 0.8), tekDoku: true, merkez: [0, -3, 0], seviye: 'ince' });
    if (cicek) for (let k = 0; k < 3; k++) Y.kutu('plastik', [x + (r() - 0.5) * 0.4, 0.2 + r() * 0.12, z + (r() - 0.5) * 0.4], [0.05, 0.03, 0.05], { renk: [0xd8463a, 0xf0d060, 0xe8e4f0, 0xb06ac0][Math.floor(r() * 4)], donus: [r(), r(), r()], seviye: 'ince' });
  }
}

/** Kaldırım direği; kolu yola (yerel +z) uzanır. */
function lamba(Y: Yigin): void {
  Y.silindir('metal', [0, 0.35, 0], 0.11, 0.5, { renk: KOYU, kenar: 8, seviye: 'orta' });
  Y.cubuk('metal', [0, 0.1, 0], [0, 6, 0], 0.055, { renk: 0x3c4240, kenar: 7, seviye: 'hep' });
  Y.cubuk('metal', [0, 5.9, 0], [0, 6.45, 1.5], 0.035, { renk: 0x3c4240, seviye: 'orta' });
  Y.kutu('metal', [0, 6.44, 1.75], [0.24, 0.09, 0.62], { renk: 0x4a504e, seviye: 'orta' });
  Y.kutu('plastik', [0, 6.39, 1.78], [0.18, 0.02, 0.48], { renk: 0xf4efdf, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([0, 6.36, 1.78], 'lamba');
  Y.engel([0, 3, 0], [0.16, 6, 0.16]);
}

function parkLamba(Y: Yigin): void {
  Y.cubuk('metal', [0, 0, 0], [0, 3.3, 0], 0.05, { renk: YESIL, kenar: 7, seviye: 'hep' });
  Y.silindir('metal', [0, 0.15, 0], 0.1, 0.3, { renk: YESIL, kenar: 8, seviye: 'orta' });
  Y.silindir('plastik', [0, 3.5, 0], 0.1, 0.42, { ust: 0.18, renk: 0xf1ebda, kenar: 9, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([0, 3.5, 0], 'parkLamba');
  Y.silindir('metal', [0, 3.75, 0], 0.22, 0.09, { ust: 0.08, renk: YESIL, kenar: 9, seviye: 'orta' });
  Y.engel([0, 1.7, 0], [0.14, 3.4, 0.14]);
}

/** Eski mahallenin ahşap elektrik direği ve bir sonraki direğe giden teller. */
function direk(Y: Yigin, e: Esya, r: () => number): void {
  Y.cerceve.identity();
  const { x, z } = e;
  Y.silindir('ahsap', [x, 3.9, z], 0.13, 7.8, { ust: 0.09, renk: 0x6a5440, kenar: 8, seviye: 'hep' });
  Y.engel([x, 3.9, z], [0.24, 7.8, 0.24]);
  Y.kutu('ahsap', [x, 7.3, z], [1.5, 0.1, 0.1], { renk: 0x5d4936 });
  for (const s of [-0.62, 0, 0.62]) Y.silindir('plastik', [x + s, 7.42, z], 0.04, 0.14, { renk: 0xb9b4a8, kenar: 8 });
  Y.cubuk('metal', [x, 6.2, z], [x - 1.3, 6.6, z], 0.03, { renk: 0x9b978e });
  Y.kutu('metal', [x - 1.5, 6.6, z], [0.6, 0.09, 0.2], { renk: 0xbab6ad });
  Y.kutu('plastik', [x - 1.52, 6.545, z], [0.46, 0.02, 0.14], { renk: 0xf4e4c4, seviye: 'orta', parlak: PARLAK.lamba });
  Y.isik([x - 1.52, 6.5, z], 'direk');
  if (e.uc) for (const s of [-0.62, 0, 0.62]) tel(Y, [x + s, 7.48, z], [e.uc[0] + s, 7.48, e.uc[1]], 0.6);
  const yan = r() > 0.5 ? 1 : -1;
  if (z > -55 && z < 45) tel(Y, [x, 7.48, z], [yan * 3 + (z < 5 ? -4 : 0), 5, z - 4], 0.35);
}

function tel(Y: Yigin, a: V3, b: V3, sarkma: number, renk = 0x1c1a18, n = 7): V3[] {
  const s: V3[] = [a];
  for (let i = 1; i <= n; i++) {
    const k = i / n, p: V3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sarkma, a[2] + (b[2] - a[2]) * k];
    Y.cubuk('metal', s[i - 1], p, 0.012, { renk, seviye: 'orta' });
    s.push(p);
  }
  return s;
}

function bank(Y: Yigin): void {
  for (const s of [-0.62, 0.62]) { Y.kutu('beton', [s, 0.21, 0], [0.12, 0.42, 0.46], { renk: 0xcfc8ba }); Y.kutu('metal', [s, 0.62, -0.22], [0.05, 0.5, 0.05], { renk: KOYU, donus: [-0.18, 0, 0] }); }
  for (let i = 0; i < 4; i++) Y.kutu('ahsap', [0, 0.44, -0.16 + i * 0.12], [1.6, 0.045, 0.1], { renk: 0x8f6136, seviye: 'orta' });
  for (let i = 0; i < 3; i++) Y.kutu('ahsap', [0, 0.58 + i * 0.13, -0.23 - i * 0.025], [1.6, 0.1, 0.04], { renk: 0x8f6136, donus: [-0.18, 0, 0], seviye: 'orta' });
  Y.engel([0, 0.23, 0], [1.6, 0.46, 0.5]);
}

/** Taş saksı-sedir içinde çarşı ağacı. */
function saksiAgac(kit: YapiKiti, e: Esya, r: () => number): void {
  const Y = kit.y;
  Y.silindir('bazalt', [0, 0.2, 0], 1.1, 0.4, { kenar: 8 });
  Y.silindir('kumtasi', [0, 0.43, 0], 1.18, 0.07, { kenar: 8, renk: 0xe8d7b4, seviye: 'orta' });
  Y.silindir('toprak', [0, 0.45, 0], 0.72, 0.06, { kenar: 8, renk: 0x9a7f62, seviye: 'orta' });
  Y.engel([0, 0.235, 0], [2, 0.47, 2]);
  kit.agac(0, 0, e.boy, 0.3, 0.9 + r() * 0.2);
}

function masaTakimi(kit: YapiKiti, r: () => number, etk: Etkilesim[]): void {
  const Y = kit.y;
  for (const z of [-0.95, 0.95]) {
    kit.cayMasasi(0, z);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(), x = Math.cos(a) * 0.85, zz = z + Math.sin(a) * 0.85; if (r() > 0.5) kit.kursu(x, zz); else kit.model('sandalye', [x, 0, zz], Math.atan2(-Math.cos(a), -Math.sin(a))); }
  }
  // Güneşlik
  const renk = [0x8b2f28, 0x2f6d70, 0xc08a3a][Math.floor(r() * 3)];
  Y.cubuk('metal', [0, 0, 0], [0, 2.5, 0], 0.03, { renk: 0xd9d5cb, seviye: 'orta' });
  Y.geo('kumas', new THREE.ConeGeometry(1.75, 0.55, 8, 1, true), Y.yerel([0, 2.55, 0]), { renk, seviye: 'hep' });
  Y.engel([0, 1.2, 0], [0.12, 2.4, 0.12]);
  etk.push({ konum: Y.araziNoktasi(0, 0, 0).toArray(), yaricap: 2.1, tur: 'cay' });
}

/** Tekerlekli seyyar araba: simit, mısır ya da meyve. */
function seyyar(kit: YapiKiti, r: () => number): void {
  const Y = kit.y, tip = Math.floor(r() * 3), renk = [0xa8322a, 0x2f6d70, 0xc79a3a][tip];
  Y.kutu('ahsap', [0, 0.78, 0], [0.95, 0.42, 1.7], { renk });
  Y.kutu('ahsap', [0, 1.0, 0], [1.05, 0.04, 1.8], { renk: 0x8a6237, seviye: 'orta' });
  for (const s of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) { Y.silindir('metal', [s, 0.32, z], 0.32, 0.05, { renk: KOYU, donus: [0, 0, Math.PI / 2], kenar: 14, seviye: 'orta' }); Y.silindir('metal', [s * 1.06, 0.32, z], 0.08, 0.04, { renk: 0xc9c4b8, donus: [0, 0, Math.PI / 2], kenar: 8 }); }
  for (const s of [-0.46, 0.46]) for (const z of [-0.82, 0.82]) Y.cubuk('metal', [s, 1, z], [s, 2.1, z], 0.018, { renk: 0xcac6bc, seviye: 'orta' });
  for (let i = 0; i < 5; i++) Y.kutu('kumas', [0, 2.13, -0.76 + i * 0.38], [1.25, 0.03, 0.38], { renk: i % 2 ? 0xefe4cd : renk, seviye: 'hep' });
  if (tip === 0) { const g = new THREE.TorusGeometry(0.1, 0.03, 5, 11); for (let i = 0; i < 26; i++) Y.geo('kumas', g, Y.yerel([(i % 3) * 0.27 - 0.27, 1.06 + Math.floor(i / 9) * 0.05, -0.6 + (Math.floor(i / 3) % 6) * 0.24], [Math.PI / 2, 0, r()]), { renk: [0xa8621f, 0xb8732c, 0x8f4f18][i % 3], seviye: 'orta' }); }
  else if (tip === 1) for (let i = 0; i < 22; i++) Y.silindir('plastik', [(i % 4) * 0.2 - 0.3, 1.08 + Math.floor(i / 12) * 0.08, -0.6 + (Math.floor(i / 4) % 5) * 0.28], 0.035, 0.2, { ust: 0.02, renk: 0xe6bf3c, donus: [Math.PI / 2, 0, r() * 0.4], kenar: 7, seviye: 'orta' });
  else for (let i = 0; i < 3; i++) kit.kasa(0, -0.56 + i * 0.54, [0xc8412b, 0xe08a26, 0x6f9a35][i], 1.0);
  Y.engel([0, 0.55, 0], [1.1, 1.1, 1.85]);
}

/** Dar çarşının üstünü örten demir kemer ve bez şeritler. */
function ortu(Y: Yigin, e: Esya, r: () => number): void {
  const w = 2.75, h = e.boy, renk = [0xe8dcc0, 0xb55f2c, 0x2f6d70, 0xe8dcc0, 0x8b2f28, 0xd8b24a][e.tohum % 6];
  for (const s of [-1, 1]) Y.cubuk('metal', [s * w, h - 0.35, 0], [0, h + 0.25, 0], 0.035, { renk: 0x4a443c, seviye: 'orta' });
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x0 = -w + (i * 2 * w) / n, x1 = x0 + (2 * w) / n, yuk = (x: number) => h - 0.32 + 0.56 * (1 - Math.abs(x) / w) - 0.1 * Math.sin(((x + w) / (2 * w)) * Math.PI * 3) ** 2;
    if (r() < 0.12) continue;
    Y.dortgen('kumas', [[x0, yuk(x0), 1.12], [x1, yuk(x1), 1.12], [x1, yuk(x1), -1.12], [x0, yuk(x0), -1.12]], { renk, seviye: 'hep' });
  }
  if (e.tohum % 2) { Y.cubuk('metal', [0, h + 0.2, 0], [0, h - 0.7, 0], 0.008, { renk: KOYU }); Y.silindir('metal', [0, h - 0.75, 0], 0.17, 0.14, { ust: 0.05, renk: 0xb8803f, kenar: 10, seviye: 'orta' }); Y.silindir('plastik', [0, h - 0.84, 0], 0.07, 0.08, { renk: new THREE.Color(2.2, 1.9, 1.3), kenar: 8 }); }
}

/** Sokağın iki yanı arasına gerilmiş renkli üçgen bezler. */
function ipler(Y: Yigin, e: Esya, r: () => number): void {
  if (!e.uc) return;
  Y.cerceve.identity();
  const a: V3 = [e.x, e.boy, e.z], b: V3 = [e.uc[0], e.boy - 0.4, e.uc[1]], n = 14, s = tel(Y, a, b, 0.7, 0x6a645a, n), renk = [0xb8402f, 0xe0b04a, 0x2f6d70, 0xe8e0cc, 0x3f7a4a];
  for (let i = 0; i < n; i++) {
    const p = s[i], q = s[i + 1], m: V3 = [(p[0] + q[0]) / 2 + (r() - 0.5) * 0.1, (p[1] + q[1]) / 2 - 0.42, (p[2] + q[2]) / 2 + (r() - 0.5) * 0.1];
    Y.dortgen('kumas', [p, m, m, q], { renk: renk[i % 5], seviye: 'orta' });
  }
}

/** Meydandaki sekizgen bazalt çeşme (kurgu, gerçek bir yapının kopyası değildir). */
function cesme(Y: Yigin, etk: Etkilesim[]): void {
  Y.silindir('kumtasi', [0, 0.08, 0], 3.1, 0.16, { kenar: 8, renk: 0xe8d7b4 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 2.15, z = Math.cos(a) * 2.15;
    Y.kutu('bazalt', [x, 0.46, z], [1.86, 0.62, 0.26], { donus: [0, a, 0], engel: true });
    Y.kutu('kumtasi', [x, 0.8, z], [1.98, 0.09, 0.4], { donus: [0, a, 0], renk: 0xe8d7b4, seviye: 'orta' });
  }
  Y.silindir('cam', [0, 0.6, 0], 2.1, 0.04, { kenar: 8, renk: 0x3f7f8a });
  Y.silindir('bazalt', [0, 1.1, 0], 0.52, 1.9, { ust: 0.42, kenar: 8 });
  Y.silindir('kumtasi', [0, 1.5, 0], 0.56, 0.14, { kenar: 8, renk: 0xe8d7b4, seviye: 'orta' });
  Y.silindir('kumtasi', [0, 2.16, 0], 0.62, 0.22, { ust: 0.5, kenar: 8, renk: 0xe8d7b4 });
  Y.silindir('bazalt', [0, 2.55, 0], 0.48, 0.56, { ust: 0.05, kenar: 8 });
  Y.engel([0, 1.2, 0], [1, 2.4, 1]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 8, sx = Math.sin(a), cz = Math.cos(a);
    Y.cubuk('metal', [sx * 0.45, 1.25, cz * 0.45], [sx * 0.8, 1.25, cz * 0.8], 0.03, { renk: 0xb98a4a, seviye: 'orta' });
    let o: V3 = [sx * 0.8, 1.24, cz * 0.8];
    for (let k = 1; k <= 4; k++) { const t = k / 4, p: V3 = [sx * (0.8 + t * 0.32), 1.24 - t * t * 0.62, cz * (0.8 + t * 0.32)]; Y.cubuk('cam', o, p, 0.022, { renk: 0xcfe6ea, seviye: 'orta' }); o = p; }
  }
  etk.push({ konum: Y.araziNoktasi(0, 0, 0).toArray(), yaricap: 3.6, tur: 'su' });
}

/** Ahşap iskele: karadan suya, yerel +z yönünde uzanır. */
function iskele(Y: Yigin): void {
  const m = Y.cerceve.clone();
  m.elements[13] = 0;
  Y.cerceve.copy(m);
  const h = ISKELE.y - 0.03, L = ISKELE.boy, en = 2.4;
  for (let i = 0; i < L / 0.3; i++) Y.kutu('ahsap', [0, h, i * 0.3 + 0.13], [en, 0.06, 0.26], { renk: [0x9a7a55, 0x8c6d4a, 0xa5865f][i % 3], seviye: 'orta' });
  Y.kutu('ahsap', [0, h, L / 2], [en, 0.06, L], { renk: 0x8f7050, seviye: 'uzak' });
  // Engel suyun içine de iner; yüzen oyuncu tahtaların altına kaymaz, kenarına tutunup çıkar.
  Y.engel([0, h - 0.67, L / 2], [en, 1.4, L]);
  for (const s of [-1, 1]) {
    Y.kutu('ahsap', [s * (en / 2 - 0.12), h - 0.12, L / 2], [0.12, 0.18, L], { renk: 0x6b5138, seviye: 'orta' });
    for (let z = 6.2; z <= L; z += 3.4) { Y.silindir('ahsap', [s * (en / 2), h - 2, z], 0.11, 5.4, { renk: 0x5f4832, kenar: 8, seviye: 'hep' }); Y.engel([s * (en / 2), h + 0.2, z], [0.2, 1.2, 0.2]); }
  }
}

function kayik(Y: Yigin, r: () => number, y: number): void {
  // Suyun üstünde yüzer; yüksekliği zemine değil su düzeyine göre.
  const m = Y.cerceve.clone();
  m.elements[13] = -2.15;
  Y.cerceve.copy(m);
  void y;
  const renk = [0x2f6d70, 0xb8402f, 0xd8b24a][Math.floor(r() * 3)], n = 8, L = 4.4, kes = (t: number): [number, number, number] => { const g = Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.5) * (1 - Math.max(0, t - 0.55) ** 2 * 3.6); return [0.72 * Math.max(0.04, g), 0.42 + Math.max(0, t - 0.6) * 0.5, t * L - L / 2]; };
  for (let i = 0; i < n; i++) {
    const [w0, h0, z0] = kes(i / n), [w1, h1, z1] = kes((i + 1) / n);
    for (const s of [-1, 1]) {
      const A: V3 = [s * w0, h0, z0], B: V3 = [s * w1, h1, z1], C: V3 = [s * w1 * 0.55, -0.16, z1], D: V3 = [s * w0 * 0.55, -0.16, z0];
      Y.dortgen('kumas', s > 0 ? [D, C, B, A] : [A, B, C, D], { renk, seviye: 'hep' });
      Y.cubuk('ahsap', A, B, 0.035, { renk: 0xe6dcc4, seviye: 'orta' });
    }
    Y.dortgen('ahsap', [[-w0 * 0.55, -0.1, z0], [w0 * 0.55, -0.1, z0], [w1 * 0.55, -0.1, z1], [-w1 * 0.55, -0.1, z1]].reverse() as unknown as [V3, V3, V3, V3], { renk: 0x7d5f40, seviye: 'orta' });
  }
  const [wa, ha] = kes(0);
  Y.kutu('ahsap', [0, ha / 2 - 0.08, -L / 2], [wa * 2, ha + 0.16, 0.05], { renk });
  for (const z of [-1.2, 0.2]) Y.kutu('ahsap', [0, 0.24, z], [1.2, 0.05, 0.28], { renk: 0x9a7a55, seviye: 'orta' });
  Y.cubuk('ahsap', [-0.3, 0.32, -1.7], [0.35, 0.36, 1.1], 0.025, { renk: 0xb08d62, seviye: 'orta' });
  Y.engel([0, 0.1, 0], [1.3, 0.6, L * 0.92]);
}

export function duvarKur(kit: YapiKiti, d: Duvar): void {
  const Y = kit.y, dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], l = Math.hypot(dx, dz), x = (d.a[0] + d.b[0]) / 2, z = (d.a[1] + d.b[1]) / 2;
  const y = Math.min(duzY(...d.a), duzY(...d.b));
  Y.cerceve.copy(new THREE.Matrix4().makeRotationY(Math.atan2(-dz, dx))).setPosition(x, y, z);
  if (d.tip === 'avlu' || d.tip === 'tas') {
    const tas = d.tip === 'tas', h = 2.5;
    Y.kutu(tas ? 'bazalt' : 'siva', [0, h / 2 - 0.4, 0], [l + 0.1, h + 0.8, tas ? 0.4 : 0.22], { renk: d.renk, seviye: 'hep' });
    Y.kutu(tas ? 'kumtasi' : 'beton', [0, h + 0.03, 0], [l + 0.12, 0.08, tas ? 0.5 : 0.3], { renk: tas ? 0xe8d7b4 : 0xd5cab8 });
    // Üstüne tırmanılıp haritanın dışına çıkılmasın.
    Y.engel([0, 14, 0], [l + 0.12, 30, 0.24]);
  } else if (d.tip === 'park') {
    // Eski oyundaki park duvarı: moloz taş, gri başlık, siyah demir korkuluk ve dikmeler
    duvarGovde(Y, l, 0, true);
  } else if (d.tip === 'demir') {
    // Alçak siyah demir çit
    for (const h of [0.14, 0.78]) Y.kutu('metal', [0, h, 0], [l, 0.03, 0.03], { renk: KOYU, seviye: 'orta' });
    const n = Math.max(1, Math.round(l / 0.15));
    for (let i = 0; i <= n; i++) Y.kutu('metal', [-l / 2 + (i * l) / n, 0.46, 0], [0.018, 0.86, 0.018], { renk: KOYU, seviye: i % 4 ? 'ince' : 'orta' });
    Y.engel([0, 0.5, 0], [l, 1, 0.12]);
  } else if (d.tip === 'tel') {
    // Yeşil direkli tel örgü
    for (const s of [-1, 1]) Y.kutu('metal', [(s * l) / 2, 0.85, 0], [0.06, 1.7, 0.06], { renk: YESIL, seviye: 'orta' });
    for (const h of [0.06, 0.85, 1.66]) Y.kutu('metal', [0, h, 0], [l, 0.03, 0.03], { renk: YESIL, seviye: h > 1 ? 'hep' : 'orta' });
    for (let i = 1, n = Math.round(l / 0.25); i < n; i++) Y.kutu('metal', [-l / 2 + (i * l) / n, 0.85, 0], [0.008, 1.6, 0.008], { renk: YESIL, seviye: 'ince' });
    Y.engel([0, 0.85, 0], [l, 1.7, 0.1]);
  } else if (d.tip === 'bazaltCit') {
    // Koyu bazalt moloz duvar, açık gri başlık ve üstünde siyah demir korkuluk
    Y.kutu('bazalt', [0, 0.22, 0], [l + 0.06, 0.9, 0.42], { seviye: 'hep' });
    Y.kutu('beton', [0, 0.72, 0], [l + 0.08, 0.1, 0.52], { renk: 0x9a968c, seviye: 'orta' });
    Y.kutu('bazalt', [-l / 2, 0.52, 0], [0.54, 1.18, 0.54], { seviye: 'hep' });
    Y.kutu('beton', [-l / 2, 1.16, 0], [0.64, 0.1, 0.64], { renk: 0x9a968c, seviye: 'orta' });
    for (const h of [0.95, 1.42]) Y.kutu('metal', [0, h, 0], [l, 0.035, 0.035], { renk: KOYU, seviye: h > 1 ? 'hep' : 'orta' });
    const n = Math.max(1, Math.round(l / 0.2));
    for (let i = 1; i < n; i++) Y.kutu('metal', [-l / 2 + (i * l) / n, 1.13, 0], [0.018, 0.74, 0.018], { renk: KOYU, seviye: i % 3 ? 'ince' : 'orta' });
    Y.engel([0, 0.75, 0], [l + 0.06, 1.5, 0.44]);
  } else {
    Y.kutu('bazalt', [0, 0.32, 0], [l + 0.02, 0.64, 0.42], { renk: 0xe6dccb, seviye: 'hep' });
    Y.engel([0, 0.32, 0], [l, 0.64, 0.42]);
  }
}
