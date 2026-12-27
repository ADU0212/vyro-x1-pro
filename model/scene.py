"""VYRO X1 PRO: builds the Blender scene from parts.npz. Imported by render.py, export_web.py and save_scenes.py."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import shape  # noqa: E402

BLUE = (0x17, 0x47, 0xff)


def lin(rgb):
    out = []
    for c in rgb:
        c /= 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return tuple(out)


# Colours are linear. shell, base, spine and accent change with the finish. All other parts are shared.
BLACK = dict(shell=((.0125, .0132, .0150), .46, 0), base=((.0085, .009, .0103), .5, 0))
TRIM = dict(spine=((.0045, .005, .006), .30, 0), side=((.0060, .0065, .0075), .32, 0))
FINISHES = {
    'obsidian': dict(light=(0x1f, 0x6d, 0xff), **BLACK, **TRIM),
    'electric': dict(shell=((.006, .040, .74), .42, 0), base=((.004, .022, .42), .5, 0), light=(0xdc, 0xe6, 0xff), **TRIM),
    'red':      dict(shell=(lin((0xd0, 0x0c, 0x1a)), .42, 0), base=(lin((0x98, 0x08, 0x12)), .5, 0), light=(0xff, 0xe2, 0xe0), **TRIM),
    'white':    dict(shell=((.80, .81, .825), .44, 0), base=((.0085, .009, .0103), .5, 0), light=(0x1f, 0x6d, 0xff), exposure=-.5, **TRIM),
}


def principled(m):
    return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def setmat(m, col, rough, metal):
    p = principled(m)
    p.inputs['Base Color'].default_value = (*col, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*col, 1)
    m.roughness, m.metallic = rough, metal


def mat(name, col, rough=.4, metal=0, grain=0, emit=0, coat=0, scale=26):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = principled(m)
    setmat(m, col, rough, metal)
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = .12
    if emit:
        p.inputs['Emission Color'].default_value = (*col, 1)
        p.inputs['Emission Strength'].default_value = emit
    if grain:
        tex = n.new('ShaderNodeTexCoord')
        noise = n.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 1
        bump = n.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = grain
        bump.inputs['Distance'].default_value = .004
        l.new(tex.outputs['Object'], noise.inputs['Vector'])
        l.new(noise.outputs[0], bump.inputs['Height'])
        l.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m


def materials():
    M = {}
    M['shell'] = mat('Shell', (.8, .8, .8), .4, 0, .16)
    M['base'] = mat('Base', (.5, .5, .5), .46, 0, .2)
    M['spine'] = mat('Spine', (.02, .02, .02), .32)
    M['side'] = mat('Side buttons', (.03, .03, .03), .34, 0, .12)
    M['accent'] = mat('Accent', lin(BLUE), .3)
    M['symbol'] = mat('Symbol', (.02, .02, .02), .3)
    M['liner'] = mat('Liner', (.0035, .0035, .004), .6)
    M['metal'] = mat('Metal', (.50, .51, .53), .28, 1)
    M['wheel'] = mat('Wheel metal', (.075, .078, .085), .36, 1)
    M['darkmetal'] = mat('Dark metal', (.10, .105, .115), .3, 1)
    M['blue'] = mat('VYRO blue', lin(BLUE), .32)
    M['led'] = mat('Light', (.10, .30, 1), .3, 0, 0, 3.0)
    M['ptfe'] = mat('PTFE', (.035, .037, .042), .5)
    M['hole'] = mat('Hole', (.001, .001, .0012), 1)
    M['black'] = mat('Black', (.006, .0065, .008), .4)
    M['glass'] = mat('Lens', (.012, .02, .07), .06, 0, 0, 0, 1)
    M['rubber'] = mat('Rubber', (.0065, .007, .008), .62)
    M['print'] = mat('Print', (.34, .36, .40), .5)
    return M


def apply_finish(M, name):
    f = FINISHES[name]
    for k in ('shell', 'base', 'spine', 'side'):
        setmat(M[k], *f[k])
    bpy.context.scene.view_settings.exposure = f.get('exposure', 0)
    c = lin(f['light'])
    for k, power in (('accent', 0), ('symbol', .95), ('led', 1.3), ('blue', .8)):
        setmat(M[k], tuple(x * .12 for x in c), .4, 0)
        p = principled(M[k])
        p.inputs['Emission Color'].default_value = (*c, 1)
        p.inputs['Emission Strength'].default_value = power * 2 ** -f.get('exposure', 0)


def add_mesh(name, v, f, m, n=None):
    d = bpy.data.meshes.new(name)
    d.vertices.add(len(v))
    d.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    d.loops.add(len(f) * 3)
    d.loops.foreach_set('vertex_index', np.asarray(f, np.int32).ravel())
    d.polygons.add(len(f))
    d.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3, dtype=np.int32))
    d.update(calc_edges=True)
    d.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    if n is not None:
        d.normals_split_custom_set_from_vertices(np.asarray(n, np.float32))
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    d.materials.append(m)
    return o


def finish(o, m, w=0, seg=3):
    o.data.materials.append(m)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    if w:
        b = o.modifiers.new('Round', 'BEVEL')
        b.width, b.segments, b.harden_normals = w, seg, True
        b.angle_limit = .6
    return o


def box(name, pos, dims, m, r=.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.name = name
    o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = rot
    return finish(o, m, r)


def cyl(name, pos, r, h, m, axis='z', bevel=.02, n=64):
    rot = {'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=pos, rotation=rot)
    o = bpy.context.object
    o.name = name
    return finish(o, m, bevel)


def lathe_x(name, prof, m, nth, knurl=None):
    """Surface of revolution about the wheel axis. prof is [(x, r)], knurl(theta, x) adds height."""
    cy, cz = shape.WHEEL_Y, shape.WHEEL_Z
    prof = np.array(prof, float)
    th = np.linspace(0, 2 * np.pi, nth, endpoint=False)
    T, X = np.meshgrid(th, prof[:, 0], indexing='ij')
    R = np.broadcast_to(prof[:, 1], T.shape).copy()
    if knurl:
        R = R + knurl(T, X)
    v = np.stack([X, cy + R * np.sin(T), cz + R * np.cos(T)], -1).reshape(-1, 3)
    k = len(prof)
    i, j = np.meshgrid(np.arange(nth), np.arange(k - 1), indexing='ij')
    a, b = i * k + j, ((i + 1) % nth) * k + j
    q = np.stack([a, b, b + 1, a, b + 1, a + 1], -1).reshape(-1, 3)
    o = add_mesh(name, v, q[:, ::-1], m)
    return o


def rounded(x0, x1, r0, r, e, n=5):
    """Half profile of a ring with rounded shoulders."""
    a = np.linspace(0, np.pi / 2, n)
    left = [(x0, r0)] + [(x0 + e - e * math.cos(t), r - e + e * math.sin(t)) for t in a]
    right = [(x1 - e + e * math.sin(t), r - e + e * math.cos(t)) for t in a] + [(x1, r0)]
    return left, right


def wheel(M, dense=1.):
    W, R = shape.WHEEL_W, shape.WHEEL_R
    out = []
    # Two machined bands with a diamond knurl and a slim blue ring between them.
    for s in (-1, 1):
        x0, x1 = sorted((s * .045, s * W / 2))
        l, r = rounded(x0, x1, R - .16, R, .035)
        mid = [(x, R) for x in np.linspace(x0 + .036, x1 - .036, int(26 * dense))]

        def knurl(t, x, x0=x0, x1=x1):
            k = 44
            u = np.abs(((t * k / (2 * np.pi) + x * 6.6) % 1) - .5) * 2
            v = np.abs(((t * k / (2 * np.pi) - x * 6.6) % 1) - .5) * 2
            fade = np.clip(np.minimum(x - x0, x1 - x) / .03 - 1, 0, 1)
            return -.034 * fade * (1 - np.clip(np.minimum(u, v) * 2.2, 0, 1))
        out.append(lathe_x('Tread', l + mid + r, M['wheel'], int(1280 * dense), knurl))
    l, r = rounded(-.045, .045, R - .2, R - .03, .02)
    out.append(lathe_x('Ring', l + r, M['blue'], 160))
    out.append(cyl('Hub', (0, shape.WHEEL_Y, shape.WHEEL_Z), R - .15, W - .1, M['black'], 'x', .03, 96))
    for s in (-1, 1):
        out.append(cyl('Hub cap', (s * (W / 2 - .045), shape.WHEEL_Y, shape.WHEEL_Z), .62, .04, M['darkmetal'], 'x', .015, 96))
    return out


def text(name, body, pos, size, m, font=None, mirror=True, track=1.0, align='CENTER'):
    c = bpy.data.curves.new(name, 'FONT')
    c.body, c.size, c.extrude, c.align_x, c.space_character = body, size, .002, align, track
    if font and Path(font).exists():
        c.font = bpy.data.fonts.load(str(font), check_existing=True)
    o = bpy.data.objects.new(name, c)
    o.location = pos
    o.rotation_euler = (math.pi, 0, 0) if mirror else (0, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    c.materials.append(m)
    return o


def flat(name, polys, m, z, h=.004):
    """Thin printed shape on the underside from closed 2D polygons."""
    out = []
    for p in polys:
        n = len(p)
        d = bpy.data.meshes.new(name)
        d.from_pydata([(x, y, z) for x, y in p], [], [tuple(range(n))])
        o = bpy.data.objects.new(name, d)
        bpy.context.scene.collection.objects.link(o)
        d.materials.append(m)
        out.append(o)
    return out


PART_MAT = {'Shell': 'shell', 'ClickL': 'shell', 'ClickR': 'shell', 'Spine': 'spine', 'Dpi': 'spine', 'Led': 'led',
            'SideA': 'side', 'SideB': 'side', 'Liner': 'liner', 'Accent': 'accent', 'Base': 'base', 'Feet': 'ptfe',
            'Symbol': 'symbol'}


def exterior(M, npz=None, dense=1.):
    data = np.load(npz or HERE / 'parts.npz')
    P = {}
    for k, m in PART_MAT.items():
        P[k] = [add_mesh(k, data[k + '_v'], data[k + '_f'], M[m], data[k + '_n'])]
    P['Wheel'] = wheel(M, dense)
    P['Port'] = [box('Port', (0, 5.50, .99), (1.1, .5, .46), M['hole'], .04), box('USB', (0, 5.80, .99), (.56, .22, .06), M['darkmetal'], .015)]
    wy, W2 = shape.WHEEL_Y, .445          # dark well around the wheel, so nothing shows through
    P['Well'] = [box('Well', (0, wy, .80), (.93, 2.36, .05), M['hole'], 0)] + [
        box('Well', (s * W2, wy, 1.5), (.03, 2.36, 1.4), M['hole'], 0) for s in (-1, 1)] + [
        box('Well', (s * W2, wy - .75, 2.35), (.03, .86, .6), M['hole'], 0) for s in (-1, 1)] + [
        box('Well', (0, wy + s * 1.13, (.8 + t) / 2), (.9, .04, t - .8), M['hole'], 0) for s, t in ((-1, 3.06), (1, 2.22))]
    y0 = .35
    P['Sensor'] = [cyl('Lens well', (0, y0, .42), .46, .1, M['black'], bevel=.01), cyl('Lens ring', (0, y0, .335), .40, .05, M['blue'], bevel=.012),
                   cyl('Lens plate', (0, y0, .318), .345, .05, M['black'], bevel=.01), cyl('Lens', (0, y0, .30), .19, .06, M['glass'], bevel=.025)]
    P['Switch'] = [box('Switch bed', (0, -1.75, .27), (.56, 1.04, .05), M['black'], .01), box('Switch knob', (0, -1.55, .195), (.40, .46, .11), M['blue'], .05)]
    z = .0975
    k = .0088
    B = [(-50, 0), (-23.5, 0), (-3.5, 40), (-3.5, 82), (-10, 82)]
    mark = [[(s * x * k, -3.12 - (41 - y) * k) for x, y in B] for s in (1, -1)]
    f = HERE / 'font.ttf'
    P['Label'] = flat('Mark', mark, M['print'], z) + [
        text('Label', 'X1 PRO', (0, 1.80, z), .34, M['print'], f, track=1.02),
        text('Label', 'WIRELESS PERFORMANCE MOUSE', (0, 2.08, z), .125, M['print'], f, track=1.12),
        text('Label', 'DESIGN CONCEPT  49 g', (0, 2.30, z), .125, M['print'], f, track=1.12)]
    return P


POSTS = [(1.5, 4.3), (1.75, -3.3)]


def interior(M, npz=None):
    """Parts that only show in the exploded view. Returns switch assembly, electronics and base extras."""
    data = np.load(npz or HERE / 'parts.npz')

    def part(k, m):
        return add_mesh(k, data[k + '_v'], data[k + '_f'], m, data[k + '_n'])
    pcb = mat('Circuit board', (.010, .024, .085), .34, .1)
    gold = mat('Gold', (.80, .50, .13), .24, 1)
    trace = mat('Trace', (.035, .09, .30), .34, .4)
    white = mat('White nylon', (.62, .64, .67), .4)
    cell = mat('Cell wrap', (.42, .44, .47), .32, .85)
    chip = mat('Chip', (.008, .0085, .01), .36)
    f = HERE / 'font.ttf'

    A = [part('Frame', mat('Chassis', (.21, .22, .24), .36, 1))]
    for s in (-1, 1):
        x = s * 1.55
        A += [box('Switch body', (x, 2.9, 1.66), (.62, 1.28, .40), M['black'], .03), box('Switch lid', (x, 2.9, 1.98), (.60, 1.26, .26), white, .035),
              box('Plunger', (x, 3.24, 2.13), (.17, .28, .14), M['blue'], .03)]
        A += [box('Leg', (x, y, 1.28), (.05, .14, .34), gold, .008) for y in (2.45, 2.9, 3.35)]
        A += [box('Axle bracket', (s * .47, shape.WHEEL_Y, 1.62), (.10, .62, .72), M['black'], .03),
              cyl('Axle', (s * .47, shape.WHEEL_Y, shape.WHEEL_Z), .13, .16, M['metal'], 'x', .02, 32)]
        A += [cyl('Screw', (s * x, y, 1.48), .13, .06, M['metal'], 'z', .02, 32) for x, y in POSTS]
    A.append(box('Encoder', (.72, shape.WHEEL_Y, 1.72), (.30, .62, .62), M['blue'], .03))
    for y in (-1.15, .72):
        A += [box('Side switch', (-2.12, y, 1.70), (.34, .62, .42), M['black'], .03), box('Side plunger', (-2.31, y, 1.74), (.08, .18, .16), M['blue'], .02)]
    A += [box('Flex cable', (-2.0, -.22, 1.49), (.16, 1.5, .02), gold, 0), box('DPI switch', (0, 1.28, 1.66), (.42, .42, .40), M['black'], .03),
          cyl('DPI plunger', (0, 1.28, 1.90), .11, .12, M['blue'], 'z', .02, 32)]

    B = [part('Board', pcb)]
    top = .872
    B += [box('Cell', (0, -2.85, 1.12), (2.55, 2.75, .46), cell, .10), box('Cell band', (0, -4.0, 1.12), (2.57, .42, .47), M['blue'], .09)]
    B += [text('Cell print', 'VYRO', (0, -2.9, 1.352), .52, chip, f, mirror=False, track=1.05),
          text('Cell print', 'Li-Po  300 mAh  3.7 V', (0, -3.35, 1.352), .17, chip, f, mirror=False, track=1.05)]
    B += [box('Sensor', (0, .35, top + .11), (1.12, 1.02, .22), chip, .025), cyl('Sensor eye', (0, .35, top + .225), .2, .02, M['glass'], 'z', .005, 48),
          box('Radio shield', (-1.32, -.72, top + .08), (1.05, .9, .16), M['metal'], .02), box('Controller', (1.28, -.62, top + .05), (.78, .78, .10), chip, .012),
          box('Memory', (1.42, .72, top + .045), (.42, .52, .09), chip, .01), box('Charger', (-1.42, .66, top + .045), (.40, .40, .09), chip, .01)]
    for i in range(6):
        for s in (-1, 1):
            B += [box('Pin', (s * .60, -.03 + i * .152, top + .02), (.12, .055, .03), gold, 0)]
    for i in range(8):
        k = -.92 + i * .086
        B += [box('Pin', (.86, k, top + .015), (.07, .04, .025), gold, 0), box('Pin', (1.70, k, top + .015), (.07, .04, .025), gold, 0)]
    rng = np.random.default_rng(4)
    for i in range(46):
        s = -1 if i % 2 else 1
        x, y = s * (.85 + .19 * (i // 2 % 6)), 1.45 + .36 * (i // 12) + (i // 2 % 2) * .13
        w = .13 if i % 5 else .2
        B.append(box('Passive', (x, y, top + .025), (w, .07, .05), [chip, white, M['blue']][int(rng.integers(0, 3) == 2) if i % 7 else 1], .006))
    for s in (-1, 1):
        for i in range(5):
            B.append(box('Trace', (s * (.72 + i * .085), 3.45 - i * .07, top + .002), (.03, 1.9 - i * .14, .008), trace, 0))
        B += [cyl('Pad', (s * x, y, top), .25, .012, gold, 'z', 0, 48) for x, y in POSTS]
        for y in (2.45, 2.9, 3.35):
            B.append(cyl('Socket', (s * 1.55, y, top + .005), .10, .03, gold, 'z', .005, 32))
    for x0, y0, w, h in [(-1.32, -.72, 1.25, 1.1), (1.28, -.62, 1.12, 1.12), (0, .35, 1.5, 1.24)]:
        for sx, sy, bw, bh in [(0, h / 2, w, .018), (0, -h / 2, w, .018), (w / 2, 0, .018, h), (-w / 2, 0, .018, h)]:
            B.append(box('Silkscreen', (x0 + sx, y0 + sy, top + .001), (bw, bh, .006), white, 0))
    B += [box('USB-C', (0, 4.72, top + .15), (.88, .70, .31), M['metal'], .13), box('USB-C mouth', (0, 5.06, top + .15), (.66, .06, .13), M['black'], .05)]

    C = [part('Ribs', M['base'])]
    for s in (-1, 1):
        for x, y in POSTS:
            C += [cyl('Post', (s * x, y, .50), .17, .62, M['base'], 'z', .02, 40), cyl('Insert', (s * x, y, .815), .10, .03, gold, 'z', .005, 32)]
    C += [cyl('Lens seat', (0, .35, .42), .64, .10, M['black'], 'z', .03, 64), cyl('Lens top', (0, .35, .45), .34, .04, M['glass'], 'z', .012, 64)]
    return A, B, C


def layers(M, P, npz=None):
    """Upper shell, switch assembly, sensor and electronics, base and feet."""
    A, B, C = interior(M, npz)
    g = lambda *k: [o for n in k for o in P[n]]
    return [g('Shell', 'ClickL', 'ClickR', 'Spine', 'Dpi', 'Led', 'SideA', 'SideB', 'Symbol'), g('Wheel') + A,
            B, g('Base', 'Accent', 'Feet', 'Sensor', 'Switch', 'Label') + C]


# ---------------------------------------------------------------- Studio
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 4, 2, 3, 2
    c.use_adaptive_sampling, c.adaptive_threshold = True, .03
    c.use_denoising = False
    c.seed = 11
    sc.render.film_transparent = True
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('Studio')
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.72, .80, 1, 1)
    bg.inputs[1].default_value = .14
    return sc


# name, position, aims at, (width, height), power, colour
LIGHTS = [
    ('Key softbox', (-6, 9, 13), (0, 0, 1.5), (7, 5), 2500, (1, .985, .96)),
    ('Right strip', (12, 0, 5), (0, 0, 1.6), (1.8, 15), 2100, (.92, .95, 1)),
    ('Tail light', (2, -13, 7), (0, 0, 1.6), (12, 2.2), 620, (1, 1, 1)),
    ('Left strip', (-12, -5, 3), (0, 0, 1.4), (1.6, 12), 640, (.84, .90, 1)),
    ('Under fill', (3, 4, -11), (0, 0, 1), (9, 9), 420, (.80, .87, 1)),
]


def lights(gain=1.):
    rig = bpy.data.objects.new('Studio rig', None)
    bpy.context.scene.collection.objects.link(rig)
    for name, loc, aim, (w, h), power, col in LIGHTS:
        d = bpy.data.lights.new(name, 'AREA')
        d.shape, d.size, d.size_y, d.energy, d.color = 'RECTANGLE', w, h, power * gain, col
        o = bpy.data.objects.new(name, d)
        o.location = loc
        o.rotation_euler = (Vector(aim) - o.location).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.scene.collection.objects.link(o)
        o.parent = rig
    return rig


def camera(name='Camera'):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    return cam


def aim(cam, pos, target, lens=None, ortho=None, roll=0):
    cam.location = Vector(pos)
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = (Vector(target) - cam.location).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), math.radians(roll))
    if ortho:
        cam.data.type, cam.data.ortho_scale = 'ORTHO', ortho
    else:
        cam.data.type, cam.data.lens = 'PERSP', lens


def orbit(az, el, dist, target=(0, 0, 1.6)):
    """Azimuth 0 looks at the tail, 90 at the left (thumb) side, 180 at the nose."""
    a, e = math.radians(az), math.radians(el)
    return Vector(target) + dist * Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
