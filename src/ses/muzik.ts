import { tohumlu } from '../cekirdek/matematik';
import { duzeyle, gurultu, HZ, suz, tel } from './uret';

/**
 * Radyoda çalan parçalar. Ezgiler bu oyun için yazıldı; saz, def ve ney sesi hesapla üretilir. Hazır kayıt ya da bilinen bir türkü yoktur.
 * Yazım: "derece:süre". Derece 0 karar perdesidir, 7 sekizlisi; süre birim cinsindendir (yazılmazsa 1). "*" tezene ile sürer, "~" süslenir, "." susar, "|" ölçü çizgisidir.
 */
interface Parca { ad: string; makam: keyof typeof MAKAM; /** Bir birimin süresi (sn) ve ölçüdeki birim sayısı */ birim: number; olcu: number; def: string; ezgi: Record<string, string>; bicim: string; calgi: 'saz' | 'ney'; dem: string }

/** Perdelerin karara uzaklığı (sent). Uşşak ve Hüseyni'nin ikinci perdesi piyanoda olmayan ara sestir. */
const MAKAM = {
  ussak: [0, 145, 294, 498, 702, 792, 996],
  huseyni: [0, 155, 294, 498, 702, 860, 996],
  hicaz: [0, 113, 385, 498, 702, 820, 996],
  kurdi: [0, 90, 294, 498, 702, 792, 996],
} as const;
const KARAR = 220;

export const PARCALAR = {
  kemerAlti: {
    ad: 'parca.kemerAlti', makam: 'huseyni', birim: 0.131, olcu: 8, def: 'D-t-T-t-D-D-T-tt', calgi: 'saz', dem: '0---4-0-', bicim: '_ A A B B A C C A B C A',
    ezgi: {
      A: '4:2 4 5 4 3 2:2 | 3 4 5 4 3 2 1:2 | 2 3 4 3 2 1 0:2 | 1 2 1 0 -1:2 0:2',
      B: '7:2 7 8 7 6 5:2 | 6 7 6 5 4:2 4:2 | 5 6 5 4 3 4 5:2 | 4:4* 4:4*',
      C: '4 4 3 4 5:2 4:2 | 3 3 2 3 4:2 3:2 | 2 2 1 2 3:2 2:2 | 1 2 1 -1 0:4~',
    },
  },
  harmanYolu: {
    ad: 'parca.harmanYolu', makam: 'kurdi', birim: 0.187, olcu: 6, def: 'D-tT-tD-DT-t', calgi: 'saz', dem: '0--4--', bicim: '_ A A B B C C A A B C A',
    ezgi: {
      A: '0 1 2 4:2 3 | 2 3 2 1:3 | 2 1 0 -1:2 0 | 0:6*',
      B: '4 4 5 7:2 6 | 5 6 5 4:3~ | 4 5 4 3:2 2 | 4:6*',
      C: '7 8 7 6:2 5 | 6 5 4 5:3 | 4 3 2 3:2 1 | 2 1 -1 0:3~',
    },
  },
  tasAvlu: {
    ad: 'parca.tasAvlu', makam: 'ussak', birim: 0.272, olcu: 10, def: 'D--T-D-T-t', calgi: 'saz', dem: '0--4-0-4--', bicim: '_ A B A B A',
    ezgi: {
      A: '4:3~ 3:2 4:2 5:3 | 4:2 3 2:2 3:2 2:3~ | 1:3 2:2 3:2 2 1 0 | -1:3 1:2 0:5*',
      B: '7:3~ 6:2 7:2 8:3 | 7:2 6 5:2 6:2 4:3~ | 5:3 4:2 3:2 4 3 2 | 3:3 2:2 4:5*',
    },
  },
  suPenceresi: {
    ad: 'parca.suPenceresi', makam: 'hicaz', birim: 0.248, olcu: 9, def: 'D-T-D-T-t', calgi: 'saz', dem: '0-4-0-4--', bicim: '_ A B C A B C A',
    ezgi: {
      A: '0:2 1 2 3:2 4:3~ | 4:2 3:2 2:2 1 2 1 | 2:2 3:2 4 3 2:3 | 1:2 2:2 1:2 0:3*',
      B: '4:2 5:2 6:2 7:3~ | 7:2 6:2 5:2 6 5 4 | 5:2 4:2 3:2 4:3 | 3 2 1:2 2:2 1:3',
      C: '7:2 8:2 7:2 6:3~ | 6 7 6 5 4:2 5:3 | 4:2 3:2 2:2 3 2 1 | 2:2 1:2 -1:2 0:3*',
    },
  },
  geceYolu: {
    ad: 'parca.geceYolu', makam: 'kurdi', birim: 0.41, olcu: 8, def: 'D-------', calgi: 'ney', dem: '0-4-7-4-', bicim: '_ A B C A B',
    ezgi: {
      A: '0:4 1:2 2:2 | 4:6 3:2 | 2:3 3 2:2 1:2 | 0:7 .',
      B: '4:4 5:2 6:2 | 7:6 6:2 | 5:2 4:2 5 4 3:2 | 4:7 .',
      C: '7:4 8:2 9:2 | 8:3 7 6:4 | 5:2 6:2 4:4 | 2:2 1:2 0:3 .',
    },
  },
  kervan: {
    ad: 'parca.kervan', makam: 'hicaz', birim: 0.292, olcu: 8, def: 'D-DTD-T-', calgi: 'saz', dem: '0-4-0-4-', bicim: '_ A A B B A B A',
    ezgi: {
      A: '0:2 2 3 4:2 3 2 | 3:2 2 1 2:4~ | 2 3 4 5 4:2 3 2 | 1 2 1 -1 0:4*',
      B: '7:2 7 6 5:2 6 5 | 4:3~ 5 4:4 | 5 4 3 4 5:2 4 3 | 2 3 2 1 2:4*',
    },
  },
} satisfies Record<string, Parca>;
export type ParcaAdi = keyof typeof PARCALAR;
/** Radyo kanalları ve çaldıkları. */
export const KANALLAR = [
  { ad: 'radyo.kemer', parcalar: ['kemerAlti', 'harmanYolu'] },
  { ad: 'radyo.tasPlak', parcalar: ['tasAvlu', 'suPenceresi'] },
  { ad: 'radyo.geceYolu', parcalar: ['geceYolu', 'kervan'] },
] as const satisfies readonly { ad: string; parcalar: readonly ParcaAdi[] }[];

