import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { stickerPos } from '../src/cube/cube.ts';
import { parseMove } from '../src/cube/moves.ts';
import { sentence, wayOf } from '../src/learn/words.ts';
import { stickerMatrix, turnMatrix } from '../src/render/cube3d.ts';

const WAYS: [string, string][] = [
  ['monte', "R M' L' r l' x"], ['descend', "L M R' l r' x'"],
  ['gauche', "U D' E' u d' y"], ['droite', "D E U' d u' y'"],
  ['droite', "F S B' f b' z"], ['gauche', "B F' S' b f' z'"],
];
const ALL = WAYS.flatMap(([way, moves]) => moves.split(' ').map((m): [string, string] => [m, way]));

describe('sens des mouvements', () => {
  it.each(ALL)('%s : %s', (move, way) => expect(wayOf(move)).toBe(way));

  it('correspond à ce que montre le cube 3D', () => {
    expect(ALL).toHaveLength(36);
    for (const [text] of ALL) {
      // Une case de la couche, prise sur F, ou sur U quand la couche tourne face à nous.
      const move = parseMove(text, 3), face = move.axis === 2 ? 0 : 2;
      const i = Array.from({ length: 9 }, (_, k) => face * 9 + k).find((k) => {
        const depth = 2 - stickerPos(k, 3).p[move.axis];
        return depth >= move.from && depth <= move.to;
      })!;
      const from = new Vector3().setFromMatrixPosition(stickerMatrix(i, 3));
      const d = from.clone().applyMatrix4(turnMatrix(move, 0.02)).sub(from);
      expect(wayOf(text), text).toBe(move.axis === 0 ? (d.y > 0 ? 'monte' : 'descend') : d.x > 0 ? 'droite' : 'gauche');
    }
  });

  it.each([
    ['R', 'La face droite monte.'], ["L'", 'La face gauche monte.'], ['U', 'Le devant de la face du haut part à gauche.'],
    ['F', 'Le dessus de la face avant part à droite.'], ['R2', 'La face droite fait un demi-tour.'],
    ['M', 'La tranche du milieu descend.'], ['E', 'Le devant de la tranche du milieu part à droite.'],
    ['r', 'Les deux couches de droite montent.'], ["Rw'", 'Les deux couches de droite descendent.'], ['u2', 'Les deux couches du haut font un demi-tour.'],
    ['f', 'Le dessus des deux couches avant part à droite.'],
    ['x', 'Tout le cube tourne : le devant monte.'], ['y2', 'Tout le cube fait un demi-tour.'],
  ])('phrase de %s', (move, text) => expect(sentence(move)).toBe(text));

  it('un demi-tour n’a pas de sens', () => expect(wayOf('R2')).toBeNull());
});
