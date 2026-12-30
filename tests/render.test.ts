import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { applyMoves, identity, stickerPos } from '../src/cube/cube.ts';
import { parseMove } from '../src/cube/moves.ts';
import { stickerMatrix, turnMatrix } from '../src/render/cube3d.ts';
import { wcaColors } from '../src/render/colors.ts';
import { ARROW } from '../src/render/diagram.tsx';
import { DEFAULT_PALETTE } from '../src/store/store.ts';
import { inspectionPenalty } from '../src/ui/TimerPad.tsx';
import { youtubeId } from '../src/ui/Videos.tsx';

// L'image finale d'une rotation doit coïncider avec l'état du moteur, sinon le cube « saute » à la fin.
test.each([2, 3, 4, 5, 6, 7])('la 3D arrive où le moteur le dit, %i×%i', (n) => {
  const at = (v: Vector3) => [v.x, v.y, v.z].map((c) => Math.round(c * 100)).join();
  const home = Array.from({ length: 6 * n * n }, (_, i) => at(new Vector3().setFromMatrixPosition(stickerMatrix(i, n))));
  const names = ['R', 'L', 'U', 'D', 'F', 'B', 'x', 'y', 'z', ...(n > 2 ? ['Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw', 'M', 'E', 'S'] : []), ...(n > 3 ? ['2R', '2B', '2U'] : []), ...(n > 5 ? ['3R', '2-3L', '3Fw'] : [])];
  for (const name of names) for (const mod of ['', "'", '2']) {
    const move = parseMove(name + mod, n), after = applyMoves(identity(n) as never, [move], n) as ArrayLike<number>, turn = turnMatrix(move, 1);
    for (let i = 0; i < 6 * n * n; i++) {
      const from = after[i], depth = n - 1 - stickerPos(from, n).p[move.axis], v = new Vector3().setFromMatrixPosition(stickerMatrix(from, n));
      if (depth >= move.from && depth <= move.to) v.applyMatrix4(turn);
      expect(at(v), `${name}${mod} autocollant ${from}`).toBe(home[i]);
    }
  }
});

test('la flèche d’un mouvement se voit sur les six couleurs, blanc compris', () => {
  const light = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, k) => a + v * [0.2126, 0.7152, 0.0722][k], 0);
  const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const c of wcaColors(DEFAULT_PALETTE)) expect(contrast(ARROW.body, c), c).toBeGreaterThan(3);
  // Le liseré détache la flèche du plastique noir et des cases grises.
  expect(contrast(ARROW.body, ARROW.edge)).toBeGreaterThan(12);
});

test('pénalités d’inspection aux limites', () => {
  expect([14_999, 15_000, 16_999, 17_000].map(inspectionPenalty)).toEqual([0, 2, 2, -1]);
});

test('liens YouTube', () => {
  for (const s of ['https://youtu.be/Ar_Zit1VLG0?t=4', 'https://www.youtube.com/watch?v=Ar_Zit1VLG0&vl=fr', 'https://m.youtube.com/watch?pp=x&v=Ar_Zit1VLG0', 'https://youtube.com/shorts/Ar_Zit1VLG0', 'Ar_Zit1VLG0'])
    expect(youtubeId(s)).toBe('Ar_Zit1VLG0');
  for (const s of ['https://exemple.fr', '', 'https://www.youtube.com/playlist?list=PLqrfspOsG9B']) expect(youtubeId(s)).toBeNull();
});
