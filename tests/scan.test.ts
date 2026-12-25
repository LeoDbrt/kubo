import { describe, expect, it } from 'vitest';
import { applyAlg, equal, solved, type State } from '../src/cube/cube.ts';
import { randomMoves } from '../src/cube/scramble.ts';
import { classify, TYPICAL, type RGB } from '../src/scan/colors.ts';
import { validate } from '../src/scan/validate.ts';

const clamp = (v: number) => Math.max(0, Math.min(255, v));
/** Simule une caméra : teinte de l'éclairage, luminosité par face, bruit. */
function photo(s: State, n: number, light: RGB, noise: number): RGB[][] {
  return Array.from({ length: 6 }, (_, f) => {
    const bright = 0.7 + Math.random() * 0.35;
    return Array.from({ length: n * n }, (_, i) =>
      TYPICAL[s[f * n * n + i]].map((v, k) => clamp(v * light[k] * bright + (Math.random() - 0.5) * noise)) as RGB);
  });
}
const cube = (n: number) => applyAlg(solved(n), randomMoves(n, 30), n);

describe('couleurs', () => {
  it.each<[string, RGB]>([['blanche', [1, 1, 1]], ['jaune', [1, 0.9, 0.68]], ['très jaune', [1, 0.82, 0.5]], ['bleutée', [0.85, 0.95, 1]]])(
    '50 cubes 3×3 bruités en lumière %s', (_, light) => {
      for (let i = 0; i < 50; i++) {
        const s = cube(3);
        expect(equal(classify(photo(s, 3, light, 22), 3), s)).toBe(true);
      }
    });
  it('2×2, 4×4 et 5×5', () => {
    for (const n of [2, 4, 5]) for (let i = 0; i < 10; i++) {
      const s = cube(n);
      expect(equal(classify(photo(s, n, [1, 0.97, 0.88], 16), n), s), `${n}`).toBe(true);
    }
  });
});

describe('validation', () => {
  it('accepte les cubes possibles', () => {
    for (const n of [2, 3, 4, 5]) for (let i = 0; i < 15; i++) expect(validate(cube(n), n)).toEqual({ ok: true });
  });
  it('coin tourné, arête retournée, mauvais compte', () => {
    const corner = solved(3);
    [corner[8], corner[20], corner[9]] = [corner[20], corner[9], corner[8]];
    expect(validate(corner, 3)).toMatchObject({ ok: false, reason: 'Un coin est tourné sur lui-même.' });
    const edge = solved(3);
    [edge[7], edge[19]] = [edge[19], edge[7]];
    expect(validate(edge, 3)).toMatchObject({ ok: false, reason: 'Une arête est retournée.' });
    const count = solved(3);
    count[0] = 1;
    expect(validate(count, 3).reason).toContain('au lieu de 9');
  });
  it('face U scannée de travers : réparée', () => {
    let fixed = 0;
    for (let i = 0; i < 20; i++) {
      const s = cube(3), t = s.slice();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) t[c * 3 + (2 - r)] = s[r * 3 + c];
      const v = validate(t, 3);
      if (v.fixed && equal(v.fixed, s)) fixed++;
      expect(v.ok && !equal(t, s)).toBe(false);
    }
    expect(fixed).toBeGreaterThanOrEqual(18);
  });
});

it('repère une face capturée deux fois', async () => {
  const { sameFace } = await import('../src/ui/ScanPage.tsx');
  const face = Array.from({ length: 9 }, (_, i): [number, number, number] => (i % 2 ? [200, 30, 30] : [20, 140, 60]));
  const noisy = face.map((c) => c.map((v) => v + 9) as [number, number, number]);
  const other = face.map((c, i) => (i === 4 ? [225, 205, 30] : c) as [number, number, number]);
  expect(sameFace(face, noisy)).toBe(true);
  expect(sameFace(face, other)).toBe(false);
});
