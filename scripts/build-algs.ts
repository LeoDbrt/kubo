/** Assemble tous les sets, vérifie chaque algorithme avec le moteur et écrit src/data/algs.json. */
import { readFileSync, writeFileSync } from 'node:fs';
import { algKey, caseKey, caseState, heldKey, toFrontRight, type GoalId, type Slot } from '../src/cube/goals.ts';
import { simplify, tokenize } from '../src/cube/moves.ts';
import type { Alg, AlgSet, Case, Level } from '../src/data/types.ts';

type Raw = { algs: Record<string, { note?: string }>; subset?: string };
const source = (f: string) => Object.entries(JSON.parse(readFileSync(`data/sources/${f}.json`, 'utf8')).cases as Record<string, Raw>);
const computed = JSON.parse(readFileSync('data/computed.json', 'utf8')) as Record<string, { key: string; algs: string[] }[]>;
const errors: string[] = [];
const dropped: string[] = [];

const AUF = ['', 'U', 'U2', "U'"];
const PREFIXES: Partial<Record<GoalId, string[]>> = {
  l2c: AUF.flatMap((u) => ['', 'F', 'F2', "F'"].map((f) => `${u} ${f}`)),
  pbl: AUF.flatMap((u) => ['', 'D', 'D2', "D'"].map((d) => `${u} ${d}`)),
  l2e: ['', 'U2'],
};

/** Garde les parenthèses de la source, qui aident à mémoriser ; sinon simplifie. */
const withPrefix = (prefix: string, alg: string) => {
  const p = tokenize(prefix).join(' ');
  if (!p) return alg;
  const first = tokenize(alg)[0];
  const same = first.replace(/[2']/g, '') === p.split(' ').at(-1)!.replace(/[2']/g, '');
  return same ? simplify(`${p} ${alg}`) : `${p} ${alg}`;
};
const held = (goal: GoalId, alg: string, n: number, slot?: Slot) => heldKey(goal, caseState(toFrontRight(alg, slot), n), n);

type Options = {
  id: string; n: number; name: string; short: string; level: Level; about: string; goal: GoalId; family?: string;
  cases: { name: string; group: string; algs: Alg[] }[];
  /** algo de référence pour la façon de tenir le cube */
  hold?: (primary: string) => string;
};

function build(o: Options): AlgSet {
  const seen = new Map<string, string>();
  const cases: Case[] = o.cases.map((c, i) => {
    const where = `${o.id} / ${c.name}`;
    let primary = c.algs[0].alg;
    // Un tour de U au début ne sert à rien quand on peut choisir comment tenir le cube.
    if (!o.hold && ['ll', 'oll', 'coll', 'face2'].includes(o.goal)) {
      const t = tokenize(primary);
      if (/^U['2]*$/.test(t[0])) primary = /^\(/.test(primary) ? t.slice(1).join(' ') : primary.replace(/^U['2]*\s+/, '');
    }
    if (o.hold) primary = o.hold(primary);
    const key = algKey(o.goal, primary, o.n, c.algs[0].slot);
    if (!key) errors.push(`${where} : ${primary} ne résout pas le cas`);
    else if (seen.has(key)) errors.push(`${where} : même cas que ${seen.get(key)}`);
    else seen.set(key, c.name);
    const reference = held(o.goal, primary, o.n, c.algs[0].slot);
    const algs: Alg[] = [{ ...c.algs[0], alg: primary }];
    for (const a of c.algs.slice(1)) {
      if (algKey(o.goal, a.alg, o.n, a.slot) !== key) { dropped.push(`${where} : ${a.alg}`); continue; }
      const p = (PREFIXES[o.goal] ?? AUF).find((x) => {
        // Le tour préalable se fait dans le repère de l'algo.
        return held(o.goal, withPrefix(x, a.alg), o.n, a.slot) === reference;
      });
      if (p === undefined) { errors.push(`${where} : impossible d'aligner ${a.alg}`); continue; }
      const alg = withPrefix(p, a.alg);
      if (!algs.some((b) => b.alg === alg && b.slot === a.slot)) algs.push({ ...a, alg });
    }
    return { id: `${o.id}-${i + 1}`, name: c.name, group: c.group, algs };
  });
  const { cases: _, hold: __, ...rest } = o;
  return { ...rest, groups: [...new Set(cases.map((c) => c.group))], cases };
}

