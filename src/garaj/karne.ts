import { ARACLAR, FREN_ARTISI, MOTOR_ARTISI, type AracAdi } from '../arac/arac';

export const KARNE_ADLARI = ['hiz', 'ivme', 'fren', 'tutus', 'arazi'] as const;
export type Karne = Record<(typeof KARNE_ADLARI)[number], number>;

/** Havanın ve yolun direncine karşı motorun ulaşabildiği hız (km/sa). */
export function enYuksekHiz(tur: AracAdi, motor: number): number {
  const a = ARACLAR[tur], guc = a.motor.guc * (1 + MOTOR_ARTISI * motor);
  let v = 40;
  for (let i = 0; i < 12; i++) v -= (a.havaDirenci * v ** 3 + a.yuruyusDirenci * v - guc) / (3 * a.havaDirenci * v * v + a.yuruyusDirenci);
  return Math.min(v, a.motor.enHiz) * 3.6;
}

/** Garajdaki çubuklar: her özellik 0–1 arasında. Değerler aracın fizik verisinden çıkar, elle yazılmaz. */
export function karne(tur: AracAdi, motor: number, fren: number): Karne {
  const a = ARACLAR[tur], L = a.lastik, o = (x: number, az: number, cok: number) => Math.min(1, Math.max(0.04, (x - az) / (cok - az)));
  return {
    hiz: o(enYuksekHiz(tur, motor), 20, 225),
    ivme: o((a.motor.enCokKuvvet * (1 + MOTOR_ARTISI * motor)) / a.kutle, 1.5, 11),
    fren: o((a.fren * (1 + FREN_ARTISI * fren)) / a.kutle, 5, 16.5),
    tutus: o((L.arkaTutus + L.onTutus) / 2, 0.78, 1.24),
    arazi: o(L.arazi, -0.6, 1),
  };
}
