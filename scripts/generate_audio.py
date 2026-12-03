#!/usr/bin/env python3
"""
Generate physically modeled, multi-layered WAV audio cues and ambient loops
for HyperMart 3D v4.0 (complementing downloaded Wikimedia Commons recordings).
"""
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
import soundfile as sf

OUT = Path(__file__).resolve().parent.parent / "public" / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
SR = 22050


def save_wav(name: str, data: np.ndarray, peak: float = 0.7):
    data = np.asarray(data, dtype=np.float32)
    m = np.max(np.abs(data)) or 1.0
    data = (data / m) * peak
    sf.write(str(OUT / name), data, SR, subtype="PCM_16")
    print(f"Audio: {name} ({len(data)/SR:.2f}s)")


def bp(x, lo, hi, order=3):
    sos = butter(order, [lo, hi], btype="bandpass", fs=SR, output="sos")
    return sosfilt(sos, x)


def lp(x, cutoff, order=3):
    sos = butter(order, cutoff, btype="lowpass", fs=SR, output="sos")
    return sosfilt(sos, x)


rng = np.random.default_rng(42)

# 1. Nighttime rain + distant city ambience (4s seamless-ish loop)
n = SR * 4
noise = rng.standard_normal(n)
rain = bp(noise, 700, 4200, 2) * 0.35 + lp(noise, 180, 2) * 0.65
t = np.linspace(0, 4, n, endpoint=False)
fade = np.minimum(1.0, np.minimum(t * 4, (4 - t) * 4))
save_wav("night-ambience.wav", rain * fade, 0.35)

# 2. Passing traffic whoosh
t = np.linspace(0, 2.0, SR * 2, endpoint=False)
env = np.exp(-((t - 1.0) / 0.38) ** 2)
whoosh = bp(rng.standard_normal(len(t)), 180, 1400, 2) * env
doppler_f = 95 - 28 * np.tanh((t - 1.0) * 3.0)
engine = np.sin(2 * np.pi * np.cumsum(doppler_f) / SR) * env * 0.4
save_wav("traffic-pass.wav", whoosh + engine, 0.55)

# 3. Vehicle engine idle loop (2s)
t = np.linspace(0, 2.0, SR * 2, endpoint=False)
eng = (
    0.55 * np.sin(2 * np.pi * 42 * t)
    + 0.30 * np.sin(2 * np.pi * 84 * t)
    + 0.15 * np.sin(2 * np.pi * 126 * t)
    + 0.12 * lp(rng.standard_normal(len(t)), 220, 2)
)
save_wav("engine-idle.wav", eng, 0.35)

# 4. Footsteps (tile & wet asphalt)
t = np.linspace(0, 0.18, int(SR * 0.18), endpoint=False)
step_tile = (np.sin(2 * np.pi * 190 * np.exp(-t * 25) * t) * np.exp(-t * 32)
             + bp(rng.standard_normal(len(t)), 900, 3800, 2) * np.exp(-t * 45) * 0.6)
save_wav("footstep-tile.wav", step_tile, 0.45)

step_asph = (np.sin(2 * np.pi * 110 * np.exp(-t * 18) * t) * np.exp(-t * 24)
             + bp(rng.standard_normal(len(t)), 400, 1800, 2) * np.exp(-t * 30) * 0.5)
save_wav("footstep-asphalt.wav", step_asph, 0.45)

# 5. Trolley wheels rolling rattle
t = np.linspace(0, 1.5, int(SR * 1.5), endpoint=False)
rattle = bp(rng.standard_normal(len(t)), 280, 2200, 2) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * t))
rattle += 0.25 * np.sin(2 * np.pi * 92 * t)
save_wav("trolley-wheels.wav", rattle, 0.32)

# 6. Refrigerator hum (2s)
t = np.linspace(0, 2.0, SR * 2, endpoint=False)
fridge = (0.5 * np.sin(2 * np.pi * 60 * t) + 0.35 * np.sin(2 * np.pi * 120 * t)
          + 0.2 * bp(rng.standard_normal(len(t)), 150, 600, 2))
save_wav("fridge-hum.wav", fridge, 0.25)

# 7. Product wrapper crinkle
t = np.linspace(0, 0.25, int(SR * 0.25), endpoint=False)
crinkle = bp(rng.standard_normal(len(t)), 2200, 7500, 3) * (np.exp(-t * 16) + 0.4 * np.exp(-((t - 0.11) / 0.03) ** 2))
save_wav("wrapper-rustle.wav", crinkle, 0.45)

# 8. Barcode scanner dual-beep
t = np.linspace(0, 0.14, int(SR * 0.14), endpoint=False)
beep = np.sin(2 * np.pi * 2450 * t) * np.exp(-t * 14) * (t < 0.09) + 0.6 * np.sin(2 * np.pi * 3100 * t) * np.exp(-t * 18)
save_wav("barcode-scanner.wav", beep, 0.55)

# 9. Conveyor belt motor hum
t = np.linspace(0, 0.7, int(SR * 0.7), endpoint=False)
conv = (0.4 * np.sin(2 * np.pi * 135 * t) + 0.3 * bp(rng.standard_normal(len(t)), 180, 900, 2)) * np.sin(np.pi * t / 0.7)
save_wav("conveyor-belt.wav", conv, 0.32)

# 10. Receipt printer thermal burst
t = np.linspace(0, 0.35, int(SR * 0.35), endpoint=False)
burst = (bp(rng.standard_normal(len(t)), 1200, 4800, 2) * (0.5 + 0.5 * np.sin(2 * np.pi * 45 * t))
         * np.minimum(1.0, np.minimum(t * 25, (0.35 - t) * 20)))
save_wav("receipt-printer.wav", burst, 0.45)

# 11. Kraft paper shopping bag packing
t = np.linspace(0, 0.32, int(SR * 0.32), endpoint=False)
bag = bp(rng.standard_normal(len(t)), 900, 4200, 2) * np.exp(-((t - 0.12) / 0.08) ** 2)
save_wav("shopping-bag.wav", bag, 0.45)

# 12. Supermarket announcement chime (G4 - B4 - D5)
t = np.linspace(0, 1.4, int(SR * 1.4), endpoint=False)
chime = np.zeros_like(t)
for idx, freq in enumerate([392.0, 493.88, 587.33]):
    t0 = idx * 0.22
    mask = t >= t0
    dt = t[mask] - t0
    chime[mask] += (np.sin(2 * np.pi * freq * dt) + 0.3 * np.sin(2 * np.pi * freq * 2 * dt)) * np.exp(-dt * 3.8)
save_wav("announcement-chime.wav", chime, 0.5)

# 13. Warm instrumental store BGM loop (8s gentle electric-piano chords)
dur = 8.0
t = np.linspace(0, dur, int(SR * dur), endpoint=False)
bgm = np.zeros_like(t)
chords = [
    (0.0, [261.63, 329.63, 392.00, 493.88]),  # Cmaj7
    (2.0, [220.00, 261.63, 329.63, 392.00]),  # Am7
    (4.0, [174.61, 220.00, 261.63, 329.63]),  # Fmaj7
    (6.0, [196.00, 246.94, 293.66, 349.23]),  # G7
]
for start, freqs in chords:
    mask = (t >= start) & (t < start + 2.0)
    dt = t[mask] - start
    env = np.minimum(1.0, dt * 12) * np.exp(-dt * 1.1)
    for f in freqs:
        bgm[mask] += (np.sin(2 * np.pi * f * dt) + 0.25 * np.sin(2 * np.pi * f * 2 * dt)) * env
save_wav("store-bgm.wav", lp(bgm, 1800, 2), 0.22)
