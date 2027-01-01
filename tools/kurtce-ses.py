# kurtce-ses.mjs çağırır: iş listesindeki sözleri seslendirip wav yazar.
import json, sys, wave
import numpy as np
from piper import PiperVoice, SynthesisConfig

model, isler, cikti = sys.argv[1:4]
ses = PiperVoice.load(model + '/model.onnx', config_path=model + '/model.onnx.json')
HZ = ses.config.sample_rate


def suz(x):
    """Uğultuyu ve tiz cızırtıyı hafifçe alır (modelin sayfasında önerilen temizlik)."""
    F, f = np.fft.rfft(x, len(x) + HZ // 4), np.fft.rfftfreq(len(x) + HZ // 4, 1 / HZ)
    k = 1 / np.sqrt(1 + (65 / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / 9500) ** 8)
    k *= 10 ** (-4 / 20 * np.exp(-((f - 6500) / 2600) ** 2))
    return np.fft.irfft(F * k)[:len(x)]


def perdele(x, p):
    """Yeniden örnekler: p > 1 sesi inceltir ve o kadar kısaltır."""
    n = int(round(len(x) / p)); F = np.fft.rfft(x); m = n // 2 + 1
    G = np.zeros(m, complex); k = min(m, len(F)); G[:k] = F[:k]
    return np.fft.irfft(G, n) * (n / len(x))


def soyle(i):
    x = np.concatenate([np.pad(c.audio_float_array, (0, int(0.16 * HZ))) for c in ses.synthesize(i['metin'], SynthesisConfig(speaker_id=i['no'], length_scale=1.02 * i['sure'] * i['perde']))]).astype(float)
    x = suz(perdele(x, i['perde']) if i['perde'] != 1 else x)
    # Baştaki ve sondaki sessizliği kırpar.
    n = HZ // 100; g = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')); acik = np.flatnonzero(g > 0.02 * g.max())
    return x[max(0, acik[0] - HZ // 25):acik[-1] + HZ // 8], g


for i in json.load(open(isler, encoding='utf-8')):
    harf = len(i['metin']); nt = ''
    for deneme in range(4):
        x, g = soyle(i); hiz = harf / (len(x) / HZ)
        # Yutulan ya da uzayan söz, harf hızından anlaşılır; öyleyse yeniden söyletilir.
        if 8.5 < hiz * i['sure'] < 20: break
        nt += f'yeniden ({hiz:.1f} harf/sn) '
    konusan = g[g > 0.1 * g.max()]
    x *= 0.13 / np.sqrt((konusan ** 2).mean())
    tepe = np.abs(x).max()
    if tepe > 0.7: x = np.where(np.abs(x) > 0.7, np.sign(x) * (0.7 + 0.25 * np.tanh((np.abs(x) - 0.7) / 0.25)), x)
    r = min(len(x) // 4, HZ // 50); x[:r] *= np.linspace(0, 1, r); x[-r:] *= np.linspace(1, 0, r)
    with wave.open(f"{cikti}/{i['ad']}.wav", 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(HZ); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    print(json.dumps({'ad': i['ad'], 'sn': round(len(x) / HZ, 2), 'hiz': round(hiz, 1), 'tepe': round(float(tepe), 2), 'not': nt}), flush=True)
