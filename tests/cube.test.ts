import { describe, expect, it } from 'vitest';
import { applyAlg, equal, isSolved, solved } from '../src/cube/cube.ts';
import { AlgError, invertAlg, parseAlg, simplify } from '../src/cube/moves.ts';

const run = (alg: string, n = 3) => applyAlg(solved(n), alg, n);
const same = (a: string, b: string, n = 3) => expect(equal(run(a, n), run(b, n)), `${a} = ${b}`).toBe(true);
const T = "R U R' U' R' F R2 U' R' U' R U R' F'";

describe('notation', () => {
  it('inverse', () => {
    expect(invertAlg("(R U2) F'")).toBe("F U2 R'");
    expect(invertAlg("U2' R")).toBe("R' U2");
  });
  it('refuse ce qui est inconnu ou impossible', () => {
    expect(() => parseAlg('R Q', 3)).toThrow(AlgError);
    expect(() => parseAlg('4Rw', 3)).toThrow(AlgError);
    expect(() => parseAlg('M', 2)).toThrow(AlgError);
  });
  it('accepte les plages et les parenthèses', () => {
    expect(parseAlg('2-3Rw2 (U)', 6)).toMatchObject([{ from: 1, to: 2, turns: 2 }, { axis: 1 }]);
  });
  it('simplifie', () => expect(simplify("R R U U' F2 F' 3Rw 3Rw")).toBe('R2 F 3Rw2'));
});

describe('moteur', () => {
  it('ordre des séquences connues', () => {
    expect(isSolved(run("R U R' U' ".repeat(6)), 3)).toBe(true);
    expect(isSolved(run("R U R' U' ".repeat(5)), 3)).toBe(false);
    expect(isSolved(run(`${T} ${T}`), 3)).toBe(true);
    expect(isSolved(run("R U R' U R U2 R' ".repeat(6)), 3)).toBe(true);
  });
  it('équivalences', () => {
    same('Rw', 'r'); same('M', "x' R L'"); same('E', "y' U D'"); same('S', "z F' B");
    same('Rw', 'x L'); same('Uw', 'y D'); same('Fw', 'z B'); same('Lw', "x' R");
    same('Rw', 'R 2R', 6); same('3Rw', 'R 2-3R', 6);
    expect(equal(run('3Rw', 6), run('Rw', 6))).toBe(false);
  });
  it('position connue après R (autocollants de U et F)', () => {
    const s = run('R');
    expect([s[2], s[5], s[8]]).toEqual([2, 2, 2]); // colonne droite de U = couleur F
    expect([s[20], s[23], s[26]]).toEqual([3, 3, 3]); // colonne droite de F = couleur D
  });
  it('quatre fois chaque mouvement = rien, du 2×2 au 7×7', () => {
    for (let n = 2; n <= 7; n++)
      for (const m of ['R', 'L', 'U', 'D', 'F', 'B', 'x', 'y', 'z', ...(n > 2 ? ['M', 'E', 'S', 'Rw', '2F'] : [])]) {
        expect(equal(run(`${m} `.repeat(4), n), solved(n))).toBe(true);
        expect(equal(run(`${m} ${m} ${m}`, n), run(`${m}'`, n))).toBe(true);
      }
  });
});
