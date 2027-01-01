// Tarayıcıda aracı kendi kendine sürdüren sınama yardımcısı: verilen noktaları sırayla izler.
//   const S = await import('/testler/surucu.js'); await S.yolSur('cevreCadde', 0, 1008, 12)
const O = () => window.__oyun;

/** Oyuncuyu araca bindirir. */
export async function bindir(T, x, z, yon) {
  const o = O(), H = await import('/src/dunya/harita.ts');
  o.binis.sifirla();
  o.arac.isinla(new o.THREE.Vector3(x, H.zeminY(x, z) + 0.1, z), yon);
  const k = o.arac.nokta(1.9, 0, 0.2);
  T.git(k.x, H.zeminY(k.x, k.z) + 0.05, k.z, yon);
  await o.dunya.hazirla(o.oyuncu.konum, 90, () => {});
  T.ilerlet(0.5);
  T.bas('KeyF');
  for (let i = 0; i < 40 && o.binis.durum !== 'surus'; i++) T.ilerlet(0.25);
  return o.binis.durum;
}
/** Noktaları izler; { sure, enHiz, takildi, sapma } döner. hedefHiz m/s. */
export async function izle(T, noktalar, hedefHiz = 11, enCokSn = 60) {
  const o = O(), a = o.arac, komut = { gaz: 0, fren: 0, direksiyon: 0, elFreni: false };
  const eski = Object.getOwnPropertyDescriptor(o.girdi, 'surus');
  Object.defineProperty(o.girdi, 'surus', { configurable: true, get: () => ({ ...komut }) });
  let i = 0, t = 0, enHiz = 0, sapma = 0, durgun = 0, takildi = null;
  try {
    while (i < noktalar.length && t < enCokSn) {
      while (i < noktalar.length && Math.hypot(noktalar[i][0] - a.konum.x, noktalar[i][1] - a.konum.z) < 5 + a.ileriHiz * 0.45) i++;
      if (i >= noktalar.length) break;
      const [x, z] = noktalar[i], f = Math.atan2(x - a.konum.x, z - a.konum.z) - a.yon, s = Math.atan2(Math.sin(f), Math.cos(f));
      const hiz = hedefHiz * Math.max(0.35, 1 - Math.abs(s) * 1.3);
      komut.direksiyon = Math.max(-1, Math.min(1, -s * 2.2)) * (izle.ters ? -1 : 1);
      komut.gaz = a.ileriHiz < hiz ? 0.8 : 0;
      komut.fren = a.ileriHiz > hiz + 2 ? 0.5 : 0;
      T.ilerlet(0.1); t += 0.1;
      enHiz = Math.max(enHiz, a.ileriHiz);
      sapma = Math.max(sapma, Math.abs(s));
      durgun = a.ileriHiz < 0.5 ? durgun + 0.1 : 0;
      if (durgun > 4) { takildi = a.konum.toArray().map((v) => +v.toFixed(1)); break; }
      // Sınama gerçek zamandan hızlı aktığı için çevrenin yüklenmesi beklenir.
      if (Math.round(t * 10) % 5 === 0) await o.dunya.hazirla(a.konum, 70, () => {});
    }
  } finally { if (eski) Object.defineProperty(o.girdi, 'surus', eski); else delete o.girdi.surus; }
  return { bitti: i >= noktalar.length, sn: +t.toFixed(1), enHizKm: +(enHiz * 3.6).toFixed(0), sapma: +sapma.toFixed(2), takildi, konum: a.konum.toArray().map((v) => +v.toFixed(1)) };
}
/** Adı verilen yolun s0–s1 arasını sağ şeritten sürer. */
export async function yolSur(T, ad, s0, s1, hiz = 11, sag = 1.9, enCokSn = 60) {
  const h = (await import('/src/dunya/harita.ts')).yolBul(ad).hat, l = [], n = h.nokta(s0);
  const [x, z] = h.yan(s0, sag), bin = await bindir(T, x, z, Math.atan2(n.yx, n.yz));
  for (let s = s0 + 6; s <= s1; s += 4) l.push(h.yan(s % h.boy, sag));
  return { bin, ...(await izle(T, l, hiz, enCokSn)) };
}
