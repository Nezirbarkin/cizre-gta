import { PARLAK } from '../cevre/lambaTurleri';
import * as THREE from 'three';
import dukkanlar from '../veri/dukkanlar.json';
import { tezgahKur } from './tezgah';
import type { Yigin } from './yigin';
import type { YapiKiti } from './yapiKiti';
import { kaldirma } from './yukseklik';
import type { DukkanAdi, Lot } from './yerlesim';
import { apartman, atolye, depo, hurda, modifiye } from './yeniLotlar';

export interface Etkilesim { konum: [number, number, number]; yaricap: number; tur: 'cay' | 'su' }

export const KH = 3.05, ZEMIN = 3.2;
const NIS = 0.86;

/** İçine girilen binalarda zeminin de düz olması gereken derinlik. */
const IC_DERINLIK: Partial<Record<Lot['tur'], number>> = { atolye: 4.6, depo: 7 };
/**
 * Bina yokuşta da dik durur: döşemesi önündeki kaldırımın en yüksek yerindedir, alçak yanda taş temeli görünür.
 * Avlular ve içine girilip de kapısı yüksekte kalacak yapılar araziye oturur.
 */
function temelKur(Y: Yigin, l: Lot): Yigin['kaldir'] {
  if (l.tur === 'avlu' || l.tur === 'cayBahcesi' || l.tur === 'modifiye' || l.tur === 'hurda') return 'kose';
  const ic = IC_DERINLIK[l.tur] ?? 0.9, L = (x: number, z: number): number => { const p = Y.dunyaNoktasi(x, 0, z); return kaldirma(p.x, p.z); };
  let ust = -Infinity, on = Infinity, alt = Infinity;
  for (let i = 0; i <= 6; i++) { const x = (i / 6 - 0.5) * l.en, a = L(x, -0.3); ust = Math.max(ust, a, L(x, ic / 2), L(x, ic)); on = Math.min(on, a); alt = Math.min(alt, a, L(x, l.der / 2), L(x, l.der)); }
  if (IC_DERINLIK[l.tur] && ust - on > 0.35) return 'kose';
  Y.kaldir = ust;
  const h = ust - alt + 0.15;
  if (ust - alt > 0.03) Y.kutu('bazalt', [0, -h / 2, l.der / 2 - 0.02], [l.en + 0.03, h, l.der + 0.04], { renk: 0xd8d0c2, engel: true, seviye: 'hep', atla: [2, 3] });
  return { bina: ust };
}