export interface Nota { derece: number | null; sure: number; surer: boolean; sus: boolean }
export const notaOku = (y: string): Nota[] => y.split(/\s+/).filter((k) => k && k !== '|').map((k) => {
  const m = /^(-?\d+|\.)(?::(\d+))?([*~]?)$/.exec(k);
  if (!m) throw new Error(`Nota okunamadı: ${k}`);
  return { derece: m[1] === '.' ? null : Number(m[1]), sure: Number(m[2] ?? 1), surer: m[3] === '*', sus: m[3] === '~' };
});
const perde = (m: Parca['makam'], d: number): number => { const o = Math.floor(d / 7); return KARAR * Math.pow(2, (MAKAM[m][d - o * 7] + 1200 * o) / 1200); };

/** Parçayı baştan sona çalıp ses olarak döndürür. */
export function calgila(ad: ParcaAdi): Float32Array {
  const P: Parca = PARCALAR[ad], r = tohumlu(ad.length * 31 + 5), B = P.birim, bolumler = P.bicim.split(' '), olculer = bolumler.map((b) => (b === '_' ? 2 : P.ezgi[b].split('|').length)), toplam = olculer.reduce((a, b) => a + b, 0);
  const s = new Float32Array(Math.ceil((toplam * P.olcu * B + 3.2) * HZ)), ek = (v: Float32Array, z: number, g: number) => { const b = Math.max(0, Math.round(z * HZ)); for (let i = 0; i < v.length && b + i < s.length; i++) s[b + i] += v[i] * g; };
  // Aynı perdeler tekrar tekrar çalındığından, her telin birkaç vuruşu önceden hazırlanır.
  const teller = new Map<string, Float32Array[]>();
  const telAl = (f: number, sn: number, p: number) => { const k = `${f.toFixed(1)}/${sn}/${p}`; let l = teller.get(k); if (!l) teller.set(k, (l = [0, 1, 2].map(() => { const a = tel(f * 1.0012, sn, r, p), b = tel(f * 0.9984, sn, r, p); for (let i = 0; i < a.length; i++) a[i] += b[i]; return a; }))); return l[Math.floor(r() * l.length)]; };
  const vur = (f: number, z: number, sn: number, g: number) => {
    const v = telAl(f, 1.4, 0.62), n = Math.min(v.length, Math.round((sn + 0.05) * HZ)), son = Math.round(0.05 * HZ), k = v.slice(0, n);
    for (let i = 0; i < son; i++) k[n - 1 - i] *= i / son;
    ek(k, z + (r() - 0.5) * 0.008, g * (0.9 + r() * 0.2));
  };
  const ney = (f: number, once: number | null, z: number, sn: number) => {
    const v = new Float32Array(Math.round((sn + 0.12) * HZ)), h = suz(gurultu(sn + 0.12, r), 'bant', f * 2, 3);
    let p = 0;
    for (let i = 0; i < v.length; i++) {
      const t = i / HZ, kay = once ? 1 + (once / f - 1) * Math.exp(-t * 22) : 1, titre = 1 + 0.006 * Math.sin(Math.PI * 2 * 5.1 * t) * Math.min(1, t * 1.6), a = Math.min(1, t / 0.09) * Math.min(1, (sn + 0.12 - t) / 0.12);
      p += (Math.PI * 2 * f * 2 * kay * titre) / HZ;
      v[i] = (Math.sin(p) + 0.42 * Math.sin(p * 2) + 0.2 * Math.sin(p * 3) + 0.07 * Math.sin(p * 4) + h[i] * 0.5) * a * (0.85 + 0.15 * Math.sin(Math.PI * 2 * 5.1 * t + 1));
    }
    ek(v, z, 0.24);
  };
  const dum = new Float32Array(Math.round(0.32 * HZ)), tek = suz(gurultu(0.12, r), 'bant', 1900, 1.1), zil = suz(gurultu(0.14, r), 'yuksek', 5200);
  { let p = 0; for (let i = 0; i < dum.length; i++) { const t = i / HZ; p += (Math.PI * 2 * (72 + 46 * Math.exp(-t * 26))) / HZ; dum[i] = Math.sin(p) * Math.exp(-t * 12) * Math.min(1, t * 700); } }
  for (let i = 0; i < tek.length; i++) { const t = i / HZ; tek[i] = tek[i] * 2.4 * Math.exp(-t * 46) + 0.35 * Math.sin(Math.PI * 2 * 410 * t) * Math.exp(-t * 34); }
  for (let i = 0; i < zil.length; i++) zil[i] *= Math.exp(-(i / HZ) * 32);
  let z = 0.15, once: number | null = null;
  bolumler.forEach((b, bi) => {
    const bas = z, olcu = olculer[bi], agir = P.calgi === 'ney';
    // Vuruş ve dem telleri
    // 'def' bir ya da iki ölçülük kalıptır; iki ölçülükse sırayla çalınır.
    const D = P.def.length === P.olcu * 2 ? [P.def.slice(0, P.olcu), P.def.slice(P.olcu)] : [P.def];
    for (let o = 0; o < olcu; o++) {
      [...D[o % D.length]].forEach((v, i) => { if (v === '-') return; const t = bas + (o * P.olcu + i) * B; ek(v === 'D' ? dum : tek, t + (r() - 0.5) * 0.006, (v === 'D' ? 0.62 : v === 'T' ? 0.36 : 0.16) * (agir ? 0.7 : 1)); if (v !== 'D' && !agir) ek(zil, t, v === 'T' ? 0.12 : 0.06); });
      [...P.dem].forEach((d, i) => { if (d !== '-') { vur(perde(P.makam, Number(d)) / 2, bas + (o * P.olcu + i) * B, agir ? 1.3 : 0.7, agir ? 0.2 : 0.13); } });
    }
    if (b !== '_') {
      let q = bas;
      const ust = bi > 5 && P.calgi === 'saz';
      for (const n of notaOku(P.ezgi[b])) {
        const sn = n.sure * B;
        if (n.derece !== null) {
          const f = perde(P.makam, n.derece);
          if (P.calgi === 'ney') ney(f, once, q, sn);
          else {
            if (n.sus) vur(perde(P.makam, n.derece + 1), q - 0.055, 0.07, 0.2);
            const adet = n.surer ? Math.max(1, Math.round(sn / Math.max(0.13, B * (B > 0.2 ? 0.5 : 1)))) : 1;
            for (let i = 0; i < adet; i++) { vur(f, q + (i * sn) / adet, sn / adet + (i === adet - 1 ? 0.25 : 0), 0.36 * (i ? 0.62 : 1)); if (ust) vur(f * 2, q + (i * sn) / adet, sn / adet, 0.1); }
            if (!n.surer && n.sure >= 2 && B < 0.2) vur(f, q + sn * 0.5, sn * 0.5, 0.15);
          }
          once = f;
        }
        q += sn;
      }
    }
    z += olcu * P.olcu * B;
  });
  // Son: karar telinde kalış
  for (const [d, g] of [[-7, 0.3], [0, 0.4], [4, 0.2], [7, 0.24]] as const) vur(perde(P.makam, d), z + d * 0.006 + 0.05, 1.35, g);
  yankila(s);
  return duzeyle(suz(s, 'yuksek', 45), 0.82);
}

/** Taş bir odanın kısa yankısı: dört tarak ve iki tüm geçiren süzgeç. */
function yankila(s: Float32Array): void {
  const y = new Float32Array(s.length);
  for (const [ms, g] of [[29.7, 0.74], [37.1, 0.72], [41.1, 0.7], [43.7, 0.68]]) { const n = Math.round((ms / 1000) * HZ), d = new Float32Array(n); let j = 0, a = 0; for (let i = 0; i < s.length; i++) { const x = d[j]; a += (x - a) * 0.55; d[j] = s[i] + a * g; y[i] += x * 0.25; j = (j + 1) % n; } }
  for (const ms of [5, 1.7]) { const n = Math.round((ms / 1000) * HZ), d = new Float32Array(n); let j = 0; for (let i = 0; i < y.length; i++) { const x = d[j], v = y[i] + x * 0.7; d[j] = v; y[i] = x - v * 0.7; j = (j + 1) % n; } }
  for (let i = 0; i < s.length; i++) s[i] += y[i] * 0.32;
}
