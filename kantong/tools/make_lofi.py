#!/usr/bin/env python3
"""Buat suara Pomodoro (karya sintesis sendiri, tanpa sampel & tanpa lisensi pihak lain):
  public/agenda/suara/lofi.mp3    musik lofi +-2,5 menit yang diputar berulang
  public/agenda/suara/selesai.mp3 bunyi pergantian sesi
Jalankan: python3 kantong/tools/make_lofi.py   (butuh numpy + ffmpeg). Ganti lagu = cukup timpa lofi.mp3."""
import os, subprocess
import numpy as np

SR = 32000; BPM = 74; BAR = 48
rng = np.random.default_rng(7)
beat = 60 / BPM; N = int(BAR * 4 * beat * SR)
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'agenda', 'suara')
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def taruh(buf, x, t, gain=1.0, pan=0.0):          # melingkar: ekor nada di akhir menyambung ke awal
    i = (int(t * SR) + np.arange(len(x))) % N
    buf[i, 0] += x * gain * np.cos((pan + 1) * np.pi / 4)
    buf[i, 1] += x * gain * np.sin((pan + 1) * np.pi / 4)

def saring(x, lo=None, hi=None):                  # filter halus lewat FFT
    f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(f)
    if hi: g /= np.sqrt(1 + (f / hi) ** 4)
    if lo: g *= (f / lo) ** 2 / np.sqrt(1 + (f / lo) ** 4)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * (g[:, None] if x.ndim > 1 else g), len(x), axis=0)

def piano(m, dur):                                # mirip electric piano: FM lembut
    t = np.arange(int((dur + 1.2) * SR)) / SR; f = hz(m)
    y = np.sin(2 * np.pi * f * t + 1.3 * np.exp(-t * 3.5) * np.sin(2 * np.pi * f * t) + .25 * np.exp(-t * 9) * np.sin(2 * np.pi * f * 7 * t))
    env = np.minimum(t / .012, 1) * np.exp(-t * 1.1) * np.where(t < dur, 1, np.exp(-(t - dur) * 5))
    return y * env * (1 + .12 * np.sin(2 * np.pi * 4.2 * t)) * np.minimum((t[-1] - t) / .02, 1)

def bas(m, dur):
    t = np.arange(int((dur + .15) * SR)) / SR; f = hz(m)
    return (np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)) * np.minimum(t / .02, 1) * np.minimum((t[-1] - t) / .12, 1) * np.exp(-t * .7)

t = np.arange(int(.32 * SR)) / SR
KICK = np.sin(2 * np.pi * (48 * t + 5 * (1 - np.exp(-t * 28)))) * np.exp(-t * 13) * np.minimum(t / .003, 1)
t = np.arange(int(.24 * SR)) / SR
SNARE = saring(rng.normal(size=len(t)), 500, 3800) * np.exp(-t * 21) + .35 * np.sin(2 * np.pi * 185 * t) * np.exp(-t * 28)
t = np.arange(int(.07 * SR)) / SR
HAT = saring(rng.normal(size=len(t)), 6000, None) * np.exp(-t * 75)

A = [(38, [53, 57, 60, 64]), (43, [53, 57, 59, 64]), (36, [52, 55, 59, 62]), (45, [52, 55, 60, 64])]   # Dm9 G13 Cmaj9 Am7
B = [(41, [52, 55, 57, 60]), (40, [50, 55, 59, 62]), (38, [53, 57, 60, 64]), (43, [53, 57, 60, 62])]   # Fmaj9 Em7 Dm9 G9sus
SKALA = [72, 74, 76, 79, 81, 84]
keys, dr, low = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2))
for b in range(BAR):
    t0 = b * 4 * beat; root, ch = (B if (b // 8) % 3 == 2 else A)[b % 4]
    drum = 4 <= b < BAR - 2
    for k, (mulai, dur) in enumerate([(0, 1.7), (2.5, 1.2)]):
        for i, m in enumerate(ch):
            taruh(keys, piano(m, dur * beat), t0 + mulai * beat + i * .013 + rng.uniform(0, .012), (.17 if k == 0 else .11) * rng.uniform(.85, 1.1), (i - 1.5) * .22)
    if b >= 2:
        taruh(low, bas(root, 1.4 * beat), t0, .42); taruh(low, bas(root + (7 if b % 2 else 0), .8 * beat), t0 + 2.5 * beat, .3)
    if b % 4 in (1, 3) and b >= 8 and rng.random() < .75:      # melodi jarang supaya tidak mengganggu fokus
        n = int(rng.integers(0, 5))
        for s in (0.5, 1.5, 2, 3)[: int(rng.integers(2, 5))]:
            n = int(np.clip(n + rng.integers(-1, 2), 0, 5)); taruh(keys, piano(SKALA[n], .6 * beat), t0 + s * beat + rng.uniform(0, .02), .075, .3)
    if drum:
        for s, g in [(0, .55), (2.5, .42)] + ([(1.75, .22)] if b % 4 == 3 else []): taruh(dr, KICK, t0 + s * beat, g)
        for s in (1, 3): taruh(dr, SNARE, t0 + s * beat + .014, .17)
        for e in range(8): taruh(dr, HAT, t0 + (e * .5 + (.09 if e % 2 else 0)) * beat, .05 * rng.uniform(.6, 1.1), .25)
keys = saring(keys, 90, 2600)
# goyangan pita: baca ulang dengan kecepatan sedikit naik-turun (periode bulat supaya tetap menyambung)
ph = np.arange(N); w = ph + 26 * np.sin(2 * np.pi * 75 * ph / N) + 5 * np.sin(2 * np.pi * 610 * ph / N)
keys = np.stack([np.interp(w, ph, keys[:, c], period=N) for c in (0, 1)], 1)
krek = np.zeros(N); i = rng.integers(0, N, int(N / SR * 7)); krek[i] = rng.normal(size=len(i)) * .5
desis = saring(rng.normal(size=N), 300, 3000) * .0035 + saring(krek, 900, 5000) * .16
mix = saring(keys + low * .75 + dr + desis[:, None], 32, 7500)
mix = np.tanh(mix * 1.25)
mix *= .5 / np.max(np.abs(mix))
r = int(1.2 * SR); mix[:r] *= np.linspace(0, 1, r)[:, None] ** .7; mix[-r:] *= np.linspace(1, 0, r)[:, None] ** .7   # jeda ulang tidak terdengar patah

t = np.arange(int(2.4 * SR)) / SR; bel = np.zeros(len(t))
for s, m in ((0, 76), (.22, 79), (.44, 84)):
    k = np.clip(t - s, 0, None); bel += (np.sin(2 * np.pi * hz(m) * k) + .3 * np.sin(2 * np.pi * hz(m) * 2.76 * k) * np.exp(-k * 6)) * np.exp(-k * 2.6) * np.minimum(k / .005, 1)
bel *= .55 / np.max(np.abs(bel)) * np.minimum((t[-1] - t) / .1, 1)

def simpan(x, nama, br):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(); ch = 1 if x.ndim == 1 else 2
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, '-map_metadata', '-1', os.path.join(OUT, nama)], input=pcm, check=True)
simpan(mix, 'lofi.mp3', '80k'); simpan(bel, 'selesai.mp3', '64k')
print('%.1f detik' % (N / SR), {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