/** Arsayı kendi yerel ekseninde kurar: x cephe boyunca, z yoldan içeri. */
export function lotKur(kit: YapiKiti, l: Lot, r: () => number, etk: Etkilesim[]): void {
  const Y = kit.y;
  Y.cerceve.makeBasis(new THREE.Vector3(l.nz, 0, -l.nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(l.nx, 0, l.nz)).setPosition(l.ox, 0, l.oz);
  Y.kaldir = temelKur(Y, l);
  if (l.tur === 'avlu') avlu(kit, l, r);
  else if (l.tur === 'tas') tasEv(kit, l, r);
  else if (l.tur === 'cayBahcesi') cayBahcesi(kit, l, etk);
  else if (l.tur === 'apartman') apartman(kit, l, r, etk);
  else if (l.tur === 'atolye') atolye(kit, l, r);
  else if (l.tur === 'depo') depo(kit, l, r);
  else if (l.tur === 'hurda') hurda(kit, l, r);
  else if (l.tur === 'modifiye') modifiye(kit, l);
  else bina(kit, l, r, etk);
  if (l.kirda) return;
  // Damdan evlerin arkasındaki boşluğa düşülmesin.
  Y.engel([0, 15, l.der + 0.1], [l.en + 0.6, 30, 0.2]);
  for (const [s, z0, z1] of l.bosluk) Y.engel([s * (l.en / 2 + 0.02), 15, (z0 + z1) / 2], [0.2, 30, z1 - z0 + 0.2]);
}

/** Apartman, ev ve dükkânlı bina: 1-5 kat, düz dam. */
function bina(kit: YapiKiti, l: Lot, r: () => number, etk: Etkilesim[]): void {
  const Y = kit.y, W = l.en, D = l.der, kat = l.kat, dukkan = l.dukkanlar.length > 0, H0 = dukkan ? ZEMIN : 0, H = ZEMIN + (kat - 1) * KH + 0.2;
  const koyu = new THREE.Color(l.renk).multiplyScalar(0.66).getHex(), dolu = kat > 3 ? r() > 0.25 : r() > 0.75;
  if (dukkan) {
    Y.kutu('siva', [0, ZEMIN / 2, (D + NIS) / 2], [W, ZEMIN, D - NIS], { renk: l.renk });
    Y.engel([0, H / 2, D / 2], [W, H, D]);
  }
  Y.kutu('siva', [0, (H + H0) / 2, D / 2], [W, H - H0, D], { renk: l.renk, engel: !dukkan });
  Y.cephe = true;
  for (let k = 1; k <= kat; k++) Y.kutu('siva', [0, ZEMIN + (k - 1) * KH + 0.12, -0.05], [W + 0.06, 0.24, 0.12], { renk: koyu, seviye: 'hep' });
  if (dukkan) dukkanlariKur(kit, l, r, etk, koyu); else girisKati(kit, W, koyu);
  for (let k = 1; k < kat; k++) {
    const y0 = ZEMIN + (k - 1) * KH + 0.2, n = Math.max(1, Math.floor((W - 0.8) / 2.3)), bosluk = W / n, bal = (l.tohum + (dolu ? 0 : k)) % n;
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + bosluk * (i + 0.5);
      if (i === bal || (n > 3 && i === (bal + 2) % n)) kit.balkon(x, y0 + 0.03, Math.min(2.4, bosluk - 0.1), 1.05, l.renk, dolu);
      else { kit.pencere(x, y0 + 1.42, 1.25, 1.35); if (k < 3 && r() > 0.62) klima(kit, x + 0.2, y0 + 0.12); }
    }
  }
  Y.cubuk('plastik', [-W / 2 + 0.1, 0, -0.09], [-W / 2 + 0.1, H, -0.09], 0.045, { renk: 0xd6d0c4, seviye: 'orta' });
  Y.cephe = false;
  if (!dukkan && r() > 0.4) kit.model('elektrik_kutusu', [-W / 2 + 0.75, 0, -0.18], Math.PI);
  yanCepheler(kit, l, H, kat, koyu, r);
  if (D > 4.8) kit.dam(-W / 2, W / 2, 0, D, H, l.renk, { taht: r() > 0.5 && W > 6 });
  else Y.kutu('beton', [0, H + 0.04, D / 2], [W + 0.1, 0.1, D + 0.1], { renk: 0xcfc6b6 });
}

/** Yakında ayrıntılı model, uzakta onun içinde kalan sade kutu görünür. */
export function klima(kit: YapiKiti, x: number, y: number): void {
  kit.model('klima', [x, y, -0.06], Math.PI);
  kit.y.kutu('plastik', [x + 0.49, y + 0.17, -0.06], [0.7, 0.44, 0.26], { renk: 0xcfcabd, seviye: 'orta' });
}

/** Yanında bina olmayan duvarlara dip boyası ve pencere koyar. */
export function yanCepheler(kit: YapiKiti, l: Lot, H: number, kat: number, koyu: number, r: () => number): void {
  const Y = kit.y, eski = Y.cerceve.clone();
  for (const [i, s] of [[0, -1], [1, 1]] as const) {
    if (!l.acik[i]) continue;
    Y.cerceve.copy(eski).multiply(Y.yerel([(s * l.en) / 2, 0, l.der / 2], [0, (-s * Math.PI) / 2, 0]));
    Y.cephe = true;
    Y.kutu('beton', [0, 0.32, -0.02], [l.der - 0.04, 0.64, 0.05], { renk: koyu });
    const n = Math.floor((l.der - 1) / 2.8);
    for (let k = 0; k < kat; k++) for (let j = 0; j < n; j++) if (r() > (k ? 0.25 : 0.6)) kit.pencere((j - (n - 1) / 2) * 2.7, (k ? ZEMIN + (k - 1) * KH + 0.2 : 0) + 1.6, 1.05, 1.2, { demir: k === 0 });
    Y.cubuk('plastik', [l.der / 2 - 0.4, 0, -0.07], [l.der / 2 - 0.4, H, -0.07], 0.045, { renk: 0xcfc9bd, seviye: 'orta' });
    Y.cephe = false;
  }
  Y.cerceve.copy(eski);
}

