import { describe, expect, it } from 'vitest';
import { checkAlg } from '../src/cube/check.ts';
import { applyAlg, isSolved, solved } from '../src/cube/cube.ts';
import { algKey, caseKey, normalize, SLOT_ROTATION } from '../src/cube/goals.ts';
import { invertAlg, simplify } from '../src/cube/moves.ts';
import { recognise } from '../src/cube/recognise.ts';
import { random2, solve2 } from '../src/cube/solve2.ts';
import { randomMoves, scrambleCase, scrambleCube } from '../src/cube/scramble.ts';
import { SETS, setById } from '../src/data/library.ts';
import { LESSONS } from '../src/learn/lessons.ts';
import { finish } from '../src/learn/progress.ts';
import { answer, makeSession } from '../src/learn/session.ts';
import { ao, format, median, mo3, parseTime, type Solve } from '../src/store/stats.ts';
import { exportBackup, get, importBackup, setSettings, update } from '../src/store/store.ts';

const T = "R U R' U' R' F R2 U' R' U' R U R' F'";

describe('solveurs et mélanges', () => {
  it('2×2 : mélange d’au moins 4 mouvements, résolu en 11 au plus', () => {
    for (let i = 0; i < 40; i++) {
      const scr = random2(), s = applyAlg(solved(2), scr, 2), sol = solve2(s)!;
      expect(scr.split(' ').length).toBeGreaterThanOrEqual(4);
      expect(sol.split(' ').length).toBeLessThanOrEqual(11);
      expect(isSolved(applyAlg(s, sol, 2), 2)).toBe(true);
    }
  });
  it('3×3 : mélange valide', async () => {
    const s = applyAlg(solved(3), await scrambleCube(3), 3);
    expect(isSolved(s, 3)).toBe(false);
  }, 30_000);
  it('grands cubes : bonne longueur', () => {
    for (const n of [4, 5, 6, 7]) expect(randomMoves(n, 40).split(' ')).toHaveLength(40);
  });
  it('inverser et simplifier garde le même effet, pour tous les algos', () => {
    for (const set of SETS) for (const c of set.cases) for (const a of c.algs) {
      const back = simplify(invertAlg(a.alg));
      expect(applyAlg(applyAlg(solved(set.n), a.alg, set.n), back, set.n), `${c.id} ${a.alg}`).toEqual(solved(set.n));
    }
  });
  it('le mélange reste juste quand l’algo finit cube tourné', async () => {
    const check = async (id: string, alg: string) => {
      const set = setById.get(id)!;
      for (let i = 0; i < 25; i++) {
        const s = normalize(applyAlg(solved(set.n), await scrambleCase(set, { alg }), set.n), set.n);
        expect(caseKey(set.goal, s, set.n)).toBe(algKey(set.goal, alg, set.n));
      }
    };
    await check('cll2', "U2 x' R' F R U' R U R'");
    await check('cll2', "R U2 R' U2 L' U R U'");
    await check('oll4', "R' U' F' U F R U' Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'");
  }, 20_000);
  it('le mélange d’un cas mène à ce cas, pour chaque set', async () => {
    for (const set of SETS) {
      const alg = set.cases[Math.floor(Math.random() * set.cases.length)].algs.at(-1)!;
      const scr = await scrambleCase(set, alg);
      const rot = alg.slot ? SLOT_ROTATION[alg.slot] : '';
      // Vu depuis la position avant-droite.
      const s = normalize(applyAlg(applyAlg(solved(set.n), scr, set.n), invertAlg(rot), set.n), set.n);
      expect(caseKey(set.goal, s, set.n), `${set.id} ${alg.alg} / ${scr}`).toBe(algKey(set.goal, alg.alg, set.n, alg.slot));
    }
  }, 40_000);
});

describe('algos perso', () => {
  const pll = setById.get('pll')!, t = pll.cases.find((c) => c.name === 'T')!.algs[0];
  it('accepte une autre solution, refuse un algo faux', () => {
    expect(checkAlg(pll, t, T).ok || checkAlg(pll, t, T).fix).toBeTruthy();
    expect(checkAlg(pll, { alg: T }, T)).toEqual({ ok: true });
    expect(checkAlg(pll, t, "R U R'")).toEqual({ ok: false, reason: 'Ne résout pas ce cas' });
    expect(checkAlg(pll, t, 'R Q').reason).toContain('Q');
  });
  it('retrouve le début manquant', () => {
    expect(checkAlg(pll, { alg: `U ${T}` }, T).fix).toBe(`U ${T}`);
    const f2l = setById.get('f2l')!, c = f2l.cases[0].algs.find((a) => a.slot === 'FR')!;
    expect(c.alg).toBe("U R U' R'");
    expect(checkAlg(f2l, c, "R U' R'").fix).toBe("U R U' R'");
  });
});

describe('reconnaissance', () => {
  it('retrouve la perm T, même cube à l’envers', () => {
    for (const hold of ['', 'x2', "z' y"]) {
      const s = applyAlg(applyAlg(solved(3), invertAlg(T), 3), hold, 3);
      expect(recognise(s, 3).map((m) => `${m.set.id}:${m.case.name}`)).toContain('pll:T');
    }
  });
  it('OLL et F2L', () => {
    const at = (id: string, k: number) => { const c = setById.get(id)!.cases[k]; return { c, s: applyAlg(solved(3), invertAlg(c.algs[0].alg), 3) }; };
    for (const id of ['oll', 'f2l', 'coll', 'zbll-t', 'wv']) {
      const { c, s } = at(id, 4);
      expect(recognise(s, 3).map((m) => m.case.id)).toContain(c.id);
    }
  });
  it('rien sur un cube résolu', () => expect(recognise(solved(3), 3)).toEqual([]));
});

