"""Make the light real-time model for the browser: ../rebuild/media/vyro-x1-pro.glb

Takes the same solids as the renders, drops the faces nobody can see, reduces the rest,
reads exact normals back from the distance field and stores soft contact shading per vertex.
    python shape.py --step 0.03 --out web.npz
    python export_web.py
    npx @gltf-transform/cli meshopt raw.glb ../rebuild/media/vyro-x1-pro.glb --level high
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import fast_simplification  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import scene as S  # noqa: E402
import shape  # noqa: E402

TRIS = dict(Shell=34000, ClickL=9000, ClickR=9000, Spine=9000, Dpi=1500, Led=300, SideA=2500, SideB=2500,
            Liner=9000, Accent=5000, Base=14000, Feet=4000, Symbol=1200)
# How far under the master surface a face may sit before it counts as hidden.
DEPTH = dict(Shell=.13, ClickL=.12, ClickR=.12, Spine=.2, Dpi=.14, SideA=.14, SideB=.14, Liner=.215, Accent=.11, Base=.135)

data = np.load(HERE / 'web.npz')
out = {}
for k in S.PART_MAT:
    v, f, n = data[k + '_v'].astype(np.float64), data[k + '_f'], data[k + '_n']
    if k in DEPTH:
        c = v[f].mean(1)
        d = shape.body(*c.T)
        f = f[d > -DEPTH[k]]
        used = np.unique(f)
        new = np.full(len(v), -1)
        new[used] = np.arange(len(used))
        v, f = v[used], new[f]
    if len(f) > TRIS[k]:
        v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_count=TRIS[k], agg=3)
    nv = shape.normals(k, v.astype(np.float64))
    t = v[f]
    fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    if (fn * nv[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    out[k + '_v'], out[k + '_f'], out[k + '_n'] = v, f, nv
    print(k, len(v), len(f), flush=True)
np.savez(HERE / 'web-light.npz', **out)

# The interior is only used by save_scenes.py.
inner = {}
for k, n in dict(Frame=30000, Board=6000, Ribs=26000).items():
    v, f = data[k + '_v'].astype(np.float32), data[k + '_f'].astype(np.int32)
    v, f = fast_simplification.simplify(v, f, target_count=n, agg=3) if len(f) > n else (v, f)
    inner[k + '_v'], inner[k + '_f'], inner[k + '_n'] = v, f, shape.normals(k, v.astype(np.float64))
np.savez(HERE / 'interior-light.npz', **inner)

S.reset()
M = S.materials()
P = S.exterior(M, HERE / 'web-light.npz', dense=.42)
S.apply_finish(M, 'obsidian')
dg = bpy.context.evaluated_depsgraph_get()
objs = sum(P.values(), [])
for o in objs:                                  # bake modifiers and text to plain meshes
    if o.type == 'FONT':
        o.data.resolution_u, o.data.extrude = 2, 0
dg.update()
for o in objs:
    if o.type == 'FONT' or o.modifiers:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        name, mw = o.name, o.matrix_world.copy()
        new = bpy.data.objects.new(name + '_m', me)
        new.matrix_world = mw
        bpy.context.scene.collection.objects.link(new)
        bpy.data.objects.remove(o)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.context.view_layer.update()

vs, fs, base = [], [], 0
for o in objs:
    me = o.data
    me.calc_loop_triangles()
    vs += [o.matrix_world @ v.co for v in me.vertices]
    fs += [tuple(i + base for i in t.vertices) for t in me.loop_triangles]
    base += len(me.vertices)
bvh = BVHTree.FromPolygons(vs, fs)
N = 40
i = np.arange(N) + .5
phi, ct = i * np.pi * (1 + 5 ** .5), np.sqrt(1 - i / N)
hemi = np.stack([np.cos(phi) * np.sqrt(1 - ct ** 2), np.sin(phi) * np.sqrt(1 - ct ** 2), ct], 1)
REACH = 1.5
for o in objs:
    me = o.data
    r = o.matrix_world.to_3x3()
    ao = np.ones((len(me.vertices), 4), np.float32)
    nrm = np.zeros((len(me.vertices), 3))
    li = np.empty(len(me.loops), int)
    me.loops.foreach_get('vertex_index', li)
    cn = np.empty(len(me.loops) * 3)
    me.corner_normals.foreach_get('vector', cn)
    np.add.at(nrm, li, cn.reshape(-1, 3))
    for a, v in enumerate(me.vertices):
        n = Vector(nrm[a]).normalized() if np.linalg.norm(nrm[a]) > 1e-6 else Vector(v.normal)
        n = (r @ n).normalized()
        p = o.matrix_world @ v.co + n * .012
        q = n.to_track_quat('Z', 'Y').to_matrix()
        hit = 0.
        for h in (hemi @ np.array(q).T):
            d = bvh.ray_cast(p, h, REACH)[3]
            if d is not None:
                hit += 1 - (d / REACH) ** .5 * .8
        ao[a, :3] = max(.04, 1 - hit / N) ** 1.15
        if n.z < -.92 and o.data.materials[0].name == 'Base':     # large flat triangles cannot carry fine shading
            ao[a, :3] = 1
    at = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', ao.ravel())
    me.color_attributes.active_color = at
    me.color_attributes.render_color_index = 0
print('shaded', base, 'vertices', len(fs), 'triangles', flush=True)

# One mesh per material keeps the browser at about a dozen draw calls.
by = {}
for o in objs:
    by.setdefault(o.data.materials[0].name, []).append(o)
bpy.ops.object.select_all(action='DESELECT')
for name, g in by.items():
    with bpy.context.temp_override(active_object=g[0], selected_editable_objects=g, selected_objects=g):
        if len(g) > 1:
            bpy.ops.object.join()
    g[0].name = g[0].data.name = name
bpy.ops.export_scene.gltf(filepath=str(HERE / 'raw.glb'), export_format='GLB', export_yup=True, export_apply=False,
                          export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=False,
                          export_animations=False, export_lights=False, export_cameras=False)
print((HERE / 'raw.glb').stat().st_size // 1024, 'KB raw')
