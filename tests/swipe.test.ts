import { describe, expect, it } from 'vitest';
import { Euler, Matrix4, Ray, Vector3 } from 'three';
import { stickerPos } from '../src/cube/cube.ts';
import { HOME_VIEW, stickerMatrix } from '../src/render/cube3d.ts';
import { stickerAt, swipeMove } from '../src/render/swipe.ts';

describe('geste du doigt', () => {
  it.each<[number, number, number, string]>([
    [23, 0, -1, 'R'], [23, 0, 1, "R'"], [21, 0, 1, 'L'], [22, 0, 1, 'M'],
    [19, -1, 0, 'U'], [25, 1, 0, 'D'], [7, 1, 0.3, 'F'], [1, -1, -0.3, 'B'],
  ])('case %i, glissée de (%d, %d) : %s', (i, dx, dy, move) => {
    expect(swipeMove(i, dx, dy, HOME_VIEW.yaw, HOME_VIEW.pitch)).toBe(move);
  });
  it('suit ce qu’on voit quand le cube a été orienté', () => {
    expect(swipeMove(21, 0, 1, 0.62, 0.52)).toBe('L');
    // Cube vu de derrière : la face arrière est devant nous, sa colonne de gauche est à droite du cube.
    expect(swipeMove(48, 0, -1, Math.PI, 0.3)).toBe("R'");
  });
  it('un geste nul ne fait rien', () => expect(swipeMove(23, 0, 0, HOME_VIEW.yaw, HOME_VIEW.pitch)).toBeNull());
});

describe('case sous le doigt', () => {
  const eye = new Vector3(0, 0, 14).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(HOME_VIEW.pitch, HOME_VIEW.yaw, 0, 'XYZ')).invert());
  const aim = (to: Vector3) => stickerAt(new Ray(eye, to.clone().sub(eye).normalize()), 3);
  it('retrouve chaque case visible, même visée près de son bord', () => {
    for (let i = 0; i < 27; i++) {
      const centre = new Vector3().setFromMatrixPosition(stickerMatrix(i, 3)), { normal } = stickerPos(i, 3);
      for (const [a, b] of [[0, 0], [0.47, 0.47], [-0.47, 0.47]]) {
        const [u, v] = [0, 1, 2].filter((k) => !normal[k]), to = centre.clone();
        to.setComponent(u, to.getComponent(u) + a); to.setComponent(v, to.getComponent(v) + b);
        expect(aim(to), `case ${i}`).toBe(i);
      }
    }
  });
  it('à côté du cube : rien', () => expect(aim(new Vector3(0, 4, 0))).toBeNull());
});