const SLOTS: Record<string, Slot> = { 'Front Right': 'FR', 'Front Left': 'FL', 'Back Right': 'BR', 'Back Left': 'BL' };
const from = (file: string, group: (s: string) => string, name = (s: string) => s) =>
  source(file).map(([k, c]) => ({
    name: name(k), group: group(c.subset ?? ''),
    algs: Object.entries(c.algs).map(([alg, v]) => ({ alg, ...(SLOTS[v.note ?? ''] && { slot: SLOTS[v.note!] }) })),
  }));
const list = (group: string, items: [string, ...string[]][]) =>
  items.map(([name, ...algs]) => ({ name, group, algs: algs.map((alg) => ({ alg })) }));
const calc = (id: string, name: string, group: (i: number, algs: string[]) => string) =>
  computed[id].map((c, i) => ({ name: `${name} ${i + 1}`, group: group(i, c.algs), algs: c.algs.map((alg) => ({ alg })) }));

const OCLL: Record<string, string> = { T: 'T', U: 'U', L: 'L', H: 'H', Pi: 'Pi', Sune: 'Sune', Antisune: 'Antisune' };
const OCLL_ALGS = {
  Sune: "R U R' U R U2 R'", Antisune: "R U2 R' U' R U' R'", U: "F (R U R' U') F'", T: "(R U R' U') (R' F R F')",
  L: "F R' F' R U R U' R'", H: 'R2 U2 R U2 R2', Pi: "F (R U R' U') (R U R' U') F'",
};
const OLL_GROUPS: Record<string, string> = {
  'Edges oriented': 'Croix faite', 'Corners oriented': 'Coins orientés', Dot: 'Point', Square: 'Carré', Line: 'Ligne', Fish: 'Poisson',
  Lightning: 'Éclair', Knight: 'Cavalier', Awkward: 'Bancal', 'P shape': 'Forme P', 'T shape': 'Forme T', 'C shape': 'Forme C',
  'L shape': 'Forme L', 'W shape': 'Forme W',
};
const F2L_GROUPS: Record<string, string> = {
  'Basic insert': 'Insertion directe', Split: 'Séparés en haut', Connected: 'Collés en haut', 'Corner in slot': 'Coin en place',
  'Edge in slot': 'Arête en place', 'Both in slot': 'Les deux en place',
};
const PLL_GROUPS: Record<string, string> = {
  'Adj corners': 'Coins voisins', 'Diag corners': 'Coins en diagonale', 'G perm': 'Perms G', 'Edge perm': 'Arêtes seules',
};
/** Tient le cube avec la paire au même endroit que pour l'insertion simple. */
const holdLike = (insert: string) => (alg: string) => {
  const pair = (a: string) => heldKey('f2l', caseState(a, 3), 3);
  return withPrefix(AUF.find((u) => pair(withPrefix(u, alg)) === pair(insert)) ?? '', alg);
};
const orientedCorners = (alg: string) => {
  const s = caseState(alg, 3);
  return Math.max(0, [0, 2, 6, 8].filter((i) => s[i] === 0).length);
};
/** Forme des coins d'un cas 4×4, reconnue en comparant à un 2×2 portant les mêmes coins. */
const cornerShape = (alg: string): string => {
  const s = caseState(alg, 4), idx = [0, 3, 12, 15];
  const small = Uint8Array.from({ length: 24 }, (_, i) => s[Math.floor(i / 4) * 16 + idx[i % 4]]);
  const key = caseKey('face2', small, 2);
  const found = Object.entries(OCLL_ALGS).find(([, a]) => algKey('face2', a, 2) === key);
  return found?.[0] ?? 'Arête seule';
};
const oll4 = (() => {
  const order = ['Arête seule', 'H', 'Pi', 'T', 'U', 'L', 'Sune', 'Antisune'];
  const raw = computed.oll4.map((c) => {
    // Repère : on amène l'arête retournée devant.
    const p = AUF.find((u) => { const s = caseState(withPrefix(u, c.algs[0]), 4); return s[13] !== 0 && s[14] !== 0; })!;
    const algs = [withPrefix(p, c.algs[0]), ...c.algs.slice(1)];
    return { shape: cornerShape(algs[0]), algs };
  }).sort((a, b) => order.indexOf(a.shape) - order.indexOf(b.shape));
  const count: Record<string, number> = {};
  return raw.map((c) => {
    count[c.shape] = (count[c.shape] ?? 0) + 1;
    return {
      name: c.shape === 'Arête seule' ? c.shape : `${c.shape} ${count[c.shape]}`, group: c.shape,
      algs: c.algs.map((alg) => ({ alg })), };
  });
})();