function girisKati(kit: YapiKiti, W: number, koyu: number): void {
  const Y = kit.y, kx = W > 5 ? W / 2 - 1.5 : 0;
  Y.kutu('beton', [0, 0.32, -0.03], [W, 0.64, 0.08], { renk: koyu });
  Y.kutu('ahsap', [kx, 1.15, -0.01], [1.7, 2.35, 0.1], { renk: 0x1a1613 });
  kit.kapiKanadi(kx - 0.82, -0.08, 0.81, 2.2, 0, 0x3b2f28, 1);
  kit.kapiKanadi(kx + 0.82, -0.08, 0.81, 2.2, 0, 0x3b2f28, -1);
  Y.kutu('beton', [kx, 2.62, -0.45], [2.2, 0.12, 0.9], { renk: 0xcabfab });
  kit.esik(kx, 2, 0.5, 0.14, 'beton', 0xb8ae9e);
  const n = Math.floor((W - 3.4) / 2.1);
  for (let i = 0; i < n; i++) kit.pencere(-W / 2 + 1.35 + i * 2.1, 1.75, 1.15, 1.25, { demir: true });
}

/** Zemin kattaki dükkânlar: içeri giren niş, mallar, tente ve tabela. */
export function dukkanlariKur(kit: YapiKiti, l: Lot, r: () => number, etk: Etkilesim[], koyu: number): void {
  const Y = kit.y, W = l.en, n = l.dukkanlar.length, hucre = W / n, ayak = 0.24;
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + i * hucre, uc = i === 0 ? ayak / 2 : i === n ? -ayak / 2 : 0;
    Y.kutu('siva', [x + uc, 1.32, NIS / 2], [ayak, 2.64, NIS], { renk: l.renk });
    Y.kutu('beton', [x + uc, 0.32, -0.015], [ayak + 0.02, 0.64, 0.04], { renk: koyu });
  }
  Y.kutu('siva', [0, (2.6 + ZEMIN) / 2, NIS / 2], [W, ZEMIN - 2.6, NIS], { renk: l.renk });
  Y.kutu('beton', [0, 0.02, NIS / 2 - 0.05], [W, 0.06, NIS + 0.1], { renk: 0xb8ae9e });
  l.dukkanlar.forEach((ad: DukkanAdi, i) => {
    const v = dukkanlar[ad], x = -W / 2 + (i + 0.5) * hucre, g = hucre - ayak * 1.3, tamir = v.tezgah === 'tamir';
    // Nişin arka duvarı içeriyi loş gösterir.
    Y.kutu('ahsap', [x, 1.3, NIS - 0.01], [g + 0.1, 2.6, 0.03], { renk: 0x6a5138, seviye: 'hep' });
    if (r() < 0.1 && l.dukkanlar.length > 1) kit.kepenk(x, g, 2.5, 0, [0x8b958f, 0x6f7f74, 0x476a78][i % 3]);
    else if (tamir) tamirhane(kit, x, g);
    else {
      tezgahKur(kit, v.tezgah, x, g, r);
      if (v.tezgah === 'masa') {
        for (let m = 0; m < (g > 3.4 ? 2 : 1); m++) {
          const mx = x + (g > 3.4 ? (m - 0.5) * 2 : 0);
          kit.cayMasasi(mx, -0.85); kit.kursu(mx - 0.68, -0.8); kit.kursu(mx + 0.66, -0.95);
          if (ad === 'cay') etk.push({ konum: Y.araziNoktasi(mx, 0, -0.85).toArray(), yaricap: 1.9, tur: 'cay' });
        }
      }
      Y.kutu('plastik', [x, 2.52, 0.3], [0.9, 0.05, 0.12], { renk: new THREE.Color(2.2, 2.0, 1.6), seviye: 'orta', parlak: PARLAK.dukkan });
      Y.isik([x, 2.5, -0.9], 'dukkan');
    }
    kit.tabela([x, 2.98, -0.17], Math.min(3.5, g), Math.min(3.5, g) / 5.6, ad, v.zemin);
    if (v.tente) kit.tente(x, 2.7, g + 0.1, 1.3, 0xefe4cd, new THREE.Color(v.tente).getHex());
  });
}

