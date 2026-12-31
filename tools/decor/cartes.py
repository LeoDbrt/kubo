"""Les illustrations des cartes de l'accueil, sur fond transparent : lecons, chrono, algos, et Kubo tout seul."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
from mathutils import Matrix, Vector, Euler
out, what, scale, samples = args[0], args[1], float(args[2]), int(args[3])
W, H = {'algos': (900, 1100), 'kubo': (420, 380)}.get(what, (800, 760))
start(int(W * scale), int(H * scale), samples, clear=True)
sky('#8fc2f5', '#f2f8ff', .55)
white, dark = mat('blanc', '#f1f6fc', .25, coat=.5), mat('noir', '#141a2b', .3, coat=.5)
gold = mat('or', '#ffc21f', .22, metal=.55, coat=.6)
KUBO = {'U': '#f6f8fb', 'D': '#ffd21a', 'F': '#17b45a', 'B': '#1f6fe8', 'R': '#ea2f3c', 'L': '#ff8a1c'}

def stage(tint, glow, r=2.6):
    w, g, t = white, mat('lueur', glow, emit=2.5), mat('teinte', tint, .25, coat=.8)
    pr = curve([(0, .3), (.72, .3), (.8, .28), (.86, .12), (.95, .1), (1.05, .02), (1.12, -.1), (1.0, -.22), (1.2, -.24), (1.42, -.3), (1.46, -.42), (1.3, -.52)])
    lathe('scene', pr * [r, 1.9], [w, t], (0, 0, 0), [1 if .86 * r < a * r < .97 * r else 0 for a, _ in pr[:-1]])
    lathe('trait', [(r * .7, .58), (r * .715, .6), (r * .73, .58)], [g]); lathe('trait2', [(r * 1.28, -.4), (r * 1.3, -.37), (r * 1.32, -.42)], [g])

def cube3(at, size, rot, turn=None, one=None):
    """Un 3×3 brillant ; `turn` = angle de la couche du haut."""
    base = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(size / 3, 4)
    m = {k: (one or mat('f' + k, v, .22, coat=.8)) for k, v in KUBO.items()}
    core = mat('coeur', '#10131c', .4) if not one else one
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                if not (x or y or z): continue
                spin = Matrix.Rotation(math.radians(turn), 4, 'Z') if turn and z == 1 else Matrix()
                o = box('c', (0, 0, 0), (.97, .97, .97), core, .1); o.matrix_world = base @ spin @ Matrix.Translation((x, y, z))
                for f, n in (('U', (0, 0, 1)), ('D', (0, 0, -1)), ('F', (0, -1, 0)), ('B', (0, 1, 0)), ('R', (1, 0, 0)), ('L', (-1, 0, 0))):
                    if (x, y, z)[max(range(3), key=lambda i: abs(n[i]))] != sum(n): continue
                    d = tuple(.12 if v else .9 for v in n)
                    s = box('s', (0, 0, 0), d, m[f], .055)
                    s.matrix_world = base @ spin @ Matrix.Translation((x + n[0] * .47, y + n[1] * .47, z + n[2] * .47))

def buddy(at, size, rot):
    """Kubo : un cube jaune qui flotte, deux yeux, deux mains rondes."""
    base = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Scale(size, 4)
    y, d, w = mat('jaune', '#ffcb12', .18, coat=1), mat('oeil', '#1b2340', .12, coat=1), mat('eclat', '#ffffff', .1, emit=1.2)
    pink = mat('joue', '#ff9a4d', .4)
    b = box('corps', (0, 0, 0), (1, 1, 1), y, .24); b.matrix_world = base
    def ball(p, s, m):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1); o = bpy.context.object; bpy.ops.object.shade_smooth()
        o.data.materials.append(m); o.matrix_world = base @ Matrix.Translation(p) @ Matrix.Diagonal((*s, 1))
    for sx in (-1, 1):
        ball((sx * .19, -.49, .08), (.075, .035, .13), d); ball((sx * .19 + .025, -.525, .135), (.026, .012, .036), w)
        ball((sx * .33, -.485, -.09), (.07, .02, .042), pink)
    ball((-.78, -.12, .1), (.17, .17, .17), y); ball((.76, -.2, .42), (.17, .17, .17), y)
    arc = [base @ Vector((.1 * math.sin(a), -.505, -.075 - .075 * math.cos(a))) for a in np.linspace(-1.15, 1.15, 20)]
    tube('sourire', arc, .021 * size, d)
    # Un éclair d'angle sur la tête : la case qui tourne.
    t = box('case', (0, 0, 0), (.5, .5, .08), mat('case', '#ffffff', .3), .035); t.matrix_world = base @ Matrix.Translation((0, 0, .52))

def confetti(n, box_, seed=3):
    r = np.random.default_rng(seed)
    ms = [mat('k', c, .3, coat=.5) for c in ('#ffd21a', '#29d17c', '#ff5a5f', '#7fdcff', '#ffffff')]
    for i in range(n):
        p = [r.uniform(a, b) for a, b in box_]; s = r.uniform(.07, .16)
        box('conf', p, (s, s, s * .25), ms[i % 5], .015, tuple(r.uniform(0, 6, 3)))

if what == 'lecons':
    stage('#33c793', '#7dffd0')
    green = mat('vert', '#25c08a', .25, coat=.7)
    # Un livre debout, ouvert en éventail.
    pages = 15
    for i in range(pages):
        a = math.radians(-168 + 156 * i / (pages - 1)); cover = i in (0, pages - 1); h = 2.5 if cover else 2.3
        L = 1.75; bend = .24 * math.sin((i / (pages - 1) - .5) * 3)
        u = np.linspace(0, 1, 16); ang = a + bend * u
        x = np.cumsum(np.r_[0, np.cos(ang[1:]) * L / 15]); y = np.cumsum(np.r_[0, np.sin(ang[1:]) * L / 15])
        P = np.concatenate([np.c_[x, y + .55, np.full(16, z)] for z in (.62, .62 + h)])
        o = add('page', P, grid(2, 16, wrap=False), [green if cover else white]); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .09 if cover else .035; s.offset = 0
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=.36, location=(0, .5, 3.65)); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(mat('boule', '#37b7ff', .08, coat=1))
    lathe('anneau', curve([(.52, 0), (.6, .05), (.66, 0), (.6, -.05), (.52, 0)]), [gold], (0, 0, 0)).matrix_world = Matrix.Translation((0, .5, 3.65)) @ Matrix.Rotation(.45, 4, 'Y')
    cube3((1.95, -1.0, 1.02), .85, (.1, 0, .5)); cube3((-2.0, -.75, .95), .7, (0, 0, -.4))
    camera((0, -13, 6.2), (0, 0, 1.45), 33)
elif what == 'chrono':
    stage('#2f86ff', '#8fe6ff')
    # Un anneau qui monte en spirale autour du chrono.
    for k in range(2):
        t = np.linspace(0, 1, 90); a = t * 2 * math.pi * 1.1 + k * math.pi; r = 2.35 - .5 * t; z = .7 + 1.7 * t + .1 * k
        o = np.c_[r * np.cos(a), r * np.sin(a), z]; inn = np.c_[(r - .34) * np.cos(a), (r - .34) * np.sin(a), z + .08]
        P = np.stack([o, inn], 1).reshape(-1, 3)
        s = add('spirale', P, grid(90, 2, wrap=False), [white]); m = s.modifiers.new('s', 'SOLIDIFY'); m.thickness = .09
        tube('fil', o + [0, 0, .06], .03, mat('fil', '#7fe3ff', emit=2.5))
    blue = mat('bleu', '#1f74ff', .16, coat=1)
    tip = Matrix.Translation((0, 0, 2.15)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Rotation(0, 4, 'Z')
    def on(o): o.matrix_world = tip @ o.matrix_world
    on(lathe('boitier', curve([(0, -.35), (1.1, -.35), (1.35, -.2), (1.42, 0), (1.35, .2), (1.18, .3), (1.1, .22)]), [blue]))
    on(lathe('cadran', [(0, .2), (1.12, .2)], [white])); on(lathe('cercle', curve([(1.02, .2), (1.06, .25), (1.12, .24)]), [gold]))
    for i in range(12):
        a = i * math.pi / 6; o = box('repere', (0, 0, 0), (.05, .2 if i % 3 == 0 else .12, .04), dark, .012); o.matrix_world = tip @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, .86, .23))
    red = mat('rouge', '#ff3d4d', .2, coat=1)
    for a, L, w, m in ((-.9, .78, .07, red), (.75, .5, .1, dark)):
        o = box('aiguille', (0, 0, 0), (w, L, .05), m, .02); o.matrix_world = tip @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, L / 2 - .08, .29))
    box('couronne', (0, 0, 3.78), (.42, .36, .34), gold, .08); box('col', (0, 0, 3.55), (.22, .22, .3), white, .05)
    for s in (-1, 1): box('bouton', (s * 1.06, 0, 3.24), (.26, .24, .3), red, .07, (0, s * .78, 0))
    cube3((1.95, -1.25, 1.0), .8, (0, 0, .6), one=gold)
    camera((0, -13, 5.4), (0, 0, 1.75), 33)
elif what == 'kubo':
    buddy((0, 0, 0), 2.6, (.04, -.1, .28))
    camera((0, -13, 1.4), (0, 0, .12), 24)
else:
    # Le cube géant dans ses anneaux, et Kubo devant.
    blue = mat('anneaub', '#e9f3ff', .15, metal=.2, coat=1)
    for r, a, b, m in ((3.05, 1.15, .35, blue), (3.45, 1.2, -.55, gold)):
        o = lathe('orbite', curve([(r - .09, 0), (r, .1), (r + .09, 0), (r, -.1), (r - .09, 0)]), [m]); o.matrix_world = Matrix.Translation((0, .4, 1.9)) @ Matrix.Rotation(b, 4, 'Y') @ Matrix.Rotation(a - 1.15 + .28, 4, 'X')
    cube3((0, .4, 1.9), 3.3, (.12, .1, .68), turn=28)
    buddy((1.55, -3.0, -1.0), 1.75, (.05, -.16, -.32))
    confetti(34, ((-3.6, 3.6), (-2.5, 1), (-2.4, 5.2)))
    camera((0, -17, 5.0), (0, 0, .9), 29)
light('SUN', (-14, -18, 26), (0, 0, 1), 1.7, .15, '#fff4e0')
light('AREA', (-6, -7, 7), (0, 0, 1.5), 230, 5, '#ffffff'); light('AREA', (7, 3, 5), (0, 0, 2), 380, 4, '#8fd0ff')
render(out)
