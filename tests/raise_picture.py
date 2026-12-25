"""Used by export.test.mjs: raises the middle of a picture of heights by half a unit, as a painting program would."""

import sys

import numpy as np
from PIL import Image

path = sys.argv[1]
picture = np.array(Image.open(path)).astype(int)
h, w = picture.shape
picture[h // 2 - 40 : h // 2 + 40, w // 2 - 40 : w // 2 + 40] += 1000
Image.fromarray(picture.clip(0, 65535).astype(np.uint16)).save(path)
