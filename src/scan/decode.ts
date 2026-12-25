import type { State } from '../cube/cube.ts';
import { geometry, homeFace } from '../cube/goals.ts';
import { classify, dist, feature, TYPICAL, type RGB } from './colors.ts';

export type Decoded = {
  state: State;
  /** cases à vérifier à l'œil : couleur déduite des autres pièces, ou deux cubes possibles */
  doubts: number[];
  /** la lecture colle mal à un vrai cube */
  unsure: boolean;
};

/** Case de la photo qui arrive en position p quand on tourne la photo de k quarts de tour horaires. */
function turned(p: number, k: number, n: number): number {
  for (; k > 0; k--) p = (n - 1 - (p % n)) * n + Math.floor(p / n);
  return p;
}

/** Affectation de coût minimal (méthode hongroise). Renvoie la colonne choisie pour chaque ligne. */
export function cheapest(cost: number[][]): number[] {
  const n = cost.length, u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), row = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    row[0] = i;
    let j0 = 0;
    const min = new Array(n + 1).fill(Infinity), used = new Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = row[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const c = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (c < min[j]) { min[j] = c; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[row[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      j0 = j1;
    } while (row[j0]);
    do { const j1 = way[j0]; row[j0] = row[j1]; j0 = j1; } while (j0);
  }
  const out = new Array(n).fill(0);
  for (let j = 1; j <= n; j++) out[row[j] - 1] = j - 1;
  return out;
}

const odd = (p: number[]) => {
  let k = 0;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) k ^= 1;
  return k;
};

/** Une famille de pièces : coins (3 cases, 3 sens) ou arêtes (2 cases, 2 sens). */
type Kind = { slots: number[][]; ways: number };
/** cost[place][pièce][sens] */
type Costs = number[][][];

function kinds(n: number): { corners: Kind; edges: Kind | null } {
  const { piece, kind } = geometry(n), size = n * n;
  const unique = piece.filter((c, i) => c[0] === i);
  const corners = unique.filter((c) => c.length === 3).map((c) => {
    const u = c.find((i) => homeFace(i, n) % 3 === 0)!, ring = homeFace(u, n) === 0 ? [2, 4, 5, 1] : [2, 1, 5, 4];
    const [a, b] = c.filter((i) => i !== u);
    return ring[(ring.indexOf(Math.floor(a / size)) + 1) % 4] === Math.floor(b / size) ? [u, a, b] : [u, b, a];
  });
  // Au-delà du 3×3, les arêtes ont plusieurs morceaux : seuls les coins servent de repère.
  const edges = n === 3 ? unique.filter((c) => c.length === 2 && kind[c[0]] === 'edge') : null;
  return { corners: { slots: corners, ways: 3 }, edges: edges && { slots: edges, ways: 2 } };
}

/** Meilleur placement possible des pièces, en respectant les lois du cube. */
function place(costs: Costs, ways: number) {
  const best = costs.map((s) => s.map((o) => Math.min(...o)));
  const who = cheapest(best), how = who.map((p, s) => costs[s][p].indexOf(best[s][p]));
  const total = who.reduce((a, p, s) => a + best[s][p], 0);
  return { who, how, total, sum: how.reduce((a, b) => a + b, 0) % ways };
}
type Placed = { who: number[]; how: number[]; total: number };

/** Remet la somme des sens à zéro en changeant la pièce la moins sûre. */
function balance(costs: Costs, p: Placed, ways: number): Placed {
  const need = (ways - (p.how.reduce((a, b) => a + b, 0) % ways)) % ways;
  if (!need) return p;
  let extra = Infinity, at = 0;
  p.who.forEach((w, s) => {
    const c = costs[s][w], d = c[(p.how[s] + need) % ways] - c[p.how[s]];
    if (d < extra) { extra = d; at = s; }
  });
  return { who: p.who, how: p.how.map((h, s) => (s === at ? (h + need) % ways : h)), total: p.total + extra };
}
/** Même chose avec deux pièces échangées, pour corriger la parité. */
function swapped(costs: Costs, p: Placed, ways: number): Placed {
  let best: Placed | null = null;
  for (let a = 0; a < p.who.length; a++) for (let b = a + 1; b < p.who.length; b++) {
    const who = p.who.slice(), how = p.how.slice();
    [who[a], who[b]] = [who[b], who[a]];
    for (const s of [a, b]) how[s] = costs[s][who[s]].indexOf(Math.min(...costs[s][who[s]]));
    const next = balance(costs, { who, how, total: who.reduce((t, w, s) => t + costs[s][w][how[s]], 0) }, ways);
    if (!best || next.total < best.total) best = next;
  }
  return best!;
}

