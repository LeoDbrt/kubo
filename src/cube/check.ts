import type { AlgSet, Alg } from '../data/types.ts';
import { algKey, caseState, heldKey, toFrontRight } from './goals.ts';
import { AlgError, simplify, tokenize } from './moves.ts';

export type Check = { ok: boolean; reason?: string; fix?: string };

const AUF = ['', 'U', "U'", 'U2'];
const ROTATIONS = ['', 'y', "y'", 'y2', 'x', "x'", 'x2', 'z', "z'", 'z2'];

/** `text` résout-il le même cas que `reference`, en tenant le cube pareil ? Sinon, propose un début manquant. */
export function checkAlg(set: AlgSet, reference: Alg, text: string): Check {
  if (!tokenize(text).length) return { ok: false, reason: 'Écris un algorithme' };
  const { goal, n } = set, slot = reference.slot;
  const held = (a: string) => heldKey(goal, caseState(toFrontRight(a, slot), n), n);
  try {
    const key = algKey(goal, reference.alg, n, slot);
    const target = held(reference.alg);
    const solves = (a: string) => algKey(goal, a, n, slot) === key && held(a) === target;
    if (solves(text)) return { ok: true };
    for (const r of ROTATIONS)
      for (const u of AUF) {
        const prefix = `${u} ${r}`.trim();
        if (prefix && solves(`${prefix} ${text}`)) {
          return { ok: false, reason: `Il manque ${prefix} au début`, fix: simplifyStart(prefix, text) };
        }
      }
    return { ok: false, reason: 'Ne résout pas ce cas' };
  } catch (e) {
    if (e instanceof AlgError) return { ok: false, reason: e.message };
    throw e;
  }
}

function simplifyStart(prefix: string, text: string): string {
  const base = (t: string) => t.replace(/[2']/g, '');
  const [first] = tokenize(text), last = tokenize(prefix).at(-1)!;
  return base(first) === base(last) ? simplify(`${prefix} ${text}`) : `${prefix} ${text}`;
}