const pure = (r: string, l: string) => `${r}2 B2 U2 ${l} U2 ${r}' U2 ${r} U2 F2 ${r} F2 ${l}' B2 ${r}2`;
const pllPar = (s: string, u: string) => `${s}R2 U2 ${s}R2 3Uw2 ${s}R2 ${u}`;
const ollParity: [string, string, string][] = [
  ['Les 4 morceaux', '2-3R', '2-3L'], ['2 morceaux extérieurs', '2R', '2L'], ['2 morceaux intérieurs', '3R', '3L'],
];

const f2l = from('F2L', (s) => F2L_GROUPS[s]);
for (const c of f2l) for (const a of c.algs) {
  if (algKey('f2l', a.alg, 3, a.slot)) continue;
  const fix = computed.f2l.find((x) => x.key === `${c.name}|${a.slot}`);
  dropped.push(`f2l / ${c.name} ${a.slot} : ${a.alg} → remplacé par ${fix?.algs[0]}`);
  a.alg = fix!.algs[0];
}

const ZBLL: [string, string, RegExp][] = [
  ['t', 'T', /^T/], ['u', 'U', /^U/], ['l', 'L', /^L/], ['h', 'H', /^H/], ['pi', 'Pi', /^Pi/], ['s', 'Sune', /^S/], ['as', 'Antisune', /^AS/],
];
const zbll = source('ZBLL');