/** Les 30 façons différentes de disposer six couleurs sur un cube, chacune avec ses 24 orientations. */
function layouts(): number[][][] {
  const perms: number[][] = [];
  const grow = (p: number[]) => { if (p.length === 6) perms.push(p); else for (let i = 0; i < 6; i++) if (!p.includes(i)) grow([...p, i]); };
  grow([]);
  // Rotations du cube entier, sur les faces U R F D L B.
  const y = [0, 5, 1, 3, 2, 4], x = [2, 1, 3, 5, 4, 0], turns: number[][] = [[0, 1, 2, 3, 4, 5]];
  for (let i = 0; i < turns.length; i++) for (const g of [x, y]) {
    const t = turns[i].map((f) => g[f]);
    if (!turns.some((o) => o.join() === t.join())) turns.push(t);
  }
  const seen = new Set<string>(), out: number[][][] = [];
  for (const p of perms) {
    if (seen.has(p.join())) continue;
    const group = turns.map((t) => p.map((f) => t[f]));
    group.forEach((g) => seen.add(g.join()));
    out.push(group);
  }
  return out;
}
let cache: number[][][] | null = null;
/** Deux cubes à moins de cet écart collent aussi bien aux photos (sinon l'écart dépasse 600). */
const CLOSE = 300;

/**
 * Retrouve le cube à partir des six photos, dans l'ordre où elles ont été prises.
 * `guide[k]` = face attendue pour la photo k. Ce n'est qu'une préférence : l'ordre des photos et leur sens
 * sont retrouvés grâce aux pièces, car un seul arrangement donne un vrai cube.
 */
