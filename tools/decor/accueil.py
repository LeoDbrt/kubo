"""Le décor de l'accueil : une cité blanche au bord de l'eau, un socle pour le cube. Sortie couchée ou debout selon l'argument."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *
out, tall, scale, samples = args[0], args[1] == 'debout', float(args[2]), int(args[3])
W, H = (1000, 2000) if tall else (2200, 1012)
start(int(W * scale), int(H * scale), samples)
sky('#58a8f0', '#dff1ff', .86)
white, glass = mat('blanc', '#e4edf8', .3, coat=.35), mat('vitre', '#2f79b4', .06, metal=.35, coat=1)
deck, glow = mat('quai', '#dbe9f7', .35, coat=.3), mat('lueur', '#7fdcff', emit=2.2)
lawn = mat('jardin', '#8fd6c0', .7)
M = [two('coque', white, glass)]

# L'eau : bleue, brillante, à peine ridée.
sea = mat('mer', '#4aa3d8', .08, coat=.4)
n, l = sea.node_tree.nodes, sea.node_tree.links
b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
noise, mp, co, bump = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexCoord'), n.new('ShaderNodeBump')
mp.inputs['Scale'].default_value = (.5, 1.5, 1); noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 1.6, 5
bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .16, .3
l.new(co.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], noise.inputs[0]); l.new(noise.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal'])
add('mer', [(-900, -40, 0), (900, -40, 0), (900, 1500, 0), (-900, 1500, 0)], [(0, 1, 2, 3)], [sea])

# Le socle du cube : une vasque en rubans.
px, py = (0, 17) if tall else (-5.5, 17)
ring = curve([(0, 1.15), (.9, 1.15), (1.25, 1.2), (1.45, 1.75), (1.62, 1.95), (1.85, 1.9), (2.0, 1.62), (1.75, 1.2), (1.62, .95), (1.8, .75), (2.4, .72), (2.75, .6), (2.7, .4), (2.35, .25), (2.4, .1), (3.6, .12), (3.9, 0), (3.95, -.4)])
rr = ring[:-1]
which = [2 if a[0] < 1.05 else 1 if 1.6 < a[0] < 1.86 and .72 < a[1] < 1.3 else 0 for a in rr]
lathe('socle', ring, [white, glass, deck], (px, py, .1), which, tilt=.22, phase=2.4)
for r, z in ((1.12, 1.31), (3.1, .245)): lathe('trait', [(r, z), (r + .035, z + .012), (r + .07, z)], [glow], (px, py, 0))

# Le quai qui porte le socle et file vers la gauche.
def slab(name, pts, z, h, m, lip=.18):
    c = curve(pts + pts[:1], 18)[:-1]; k = len(c); mid = c.mean(0)
    rows = [(1, z - h), (1.012, z - lip), (1.0, z), (.985, z + .03), (.0, z + .03)]
    P = np.concatenate([np.c_[mid + (c - mid) * s, np.full(k, zz)] for s, zz in rows])
    return add(name, P, grid(len(rows), k), [m])
if tall:
    slab('quai', [(-9, 8), (-3, 9.5), (4, 10.5), (6.5, 15), (4.5, 21), (-1, 23), (-7, 22), (-12, 16)], .16, 1, white)
else:
    slab('quai', [(-26, 5), (-12, 7), (-4, 8.5), (-.6, 12.5), (-1.2, 18.5), (-5.5, 22.5), (-11, 23), (-20, 25), (-32, 18)], .16, 1, white)
    slab('quai2', [(-28, 20), (-16, 21), (-9, 23.5), (-8, 28), (-14, 33), (-30, 34)], .5, 1.4, white)

# La cité : de grandes coques qui se chevauchent.
eye = lambda *a: list(a)
if tall:
    city = [((-9, 34), (7, 5), 6.5, .35, 1.0), ((8.5, 40), (8, 6), 8, -.3, 2.2), ((-3, 58), (13, 8), 13, .3, 4), ((14, 66), (11, 8), 17, .2, .3), ((-20, 62), (12, 9), 19, .3, 5)]
else:
    city = [((-19, 33), (8.5, 5), 4.3, .4, .5), ((-34, 44), (13, 8), 12, .35, 5.6), ((-13, 52), (11, 6), 5.6, .35, 1.2), ((-34, 74), (17, 10), 17, .3, 4.2),
            ((-2, 72), (11, 6), 4.6, -.35, 2.2), ((-14, 104), (18, 9), 15, .25, .2), ((22, 128), (20, 7), 6.5, .3, 3.2), ((66, 190), (34, 10), 12, .3, 1), ((-15.5, 24.5), (4.4, 2.4), 2.0, .3, .2)]
for i, (at, r, h, sk, tu) in enumerate(city):
    shell(f'coque{i}', (*at, 0), r, h, M, [(.24, .10, tu - 1.4, 2), (.5, .10, tu + 4.4, 2), (.74, .055, tu - 1.9, 1)], skew=sk, turn=tu, lean=(.25 * math.cos(tu), 0))
# Des îlots en disques, avec un jardin.
isles = [(-4.6, 40, 1.5), (7, 33, 1.0), (1.5, 29, .8)] if tall else [(.5, 41, 2.4), (8.5, 52, 2.0), (-6.5, 36, 1.7), (22, 80, 3)]
for x, y, s in isles:
    lathe('ilot', [(a * s, z * s) for a, z in curve([(0, .78), (.7, .78), (.95, .8), (1.15, .62), (1.0, .46), (1.35, .4), (1.9, .42), (2.15, .3), (1.9, .16), (2.5, .1), (3.1, .1), (3.2, -.2)])], [white, lawn], (x, y, 0), None, tilt=.2, phase=x)
    lathe('pelouse', [(0, .84 * s), (.72 * s, .84 * s), (.76 * s, .8 * s)], [lawn], (x, y, .02))
# Des flèches élancées au loin.
for x, y, h, k in ([(3, 70, 30, 1), (-9, 80, 26, -1)] if tall else [(-6.5, 95, 40, 1), (-22, 80, 36, -1), (20, 140, 22, 1)]):
    t = np.linspace(0, 1, 60)
    prof = np.c_[3.4 * (1 - t) ** 2.6 + .05, h * t]
    o = lathe('fleche', prof, [white], (0, 0, 0)); o.location = (x, y, 0); o.scale = (1.5, .7, 1); o.rotation_euler = (0, .1 * k, 0)

# Une passerelle courbe au premier plan, à droite.
if not tall:
    path = curve([(40, 52, .4), (24, 38, 1.6), (15.5, 27, 2.6), (12.2, 18.5, 2.6), (9.6, 12, 1.4), (8.4, 6.5, -.6)], 24)
    d = np.gradient(path, axis=0); side = np.c_[-d[:, 1], d[:, 0], 0 * d[:, 0]]; side /= np.linalg.norm(side, axis=1)[:, None]
    prof = [(-1, 0), (-.9, .25), (-.78, .25), (-.72, .08), (.72, .08), (.78, .25), (.9, .25), (1, 0), (.5, -.3), (-.5, -.3)]
    P = np.stack([path + side * a + np.array([0, 0, z]) for a, z in prof], 1).reshape(-1, 3)
    add('passerelle', P, grid(len(path), len(prof)), [white])
    for s in (-.84, .84): tube('rampe', path + side * s + np.array([0, 0, .62]), .035, glow)
    for i in range(8, len(path), 13):
        p = path[i]; tube('pile', [(p[0], p[1], p[2] - .3), (p[0] + .25, p[1], p[2] * .4), (p[0] + .1, p[1], -.5)], .16, white)

# Des cubes de verre qui flottent.
crystal = mat('cristal', '#bfe6ff', .05, coat=1, metal=.25)
for x, y, z, s, a in ([(3.6, 26, 4.6, .8, .5), (-4.2, 30, 6.4, 1.1, 1)] if tall else [(1.9, 36, 5.2, 1.5, .5), (6.6, 58, 4.6, .8, 1.2)]):
    box('cristal', (x, y, z), (s, s, s), crystal, .12 * s, (a, .5, a * 1.7))

light('SUN', (-30, -10, 40), (0, 30, 0), 2.7, .1, '#fff0d2')
light('AREA', (px - 4, 6, 12), (px, py, 1), 240, 8, '#dff1ff')
cam = (0, 0, 6)
if tall: camera(cam, (0, 17, 2.2), 62, 'VERTICAL', (0, -.13))
else: camera(cam, (0, 17, 6 - 17 * math.tan(math.radians(10.5))), 62)
# Une brume bleue qui éloigne la ville.
for m in (white, lawn, sea, *M): haze(m, 34, 210)
render(out)
