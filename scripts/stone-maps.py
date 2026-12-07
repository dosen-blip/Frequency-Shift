# Stone maps: from a licensed stone photograph (kept outside the repository), an evened-out colour map and a grey
# relief map (pale stands proud, dark is pits and scratches), lined up, plus previews to judge the relief by eye.
# usage: python3 -I scripts/stone-maps.py <source.jpg> <outdir> <name> <work-width> <out-width>[,<out-width>...]
#        [concrete|slate] [grain 0..1: how much of the fine tooth goes into the relief; the footer reads it from the
#        colour map instead, so its relief is made with 0]
# The footer's map: ... stone-concrete 3600 1200 concrete 0   (needs numpy and Pillow)
import sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None


def gblur(a, s):
    if s <= 0:
        return a
    pad = int(3 * s) + 2
    p = np.pad(a, pad, mode="reflect")
    H, W = p.shape
    fy = np.fft.fftfreq(H)[:, None]
    fx = np.fft.rfftfreq(W)[None, :]
    g = np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2))
    out = np.fft.irfft2(np.fft.rfft2(p) * g, s=p.shape)
    return out[pad:-pad, pad:-pad]


def band(a, s0, s1):
    return gblur(a, s0) - gblur(a, s1)


def norm01(a, lo=0.3, hi=99.7):
    l, h = np.percentile(a, [lo, hi])
    return np.clip((a - l) / (h - l), 0, 1)


src, outdir, name, work_w = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
out_ws = [int(w) for w in sys.argv[5].split(",")]
kind = sys.argv[6] if len(sys.argv) > 6 else "concrete"
GRAIN = float(sys.argv[7]) if len(sys.argv) > 7 else 1.0

im = Image.open(src).convert("RGB")
work_h = round(im.height * work_w / im.width)
im = im.resize((work_w, work_h), Image.LANCZOS)
rgb = np.asarray(im).astype(np.float64) / 255.0
lum = rgb @ np.array([0.2126, 0.7152, 0.0722])

# the photograph's own light falloff (its vignette, its lit patch) is removed: the site's light is the only light
k = work_w / 3600.0
low = gblur(lum, 260 * k)
target = float(np.mean(low))
flat_gain = target / np.maximum(low, 1e-3)
albedo = np.clip(rgb * flat_gain[..., None], 0, 1)
flat = lum * flat_gain

# relief from the stone's own tone. A worn slab is mostly flat with a gentle roll to it; into that are cut its pits
# (the dark specks, sharp-edged holes) and its scratches and cracks (thin dark lines); its grain is a fine tooth
# over the whole face. The broad tonal patches are stains more than shape, so they count for little.
def z(a):
    return a / (np.std(a) + 1e-9)
micro = flat - gblur(flat, (5 if kind == "concrete" else 6) * k)
mz = z(micro)
if kind == "concrete":
    pit = np.clip((-mz - 1.1) / 2.2, 0, 1) ** 0.8          # only the clear darks are holes
    grain = np.tanh(mz / 1.5) * 1.5
    roll = z(band(flat, 6 * k, 60 * k)) * 0.6 + z(band(flat, 60 * k, 260 * k)) * 0.4
    h = 0.20 * roll + GRAIN * 0.11 * grain - 0.95 * gblur(pit, 0.6 * k)
else:  # slate: cleft layers, flaky ridges, a stronger roll
    pit = np.clip((-mz - 1.3) / 2.0, 0, 1)
    grain = np.tanh(mz / 1.4) * 1.4
    roll = z(band(flat, 5 * k, 30 * k)) * 0.7 + z(band(flat, 30 * k, 200 * k)) * 0.3
    h = 0.34 * roll + GRAIN * 0.16 * grain - 0.55 * gblur(pit, 0.6 * k)
h = norm01(h, 0.1, 99.9)

for w in out_ws:
    hh = round(work_h * w / work_w)
    a = Image.fromarray((albedo * 255 + 0.5).astype(np.uint8)).resize((w, hh), Image.LANCZOS)
    a.save(f"{outdir}/{name}-{w}.webp", quality=72, method=6)
    ri = Image.fromarray((h * 255 + 0.5).astype(np.uint8)).resize((w, hh), Image.LANCZOS).convert("RGB")
    ri.save(f"{outdir}/{name}-relief-{w}.webp", quality=72, method=6)
    # previews: the height alone, and the stone lit low from the top left, to judge the relief by eye
    ri.getchannel(0).save(f"{outdir}/preview-{name}-height-{w}.png")
    hs = np.asarray(ri.getchannel(0)).astype(np.float64) / 255.0
    gy, gx = np.gradient(gblur(hs, 0.6))
    s = 6.0 * w / 1800
    n = np.dstack([-gx * s * 14, -gy * s * 14, np.ones_like(hs)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array([-0.7, -0.55, 0.45])
    L /= np.linalg.norm(L)
    lit = np.clip(n @ L, 0, 1)
    al = np.asarray(a).astype(np.float64) / 255.0
    pv = np.clip(al * (0.25 + 1.6 * lit[..., None]), 0, 1)
    Image.fromarray((pv * 255).astype(np.uint8)).save(f"{outdir}/preview-{name}-lit-{w}.jpg", quality=88)
    print(name, w, hh)