export function decode(shots: RGB[][], guide: number[], n: number): Decoded {
  const size = n * n, mid = (size - 1) / 2, oddCube = n % 2 === 1;
  // Six paquets de couleurs. Cube impair : le paquet k est celui du centre de la photo k.
  const raw = classify(shots, n), feats = shots.flat().map(feature);
  const refs = [0, 1, 2, 3, 4, 5].map((k) => {
    const mine = feats.filter((_, i) => raw[i] === k);
    // Médiane : un reflet ou un logo ne déplace pas la couleur de référence.
    return [0, 1, 2, 3].map((c) => mine.map((f) => f[c]).sort((a, b) => a - b)[mine.length >> 1]);
  });
  const typical = TYPICAL.map(feature);
  // Un écart énorme (reflet) ne doit pas peser plus que quelques cases.
  const cost = feats.map((f) => refs.map((r) => Math.min(900, dist(f, r))));
  const naming = (p: number[]) => p.reduce((a, face, k) => a + dist(refs[k], typical[face]), 0);

  // Dispositions à essayer : où[k] = face de la photo k ; nom[k] = couleur du paquet k.
  let options: { where: number[]; name: number[]; prior: number }[];
  if (oddCube) {
    options = (cache ??= layouts()).map((group) => {
      const name = group.reduce((a, b) => (naming(b) < naming(a) ? b : a));
      return { where: name, name, prior: naming(name) };
    });
  } else {
    // Sans centre : les couleurs habituelles, et le tour du cube dans un sens ou dans l'autre.
    const name = [0, 1, 2, 3, 4, 5], mirror = guide.map((f) => (f === 1 ? 4 : f === 4 ? 1 : f));
    options = [{ where: guide, name, prior: 0 }, { where: mirror, name, prior: 1 }];
  }

  const { corners, edges } = kinds(n);
  const spin = Array.from({ length: 4 }, (_, k) => Array.from({ length: size }, (_, p) => turned(p, k, n)));
  /** Coût de chaque place, pour chaque sens des 2 ou 3 photos concernées. */
  const table = (kind: Kind, where: number[], name: number[]) => {
    const shotOf = where.map((_, f) => where.indexOf(f)), packOf = name.map((_, f) => name.indexOf(f));
    return kind.slots.map((slot) => {
      const faces = slot.map((i) => Math.floor(i / size)), combos = 4 ** slot.length;
      return {
        faces,
        by: Array.from({ length: combos }, (_, code) => {
          const read = slot.map((i, j) => cost[shotOf[faces[j]] * size + spin[(code >> (2 * j)) & 3][i % size]]);
          return kind.slots.map((home) => Array.from({ length: kind.ways }, (_, w) =>
            read.reduce((a, c, j) => a + c[packOf[Math.floor(home[(j + kind.ways - w) % kind.ways] / size)]], 0)));
        }),
      };
    });
  };

  type Try = { o: number; code: number; floor: number };
  const tables = options.map(({ where, name }) => [table(corners, where, name), ...(edges ? [table(edges, where, name)] : [])]);
  const tries: Try[] = [];
  const pick = (faces: number[], code: number) => faces.reduce((a, f, j) => a | (((code >> (2 * f)) & 3) << (2 * j)), 0);
  options.forEach(({ prior }, o) => {
    const low = tables[o].map((t) => t.map((s) => ({ faces: s.faces, min: s.by.map((c) => Math.min(...c.flat())) })));
    for (let code = 0; code < 4096; code++) {
      let floor = prior, spun = 0;
      for (let f = 0; f < 6; f++) if ((code >> (2 * f)) & 3) spun++;
      floor += spun * 2; // À égalité, on croit la personne qui tient le cube.
      for (const t of low) for (const s of t) floor += s.min[pick(s.faces, code)];
      tries.push({ o, code, floor });
    }
  });
  tries.sort((a, b) => a.floor - b.floor);

  type Found = { t: Try; c: Placed; e: Placed | null; score: number };
  let best: Found | null = null;
  const found = new Map<string, Found>();
  for (const t of tries.slice(0, 6000)) {
    if (best && t.floor >= best.score + CLOSE) break;
    const [cc, ec] = tables[t.o].map((tab) => tab.map((s) => s.by[pick(s.faces, t.code)]));
    const base = t.floor - tables[t.o].reduce((a, tab) => a + tab.reduce((b, s) => b + Math.min(...s.by[pick(s.faces, t.code)].flat()), 0), 0);
    let c = balance(cc, place(cc, 3), 3), e = ec ? balance(ec, place(ec, 2), 2) : null;
    if (e && odd(c.who) !== odd(e.who)) {
      const c2 = swapped(cc, c, 3), e2 = swapped(ec, e, 2);
      if (c2.total - c.total < e2.total - e.total) c = c2; else e = e2;
    }
    const score = base + c.total + (e?.total ?? 0);
    const key = [c.who, c.how, e?.who, e?.how].join('/');
    if (score < (found.get(key)?.score ?? Infinity)) found.set(key, { t, c, e, score });
    if (!best || score < best.score) best = { t, c, e, score };
  }

  const { t } = best!, { where, name } = options[t.o];
  const at = (f: number, p: number) => where.indexOf(f) * size + spin[(t.code >> (2 * f)) & 3][p];
  // Couleurs sûres : pièces reconnues et centres. Le reste (grands cubes) est réparti autour d'elles.
  const colours = (of: Found) => {
    const known = new Map<number, number>();
    const put = (kind: Kind, p: Placed) => p.who.forEach((w, s) => kind.slots[s].forEach((i, j) =>
      known.set(i, Math.floor(kind.slots[w][(j + kind.ways - p.how[s]) % kind.ways] / size))));
    put(corners, of.c);
    if (edges && of.e) put(edges, of.e);
    return known;
  };
  const known = colours(best!);
  if (oddCube) for (let f = 0; f < 6; f++) known.set(f * size + mid, f);

  const state: State = new Uint8Array(6 * size), doubts: number[] = [];
  const sorted = Array.from({ length: 6 }, (_, f) => Array.from({ length: size }, (_, p) => shots[Math.floor(at(f, p) / size)][at(f, p) % size]));
  const packs = known.size === state.length ? null : classify(sorted, n, { known, refs: [0, 1, 2, 3, 4, 5].map((f) => refs[name.indexOf(f)]) });
  for (let i = 0; i < state.length; i++) {
    state[i] = known.get(i) ?? packs![i];
    const row = cost[at(Math.floor(i / size), i % size)], nearest = row.indexOf(Math.min(...row));
    const isMid = oddCube && i % size === mid;
    if (!isMid && name[nearest] !== state[i]) doubts.push(i);
  }
  // Mesuré sur des scans simulés : un bon 3×3 reste sous 2700, une face prise en double dépasse 6200.
  const unsure = doubts.length > Math.max(7, size / 2) || (n === 3 && best!.score > 6000);
  // Une face tournée donne parfois un autre cube possible : on montre ce qui les distingue.
  if (n <= 3) for (const other of found.values()) {
    if (other.score < best!.score + CLOSE) colours(other).forEach((v, i) => { if (v !== state[i] && !doubts.includes(i)) doubts.push(i); });
  }
  return { state, doubts, unsure };
}
