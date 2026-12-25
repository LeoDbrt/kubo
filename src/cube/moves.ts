/** Un mouvement : couches `from`..`to` (0 = couche collée à la face R, U ou F) autour d'un axe. */
export type Move = {
  /** 0 = R/L, 1 = U/D, 2 = F/B */
  axis: 0 | 1 | 2;
  from: number;
  to: number;
  /** quarts de tour horaires, vus depuis R, U ou F */
  turns: 1 | 2 | 3;
  text: string;
};

export class AlgError extends Error {}

const FACES: Record<string, [0 | 1 | 2, boolean]> = {
  R: [0, true], L: [0, false], U: [1, true], D: [1, false], F: [2, true], B: [2, false],
};
/** M suit L, E suit D, S suit F. */
const SLICES: Record<string, [0 | 1 | 2, boolean]> = { M: [0, false], E: [1, false], S: [2, true] };
const ROTATIONS: Record<string, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

const TOKEN = /^(\d+-\d+|\d+)?([RLUDFBrludfbMESxyz])(w)?(\d)?(')?(\d)?$/;

export function tokenize(alg: string): string[] {
  return alg.replace(/[’‘`´]/g, "'").replace(/[()[\],]/g, ' ').split(/\s+/).filter(Boolean);
}

export function parseMove(text: string, n: number): Move {
  const m = TOKEN.exec(text);
  if (!m) throw new AlgError(`Mouvement inconnu : ${text}`);
  const [, prefix, letter, wide, a1, prime, a2] = m;
  if (a1 && a2) throw new AlgError(`Mouvement inconnu : ${text}`);
  const amount = Number(a1 ?? a2 ?? 1) % 4;
  if (amount === 0) throw new AlgError(`Mouvement inconnu : ${text}`);
  const make = (axis: 0 | 1 | 2, positive: boolean, lo: number, hi: number): Move => {
    if (lo < 0 || hi >= n || lo > hi) throw new AlgError(`${text} n'existe pas sur un ${n}×${n}`);
    const cw = positive !== !!prime;
    return {
      axis,
      from: positive ? lo : n - 1 - hi,
      to: positive ? hi : n - 1 - lo,
      turns: (cw ? amount : 4 - amount) as 1 | 2 | 3,
      text,
    };
  };

  if (letter in ROTATIONS) {
    if (prefix || wide) throw new AlgError(`Mouvement inconnu : ${text}`);
    return make(ROTATIONS[letter], true, 0, n - 1);
  }
  if (letter in SLICES) {
    if (prefix || wide || n < 3) throw new AlgError(`${text} n'existe pas sur un ${n}×${n}`);
    const [axis, positive] = SLICES[letter];
    // Cube impair : tranche centrale. Cube pair : les deux tranches du milieu.
    const lo = Math.floor((n - 1) / 2);
    return make(axis, positive, lo, n - 1 - lo);
  }
  const lower = letter === letter.toLowerCase();
  const [axis, positive] = FACES[letter.toUpperCase()];
  const isWide = lower || !!wide;
  if (lower && wide) throw new AlgError(`Mouvement inconnu : ${text}`);
  if (!prefix) return make(axis, positive, 0, isWide ? 1 : 0);
  if (prefix.includes('-')) {
    const [a, b] = prefix.split('-').map(Number);
    return make(axis, positive, a - 1, b - 1);
  }
  const k = Number(prefix);
  return isWide ? make(axis, positive, 0, k - 1) : make(axis, positive, k - 1, k - 1);
}

export const parseAlg = (alg: string, n: number): Move[] => tokenize(alg).map((t) => parseMove(t, n));

export function invertToken(t: string): string {
  if (/2'?$/.test(t) || /'2$/.test(t)) return t.replace("'", '');
  return t.endsWith("'") ? t.slice(0, -1) : t + "'";
}

export const invertAlg = (alg: string): string => tokenize(alg).reverse().map(invertToken).join(' ');

/** Fusionne les mouvements consécutifs d'une même couche (R R → R2, U U' → rien). */
export function simplify(alg: string): string {
  const out: { base: string; amount: number }[] = [];
  for (const t of tokenize(alg)) {
    const m = /^((?:\d+-)?\d*[A-Za-z]w?)([1-3])?(')?([1-3])?$/.exec(t);
    if (!m) throw new AlgError(`Mouvement inconnu : ${t}`);
    const turns = Number(m[2] ?? m[4] ?? 1), amount = m[3] ? 4 - turns : turns; // « R3' » vaut R
    const last = out.at(-1);
    if (last && last.base === m[1]) {
      last.amount = (last.amount + amount) % 4;
      if (!last.amount) out.pop();
    } else out.push({ base: m[1], amount });
  }
  return out.map((o) => o.base + ['', '', '2', "'"][o.amount]).join(' ');
}
