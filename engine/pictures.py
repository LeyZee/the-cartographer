"""The few things done to pictures here, with numpy alone.

They used to come from OpenCV and SciPy: 230 MB to install for forty lines of arithmetic. The results are the same,
tests/pictures.test.py measures it when those two are on the computer.
"""

import numpy as np

BAND = 256  # rows worked at once: a map of 1,600 x 2,000 hexes never fills the memory


def _steps(size, wanted):
    """For each wanted row or column: the two it lies between, and how far it is from the first."""
    place = (np.arange(wanted) + 0.5) * size / wanted - 0.5
    first = np.floor(place)
    share = (place - first).astype(np.float32)
    first = first.astype(np.int64)
    return first.clip(0, size - 1), (first + 1).clip(0, size - 1), share


def resize(image, width, height, nearest=True):
    rows, columns = image.shape[:2]
    if (columns, rows) == (width, height):
        return image.copy()
    if nearest:
        y = np.minimum(np.arange(height) * rows // height, rows - 1)
        x = np.minimum(np.arange(width) * columns // width, columns - 1)
        return image[y[:, None], x]
    x0, x1, fx = _steps(columns, width)
    y0, y1, fy = _steps(rows, height)
    image = image.astype(np.float32, copy=False)
    out = np.empty((height, width) + image.shape[2:], np.float32)
    more = (1,) * (image.ndim - 2)
    fx = fx.reshape(1, -1, *more)
    for i in range(0, height, BAND):
        part = slice(i, i + BAND)
        across = [image[y[part]] for y in (y0, y1)]
        above, below = [row[:, x0] + (row[:, x1] - row[:, x0]) * fx for row in across]
        out[part] = above + (below - above) * fy[part].reshape(-1, 1, *more)
    return out


def sample(image, x, y, wrap=False):
    """The values at positions between the pixels. Outside, the picture starts again (wrap) or keeps its last pixel."""
    rows, columns = image.shape[:2]
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32)
    left, top = np.floor(x), np.floor(y)
    fx, fy = x - left, y - top
    if image.ndim > 2:
        fx, fy = fx[..., None], fy[..., None]
    left, top = left.astype(np.int64), top.astype(np.int64)

    def at(row, column):
        if wrap:
            return image[row % rows, column % columns]
        return image[row.clip(0, rows - 1), column.clip(0, columns - 1)]

    above = at(top, left) * (1 - fx) + at(top, left + 1) * fx
    below = at(top + 1, left) * (1 - fx) + at(top + 1, left + 1) * fx
    return above * (1 - fy) + below * fy


def soften(image, sigma):
    """A Gaussian blur, reaching four sigmas on each side, the edge mirrored."""
    reach = (round(sigma * 8 + 1) | 1) // 2
    weights = np.exp(-(np.arange(-reach, reach + 1) ** 2) / (2 * sigma * sigma))
    weights = (weights / weights.sum()).astype(np.float32)
    for axis in (0, 1):
        margin = [(reach, reach) if a == axis else (0, 0) for a in range(image.ndim)]
        wide = np.pad(image, margin, mode="reflect")
        size = image.shape[axis]
        image = sum(w * np.take(wide, range(i, i + size), axis) for i, w in enumerate(weights))
    return image


def closest(points, xs, zs, reach):
    """For each pixel of a grid, the number of the closest point within reach, or -1. xs rises, zs falls, both evenly."""
    found = np.full((len(zs), len(xs)), -1, np.int64)
    best = np.full(found.shape, reach * reach)
    step_x, step_z = xs[1] - xs[0], zs[0] - zs[1]
    for number, (x, z) in enumerate(points):
        a, b = max(0, int((x - reach - xs[0]) / step_x)), int((x + reach - xs[0]) / step_x) + 2
        c, d = max(0, int((zs[0] - z - reach) / step_z)), int((zs[0] - z + reach) / step_z) + 2
        if b <= 0 or d <= 0:
            continue
        away = (xs[a:b] - x) ** 2 + (zs[c:d, None] - z) ** 2
        nearer = away <= best[c:d, a:b] if number == 0 else away < best[c:d, a:b]
        best[c:d, a:b][nearer] = away[nearer]
        found[c:d, a:b][nearer] = number
    return found
