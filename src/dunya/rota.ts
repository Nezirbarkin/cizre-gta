import { Hat, uzak2, type N2 } from './geo2';
import { KOPRU, PATIKALAR, YOLLAR } from './harita';
import { ISKELE } from './yerlesim';

interface Dugum { p: N2; /** Araçla bu düğümden geçmenin zorluğu; yaya için hep 1 */ zor: number; kom: [number, number][] }
export interface Rota { noktalar: N2[]; boy: number }

let ag: Dugum[] | undefined;
/** Komşu aranan karelerin boyu; en geniş yol payından büyüktür. */
const GOZ = 20;

/** Yolları, park patikalarını, iskeleyi ve köprüyü birbirine bağlı noktalara çevirir. */
function agKur(): Dugum[] {
  const l: Dugum[] = [], hatlar: { hat: Hat; zor: number; pay: number; kapali: boolean }[] = [
    ...YOLLAR.map((y) => ({ hat: y.hat, zor: y.arac ? 1 : 60, pay: y.yari + y.kaldirim + 4, kapali: uzak2(y.hat.n[0], y.hat.n[y.hat.n.length - 1]) < 1 })),
    ...PATIKALAR.map((p) => ({ hat: p.hat, zor: 4, pay: 9, kapali: false })),
    { hat: KOPRU.hat, zor: 60, pay: 9, kapali: false },
    { hat: new Hat([[ISKELE.x, ISKELE.z], [ISKELE.x + Math.sin(ISKELE.yon) * ISKELE.boy, ISKELE.z + Math.cos(ISKELE.yon) * ISKELE.boy]]), zor: 60, pay: 14, kapali: false },
  ];
  const bagla = (a: number, b: number) => { const d = uzak2(l[a].p, l[b].p); l[a].kom.push([b, d]); l[b].kom.push([a, d]); };
  const araliklar = hatlar.map(({ hat, zor, kapali }) => {
    const bas = l.length, n = Math.max(1, Math.ceil(hat.boy / 6));
    for (let i = 0; i <= n - (kapali ? 1 : 0); i++) { const p = hat.nokta((i * hat.boy) / n); l.push({ p: [p.x, p.z], zor, kom: [] }); if (i) bagla(l.length - 2, l.length - 1); }
    if (kapali) bagla(l.length - 1, bas);
    return [bas, l.length] as const;
  });
  // Her düğümün çevresinde, öbür yolların en yakın düğümleri
  const hatNo = new Int32Array(l.length), goz = new Map<number, number[]>(), no = (x: number, z: number) => Math.floor(x / GOZ) * 4096 + Math.floor(z / GOZ);
  araliklar.forEach(([a, b], i) => hatNo.fill(i, a, b));
  l.forEach((g, i) => { const n = no(...g.p), v = goz.get(n); if (v) v.push(i); else goz.set(n, [i]); });
  const yakinlar = (a: number): Map<number, [number, number]> => {
    const en = new Map<number, [number, number]>(), [x, z] = l[a].p;
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const b of goz.get(no(x + gx * GOZ, z + gz * GOZ)) ?? []) { const j = hatNo[b], d = uzak2(l[a].p, l[b].p); if (j !== hatNo[a] && d < (en.get(j)?.[1] ?? GOZ)) en.set(j, [b, d]); }
    return en;
  };
  // Uçlar öbür yola bağlanır; ortadan kesişen yollar birbirine en yakın noktalarından bağlanır.
  hatlar.forEach((h, i) => {
    const [a0, a1] = araliklar[i];
    for (let a = a0; a < a1; a++) {
      const uc = !h.kapali && (a === a0 || a === a1 - 1);
      for (const [j, [b, d]] of yakinlar(a)) {
        const o = hatlar[j];
        if (uc ? d < Math.max(h.pay, o.pay) : i < j && d < (h.zor === 1 && o.zor === 1 ? 4.6 : 3.6)) bagla(a, b);
      }
    }
  });
  return l;
}

/** Noktanın doğru parçası üzerindeki yeri (0..1 dışına taşabilir). */
const izdusum = (p: N2, a: N2, b: N2): number => { const dx = b[0] - a[0], dz = b[1] - a[1]; return ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1); };

/** İki yer arasında yolları izleyen en kısa yol. Araçla giderken çarşı ve patikalardan kaçınır. */
export function rotaBul(bas: N2, son: N2, aracla: boolean): Rota {
  ag ??= agKur();
  const n = ag.length, yakin = (p: N2, zorla: number) => { let en = 0, d = Infinity; ag!.forEach((g, i) => { const u = uzak2(p, g.p) + (g.zor > 1 ? zorla : 0); if (u < d) { d = u; en = i; } }); return en; };
  const a = yakin(bas, aracla ? 6 : 0), b = yakin(son, 0), uz = new Float64Array(n).fill(Infinity), once = new Int32Array(n).fill(-1), bitti = new Uint8Array(n);
  uz[a] = 0;
  // İkili yığın: her adımda en yakın düğüm başta durur.
  const y: [number, number][] = [[0, a]];
  const koy = (d: number, i: number) => { let c = y.push([d, i]) - 1; while (c > 0) { const u = (c - 1) >> 1; if (y[u][0] <= y[c][0]) break; [y[u], y[c]] = [y[c], y[u]]; c = u; } };
  const al = (): number => {
    const ilk = y[0][1], son = y.pop()!;
    if (y.length) { y[0] = son; for (let c = 0; ;) { let m = c * 2 + 1; if (m >= y.length) break; if (m + 1 < y.length && y[m + 1][0] < y[m][0]) m++; if (y[c][0] <= y[m][0]) break; [y[m], y[c]] = [y[c], y[m]]; c = m; } }
    return ilk;
  };
  while (y.length) {
    const i = al();
    if (bitti[i]) continue;
    if (i === b) break;
    bitti[i] = 1;
    for (const [k, d] of ag[i].kom) { const t = uz[i] + d * (aracla ? Math.max(ag[i].zor, ag[k].zor) : 1); if (t < uz[k]) { uz[k] = t; once[k] = i; koy(t, k); } }
  }
  const yol: N2[] = [];
  for (let i = b; i >= 0; i = once[i]) yol.unshift(ag[i].p);
  // Yola çıkarken geriye, varırken ileriye taşan uçlar atılır.
  while (yol.length > 1 && izdusum(bas, yol[0], yol[1]) > 0) yol.shift();
  while (yol.length > 1 && izdusum(son, yol[yol.length - 1], yol[yol.length - 2]) > 0) yol.pop();
  const noktalar = [bas, ...yol, son];
  let boy = 0;
  for (let i = 1; i < noktalar.length; i++) boy += uzak2(noktalar[i - 1], noktalar[i]);
  return uzak2(bas, son) < 14 ? { noktalar: [bas, son], boy: uzak2(bas, son) } : { noktalar, boy };
}
