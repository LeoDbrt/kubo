"""Les mascottes, sur fond transparent : trex, trex-joie, pieuvre, renard."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils import Matrix, Vector, Euler
out, what, scale, samples = args[0], args[1], float(args[2]), int(args[3])
start(int(800 * scale), int(860 * scale), samples, clear=True)
sky('#8fc2f5', '#f4f9ff', .6)
ink, shine, pearl = mat('oeil', '#141b33', .08, coat=1), mat('eclat', '#ffffff', .1, emit=1.3), mat('perle', '#ffffff', .18, coat=.8)
COL = {'U': '#f6f8fb', 'D': '#ffd21a', 'F': '#17b45a', 'B': '#1f6fe8', 'R': '#ea2f3c', 'L': '#ff8a1c'}

def ball(at, r, m=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1)
    o = bpy.context.object; o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*(r if hasattr(r, '__len__') else (r, r, r)), 1))
    bpy.ops.object.shade_smooth()
    if m: o.data.materials.append(m)
    return o

def limb(points, r0, r1, n=10):
    """Une suite de boules : bras, queue, tentacule."""
    c = curve(points, n)
    return [(tuple(p), r0 + (r1 - r0) * i / (len(c) - 1)) for i, p in enumerate(c)]

def blob(name, parts, m, voxel=.028, soft=14):
    """Fond des boules ensemble en une seule peau lisse."""
    objs = [ball(p[0], p[1], None, p[2] if len(p) > 2 else (0, 0, 0)) for p in parts]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = o.modifiers.new('r', 'REMESH'); r.mode, r.voxel_size = 'VOXEL', voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations, s.factor = soft, .5
    bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.shade_smooth()
    o.data.materials.clear(); o.data.materials.append(m); return o

def front(o, x, z, lift=0):
    """Le point de la peau vu de face en (x, z)."""
    ok, p, n, _ = o.ray_cast(Vector((x, -9, z)), Vector((0, 1, 0)))
    assert ok, (o.name, x, z)
    return p + n * lift, n

def eyes(o, x, z, r, tall=1.25, white=False):
    for s in (-1, 1):
        p, n = front(o, s * x, z); q = n.to_track_quat('-Y', 'Z').to_euler()
        if white: ball(p, (r * 1.32, r * .45, r * 1.32 * tall), pearl, q)
        k = p + n * (r * .22 if white else 0) + Vector((-s * r * .16 if white else 0, 0, 0))
        ball(k, (r, r * .5, r * tall), ink, q)
        ball(k + n * r * .46 + Vector((r * .32, 0, r * .48)), r * .27, shine); ball(k + n * r * .46 + Vector((-r * .3, 0, -r * .4)), r * .13, shine)

def smile(o, w, z, drop, r=.022, m=None):
    tube('sourire', [tuple(front(o, x, z - drop * (1 - (x / w) ** 2), .004)[0]) for x in np.linspace(-w, w, 28)], r, m or ink)
def cheeks(o, x, z, r, color):
    m = mat('joue', color, .5)
    for s in (-1, 1): p, n = front(o, s * x, z); ball(p, (r, r * .22, r * .62), m, n.to_track_quat('-Y', 'Z').to_euler())

def cube(at, size, rot, turn=0):
    base = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(size / 3, 4)
    ms, core = {k: mat('f' + k, v, .2, coat=.8) for k, v in COL.items()}, mat('coeur', '#10131c', .4)
    r = np.random.default_rng(7)
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                g = base @ (Matrix.Rotation(turn, 4, 'Z') if z == 1 else Matrix()) @ Matrix.Translation((x, y, z))
                box('c', (0, 0, 0), (.97, .97, .97), core, .1).matrix_world = g
                for n in ((0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0), (1, 0, 0), (-1, 0, 0)):
                    if sum(a * b for a, b in zip((x, y, z), n)) != 1: continue
                    box('s', (0, 0, 0), tuple(.12 if v else .88 for v in n), ms['UDFBRL'[r.integers(6)]], .055).matrix_world = g @ Matrix.Translation([v * .47 for v in n])

if what.startswith('trex'):
    joy = what == 'trex-joie'
    green, light_, spike = mat('vert', '#3fcf5e', .36, coat=.4), mat('ventre', '#e6fbc0', .4, coat=.3), mat('crete', '#ffc81f', .25, coat=.8)
    body = blob('corps', [((0, .05, 1.0), (.62, .56, .78)), ((0, .02, 1.5), (.46, .42, .5)),
        ((0, -.08, 2.28), (.8, .7, .62)), ((0, -.55, 2.06), (.66, .56, .4)),
        ((-.42, 0, .5), (.34, .42, .46)), ((.42, 0, .5), (.34, .42, .46)), ((-.46, -.24, .16), (.29, .42, .17)), ((.46, -.24, .16), (.29, .42, .17)),
        *limb([(0, .4, .75), (.35, .95, .5), (.95, 1.15, .42), (1.4, .9, .7)], .44, .07, 9)], green)
    ball((0, -.17, .98), (.45, .44, .66), light_)
    for s in (-1, 1):
        blob('bras', limb([(s * .4, -.2, 1.45), (s * .78, -.4, 1.42), (s * .98, -.5, 1.74)] if joy else [(s * .46, -.3, 1.45), (s * .56, -.6, 1.3), (s * .36, -.86, 1.24)], .13, .095, 7), green, .02, 6)
        for k in (-1, 0, 1): ball((s * .46 + k * .15, -.62, .13), (.055, .07, .06), pearl)
    eyes(body, .42, 2.42, .17, 1.2, white=True); cheeks(body, .52, 2.02, .12, '#ff9f7a')
    smile(body, .4, 2.0, .13, .024)
    for x in (-.24, .24): p, n = front(body, x, 1.915); t = lathe('dent', [(.052, 0), (.045, -.04), (.0, -.12)], [pearl]); t.location = p + Vector((0, -.01, .01))
    for s in (-1, 1): p, n = front(body, s * .13, 2.27); ball(p, (.035, .02, .045), mat('narine', '#1c8a3b', .5))
    # La crête : de petites pointes arrondies, de la tête à la queue.
    for c, d, r in [((0, -.1, 2.2), (0, -.1, 1), .17), ((0, 0, 2.2), (0, .5, 1), .2), ((0, 0, 2.2), (0, 1, .45), .2), ((0, 0, 1.75), (0, 1, .1), .19), ((0, 0, 1.3), (0, 1, .15), .19), ((0, .45, .8), (0, .8, .9), .17),
                    ((.35, .95, .5), (0, .3, 1), .16), ((.7, 1.1, .45), (0, .15, 1), .14), ((1.05, 1.12, .46), (0, .1, 1), .11)]:
        d = Vector(d).normalized(); ok, p, n, _ = body.ray_cast(Vector(c) + d * 3, -d); assert ok
        o = lathe('pointe', curve([(r, -.1), (r * .8, .1), (r * .38, r * 1.35), (.0, r * 1.75)]), [spike]); o.scale = (.6, 1, 1); o.location = p; o.rotation_euler = d.to_track_quat('Z', 'X').to_euler()
        side = d.to_track_quat('Z', 'X') @ Vector((1, 0, 0)); o.scale = (.6, 1, 1) if abs(side.x) > .5 else (1, .6, 1)
    if not joy: cube((0, -1.08, 1.3), .62, (.35, .12, .5), .45)
    turn, look, dist = .42, 1.52, 10
elif what == 'pieuvre':
    skin, spot = mat('peau', '#8a6bff', .28, coat=.7), mat('taches', '#c9b8ff', .35, coat=.5)
    arms = []
    for i in range(8):
        a = math.pi * (i + .5) / 4 - math.pi / 2; x, y = math.cos(a), math.sin(a)
        arms += limb([(x * .4, y * .4, .85), (x * .95, y * .85, .38), (x * 1.4, y * 1.2, .2), (x * 1.62, y * 1.35, .5)], .27, .07, 9)
    for s in (-1, 1): arms += limb([(s * .5, -.25, .95), (s * 1.05, -.5, .95), (s * 1.3, -.6, 1.4), (s * 1.12, -.62, 1.78)], .22, .08, 9)
    body = blob('corps', [((0, 0, 1.75), (.98, .9, .98)), ((0, 0, .98), (.66, .62, .5)), *arms], skin)
    eyes(body, .36, 1.68, .17, 1.3, white=True); smile(body, .2, 1.36, .1, .026); cheeks(body, .62, 1.42, .12, '#ff8fb8')
    for x, z, r in ((-.42, 2.3, .13), (-.18, 2.5, .08), (.5, 2.28, .1)): p, n = front(body, x, z); ball(p, (r, r * .2, r), spot, n.to_track_quat('-Y', 'Z').to_euler())
    cube((-1.18, -.66, 2.12), .56, (.3, .2, .5), .4); cube((1.2, -.66, 2.12), .56, (.2, -.3, .2), 0); cube((0, -1.35, .42), .56, (0, 0, .7), .3)
    turn, look, dist = .0, 1.42, 10.6
else:
    fur, cream, dark = mat('roux', '#ff8427', .42, coat=.35), mat('creme', '#fff4e3', .45, coat=.25), mat('pattes', '#4a2a22', .4, coat=.3)
    body = blob('corps', [((0, .05, .82), (.5, .46, .66)), ((0, -.05, 1.95), (.84, .68, .64)), ((0, -.52, 1.78), (.36, .42, .27)), ((-.3, -.1, .3), (.24, .32, .3)), ((.3, -.1, .3), (.24, .32, .3)),
        *[((s * .56, .0, 2.42 + .1 * k), (.25 - .055 * k, .13 - .02 * k, .22)) for s in (-1, 1) for k in range(4)]], fur)
    ball((0, -.2, .86), (.33, .33, .5), cream)
    for s in (-1, 1):
        ball((s * .36, -.42, 1.72), (.36, .27, .27), cream, (0, 0, s * .5)); ball((s * .56, -.13, 2.52), (.13, .06, .2), dark)
        ball((s * .3, -.28, .13), (.22, .32, .14), dark); blob('bras', limb([(s * .42, -.18, 1.18), (s * .5, -.52, .98), (s * .3, -.74, 1.0)], .13, .11, 7), dark, .02, 6)
    ball((0, -.62, 1.76), (.32, .34, .22), cream); ball((0, -.95, 1.87), (.1, .07, .075), ink)
    head = blob('museau', [((0, -.62, 1.76), (.322, .342, .222))], cream, .02, 2)
    smile(head, .15, 1.72, .06, .018); eyes(body, .38, 2.06, .13, 1.35)
    blob('queue', limb([(.2, .4, .5), (.8, .7, .45), (1.2, .6, .95), (1.15, .5, 1.45)], .2, .36, 9), fur, .03, 14); blob('bout', limb([(1.17, .52, 1.42), (1.12, .48, 1.7), (.98, .42, 1.95)], .34, .1, 8), cream, .025, 10)
    cube((0, -.98, 1.06), .58, (.3, .1, .5), .45)
    turn, look, dist = .3, 1.45, 9.6

# On tourne la caméra et la lumière plutôt que le personnage.
def around(x, y, z): return (x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn), z)
camera(around(0, -dist, 2.5), (0.12, 0, look), 19.5)
light('SUN', around(-9, -14, 18), (0, 0, 1), 1.7, .2, '#fff3dc')
light('AREA', around(-4, -5, 5), (0, 0, 1.5), 170, 4, '#ffffff'); light('AREA', around(5, 4, 5), (0, 0, 1.5), 420, 3, '#9fd6ff')
render(out)
