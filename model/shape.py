"""VYRO X1 PRO: the outer form, described as signed distance fields.

1 unit = 1 cm. x is right, y is forward (cable end), z is up.
Every visible panel is a solid cut from one master body, so gaps stay even and
edges are truly rounded. Change the numbers in "Form" to reshape the product.

Needs numpy, scipy and scikit-image. Blender is not needed for this file.
    python shape.py --step 0.02        writes parts.npz
"""
import argparse
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from skimage.measure import marching_cubes

HERE = Path(__file__).resolve().parent

# ---------------------------------------------------------------- Form
# Plan outline, right half, nose to tail as (half width, y).
OUTLINE = [(0, 6.16), (1.3, 6.10), (2.28, 5.84), (2.90, 5.10), (3.06, 3.9), (3.04, 2.3), (3.02, 0.8),
           (3.09, -0.8), (3.22, -2.4), (3.18, -3.7), (2.78, -4.9), (1.92, -5.76), (0.92, -6.17), (0, -6.27)]
CROWN = ([-6.3, -5, -3.6, -2.2, -1, 0.6, 2.4, 4.2, 5.5, 6.2],       # y
         [3.10, 3.72, 4.02, 4.10, 4.02, 3.72, 3.24, 2.72, 2.36, 2.18])   # height
WIDEST = ([-6.2, -4, -1, 2, 4.5, 6.2], [1.30, 1.42, 1.45, 1.35, 1.15, 1.05])  # height of the widest line
FLOOR = 0.10            # underside
WALL = 0.17             # shell thickness
GAP = 0.055             # panel gap
SEAM = 0.05             # gap between shell and base
EDGE = 0.045            # panel edge radius
WHEEL_Y, WHEEL_Z, WHEEL_R, WHEEL_W = 3.60, 2.12, 1.04, 0.68
SPINE_TIP = -.72
SPINE_SINK = 0.085
NOSE = 1.40              # the spine folds over the nose and stops at this height


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rmax(a, b, r):
    """Intersection with a rounded edge of radius r."""
    return np.minimum(-r, np.maximum(a, b)) + np.sqrt(np.maximum(a + r, 0) ** 2 + np.maximum(b + r, 0) ** 2)


def rmin(a, b, r):
    return -rmax(-a, -b, r)


def _outline():
    p = np.array(OUTLINE, float)
    left = p[1:-1][::-1] * [-1, 1]
    loop = np.vstack([p, left, p[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1) ** .5)]
    s = CubicSpline(d, loop, bc_type='periodic')(np.linspace(0, d[-1], 4000))
    th = np.unwrap(np.arctan2(s[:, 0], s[:, 1]))
    r = np.hypot(s[:, 0], s[:, 1])
    o = np.argsort(th)
    th, r = th[o], r[o]
    keep = np.r_[True, np.diff(th) > 1e-6]
    th, r = th[keep], r[keep]
    grid = np.linspace(-np.pi, np.pi, 721)
    rr = np.interp(grid, np.r_[th - 2 * np.pi, th, th + 2 * np.pi], np.r_[r, r, r])
    rr[-1] = rr[0]
    return CubicSpline(grid, rr, bc_type='periodic')


RADIUS = _outline()
crown = PchipInterpolator(*CROWN, extrapolate=True)
crown = CubicSpline(np.linspace(-6.4, 6.4, 15), crown(np.linspace(-6.4, 6.4, 15)))
widest = CubicSpline(np.linspace(-6.4, 6.4, 9), PchipInterpolator(*WIDEST, extrapolate=True)(np.linspace(-6.4, 6.4, 9)))


