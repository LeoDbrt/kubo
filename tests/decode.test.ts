import { describe, expect, it } from 'vitest';
import { applyAlg, equal, solved, type State } from '../src/cube/cube.ts';
import { randomMoves } from '../src/cube/scramble.ts';
import type { RGB } from '../src/scan/colors.ts';
import { decode } from '../src/scan/decode.ts';
import { validate } from '../src/scan/validate.ts';

/** Couleurs d'un cube courant vues par un téléphone. */
const REAL: RGB[] = [[225, 228, 230], [185, 35, 40], [30, 155, 80], [225, 215, 50], [235, 95, 40], [25, 85, 180]];
const ORDER = [2, 1, 5, 4, 0, 3];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const cube = (n: number) => applyAlg(solved(n), randomMoves(n, 30), n);

/** Les six faces, indexées U R F D L B. `glare` : cases blanchies par un reflet. */
const shoot = (s: State, n: number, glare: number[] = []): RGB[][] => Array.from({ length: 6 }, (_, f) => {
  const light = rnd(0.75, 1.05);
  return Array.from({ length: n * n }, (_, i) => REAL[s[f * n * n + i]].map((c, k) =>
    Math.max(0, Math.min(255, c * [1, 0.93, 0.8][k] * light + (glare.includes(f * n * n + i) ? 70 : 0) + rnd(-7, 7)))) as RGB);
});
const turn = (f: RGB[], times: number, n: number): RGB[] => {
  let o = f;
  for (let t = 0; t < times; t++) o = o.map((_, i) => o[(n - 1 - (i % n)) * n + Math.floor(i / n)]);
  return o;
};
const read = (faces: RGB[][], n: number) => decode(ORDER.map((f) => faces[f]), ORDER, n);

describe('scan 3×3', () => {
  it.each<[string, (p: RGB[][]) => RGB[][]]>([
    ['dans l’ordre demandé', (p) => p],
    ['en tournant dans l’autre sens', ([U, R, F, D, L, B]) => [U, L, F, D, R, B]],
    ['en commençant par une autre face', ([U, R, F, D, L, B]) => [turn(U, 1, 3), B, R, turn(D, 3, 3), F, L]],
    ['trois faces de travers', ([U, R, F, D, L, B]) => [turn(U, 2, 3), turn(R, 1, 3), F, turn(D, 2, 3), L, B]],
    ['ordre et sens au hasard', (p) => p.map((f) => turn(f, Math.floor(rnd(0, 4)), 3)).sort(() => Math.random() - 0.5)],
  ])('%s', (_, change) => {
    for (let i = 0; i < 6; i++) {
      const s = cube(3), d = read(change(shoot(s, 3)), 3);
      // Deux cubes peuvent coller aux mêmes photos : toute case fausse doit alors être entourée.
      expect([...s.keys()].filter((k) => d.state[k] !== s[k] && !d.doubts.includes(k))).toEqual([]);
      expect(d.unsure).toBe(false);
    }
  }, 20000);

  // Ces cubes restent possibles quand on tourne la photo du dessus d'un quart de tour.
  it.each([
    "F L' R F' U2 F B D2 B2 U' L U2 F' R2 L' F B R2 F' D' U2 L2 D' F R'",
    "F L' B2 D R2 L' D R B' U F R' U2 R' L B2 U' D F2 B L R2 U2 R' U",
    "B2 U' L2 D2 F' D' F B2 U2 D2 L2 U' F L2 F2 D R' U2 L' U2 B' R' F' R F",
  ])('deux cubes possibles : garde le sens demandé et entoure ce qui change (%s)', (mix) => {
    const s = applyAlg(solved(3), mix, 3), other = s.slice();
    for (let i = 0; i < 9; i++) other[i] = s[(2 - (i % 3)) * 3 + Math.floor(i / 3)];
    expect(validate(other, 3).ok).toBe(true);
    const p = shoot(s, 3), wrong = [...s.keys()].filter((k) => s[k] !== other[k]);
    const good = read(p, 3), turned = read([turn(p[0], 1, 3), ...p.slice(1)], 3);
    expect(equal(good.state, s)).toBe(true);
    for (const d of [good, turned]) expect(wrong.filter((k) => !d.doubts.includes(k))).toEqual([]);
  }, 20000);

  it('un reflet : cube possible, et jamais faux sans le signaler', () => {
    for (let i = 0; i < 12; i++) {
      const s = cube(3), d = read(shoot(s, 3, [Math.floor(rnd(0, 54)), Math.floor(rnd(0, 54))]), 3);
      expect(validate(d.state, 3).ok).toBe(true);
      if (!equal(d.state, s)) expect(d.doubts.length).toBeGreaterThan(0);
    }
  }, 20000);

  it('une face prise deux fois ou six fois est refusée', () => {
    const p = shoot(cube(3), 3);
    expect(read([p[0], p[2], p[2], p[3], p[4], p[5]], 3).unsure).toBe(true);
    expect(read([p[2], p[2], p[2], p[2], p[2], p[2]], 3).unsure).toBe(true);
  });
});

it.each([2, 4, 5, 6, 7])('scan taille %i, dans l’ordre demandé', (n) => {
  for (let i = 0; i < 4; i++) {
    const s = cube(n), d = read(shoot(s, n), n);
    expect(equal(d.state, s)).toBe(true);
  }
}, 20000);
