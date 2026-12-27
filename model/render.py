"""Render every website image with Cycles.

    python shape.py                         once, or after any change to the form
    python render.py spin obsidian            60 frames, 6 degrees apart
    python render.py stills obsidian          sharp first frame and profile
    python render.py layers obsidian        the four layers of the exploded view
    python render.py lab obsidian             the three Click Lab views
    python render.py story obsidian           four stills for browsers without WebGL
Works with `pip install bpy` or with Blender: blender -b -P render.py -- spin obsidian
Files land in ../rebuild/media/<finish>/. Pillow writes the WebP files.
"""
import math
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
from PIL import Image  # noqa: E402
import scene as S  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
job, fin = args[0], (args[1] if len(args) > 1 and args[1] in S.FINISHES else 'obsidian')
only = [int(a) for a in args if a.isdigit()]
MEDIA = Path(os.environ.get('VYRO_MEDIA', HERE.parent / 'rebuild' / 'media'))
C = (0, 0, 1.55)

sc = S.reset()
if os.environ.get('VYRO_THREADS'):
    sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ['VYRO_THREADS'])
M = S.materials()
P = S.exterior(M)
S.lights()
cam = S.camera()
S.apply_finish(M, fin)
sc.cycles.adaptive_threshold = .03


def snap(path, res, samples, quality=82):
    if os.environ.get('VYRO_DRAFT'):
        res, samples = int(res * .72), max(14, samples // 4)
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.cycles.samples = samples
    tmp = f'/tmp/vyro-{os.getpid()}.png'
    sc.render.filepath = tmp
    t = time.time()
    bpy.ops.render.render(write_still=True)
    path = MEDIA / path
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.open(tmp).save(path, 'WEBP', quality=quality, alpha_quality=90, method=5)
    print(f'{path.relative_to(MEDIA)}  {path.stat().st_size // 1024} KB  {time.time() - t:.1f}s', flush=True)


def hero_view():
    S.aim(cam, S.orbit(138, 40, 40, C), C, lens=104, roll=-10)


def layer_view():
    S.aim(cam, S.orbit(128, 30, 40, (0, 0, 1.4)), (0, 0, 1.4), ortho=13.2)


def isolate(groups, i):
    for k, g in enumerate(groups):
        for o in g:
            o.hide_render = k != i
    for o in P['Liner'] + P['Port'] + P['Well']:
        o.hide_render = True


if job == 'spin':
    hero_view()
    prod = bpy.data.objects.new('Product', None)
    sc.collection.objects.link(prod)
    for o in sum(P.values(), []):
        o.parent = prod
    for i in only or range(1, 60):
        prod.rotation_euler[2] = math.radians(i * 6)
        snap(f'{fin}/{i}.webp', 900, 36, 80)
elif job == 'stills':
    hero_view()
    snap(f'{fin}/0.webp', 1800, 128, 86)
    S.aim(cam, S.orbit(108, 15, 40, (0, 0, 1.75)), (0, 0, 1.75), lens=102)
    snap(f'{fin}/profile.webp', 1400, 110, 84)
elif job == 'layers':
    layer_view()
    L = S.layers(M, P)
    for i in range(4):
        isolate(L, i)
        snap(f'{fin}/layer{i}.webp', 1100, 90, 84)
elif job == 'lab':
    # Seen from the palm: at rest, left button down, right button down.
    from mathutils import Matrix, Vector
    S.aim(cam, S.orbit(0, 62, 40, (0, .2, 1.9)), (0, .2, 1.9), lens=100)
    hinge = Vector((0, -.2, 3.2))
    for state, down in (('up', None), ('left', 'ClickL'), ('right', 'ClickR')):
        for k in ('ClickL', 'ClickR'):
            turn = Matrix.Translation(hinge) @ Matrix.Rotation(math.radians(-1.9), 4, 'X') @ Matrix.Translation(-hinge)
            P[k][0].matrix_world = turn if k == down else Matrix.Identity(4)
        snap(f'{fin}/lab-{state}.webp', 1200, 90, 84)
elif job == 'story':
    # Stills for browsers without WebGL and for reduced motion. Poses match HOLD in rebuild/js/story.js.
    for n, (az, el, dist, target, roll) in enumerate([
            (92, 7, 40, (0, 0, 1.7), 0), (28, -46, 42, (0, 0, .9), 14),
            (152, 36, 24, (0, 2.6, 2.4), -8), (66, 24, 31, (-1, .2, 1.8), 4)], 1):
        S.aim(cam, S.orbit(az, el, dist, target), target, lens=100, roll=roll)
        snap(f'{fin}/story{n}.webp', 1200, 60, 82)