def body_raw(x, y, z):
    """Implicit master body. Zero on the surface, negative inside, not yet a distance."""
    rho = np.hypot(x, y) / RADIUS(np.arctan2(x, y))
    zw = widest(y)
    # Thumb scoop on the left, a lighter one for the ring finger on the right.
    scoop = np.exp(-((y - .55) / 2.0) ** 2 - ((z - 1.45) / .75) ** 2)
    rho = rho + scoop * (.042 * smooth(-x, .8, 2.2) + .026 * smooth(x, .8, 2.2))
    top = crown(y)
    # Finger channels in the two main buttons.
    top = top - .13 * np.exp(-((np.abs(x) - 1.62) / .70) ** 2) * smooth(y, -.3, 5.4)
    up = np.maximum(z - zw, 0) / (top - zw)
    dn = np.maximum(zw - z, 0) / (zw - FLOOR + 1.0)
    p = 2.9 + 1.7 * smooth(y, 1.0, 5.6)
    q = 2.15
    a = np.maximum(rho, 1e-6) ** p + np.where(z > zw, up ** q, dn ** 2.3)
    return a ** (1 / 2.5) - 1


def body(x, y, z, e=2e-3):
    f = body_raw(x, y, z)
    g = np.sqrt((body_raw(x + e, y, z) - f) ** 2 + (body_raw(x, y + e, z) - f) ** 2 + (body_raw(x, y, z + e) - f) ** 2) / e
    d = f / np.maximum(g, .12)
    return rmax(d, FLOOR - z, .22)


# ---------------------------------------------------------------- Panel lines
def spine_half(y):
    return .47 + .05 * smooth(y, 1.0, 3.0) + .05 * smooth(y, 4.8, 6.2)


def spine2d(x, y):
    e = 1e-3
    s = spine_half(y)
    ds = (spine_half(y + e) - s) / e
    return rmax((np.abs(x) - s) / np.sqrt(1 + ds * ds), SPINE_TIP - y, .40)


def click2d(x, y, z):
    """Main buttons: ahead of a swept back V seam and above a falling side line."""
    k = .20
    seam = (-.02 + k * np.abs(x) + .055 * x * x - y) / np.sqrt(1 + k * k)
    line = 2.16 - .150 * (y - 1.0)
    side = (line - z) * .95
    return rmax(seam, side, .34)


def split(y):
    """Waist line between upper shell and base."""
    return .62 + 0 * y


def buttons2d(y, z, which):
    """Two flush thumb buttons share one swept outline and part along a slanted line."""
    c = 2.02 - .080 * (y - .2) - .020 * (y - .2) ** 2
    h = np.abs(z - c) - .205
    ends = np.abs(y + .28 - .55 * (z - c)) - 1.98
    out = rmax(h, ends, .17)
    cut = (y + .28 - .55 * (z - c)) / 1.14
    return rmax(out, (cut if which == 0 else -cut) + .024, .035)


def poly2d(px, py, pts):
    """Exact distance to a polygon."""
    pts = np.array(pts, float)
    d = np.full(px.shape, 1e9)
    s = np.ones(px.shape)
    j = len(pts) - 1
    for i in range(len(pts)):
        ex, ey = pts[j] - pts[i]
        wx, wy = px - pts[i][0], py - pts[i][1]
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c1, c2, c3 = py >= pts[i][1], py < pts[j][1], ex * wy > ey * wx
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
        j = i
    return s * np.sqrt(d)


# The symbol is the mouse from above: two click blades either side of the spine.
BLADE = [(-50, 0), (-23.5, 0), (-3.5, 40), (-3.5, 82), (-10, 82)]


def symbol2d(x, y, cx=0, cy=-3.55, scale=.0125):
    u, v = np.abs(x - cx) / scale, (cy + 41 * scale - y) / scale
    return poly2d(-u, v, BLADE) * scale


# ---------------------------------------------------------------- Parts
def ctx(x, y, z):
    return dict(x=x, y=y, z=z, d=body(x, y, z))


def shell_of(c, wall=WALL):
    return np.maximum(c['d'], -(c['d'] + wall))


def edged(c, region, sink=0., wall=WALL, r=EDGE):
    """Cut a panel out of the wall and round its outer edge."""
    d = c['d'] + sink
    return np.maximum(rmax(d, region, r), -(d + wall))


