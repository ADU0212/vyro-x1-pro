"""Write editable Blender files to ../scenes from the light version of the parts.

    python save_scenes.py            needs web-light.npz, which export_web.py makes
VYRO-X1-PRO_Turntable.blend: studio, hero camera and a 60 frame turn. VYRO-X1-PRO_Exploded.blend: four layers, separated on frame 30.
"""
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import scene as S  # noqa: E402

OUT = HERE.parent / 'scenes'
OUT.mkdir(exist_ok=True)
C = (0, 0, 1.55)


def group(name, objs, parent=None):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    e = bpy.data.objects.new(name, None)
    col.objects.link(e)
    e.parent = parent
    for o in objs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
        o.parent = e
    return e


def save(name):
    bpy.ops.file.pack_all()
    p = OUT / name
    bpy.ops.wm.save_as_mainfile(filepath=str(p), compress=True)
    print(p.name, f'{p.stat().st_size / 1e6:.1f} MB', flush=True)


def start():
    sc = S.reset()
    M = S.materials()
    P = S.exterior(M, HERE / 'web-light.npz')
    S.lights()
    S.apply_finish(M, 'obsidian')
    sc.render.resolution_x = sc.render.resolution_y = 900
    return sc, M, P, S.camera()


sc, M, P, cam = start()
S.aim(cam, S.orbit(138, 40, 40, C), C, lens=104, roll=-10)
prod = group('X1 PRO', sum(P.values(), []))
sc.frame_start, sc.frame_end = 0, 59
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
for f in (0, 60):
    prod.rotation_euler[2] = math.radians(f * 6)
    prod.keyframe_insert('rotation_euler', frame=f)
sc.frame_set(0)
save('VYRO-X1-PRO_Turntable.blend')

sc, M, P, cam = start()
L = S.layers(M, P, HERE / 'interior-light.npz')
for o in P['Liner'] + P['Port'] + P['Well']:
    bpy.data.objects.remove(o)
S.aim(cam, S.orbit(128, 30, 40, (0, 0, 1.4)), (0, 0, 1.4), ortho=22)
sc.frame_start, sc.frame_end = 0, 60
for i, (name, objs) in enumerate(zip(('Upper Shell', 'Switch Assembly', 'Sensor and Electronics', 'Base and Feet'), L)):
    e = group(name, objs)
    for f, z in ((0, 0), (30, (1.5 - i) * 3.6), (60, 0)):
        e.location.z = z
        e.keyframe_insert('location', frame=f)
sc.frame_set(30)
save('VYRO-X1-PRO_Exploded.blend')