describe('statistiques', () => {
  const mk = (...t: (number | [number, 2 | -1])[]): Solve[] =>
    t.map((x, i) => ({ id: String(i), k: 'cube:3', d: i, t: Array.isArray(x) ? x[0] : x, p: Array.isArray(x) ? x[1] : 0 }));
  it('moyennes', () => {
    expect(ao(mk(1000, 2000, 3000, 4000, 9000), 5)).toBe(3000);
    expect(ao(mk(1000, 2000, 3000, [1, -1], 4000), 5)).toBe(3000);
    expect(ao(mk(1000, [1, -1], 3000, [1, -1], 4000), 5)).toBe(Infinity);
    expect(ao(mk(1000), 5)).toBeNull();
    expect(mo3(mk(1000, 2000, [3000, 2]))).toBeCloseTo(8000 / 3);
    expect(median(mk(1000, 5000, 2000, [1, -1]))).toBe(2000);
  });
  it('affichage et saisie', () => {
    expect([format(12345), format(83456), format(Infinity), format(null), format(60000)]).toEqual(['12.34', '1:23.45', 'DNF', '–', '1:00.00']);
    expect([parseTime('12.34'), parseTime('1:02,5'), parseTime('1234'), parseTime('12345'), parseTime('abc'), parseTime('0')])
      .toEqual([12340, 62500, 12340, 83450, null, null]);
  });
});

describe('sauvegarde', () => {
  it('relue à l’identique', () => {
    update(() => ({ progress: { 'pll-1': 'learned' }, solves: [{ id: 'a', k: 'cube:3', t: 9000, p: 2, d: 1 }] }));
    setSettings({ speed: 2 });
    const copy = exportBackup(), before = structuredClone(get());
    update(() => ({ progress: {}, solves: [] }));
    expect(importBackup(copy)).toEqual({ ok: true });
    expect(get()).toEqual(before);
  });
  it('fichier abîmé : refusé, rien ne change', () => {
    const before = get();
    const broken = JSON.parse(exportBackup());
    broken.data.solves = [{ k: 3 }];
    for (const bad of ['{', '[]', '{"app":"autre","data":{}}', '{"app":"cube","data":{}}', JSON.stringify(broken)]) {
      expect(importBackup(bad).ok).toBe(false);
      expect(get()).toBe(before);
    }
  });
});

describe('progrès des leçons', () => {
  const play = (missFirst: number) => {
    let s = makeSession(LESSONS[0]);
    for (let i = 0; i < missFirst; i++) s = answer(s, s.queue[0], false);
    while (s.queue.length) s = answer(s, s.queue[0], true);
    return s;
  };
  const empty = { stars: {}, moves: {} };
  it('garde les meilleures étoiles et additionne les réponses', () => {
    const first = finish(empty, 'cotes', play(0)), second = finish(first, 'cotes', play(4));
    expect(first.stars).toEqual({ cotes: 3 });
    expect(second.stars).toEqual({ cotes: 3 });
    expect(finish(finish(empty, 'cotes', play(4)), 'cotes', play(1)).stars).toEqual({ cotes: 2 });
    const sum = Object.values(second.moves).reduce(([a, b], [g, k]) => [a + g, b + k], [0, 0]);
    expect(sum).toEqual([20, 4]);
  });
  it('révision : les réponses comptent, pas les étoiles', () => {
    const l = finish({ stars: { cotes: 1 }, moves: {} }, null, play(0));
    expect(l.stars).toEqual({ cotes: 1 });
    expect(Object.keys(l.moves).length).toBeGreaterThan(0);
  });
  it('leçon quittée au milieu : rien ne change', () => {
    const before = { stars: { cotes: 2 as const }, moves: { R: [1, 0] as [number, number] } }, s = makeSession(LESSONS[0]);
    expect(finish(before, 'cotes', answer(s, s.queue[0], true))).toBe(before);
  });
  it('sauvegarde : relue à l’identique, ancienne acceptée, abîmée refusée', () => {
    update(() => ({ learn: { stars: { cotes: 2 }, moves: { "R'": [3, 1] } } }));
    const copy = exportBackup(), kept = get();
    for (const learn of [{ stars: { cotes: 9 }, moves: {} }, { stars: {} }, null, { stars: {}, moves: { R: [1] } }, { stars: {}, moves: { R: [-1, 0] } }]) {
      const bad = JSON.parse(copy);
      bad.data.learn = learn;
      expect(importBackup(JSON.stringify(bad))).toEqual({ ok: false, error: 'Cette sauvegarde est incomplète ou abîmée.' });
      expect(get()).toBe(kept);
    }
    const old = JSON.parse(copy);
    delete old.data.learn;
    expect(importBackup(JSON.stringify(old))).toEqual({ ok: true });
    expect(get().learn).toEqual(empty);
    expect(importBackup(copy)).toEqual({ ok: true });
    expect(get().learn).toEqual({ stars: { cotes: 2 }, moves: { "R'": [3, 1] } });
  });
});