def upper(c):
    return split(c['y']) + SEAM / 2 - c['z']


def port(c):
    return np.maximum(rmax(np.abs(c['x']) - .50, np.abs(c['z'] - .99) - .165, .17), 5.2 - c['y'])


def f_click(c, s):
    r = rmax(click2d(c['x'], c['y'], c['z']) + GAP / 2, -spine2d(c['x'], c['y']) + GAP / 2, .10)
    return edged(c, np.maximum(r, -s * c['x']), 0)


def f_shell(c):
    cl = click2d(c['x'], c['y'], c['z']) - GAP / 2
    slot = np.maximum(spine2d(c['x'], c['y']) - GAP / 2, NOSE - GAP / 2 - c['z'])
    keep = np.maximum(-cl, -slot)
    keep = np.maximum(keep, upper(c))
    holes = np.minimum(buttons2d(c['y'], c['z'], 0), buttons2d(c['y'], c['z'], 1)) - GAP * .85
    keep = np.maximum(keep, np.where(c['x'] < 0, -holes, -1))
    keep = np.maximum(keep, -port(c))
    return edged(c, keep)


def f_spine(c):
    slot = rmax(np.abs(c['x']) - .415, np.abs(c['y'] - WHEEL_Y) - 1.04, .16)
    dpi = rmax(np.abs(c['x']) - .235, np.abs(c['y'] - 1.38) - .52, .2) - .035
    r = np.maximum.reduce([spine2d(c['x'], c['y']) + GAP / 2, -slot, -dpi, NOSE + GAP / 2 - c['z']])
    return edged(c, r, SPINE_SINK)


def f_dpi(c):
    return edged(c, rmax(np.abs(c['x']) - .235, np.abs(c['y'] - 1.38) - .52, .2), -.015, r=.07)


def f_led(c):
    r = rmax(np.abs(c['x']) - .035, np.abs(c['y'] - .28) - .13, .034)
    return np.maximum.reduce([c['d'] + SPINE_SINK - .006, -(c['d'] + SPINE_SINK + .05), r])


def f_side(c, which):
    return np.maximum(edged(c, buttons2d(c['y'], c['z'], which), -.012, r=.06), c['x'] + 1)


def f_liner(c):
    slot = rmax(np.abs(c['x']) - .43, np.abs(c['y'] - WHEEL_Y) - 1.06, .16)
    d = c['d'] + .19
    return np.maximum.reduce([d, -(d + .07), -np.maximum(slot, 1.2 - c['z']), split(c['y']) + .06 - c['z'], -port(c) + .02])


def f_accent(c):
    d = c['d'] + .035
    return np.maximum.reduce([d, -(d + .12), np.abs(c['z'] - split(c['y'])) - .10])


def f_base(c):
    y, z = c['y'], c['z']
    lens = np.maximum(np.hypot(c['x'], y - .35) - .46, z - .5)
    sw = np.maximum(rmax(np.abs(c['x']) - .28, np.abs(y + 1.75) - .52, .26), z - .22)
    return rmax(np.maximum(edged(c, z - split(y) + SEAM / 2), -lens), -sw, .02)


def _foot(c, r2):
    return np.maximum(rmax(r2, np.abs(c['z'] - .085) - .055, .025), 0 * r2 - 1)


def f_feet(c):
    x, y, z = c['x'], c['y'], c['z']
    rho = np.hypot(x, y) / RADIUS(np.arctan2(x, y))
    inset = (rho - .80) * 3.2
    band = np.maximum(inset, -(inset + .62))
    front = rmax(band, 4.05 - y, .2)
    back = rmax(band, y + 3.6, .2)
    ring = np.abs(np.hypot(x, y - .35) - .82) - .16
    return np.minimum.reduce([_foot(c, front), _foot(c, back), _foot(c, ring)])


def f_symbol(c):
    r = symbol2d(c['x'], c['y'])
    return np.maximum.reduce([c['d'] - .005, -(c['d'] + .03), r, 2 - c['z']])


