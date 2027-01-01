import { afterEach, describe, expect, it, vi } from 'vitest';
import { dosyaYolu, indir } from '../src/cekirdek/dosya';

const cevap = (ok: boolean, tur = 'application/octet-stream') => ({ ok, status: ok ? 200 : 503, headers: new Headers({ 'content-type': tur }), arrayBuffer: async () => new ArrayBuffer(8) }) as Response;
afterEach(() => vi.unstubAllGlobals());

describe('dosya indirme', () => {
  it('içerik değişince adres de değişir; eski oyunun sakladığı dosya kullanılmaz', () => {
    const eski = dosyaYolu('modeller/araclar.bin', { 'modeller/araclar.bin': 'aaaa1111' }), yeni = dosyaYolu('modeller/araclar.bin', { 'modeller/araclar.bin': 'bbbb2222' });
    expect(eski).not.toBe(yeni);
    expect(dosyaYolu('modeller/araclar.bin')).toMatch(/modeller\/araclar\.bin\?v=[0-9a-f]{8}$/);
  });
  it('kaynak kodda özetsiz sabit dosya adresi kalmadı', () => {
    const kaynak = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
    const l = Object.keys(kaynak).filter((p) => !p.endsWith('/dosya.ts') && /BASE_URL|['"`]\.\/(modeller|dokular|dugmeler|konusma|gokyuzu)\//.test(kaynak[p]));
    expect(Object.keys(kaynak).length).toBeGreaterThan(50);
    expect(l).toEqual([]);
  });
  it('bağlantı koparsa yeniden dener', async () => {
    const f = vi.fn().mockRejectedValueOnce(new TypeError('koptu')).mockResolvedValueOnce(cevap(false)).mockResolvedValueOnce(cevap(true));
    vi.stubGlobal('fetch', f);
    expect((await indir('modeller/x.glb', 4, 1)).byteLength).toBe(8);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('dosya yerine sayfa gelirse ya da hiç gelmezse hata verir', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(cevap(true, 'text/html; charset=utf-8')));
    await expect(indir('modeller/x.glb', 2, 1)).rejects.toThrow('modeller/x.glb');
  });
});