function tamirhane(kit: YapiKiti, x: number, g: number): void {
  const Y = kit.y, q = g / 2;
  kit.kepenk(x, g, 2.5, 0.86, 0x476a78, false);
  Y.kutu('plastik', [x, 2.52, 0.3], [0.9, 0.05, 0.12], { renk: new THREE.Color(2.2, 2.0, 1.6), seviye: 'orta', parlak: PARLAK.dukkan });
  Y.isik([x, 2.5, -0.9], 'dukkan');
  for (let i = 0; i < 4; i++) kit.model('lastik', [x + q - 0.6, i * 0.2, -0.5], i * 0.7);
  Y.engel([x + q - 0.6, 0.42, -0.5], [0.66, 0.84, 0.66]);
  Y.silindir('metal', [x - q + 0.5, 0.44, -0.45], 0.29, 0.88, { renk: 0x2f5d73, engel: true, kenar: 18 });
  Y.kutu('metal', [x, 0.42, -0.4], [0.75, 0.84, 0.45], { renk: 0xa5322a, engel: true });
  for (let i = 0; i < 4; i++) Y.kutu('metal', [x, 0.16 + i * 0.19, -0.635], [0.66, 0.15, 0.02], { renk: 0xc24a3d });
}

/** Yüksek duvarlı avlu, asma gölgeliği, dama çıkan merdiven ve tek katlı ev. */
function avlu(kit: YapiKiti, l: Lot, r: () => number): void {
  const Y = kit.y, W = l.en, h = 2.35, mal = l.mal ?? 'siva', renk = mal === 'briket' ? 0xffffff : l.renk, Z1 = 7.6, D = 12.6, H = 3.24;
  const g = 1.15, kx = -W / 2 + 3.1;
  const duvar = (a: number, b: number) => { Y.kutu(mal, [(a + b) / 2, h / 2, 0.1], [b - a, h, 0.2], { renk, engel: true }); Y.kutu('beton', [(a + b) / 2, h + 0.03, 0.1], [b - a, 0.08, 0.3], { renk: 0xd5cab8 }); };
  duvar(-W / 2, kx - g); duvar(kx + g, W / 2);
  for (const s of [-1, 1]) Y.kutu(mal, [kx + s * (g + 0.12), 1.35, 0.08], [0.32, 2.7, 0.36], { renk, engel: true });
  Y.kutu('beton', [kx, 2.72, 0.08], [2 * g + 0.75, 0.16, 0.44], { renk: 0xd5cab8, engel: true });
  const kapi = [0x2f6a5a, 0x7a2f28, 0x2d5674, 0x6b6257][Math.floor(r() * 4)];
  kit.kapiKanadi(kx - g + 0.02, 0.1, g, 2.45, -1.45, kapi, 1);
  kit.kapiKanadi(kx + g - 0.02, 0.1, g, 2.45, 0.35, kapi, -1);
  Y.kutu('beton', [0, -0.03, Z1 / 2], [W, 0.1, Z1], { renk: 0xc7bca9 });
  for (const s of [-1, 1]) Y.kutu(mal, [s * (W / 2 - 0.1), h / 2, Z1 / 2 + 0.1], [0.2, h, Z1 - 0.2], { renk, engel: true });

  Y.kutu('siva', [0, H / 2, (Z1 + D) / 2], [W, H, D - Z1], { renk: l.renk, engel: true });
  const eski = Y.cerceve.clone();
  Y.cerceve.multiply(Y.yerel([0, 0, Z1]));
  Y.kutu('beton', [0, 0.25, -0.03], [W, 0.5, 0.08], { renk: 0x9c8c76 });
  kit.pencere(-W / 2 + 1.7, 1.7, 1.2, 1.25, { demir: true });
  kit.pencere(W / 2 - 3, 1.7, 1.2, 1.25, { demir: true });
  Y.kutu('ahsap', [0.1, 1.08, -0.03], [1.15, 2.16, 0.08], { renk: 0x6b4427 });
  Y.kutu('ahsap', [0.1, 1.55, -0.08], [0.8, 0.8, 0.03], { renk: 0x7d5231 });
  Y.kutu('ahsap', [0.1, 0.55, -0.08], [0.8, 0.7, 0.03], { renk: 0x7d5231 });
  Y.kutu('beton', [0.1, 0.07, -0.35], [1.7, 0.14, 0.6], { renk: 0xb8ae9e, engel: true });
  Y.cerceve.copy(eski);

  // Dama çıkan beton merdiven (sağ yan duvar boyunca)
  const n = 18, bas = Z1 - 5.2, b = 5.2 / n, mx = W / 2 - 0.75;
  for (let i = 0; i < n; i++) Y.kutu('beton', [mx, ((i + 1) * H) / n / 2, bas + (i + 0.5) * b], [1.1, ((i + 1) * H) / n, b], { renk: i % 2 ? 0xbdb2a0 : 0xc4b9a7 });
  const aci = Math.atan2(H, 5.2), uz = Math.hypot(H, 5.2);
  Y.engel([mx, H / 2 - Math.cos(aci) * 0.15 + 0.03, bas + 2.6 + Math.sin(aci) * 0.15], [1.1, 0.3, uz], [-aci, 0, 0]);
  // Merdivenin altı dolu; kutu eğimin üstüne taşmamalı, yoksa çıkarken takılınır.
  Y.engel([mx, 0.95, Z1 - 0.9], [1.1, 1.9, 1.7]);
  for (let i = 0; i <= 5; i++) { const zz = bas + 0.2 + i * 0.98, yy = ((zz - bas) / 5.2) * H; Y.cubuk('metal', [mx - 0.5, yy, zz], [mx - 0.5, yy + 0.9, zz], 0.016, { renk: 0x4c4740 }); }
  Y.cubuk('metal', [mx - 0.5, 0.95, bas + 0.1], [mx - 0.5, H + 0.9, Z1], 0.022, { renk: 0x4c4740 });
  kit.dam(-W / 2, W / 2, Z1, D, H, l.renk, { bosluk: [mx - 0.55, W / 2], korkuluk: 0.65, taht: true });

  kit.asma(-W / 2 + 0.7, W / 2 - 3.2, 3.4, 7.2, 2.65);
  if (r() > 0.5) { kit.taht(-W / 2 + 2.2, 0, 5.4); kit.model('sandalye', [0.8, 0.02, 4.6], 2.3); }
  else { kit.cayMasasi(-W / 2 + 2.4, 5.2); kit.kursu(-W / 2 + 1.6, 5.1); kit.kursu(-W / 2 + 3.2, 5.5); kit.kursu(-W / 2 + 2.3, 4.4); }
  if (r() > 0.35) kit.tandir(W / 2 - 3.1, 1.4);
  for (let i = 0; i < 4; i++) kit.saksi(-W / 2 + 0.55, 1 + i * 0.6, 0.3 + r() * 0.14);
  // Sokağa sarkan asma
  for (let i = 0; i < 16; i++) kit.yaprakKumesi(W / 2 - 3.4 + r() * 2.4, h + 0.15 - r() * 0.75, -0.06 - r() * 0.12, 0.45 + r() * 0.25, false);
}

