#!/usr/bin/env python3
"""Suara Pomodoro (public/agenda/suara/). Butuh numpy + ffmpeg.
  python3 kantong/tools/make_suara.py selesai                    bunyi pergantian sesi (sintesis sendiri)
  python3 kantong/tools/make_suara.py lagu <asal> <nama> [pudar] [hujan]
    samakan volume ke -20 LUFS, mp3 96k; pudar = haluskan awal/akhir supaya enak diulang; hujan = tambah suara hujan (sintesis)
Lagu terpasang, semuanya CC0 (cek lisensi di halamannya sebelum mengganti):
  lofi-tenang  "Chill lofi inspired" omfgdude, loop oleh qubodup   https://opengameart.org/content/chill-lofi-inspired-loop-edit
  lofi-beat    "Letting Go Of The Past" HoliznaCC0 (pudar)         https://opengameart.org/content/happy-lo-fi-lofi-collection
  lofi-hujan   "Love" HoliznaCC0 (pudar hujan)                     https://opengameart.org/content/relaxing-instrumentals-collection"""
import os, subprocess, sys
import numpy as np

SR = 44100; rng = np.random.default_rng(3)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'agenda', 'suara')

def saring(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); g = (f / lo) ** 2 / np.sqrt(1 + (f / lo) ** 4) / np.sqrt(1 + (f / hi) ** 2)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], len(x), axis=0)

def hujan(n):   # deru halus + tetesan; filter FFT melingkar, jadi menyambung saat diulang
    d = saring(rng.normal(size=(n, 2)), 350, 2200); d /= d.std()
    t = np.zeros((n, 2)); k = int(n / SR * 55); i = rng.integers(0, n, k); a = rng.exponential(1, k); p = rng.random(k)
    t[i, 0] += a * p; t[i, 1] += a * (1 - p); t = saring(t, 1500, 5000); t /= t.std()
    return (d * .75 + t * .45) * (1 + .18 * np.sin(2 * np.pi * 3 * np.arange(n) / n)[:, None])

def simpan(x, nama, lufs, br):
    masuk = ['ffmpeg', '-y', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']; raw = x.astype('<f4').tobytes()
    e = subprocess.run(masuk + ['-af', 'ebur128', '-f', 'null', '-'], input=raw, capture_output=True, check=True).stderr.decode()
    kini = float(e.split('Integrated loudness:')[1].split('I:')[1].split('LUFS')[0])
    subprocess.run(masuk + ['-loglevel', 'error', '-af', f'volume={lufs - kini}dB,alimiter=limit=0.8:level=0', '-c:a', 'libmp3lame', '-b:a', br, '-map_metadata', '-1', os.path.join(OUT, nama + '.mp3')], input=raw, check=True)

def lagu(asal, nama, opsi):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', asal, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(float); keras = x.std()
    if 'pudar' in opsi:
        a, b = int(.4 * SR), int(3 * SR); x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= np.linspace(1, 0, b)[:, None]
    simpan(x + hujan(len(x)) * keras * .28 if 'hujan' in opsi else x, nama, -20, '96k')

def selesai():
    t = np.arange(int(2.4 * SR)) / SR; y = np.zeros(len(t))
    for s, m in ((0, 76), (.22, 79), (.44, 84)):
        k = np.clip(t - s, 0, None); f = 440 * 2 ** ((m - 69) / 12)
        y += (np.sin(2 * np.pi * f * k) + .3 * np.sin(2 * np.pi * f * 2.76 * k) * np.exp(-k * 6)) * np.exp(-k * 2.6) * np.minimum(k / .005, 1)
    y *= .55 / np.max(np.abs(y)) * np.minimum((t[-1] - t) / .1, 1)
    simpan(np.stack([y, y], 1), 'selesai', -18, '64k')

if __name__ == '__main__':
    if sys.argv[1:2] == ['selesai']: selesai()
    elif sys.argv[1:2] == ['lagu'] and len(sys.argv) >= 4: lagu(sys.argv[2], sys.argv[3], sys.argv[4:])
    else: sys.exit(__doc__)