const sets: AlgSet[] = [
  build({
    id: 'oll2', n: 2, name: 'OLL 2×2', short: 'OLL', level: 'Intermédiaire', goal: 'face2',
    about: 'Oriente la face du haut. C’est la deuxième étape de la méthode Ortega, après la première face.',
    cases: list('Orientation', Object.entries(OCLL_ALGS)),
  }),
  build({
    id: 'pbl2', n: 2, name: 'PBL', short: 'PBL', level: 'Intermédiaire', goal: 'pbl',
    about: 'Place les coins des deux couches en même temps. C’est la dernière étape de la méthode Ortega.',
    cases: from('2x2-PBL', () => 'Permutation des deux couches', (s) => ({
      Adj: 'Voisins en haut', Diag: 'Diagonale en haut', 'Diag Diag': 'Diagonale / diagonale', 'Adj Adj': 'Voisins / voisins',
      'Adj Diag': 'Voisins / diagonale', 'Diag Adj': 'Diagonale / voisins',
    }[s]!)),
  }),
  build({
    id: 'cll2', n: 2, name: 'CLL', short: 'CLL', level: 'Avancé', goal: 'll',
    about: 'Termine le 2×2 en un seul algorithme une fois la première couche faite.',
    cases: from('2x2-CLL', (s) => OCLL[s], (s) => s.replace('CLL ', '')),
  }),
  build({
    id: 'f2l', n: 3, name: 'F2L', short: 'F2L', level: 'Intermédiaire', goal: 'f2l',
    about: 'Range un coin et son arête en même temps. Chaque cas est donné pour les quatre positions.',
    cases: f2l,
  }),
  build({
    id: 'oll2look', n: 3, name: 'OLL en 2 étapes', short: '2-Look OLL', level: 'Intermédiaire', goal: 'oll',
    about: 'Oriente d’abord les arêtes (la croix), puis les coins. Dix algorithmes au lieu de 57.',
    cases: [
      ...list('1. Arêtes', [
        ['Ligne', "F (R U R' U') F'"], ['Forme L', "F (U R U' R') F'"], ['Point', "F (R U R' U') F' f (R U R' U') f'"],
      ]),
      ...list('2. Coins', [
        ['Sune', "R U R' U R U2 R'"], ['Antisune', "R U2 R' U' R U' R'"], ['H', "R U R' U R U' R' U R U2 R'"],
        ['Pi', "R U2 R2 U' R2 U' R2 U2 R"], ['T', "(r U R' U') (r' F R F')"], ['L', "F R' F' r U R U' r'"], ['U', "R2 D R' U2 R D' R' U2 R'"],
      ]),
    ],
  }),
  build({
    id: 'pll2look', n: 3, name: 'PLL en 2 étapes', short: '2-Look PLL', level: 'Intermédiaire', goal: 'll',
    about: 'Place d’abord les coins, puis les arêtes. Six algorithmes au lieu de 21.',
    cases: from('2-Look-PLL', (s) => (s === 'Corners' ? '1. Coins' : '2. Arêtes'), (s) =>
      s.startsWith('Matching') ? 'Coins voisins' : s.startsWith('No Matching') ? 'Coins en diagonale' : s.replace(' perm', '')),
  }),
  build({
    id: 'oll', n: 3, name: 'OLL', short: 'OLL', level: 'Avancé', goal: 'oll',
    about: 'Oriente toute la dernière couche en un seul algorithme.',
    cases: from('OLL', (s) => OLL_GROUPS[s]),
  }),
  build({
    id: 'pll', n: 3, name: 'PLL', short: 'PLL', level: 'Avancé', goal: 'll',
    about: 'Place les pièces de la dernière couche, déjà orientée. C’est la fin de la méthode CFOP.',
    cases: from('PLL', (s) => PLL_GROUPS[s], (s) => s.replace(' perm', '')),
  }),
  build({
    id: 'coll', n: 3, name: 'COLL', short: 'COLL', level: 'Expert', goal: 'coll',
    about: 'Quand la croix est déjà faite, résout les coins en une fois. Il ne reste alors que les arêtes.',
    cases: from('COLL', (s) => OCLL[s]),
  }),
  build({
    id: 'wv', n: 3, name: 'Winter Variation', short: 'WV', level: 'Expert', goal: 'vls', hold: holdLike("R U' R'"),
    about: 'Oriente les coins pendant l’insertion de la dernière paire, quand elle est collée et la croix déjà faite.',
    cases: from('Winter-Variation', (s) => `${s[0]} coin${Number(s[0]) > 1 ? 's' : ''} orienté${Number(s[0]) > 1 ? 's' : ''}`),
  }),
  build({
    id: 'sv', n: 3, name: 'Summer Variation', short: 'SV', level: 'Expert', goal: 'vls', hold: holdLike("R U R'"),
    about: 'Comme la Winter Variation, mais quand le coin et l’arête de la dernière paire sont séparés.',
    cases: calc('sv', 'SV', (_, a) => { const k = orientedCorners(a[0]); return `${k} coin${k > 1 ? 's' : ''} jaune${k > 1 ? 's' : ''} en haut`; })
      .sort((a, b) => b.group.localeCompare(a.group)).map((c, i) => ({ ...c, name: `SV ${i + 1}` })),
  }),
  ...ZBLL.map(([id, label, re]) => build({
    id: `zbll-${id}`, n: 3, name: `ZBLL ${label}`, short: label, level: 'Expert', goal: 'll', family: 'ZBLL',
    about: `Termine le cube en un seul algorithme quand la croix est déjà faite et que les coins forment le cas ${label}.`,
    cases: zbll.filter(([, c]) => re.test(c.subset!)).map(([, c], i, all) => {
      const nth = all.slice(0, i + 1).filter(([, d]) => d.subset === c.subset).length;
      const sub = c.subset!.replace(/^\D+/, '');
      return { name: `${label} ${sub}.${nth}`, group: `${label} ${sub}`, algs: Object.keys(c.algs).map((alg) => ({ alg })) };
    }),
  })),
  build({
    id: 'oll4', n: 4, name: 'OLL 4×4', short: 'OLL', level: 'Avancé', goal: 'oll',
    about: 'Les cas de parité : une seule paire d’arêtes est retournée, ce qui est impossible sur un 3×3.',
    cases: oll4, hold: (a) => a,
  }),
  build({
    id: 'pll4', n: 4, name: 'PLL 4×4', short: 'PLL', level: 'Avancé', goal: 'll',
    about: 'Les cas de parité de permutation : deux paires d’arêtes échangées, impossible sur un 3×3.',
    cases: from('4x4-PLL-Parity', () => 'Parité', (s) => s.replace('OPP Parity', 'Opposées').replace('Adj Parity', 'Voisines').replace('Diag C', 'Diagonale')),
  }),
  build({
    id: 'l2c5', n: 5, name: 'Deux derniers centres', short: 'L2C', level: 'Intermédiaire', goal: 'l2c',
    about: 'Termine les deux derniers centres du 5×5, placés en haut et devant.',
    cases: (() => {
      const wrong = (alg: string) => { const s = caseState(alg, 5); return [6, 7, 8, 11, 13, 16, 17, 18].filter((i) => s[i] !== 0).length; };
      return calc('l2c', 'L2C', (_, a) => { const k = wrong(a[0]); return `${k} pièce${k > 1 ? 's' : ''} à échanger`; })
        .sort((a, b) => a.group.localeCompare(b.group)).map((c, i) => ({ ...c, name: `L2C ${i + 1}` }));
    })(),
  }),
  build({
    id: 'l2e5', n: 5, name: 'Deux dernières arêtes', short: 'L2E', level: 'Intermédiaire', goal: 'l2e',
    about: 'Assemble les deux dernières arêtes du 5×5, placées en haut devant et en haut derrière.',
    cases: calc('l2e', 'L2E', (_, a) => (/[RUF]['2]? .*[RUF]'?( |$)/.test(a[0]) && tokenize(a[0]).length < 10 ? 'Sans parité' : 'Avec parité')),
  }),
  build({
    id: 'par5', n: 5, name: 'Parité 5×5', short: 'Parité', level: 'Intermédiaire', goal: 'l2e',
    about: 'Une seule arête reste mal assemblée : ses deux morceaux extérieurs sont à l’envers.',
    cases: list('Parité', [['Arête retournée', pure('Rw', 'Lw'), pure('2R', '2L')]]),
  }),
  build({
    id: 'ollpar6', n: 6, name: 'Parité OLL 6×6', short: 'Parité OLL', level: 'Intermédiaire', goal: 'oll',
    about: 'Des morceaux de l’arête avant sont retournés, ce qui est impossible sur un 3×3.',
    cases: list('Arête retournée', ollParity.map(([name, r, l]) => [name, pure(r, l)])),
  }),
  build({
    id: 'pllpar6', n: 6, name: 'Parité PLL 6×6', short: 'Parité PLL', level: 'Intermédiaire', goal: 'll',
    about: 'Des morceaux des arêtes avant et arrière sont échangés, ce qui est impossible sur un 3×3.',
    cases: list('Arêtes échangées', [
      ['Les 4 morceaux', pllPar('2-3', '2-3U2')], ['2 morceaux extérieurs', pllPar('2', '2-3U2')], ['2 morceaux intérieurs', pllPar('3', '2-3U2')],
    ]),
  }),
  build({
    id: 'par7', n: 7, name: 'Parité 7×7', short: 'Parité', level: 'Intermédiaire', goal: 'oll',
    about: 'Des morceaux de l’arête avant sont retournés autour de la pièce centrale.',
    cases: list('Arête retournée', ollParity.map(([name, r, l]) => [name, pure(r, l)])),
  }),
];

if (dropped.length) console.log(`Écartés (${dropped.length}) :\n  ${dropped.join('\n  ')}`);
for (const s of sets) console.log(`${s.id.padEnd(9)} ${String(s.cases.length).padStart(3)} cas  ${s.cases.reduce((a, c) => a + c.algs.length, 0)} algos  [${s.groups.join(', ')}]`);
if (errors.length) {
  console.error(`\n${errors.length} erreur(s) :\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
writeFileSync('src/data/algs.json', JSON.stringify(sets));
console.log(`\n${sets.reduce((a, s) => a + s.cases.length, 0)} cas vérifiés.`);