/** Bazalt duvarlı, açık renk kemerli eski taş ev. */
function tasEv(kit: YapiKiti, l: Lot, r: () => number): void {
  const Y = kit.y, W = l.en, D = 9, H = 5.3, acik = 0xe8d7b4;
  Y.kutu('bazalt', [0, H / 2, D / 2], [W, H, D], { engel: true });
  for (const h of [0.95, 3.1]) Y.kutu('kumtasi', [0, h, -0.02], [W + 0.02, 0.2, 0.07], { renk: acik });
  Y.kutu('kumtasi', [0, H - 0.1, -0.08], [W + 0.1, 0.24, 0.22], { renk: acik });
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) Y.kutu('kumtasi', [s * (W / 2 - 0.16 - (i % 2) * 0.07), 0.22 + i * 0.44, -0.015], [0.34 + (i % 2) * 0.14, 0.42, 0.06], { renk: acik });
  const kx = (r() - 0.5) * 1.2;
  kit.kemer(kx, 0, 1.7, 1.75, { mal: 'ahsap', renk: 0x4a2f1c });
  for (let i = -3; i <= 3; i++) Y.kutu('ahsap', [kx + i * 0.24, 1.15, -0.035], [0.018, 2.3, 0.02], { renk: 0x26180e });
  for (const h of [0.5, 1.2, 1.9]) for (let i = -3; i < 3; i++) Y.kutu('metal', [kx + (i + 0.5) * 0.24, h, -0.045], [0.05, 0.05, 0.03], { renk: 0x8b7a55, donus: [0, 0, Math.PI / 4] });
  kit.esik(kx, 2.4, 0.5, 0.16, 'kumtasi', acik);
  for (const x of [-W / 2 + 1.6, W / 2 - 1.6]) { kit.kemer(x, 1.25, 0.85, 0.75, { mal: 'cam', renk: 0x14191c }); demirKafes(Y, x, 1.25, 0.85, 1.3); }
  for (const x of [-W / 3, 0, W / 3]) { kit.kemer(x, 3.45, 0.8, 0.7, { mal: 'cam', renk: 0x1b2226 }); demirKafes(Y, x, 3.45, 0.8, 1.2); }
  kit.dam(-W / 2, W / 2, 0, D, H, 0xffffff, { mal: 'bazalt', korkuluk: 0.6, taht: true });
}