def hexes(x, y, s):
    """Distance to the nearest wall centre line of a honeycomb with cell size s."""
    k = np.sqrt(3)
    best = np.full(x.shape, 1e9)
    second = np.full(x.shape, 1e9)
    i0, j0 = np.round(x / s), np.round(y / (s * k))
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            for h in (0, .5):
                d = np.hypot(x - (i0 + ox + h) * s, y - (j0 + oy + h) * s * k)
                second = np.where(d < best, best, np.minimum(second, d))
                best = np.minimum(best, d)
    return (second - best) / 2


def rho_of(c):
    return np.hypot(c['x'], c['y']) / RADIUS(np.arctan2(c['x'], c['y']))


def f_frame(c):
    """Skeleton that carries the wheel and switches."""
    x, y = c['x'], c['y']
    rho = rho_of(c)
    rim = (rho - .82) * 3
    cells = rmax(.085 - hexes(x, y, .92), (rho - .735) * 3, .03)     # open cells inside the rim
    solid = rmax(np.abs(np.abs(x) - 1.55) - .62, np.abs(y - 2.9) - 1.05, .12)
    holes = np.maximum(cells, -solid)
    slot = rmax(np.abs(x) - .52, np.abs(y - WHEEL_Y) - 1.16, .14)
    return rmax(np.maximum.reduce([rim, -holes, -slot]), np.abs(c['z'] - 1.40) - .065, .03)


def f_board(c):
    x, y = c['x'], c['y']
    tongue = rmax(np.abs(x) - .66, np.abs(y - 4.3) - .74, .08)          # carries the USB-C socket
    r = np.minimum((rho_of(c) - .77) * 3, tongue)
    slot = rmax(np.abs(x) - .50, np.abs(y - 3.2) - .62, .14)
    posts = np.minimum(np.hypot(np.abs(x) - 1.5, y - 4.3), np.hypot(np.abs(x) - 1.75, y + 3.3)) - .16
    ear = rmax(np.abs(np.abs(x) - 2.6) - .55, np.abs(y - .4) - .8, .15)
    return rmax(np.maximum.reduce([r, -slot, -posts, -ear]), np.abs(c['z'] - .82) - .05, .015)


def f_ribs(c):
    d = c['d'] + .12
    lens = .72 - np.hypot(c['x'], c['y'] - .35)
    sw = -rmax(np.abs(c['x']) - .45, np.abs(c['y'] + 1.75) - .7, .2)
    return np.maximum.reduce([d, hexes(c['x'], c['y'], .78) - .028, c['z'] - .44, lens, sw])


BOX = ((-3.6, 3.6), (-6.5, 6.5), (-.05, 4.3))
PARTS = {
    'Shell': (f_shell, BOX), 'ClickL': (lambda c: f_click(c, -1), ((-3.5, .1), (-1, 6.5), (.7, 4.2))),
    'ClickR': (lambda c: f_click(c, 1), ((-.1, 3.5), (-1, 6.5), (.7, 4.2))),
    'Spine': (f_spine, ((-1, 1), (-3, 6.4), (1.2, 4.3))), 'Dpi': (f_dpi, ((-.4, .4), (.5, 2.1), (2.4, 4.2))),
    'Led': (f_led, ((-.1, .1), (0, .5), (3, 4.3))),
    'SideA': (lambda c: f_side(c, 0), ((-3.3, -1.8), (-2.8, 2.2), (1.2, 2.6))),
    'SideB': (lambda c: f_side(c, 1), ((-3.3, -1.8), (-2.8, 2.2), (1.2, 2.6))),
    'Liner': (f_liner, BOX), 'Accent': (f_accent, ((-3.6, 3.6), (-6.5, 6.5), (.3, 1.2))),
    'Base': (f_base, ((-3.6, 3.6), (-6.5, 6.5), (0, 1.2))),
    'Feet': (f_feet, ((-3, 3), (-6, 6), (-.02, .2))),
    'Frame': (f_frame, ((-2.8, 2.8), (-5.4, 5.4), (1.25, 1.55))), 'Board': (f_board, ((-2.7, 2.7), (-5.2, 5.2), (.7, .95))),
    'Ribs': (f_ribs, ((-3.1, 3.1), (-6.2, 6.2), (.05, .5))),
    'Symbol': (f_symbol, ((-.85, .85), (-4.4, -2.8), (2.8, 4.3))),
}
FINE = {'Dpi': .5, 'Led': .3, 'SideA': .6, 'SideB': .6, 'Feet': .6, 'Symbol': .3, 'Spine': .75}


