"""The arithmetic of engine/pictures.py against OpenCV and SciPy, when they are here. python tests/pictures.test.py"""

import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "engine"))
import pictures as P

bad = 0


def ok(name, value, note=""):
    global bad
    bad += not value
    print("  ok  " if value else "FAILED", name, note)


R = np.random.default_rng(7)
flat = np.full((40, 30), 3.0, np.float32)
ok("a flat picture stays flat", np.allclose(P.resize(flat, 77, 91, False), 3) and np.allclose(P.soften(flat, 0.9), 3))
ok("the same size is the same picture", (P.resize(flat, 30, 40) == flat).all())
grid = np.arange(12, dtype=np.float32).reshape(3, 4)
ok("a wrapped sample starts again", P.sample(grid, [4.0], [0.0], True)[0] == 0 and P.sample(grid, [9.0], [0.0])[0] == 3)
xs, zs = (np.arange(50) + 0.5) * 0.3, 12 - (np.arange(40) + 0.5) * 0.3
trees = R.random((900, 2)) * [15, 12]
found = P.closest(trees, xs, zs, 0.43)
away = np.sqrt(((np.stack(np.meshgrid(xs, zs), -1)[:, :, None] - trees) ** 2).sum(-1))
near = away.min(-1) <= 0.43
ok("the closest tree", (found == np.where(near, away.argmin(-1), -1)).all())
try:
    import cv2
except ImportError:
    cv2 = None
if cv2:
    small, wide = R.random((90, 120, 3)).astype(np.float32) * 255, R.random((333, 417)).astype(np.float32)
    for size in ((417, 300), (61, 47), (1300, 1111)):
        for a in (small, wide):
            d = np.abs(P.resize(a, *size, False) - cv2.resize(a, size, interpolation=cv2.INTER_LINEAR)).max() / a.max()
            ok(f"resize {a.shape} to {size}", d < 1e-3, f"{d:.1e}")
            same = (P.resize(a, *size) == cv2.resize(a, size, interpolation=cv2.INTER_NEAREST)).mean()
            ok("  nearest", same > 0.98, f"{same:.2%}: OpenCV slips by one pixel where a place falls exactly between two")
    for times in (0.25, 0.5, 2, 4, 8):  # what a map really asks for
        a = (R.random((96, 128)) * 255).astype(np.uint8)
        size = int(128 * times), int(96 * times)
        same = P.resize(a, *size) == cv2.resize(a, size, interpolation=cv2.INTER_NEAREST)
        ok(f"nearest, {times} times", same.all())
    x, y = R.random((2, 200, 300)).astype(np.float32) * [[[118.0]], [[88.0]]]
    x, y = x.astype(np.float32), y.astype(np.float32)
    for wrap, mode in ((True, cv2.BORDER_WRAP), (False, cv2.BORDER_REPLICATE)):
        d = np.abs(P.sample(small, x, y, wrap) - cv2.remap(small, x, y, cv2.INTER_LINEAR, borderMode=mode)).max()
        ok("sample, wrap" if wrap else "sample", d < 255 / 16, f"{d:.2f} of 255: OpenCV rounds places to 1/32 of a pixel")
    d = np.abs(P.soften(wide, 0.9) - cv2.GaussianBlur(wide, (0, 0), 0.9)).max()
    ok("soften", d < 1e-4, f"{d:.1e}")
else:
    print("OpenCV is not here: the comparison is left out")
start = time.time()
P.resize(np.zeros((2040, 1600), np.float32), 6400, 8160, False)
P.closest(R.random((60000, 2)) * [1000, 1500], (np.arange(3200) + 0.5) / 3.2, 1500 - (np.arange(4080) + 0.5) / 2.72, 0.43)
ok("a very large map", time.time() - start < 20, f"{time.time() - start:.1f} s")
print(f"{bad} FAILED" if bad else "all good")
sys.exit(bool(bad))