function demirKafes(Y: Yigin, x: number, y: number, en: number, boy: number): void {
  for (let i = 0; i < 5; i++) Y.kutu('metal', [x + (i / 4 - 0.5) * en * 0.9, y + boy * 0.42, -0.04], [0.02, boy * 0.84, 0.02], { renk: 0x1d1a17 });
  for (const h of [0.2, 0.55]) Y.kutu('metal', [x, y + boy * h, -0.04], [en, 0.025, 0.025], { renk: 0x1d1a17 });
}

function cayBahcesi(kit: YapiKiti, l: Lot, etk: Etkilesim[]): void {
  const Y = kit.y, W = l.en, D = 11.5;
  Y.kutu('parke', [0, -0.052, D / 2], [W, 0.1, D]);
  Y.kutu('bazalt', [0, 1.25, D], [W, 2.5, 0.35], { engel: true });
  Y.kutu('kumtasi', [0, 2.54, D], [W, 0.1, 0.45], { renk: 0xe8d7b4 });
  for (const s of [-1, 1]) { Y.kutu('bazalt', [s * (W / 2 - 0.15), 1.25, D / 2 + 0.1], [0.3, 2.5, D - 0.2], { engel: true }); Y.kutu('kumtasi', [s * (W / 2 - 0.15), 2.54, D / 2], [0.4, 0.1, D], { renk: 0xe8d7b4 }); }
  // Alçak taş set: üstüne tırmanılabilir
  Y.kutu('bazalt', [-W / 4 - 0.4, 0.32, 0.25], [W / 2 - 1.4, 0.64, 0.4], { engel: true });
  Y.kutu('kumtasi', [-W / 4 - 0.4, 0.67, 0.25], [W / 2 - 1.3, 0.07, 0.48], { renk: 0xe8d7b4 });
  // Dut ağacı ve çevresindeki sekizgen taş sedir
  Y.silindir('bazalt', [1.6, 0.22, 5.6], 1.35, 0.44, { kenar: 8 });
  Y.silindir('kumtasi', [1.6, 0.47, 5.6], 1.42, 0.08, { kenar: 8, renk: 0xe8d7b4 });
  Y.engel([1.6, 0.255, 5.6], [2.4, 0.51, 2.4]);
  Y.engel([1.6, 0.255, 5.6], [2.4, 0.51, 2.4], [0, Math.PI / 4, 0]);
  kit.agac(1.6, 5.6, 6.2);
  const masalar: [number, number][] = [[-4.6, 3], [-2.2, 4.8], [-5, 6.6], [4.9, 3.2], [5.2, 6.8], [-1.6, 8.8]];
  for (const [x, z] of masalar) {
    kit.cayMasasi(x, z);
    kit.kursu(x - 0.72, z + 0.1); kit.kursu(x + 0.7, z - 0.15); kit.kursu(x + 0.05, z + 0.75);
    etk.push({ konum: Y.araziNoktasi(x, 0, z).toArray(), yaricap: 1.7, tur: 'cay' });
  }
  kit.model('sandalye', [4, 0, 9.4], 0.5); kit.model('sandalye', [5.1, 0, 9.7], -0.4); kit.model('sandalye', [-6.2, 0, 9.6], 1.2);
  kit.model('cop_kovasi', [W / 2 - 0.9, 0, 0.7], 0.4);
  for (let i = 0; i < 6; i++) kit.saksi(-W / 2 + 0.7 + i * 0.75, D - 0.6, 0.42);
}

