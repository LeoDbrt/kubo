/**
 * Calcule les sets absents de la base importée et les écrit dans data/computed.json.
 * À relancer seulement si on change la recherche : `node scripts/compute.ts [sv|oll4|l2c|l2e|f2l]`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { applyAlg, identity, solved, type State } from '../src/cube/cube.ts';
import { algKey, caseKey, caseState, edgeSlots, geometry, homeFace, inDomain, type Slot } from '../src/cube/goals.ts';
import { parseAlg, simplify, tokenize } from '../src/cube/moves.ts';
import { centerKey, gens, pairingKey, Searcher } from './search.ts';

const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const code = (s: ArrayLike<number>) => String.fromCharCode(...Array.from(s, (v) => 65 + v));
type Found = { key: string; algs: string[] }[];

/** Confort d'exécution : plus c'est bas, mieux c'est. */
function cost(alg: string): number {
  const w: Record<string, number> = { R: 1, U: 0.9, r: 1.1, L: 1.35, F: 1.4, D: 1.45, M: 1.4, B: 2.6, x: 0.5, y: 1, z: 1 };
  let c = 0;
  for (const t of tokenize(alg)) {
    const letter = t.replace(/^[\d-]+/, '')[0];
    c += (w[letter] ?? 1.5) + (t.includes('2') && /2'?$/.test(t) ? 0.35 : 0) + (/^\d/.test(t) ? 0.3 : 0);
  }
  return c;
}
const best = (algs: string[], want: number) =>
  [...new Set(algs.map(tidy))].sort((a, b) => cost(a) - cost(b)).slice(0, want);
/** Fusionne aussi les couches parallèles séparées (R L R → R2 L). */
function tidy(alg: string): string {
  let prev = '';
  let cur = simplify(alg);
  while (cur !== prev) {
    prev = cur;
    const t = tokenize(cur);
    for (let i = 0; i + 2 < t.length; i++) {
      const base = (x: string) => x.replace(/[2']/g, '');
      if (base(t[i]) === base(t[i + 2]) && 'RL UD FB'.split(' ').some((p) => /^[A-Z]w?$/.test(base(t[i])) && /^[A-Z]w?$/.test(base(t[i + 1]))
        && p.includes(base(t[i])[0]) && p.includes(base(t[i + 1])[0]))) [t[i + 1], t[i + 2]] = [t[i + 2], t[i + 1]];
    }
    cur = simplify(t.join(' '));
  }
  return cur;
}

// ---------- Summer Variation ----------
function sv(): Found {
  const n = 3, { piece, top, kind } = geometry(n), X = 7;
  const goal = solved(n).map((v, i) => (top[i] && kind[i] !== 'center' && i >= 9 ? X : v)) as State;
  const corners = [...Array(9).keys()].filter((i) => kind[i] === 'corner').map((i) => piece[i]);
  const targets: State[] = [];
  for (let a = 0; a < 27; a++) {
    const co = [a % 3, Math.floor(a / 3) % 3, Math.floor(a / 9)];
    co.push((6 - co[0] - co[1] - co[2]) % 3);
    const s = goal.slice();
    // Ordre horaire des 3 autocollants d'un coin : nécessaire pour que la somme des torsions ait un sens.
    corners.forEach((c, k) => {
      const cw = clockwise(c, n);
      cw.forEach((i, j) => (s[i] = j === co[k] ? 0 : X));
    });
    targets.push(applyAlg(s, "R U' R'", n));
  }
  const found = targets.map(() => [] as string[]);
  for (const [g, depth] of [['R U', 9], ['R U F', 6], ['R U L', 6], ['R U D', 6], ['R U r', 6]] as const) {
    const S = new Searcher<State>(n, gens(g), [goal], code, depth, 250_000);
    targets.forEach((t, k) => found[k].push(...S.solve(t, g === 'R U' ? 7 : 5, 4, 5)));
    log('SV', g, found.filter((f) => f.length).length, '/ 27');
  }
  return found.map((f) => {
    const algs = best(f, 3);
    return { key: algKey('vls', algs[0], n)!, algs };
  });
}

/** Les 3 autocollants d'un coin, dans le sens horaire vu de l'extérieur, en partant de U. */
function clockwise(c: number[], n: number): number[] {
  const ring = [2, 4, 5, 1]; // F L B R, sens horaire vu d'en haut
  const [u, a, b] = [...c].sort((x, y) => x - y);
  const [fa, fb] = [homeFace(a, n), homeFace(b, n)];
  return ring[(ring.indexOf(fa) + 1) % 4] === fb ? [u, a, b] : [u, b, a];
}

// ---------- OLL 4×4 (parité) ----------
function oll4(): Found {
  const n = 4;
  const oll = Object.values<{ algs: object }>(JSON.parse(readFileSync('data/sources/OLL.json', 'utf8')).cases)
    .flatMap((c) => Object.keys(c.algs))
    .map((a) => tokenize(a).map((t) => (/^[rludfb]/.test(t) ? '3' + t[0].toUpperCase() + 'w' + t.slice(1) : t)).join(' '))
    .filter((a) => { try { return inDomain('oll', caseState(a, n), n); } catch { return false; } });
  const mirror = (a: string) => tokenize(a).map((t) => {
    const s = t.replace(/[RL]/, (c) => (c === 'R' ? 'L' : 'R'));
    return /2'?$/.test(s) ? s : s.endsWith("'") ? s.slice(0, -1) : s + "'";
  }).join(' ');
  const pure = "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2";
  const wide = pure.replace(/2R/g, 'Rw').replace(/2L/g, 'Lw');
  const std = "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'";
  const cores = [pure, wide, std].flatMap((c) => [c, mirror(c)]);
  const auf = ['', 'U', "U'", 'U2'];
  const outer = gens('R L F U B').filter((m) => m[0] !== 'U');
  const setups = ['', ...outer, ...outer.flatMap((a) => ['U', "U'", 'U2'].flatMap((u) => [`${a} ${u}`, ...outer.map((b) => `${a} ${u} ${b}`)]))];
  const invert = (a: string) => tokenize(a).reverse().map((t) => (/2$/.test(t) ? t : t.endsWith("'") ? t.slice(0, -1) : t + "'")).join(' ');
  const pool = new Map<string, string[]>();
  const wanted = (s: State) => {
    // Exactement une paire d'arêtes retournée.
    const flipped = [1, 2, 4, 8, 7, 11, 13, 14].filter((i) => s[i] !== 0).length;
    return flipped === 2;
  };
  const tryAlg = (raw: string) => {
    let alg: string;
    try { alg = simplify(raw).replace(/^U['2]? /, '').replace(/( (x'?|U['2]?))+$/, ''); } catch { return; }
    if (/x/.test(alg) && tokenize(alg).filter((t) => t[0] === 'x').length > 1) return;
    const s = caseState(alg, n);
    if (!inDomain('oll', s, n) || !wanted(s)) return;
    const k = caseKey('oll', s, n);
    pool.set(k, best([...(pool.get(k) ?? []), alg], 3));
  };
  for (const c of cores) for (const u of auf) {
    for (const x of setups) tryAlg(`${x} ${u} ${c} ${/x/.test(c) ? "x' " : ''}${invert(`${x} ${u}`)}`);
    for (const a of oll) for (const v of auf) {
      tryAlg(`${u} ${a} ${v} ${c}`);
      tryAlg(`${u} ${c}${/x/.test(c) ? " x'" : ''} ${v} ${a}`);
    }
  }
  log('OLL 4×4', pool.size, '/ 27');
  return [...pool].map(([key, algs]) => ({ key, algs }));
}

// ---------- 5×5, deux derniers centres ----------
/** Une position par cas (exprimée par un algo qui y mène) ; les solutions sont recherchées ensuite. */
const L2C_CASES = [
  "Rw U Rw' U Rw U2 Rw'", "Rw U M' U2 M U Rw'", "Rw U Rw'", "Rw U Rw' U' Rw U' Rw'", "Rw U' Rw' U' Rw U' Rw'",
  "Rw U2 Rw' U Rw U2 Rw'", "Rw U' Rw'", "Rw U' Rw' U Rw U Rw'", "Rw U Rw' U Rw U Rw'", "Rw U2 Rw' U' Rw U2 Rw'",
  "Rw U M' U2 M U' Rw'", "Rw U' Rw' U2 Rw U' Rw'", "Rw U2 Rw'", "Rw U Rw' U' Rw U2 Rw'", "Rw U' Rw' U Rw U' Rw'",
  "Rw U Rw' U' Rw U Rw'", "M' U2 M U Rw U2 Rw'",
];
function l2c(): Found {
  const n = 5, key = centerKey(n), mir = (a: string) => tokenize(a).map((t) => {
    const s = t.replace(/[RL]/, (c) => (c === 'R' ? 'L' : 'R'));
    return s[0] === 'M' || /2$/.test(s) ? s : s.endsWith("'") ? s.slice(0, -1) : s + "'";
  }).join(' ');
  const keys = new Map(L2C_CASES.map((a) => [algKey('l2c', a, n)!, a]));
  const extra = L2C_CASES.map(mir).filter((a) => !keys.has(algKey('l2c', a, n)!));
  log('L2C symétriques absents :', extra);
  if (extra[0]) keys.set(algKey('l2c', extra[0], n)!, extra[0]);
  const S = new Searcher<State>(n, gens('Rw U M Lw'), [solved(n)], key, 5, 200_000);
  return [...keys].map(([k, a]) => {
    const target = caseState(a, n);
    const algs = best([a, ...S.solve(target, 4, 6, 4)].map((x) => x.replace(/^(U['2]?) /, '$1 ')), 3)
      .filter((x) => algKey('l2c', x, n) === k);
    return { key: k, algs };
  });
}

// ---------- 5×5, deux dernières arêtes ----------
/** Les 13 cas du set (15 existent ; les 2 autres s'y ramènent en retournant une arête). */
const L2E_CASES = [
  '0+1+1+0+0-1+', '0+0+1+0+1-1+', '0+0-0+1+1-1+', '0+1+0+1+0+1+', '0+1+0+1+0-1+', '0+0+0+1+1-1+', '0+0+1+1-1-0-',
  '0+1+1+0+0+1+', '0+0+1+0+1+1+', '0+0-1+0+1-1+', '0+1+1-0+0-1-', '0+0-1+1-1+0-', '0+1+0+1-0-1-',
];
function l2e(): Found {
  const n = 5, [uf, ub] = edgeSlots(n), W = [uf[0], uf[2], ub[0], ub[2]], hand = [0, 1, 1, 0];
  const cases = new Map<string, Uint16Array>();
  const permute = (p: number[]): void => {
    if (p.length < 4) { for (let i = 0; i < 4; i++) if (!p.includes(i)) permute([...p, i]); return; }
    const s = identity(n);
    p.forEach((from, to) => {
      const [a, b] = W[from], [x, y] = W[to];
      [s[x], s[y]] = hand[from] === hand[to] ? [a, b] : [b, a];
    });
    if (p.every((v, i) => v === i)) return;
    const k = caseKey('l2e', s.reduce((o, v, i) => ((o[i] = homeFace(v, n)), o), new Uint8Array(s.length)), n);
    if (!cases.has(k)) cases.set(k, s);
  };
  permute([]);
  for (const k of cases.keys()) if (!L2E_CASES.includes(k)) cases.delete(k);
  log('L2E', cases.size, 'cas');
  const found = new Map<string, string[]>([...cases.keys()].map((k) => [k, []]));
  for (const [g, d, lim, fd] of [['Rw Lw R U F', 6, 400_000, 4], ['Rw Lw U2 F2 B2', 9, 500_000, 7]] as const) {
    const S = new Searcher<Uint16Array>(n, gens(g), [identity(n)], pairingKey(n), d, lim);
    for (const [k, s] of cases) found.get(k)!.push(...S.solve(s, fd, 12, 0));
    log('L2E', g, [...found.values()].filter((f) => f.length).length);
  }
  // U2 au début revient à retourner le cube : inutile.
  return L2E_CASES.map((key) => ({
    key,
    algs: best(found.get(key)!.map((a) => a.replace(/^U2 /, '')), 3).filter((a) => algKey('l2e', a, n) === key),
  }));
}

// ---------- F2L : remplace les 4 algos faux de la base ----------
function f2l(): Found {
  const out: Found = [], n = 3, X = 7, { piece } = geometry(n);
  const data = JSON.parse(readFileSync('data/sources/F2L.json', 'utf8'));
  for (const [name, slot] of [['F2L 17', 'FL'], ['F2L 25', 'BR'], ['F2L 26', 'BL'], ['F2L 35', 'BL']] as [string, Slot][]) {
    const fr = Object.entries<{ note?: string }>(data.cases[name].algs).find(([, v]) => v.note === 'Front Right')![0];
    const key = algKey('f2l', fr, n)!;
    // Même cas, vu depuis l'autre position.
    const rot: Record<Slot, string> = { FR: '', FL: 'y', BL: 'y2', BR: "y'" };
    const inv: Record<Slot, string> = { FR: '', FL: "y'", BL: 'y2', BR: 'y' };
    const hide = (s: State) => s.map((v, i) => (piece[i].length > 1 && piece[i].some((j) => s[j] === 0) ? X : v)) as State;
    const target = hide(caseState(`${inv[slot]} ${fr} ${rot[slot]}`, n));
    const S = new Searcher<State>(n, gens(slot === 'BR' ? 'R U F' : 'L U F'), [hide(solved(n))], code, 6, 200_000);
    const algs = best(S.solve(target, 6, 6, 5), 1).filter((a) => algKey('f2l', a, n, slot) === key);
    log(name, slot, algs[0]);
    out.push({ key: `${name}|${slot}`, algs });
  }
  return out;
}

const jobs = { sv, oll4, l2c, l2e, f2l };
const file = 'data/computed.json';
const out: Record<string, Found> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const only = process.argv.slice(2);
for (const [name, job] of Object.entries(jobs)) {
  if (only.length && !only.includes(name)) continue;
  out[name] = job();
  for (const c of out[name]) for (const a of c.algs) parseAlg(a, { sv: 3, f2l: 3, oll4: 4, l2c: 5, l2e: 5 }[name]!);
  log(name, out[name].length, 'cas, sans solution :', out[name].filter((c) => !c.algs.length).length);
}
writeFileSync(file, JSON.stringify(out, null, 1));
