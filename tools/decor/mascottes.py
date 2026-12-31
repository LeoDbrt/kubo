"""La pieuvre de Kubo, sur fond transparent. Une pose par situation : cubes, joie, prof, triste, championne, chrono, cherche.
Pour l'icône : logo-k, logo-visage (image carrée), et logo-cube, le cube sans la pieuvre."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils import Matrix, Vector, Euler
out, what, scale, samples = args[0], args[1], float(args[2]), int(args[3])
logo = what.startswith('logo')
start(int(800 * scale), int((800 if logo else 860) * scale), samples, clear=True)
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

K = [1, 0, 1, 1, 1, 0, 1, 0, 1]
def cube(at, size, rot, turn=0, k=False):
    """Un cube mélangé ; `k` : la face avant porte un K doré, comme sur le premier logo."""
    base = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(size / 3, 4)
    ms, core = {c: mat('f' + c, v, .2, coat=.8) for c, v in COL.items()}, mat('coeur', '#0d2f7a' if k else '#10131c', .4)
    ms['on'], ms['off'], ms['side'] = mat('k', '#ffc400', .3, emit=.28, coat=.6), mat('k0', '#1746b8', .3, coat=.6), mat('k1', '#f4f9ff', .16, coat=1)
    r = np.random.default_rng(7)
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                g = base @ (Matrix.Rotation(turn, 4, 'Z') if z == 1 else Matrix()) @ Matrix.Translation((x, y, z))
                box('c', (0, 0, 0), (.97, .97, .97), core, .1).matrix_world = g
                for n in ((0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0), (1, 0, 0), (-1, 0, 0)):
                    if sum(a * b for a, b in zip((x, y, z), n)) != 1: continue
                    box('s', (0, 0, 0), tuple(.12 if v else .88 for v in n), ms[('on' if K[(1 - z) * 3 + x + 1] else 'off') if n[1] == -1 else 'side'] if k else ms['UDFBRL'[r.integers(6)]], .055).matrix_world = g @ Matrix.Translation([v * .47 for v in n])

if what == 'logo-cube':
    cube((0, 0, 0), 2, (0, 0, math.radians(38)), k=True)
    camera((0, -12, 7.2), (0, 0, -.06), 17.5); light('SUN', (-6, -14, 14), (0, 0, 0), 2, .2, '#fff3dc'); light('AREA', (-6, -4, 5), (0, 0, 0), 300, 4); light('AREA', (6, -3, 3), (0, 0, 0), 260, 4, '#bfe2ff')
    render(out); sys.exit()
skin, spot = mat('peau', '#8a6bff', .28, coat=.7), mat('taches', '#c9b8ff', .35, coat=.5)
gold, white, dark, red = mat('or', '#ffc21f', .2, metal=.5, coat=.7), mat('blanc', '#f4f8fd', .22, coat=.6), mat('nuit', '#1d2a55', .3, coat=.6), mat('bouche', '#7a1f4d', .4)
# Les deux bras de devant : (gauche, droite), points donnés pour la droite puis retournés.
UP = [(.5, -.25, .95), (1.05, -.5, .95), (1.3, -.6, 1.4), (1.12, -.62, 1.78)]
HIGH = [(.5, -.25, .95), (1.1, -.45, 1.1), (1.38, -.5, 1.75), (1.2, -.5, 2.4)]
DOWN = [(.5, -.25, .95), (.95, -.55, .8), (1.1, -.75, .42), (.92, -.9, .2)]
HIP = [(.5, -.25, .95), (1.1, -.45, 1.12), (1.2, -.62, .8), (.78, -.78, .72)]
HOLD = [(.5, -.25, .95), (1.02, -.6, .92), (1.22, -.85, 1.15), (1.16, -.95, 1.42)]
HUG = [(.5, -.25, .95), (1.18, -.55, .95), (1.2, -1.3, .85), (.66, -1.85, .76)]
left, right = {'logo-k': (HUG, HUG), 'logo-visage': (HIGH, HIGH), 'cubes': (UP, UP), 'joie': (HIGH, HIGH), 'prof': (HIP, UP), 'triste': (DOWN, DOWN), 'championne': (HIP, HIGH), 'chrono': (HIGH, HOLD), 'cherche': (HIP, HOLD)}[what]
arms = []
for i in range(8):
    a = math.pi * (i + .5) / 4 - math.pi / 2; x, y = math.cos(a), math.sin(a)
    arms += limb([(x * .4, y * .4, .85), (x * .95, y * .85, .38), (x * 1.4, y * 1.2, .2), (x * 1.62, y * 1.35, .5 if what != 'triste' else .16)], .27, .07, 9)
for s, pts in ((-1, left), (1, right)): arms += limb([(s * x, y, z) for x, y, z in pts], .22, .08, 9)
body = blob('corps', [((0, 0, 1.75), (.98, .9, .98)), ((0, 0, .98), (.66, .62, .5)), *arms], skin)
cheeks(body, .62, 1.42, .12, '#ff8fb8')
for x, z, r in ((-.42, 2.3, .13), (-.18, 2.5, .08), (.5, 2.28, .1)):
    if what in ('prof', 'championne') and z > 2.4: continue
    p, n = front(body, x, z); ball(p, (r, r * .2, r), spot, n.to_track_quat('-Y', 'Z').to_euler())

def arc(x, z, w, h, r=.034, m=ink): tube('arc', [tuple(front(body, x + w * t, z + h * (1 - t * t), .012)[0]) for t in np.linspace(-1, 1, 24)], r, m)
def laugh(z, w, h):
    """Une bouche grande ouverte, avec la langue."""
    p, n = front(body, 0, z); q = n.to_track_quat('-Y', 'Z').to_euler()
    ball(p, (w, .07, h), red, q); ball(p + n * .035 + Vector((0, 0, -h * .5)), (w * .6, .055, h * .4), mat('langue', '#ff7d9c', .4), q)
def ring(at, r, thick, m, rot=(0, 0, 0)):
    o = lathe('anneau', curve([(r - thick, 0), (r, thick), (r + thick, 0), (r, -thick), (r - thick, 0)]), [m]); o.matrix_world = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4(); return o

if what in ('joie', 'championne', 'logo-visage'):
    for s in (-1, 1): arc(s * .36, 1.62, .17, .2)
    laugh(1.3, .19, .14)
else:
    eyes(body, .36, 1.68, .17, 1.3, white=True)
    if what == 'triste':
        smile(body, .17, 1.24, -.09, .026)
        for s in (-1, 1): tube('sourcil', [tuple(front(body, s * x, z, .03)[0]) for x, z in ((.18, 2.14), (.36, 2.07), (.52, 1.97))], .032, ink)
        p, n = front(body, .52, 1.37); ball(p + n * .03, (.07, .05, .1), mat('larme', '#7fd6ff', .05, coat=1))
    else: smile(body, .2, 1.36, .1, .026)
if what == 'logo-k': cube((0, -1.5, .72), 1.05, (0, 0, 0), k=True)
if what == 'cubes':
    cube((-1.18, -.66, 2.12), .56, (.3, .2, .5), .4); cube((1.2, -.66, 2.12), .56, (.2, -.3, .2), 0); cube((0, -1.35, .42), .56, (0, 0, .7), .3)
if what == 'prof':
    # Le chapeau carré, les lunettes, la baguette.
    lathe('calotte', curve([(.02, .28), (.5, .26), (.56, .1), (.58, -.12)]), [dark], (0, 0, 2.6))
    box('plateau', (0, 0, 2.9), (1.32, 1.32, .07), dark, .03, (.06, -.05, .62)); ball((0, 0, 2.96), .06, gold)
    tube('cordon', curve([(0, 0, 2.97), (.4, -.45, 2.95), (.62, -.6, 2.8), (.64, -.62, 2.5)]), .02, gold); ball((.64, -.62, 2.44), (.06, .06, .12), gold)
    for s in (-1, 1): p, n = front(body, s * .36, 1.68); ring(p + n * .1, .32, .028, gold, n.to_track_quat('Z', 'Y').to_euler())
    a, _ = front(body, 0, 1.7); tube('pont', [(-.07, a.y - .1, 1.72), (0, a.y - .13, 1.75), (.07, a.y - .1, 1.72)], .024, gold)
    tube('baguette', [(1.02, -.66, 1.5), (1.42, -.72, 2.85)], .035, mat('bois', '#ffb648', .35, coat=.5)); ball((1.42, -.72, 2.87), .07, white)
if what == 'championne':
    # La couronne et la coupe.
    t = np.linspace(0, 2 * np.pi, 160, endpoint=False); h = .2 + .2 * np.abs(((t * 6 / (2 * np.pi)) % 1) * 2 - 1)
    P = np.concatenate([np.c_[.5 * np.cos(t), .5 * np.sin(t), 0 * t], np.c_[.58 * np.cos(t), .58 * np.sin(t), h]])
    o = add('couronne', P, grid(2, 160), [gold], smooth=False); o.location = (0, -.05, 2.6); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .06
    for i in range(6): a = i * math.pi / 3; ball((.58 * math.cos(a), .58 * math.sin(a) - .05, 3.03), .06, white); ball((.55 * math.cos(a + .5), .55 * math.sin(a + .5) - .05, 2.72), .06, mat('gemme', ['#ea2f3c', '#1f6fe8', '#17b45a'][i % 3], .1, coat=1))
    o = lathe('coupe', curve([(.0, .0), (.2, .0), (.2, .07), (.06, .12), (.05, .26), (.2, .38), (.3, .6), (.32, .8), (.28, .8), (.2, .5), (.0, .42)]), [gold]); o.location = (1.18, -.55, 2.42)
    for s in (-1, 1): ring((1.18 + s * .33, -.55, 3.02), .12, .028, gold, (math.pi / 2, 0, 0))
if what == 'chrono':
    tip = Matrix.Translation((1.12, -1.0, 1.78)) @ Matrix.Rotation(-.12, 4, 'Y') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(.32, 4)
    def on(o): o.matrix_world = tip @ o.matrix_world
    on(lathe('boitier', curve([(0, -.35), (1.1, -.35), (1.35, -.2), (1.42, 0), (1.35, .2), (1.18, .3), (1.1, .22)]), [mat('bleu', '#1f74ff', .16, coat=1)])); on(lathe('cadran', [(0, .2), (1.12, .2)], [white]))
    for i in range(12): o = box('repere', (0, 0, 0), (.08, .2, .05), dark, .01); o.matrix_world = tip @ Matrix.Rotation(i * math.pi / 6, 4, 'Z') @ Matrix.Translation((0, .84, .23))
    for a, L, m in ((-.8, .76, red), (.7, .48, dark)): o = box('aiguille', (0, 0, 0), (.1, L, .06), mat('r', '#ff3d4d', .2) if m is red else m, .02); o.matrix_world = tip @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, L / 2, .3))
    o = box('couronne', (0, 0, 0), (.5, .42, .4), gold, .08); o.matrix_world = tip @ Matrix.Translation((0, 1.62, 0))
if what == 'cherche':
    at = Vector((1.0, -1.12, 1.98)); ring(at, .4, .05, gold, (math.pi / 2, 0, -.12))
    o = lathe('verre', [(0, 0), (.38, 0)], [mat('verre', '#cfeeff', .02, coat=1, trans=.92)]); o.matrix_world = Matrix.Translation(at) @ Euler((math.pi / 2, 0, -.12)).to_matrix().to_4x4()
    tube('manche', [tuple(at + Vector((.1, 0, -.42))), tuple(at + Vector((.24, .02, -.95)))], .06, dark)
    cube((-1.02, -1.15, .4), .56, (0, 0, .5), .3)
turn, look, dist = .0, 1.42 if what in ('cubes', 'triste', 'cherche', 'chrono') else 1.52, 10.6

# On tourne la caméra et la lumière plutôt que le personnage.
def around(x, y, z): return (x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn), z)
if logo:
    look, fov = {'logo-k': (1.15, 19.3), 'logo-visage': (1.62, 15.5)}[what]
    camera((0, -dist, 2.9), (0, 0, look), fov)
else: camera(around(0, -dist, 2.5), (0.12, 0, look), 19.5)
light('SUN', around(-9, -14, 18), (0, 0, 1), 1.7, .2, '#fff3dc')
light('AREA', around(-4, -5, 5), (0, 0, 1.5), 170, 4, '#ffffff'); light('AREA', around(5, 4, 5), (0, 0, 1.5), 420, 3, '#9fd6ff')
render(out)