def mesh(name, step):
    fn, box = PARTS[name]
    h = step * FINE.get(name, 1)
    n = [int(np.ceil((b - a) / h)) + 1 for a, b in box]
    ax = [a + h * np.arange(k) for (a, b), k in zip(box, n)]
    vol = np.full(n, 1., np.float32)
    B = 12
    cs = [np.arange(0, k, B) for k in n]
    mid = np.stack(np.meshgrid(*[a[0] + h * (c + B / 2) for a, c in zip(ax, cs)], indexing='ij'), -1).reshape(-1, 3)
    val = fn(ctx(*mid.T))
    ids = np.stack(np.meshgrid(*[np.arange(len(c)) for c in cs], indexing='ij'), -1).reshape(-1, 3)
    near = np.abs(val) < h * B * .87 * 1.9 + .05
    for (i, j, k), v in zip(ids[~near], val[~near]):
        vol[i * B:i * B + B, j * B:j * B + B, k * B:k * B + B] = v
    todo = ids[near]
    off = np.arange(B)
    for s in range(0, len(todo), 200):
        t = todo[s:s + 200]
        ix = (t[:, 0, None] * B + off)[:, :, None, None]
        iy = (t[:, 1, None] * B + off)[:, None, :, None]
        iz = (t[:, 2, None] * B + off)[:, None, None, :]
        ix, iy, iz = np.broadcast_arrays(ix, iy, iz)
        ok = (ix < n[0]) & (iy < n[1]) & (iz < n[2])
        ix, iy, iz = ix[ok], iy[ok], iz[ok]
        vol[ix, iy, iz] = fn(ctx(box[0][0] + h * ix, box[1][0] + h * iy, box[2][0] + h * iz))
    vol = np.pad(vol, 1, constant_values=1)
    v, f, _, _ = marching_cubes(vol, 0, spacing=(h, h, h))
    v = v - h + [b[0] for b in box]
    return v, f[:, ::-1]


def normals(name, v, e=4e-3):
    fn = PARTS[name][0]
    out = np.empty_like(v)
    for s in range(0, len(v), 400000):
        p = v[s:s + 400000].T
        g = [fn(ctx(*(p + e * np.eye(3)[i][:, None]))) - fn(ctx(*(p - e * np.eye(3)[i][:, None]))) for i in range(3)]
        g = np.stack(g, 1)
        out[s:s + 400000] = g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    return out


def _job(a):
    name, step = a
    v, f = mesh(name, step)
    nv = normals(name, v)
    # Marching cubes winding: make faces agree with the field normals.
    t = v[f]
    fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    if (fn * nv[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    return name, v.astype(np.float32), f.astype(np.int32), nv.astype(np.float32)


def build(step, out, only=None):
    import multiprocessing as mp
    names = only or list(PARTS)
    data = {}
    with mp.get_context('fork').Pool(4) as pool:
        for name, v, f, nv in pool.imap_unordered(_job, [(n, step) for n in names]):
            print(f'{name:8} {len(v):8} vertices {len(f):8} faces', flush=True)
            data[name + '_v'], data[name + '_f'], data[name + '_n'] = v, f, nv
    np.savez(out, **data)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--step', type=float, default=.02)
    p.add_argument('--out', default=str(HERE / 'parts.npz'))
    p.add_argument('--only', nargs='*')
    a = p.parse_args()
    build(a.step, a.out, a.only)
