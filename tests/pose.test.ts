import { Quaternion, Vector3 } from 'three';
import { beforeEach, expect, test } from 'vitest';
import { applyAlg, equal, isSolved, solved } from '../src/cube/cube.ts';
import { asMeant, heldMove, heldState, holdText, HOLDS } from '../src/smart/follow.ts';
import { forgetPose, getPose, heldNow, holdQuaternion, recentre, sense, trust } from '../src/smart/pose.ts';

const S = solved(3), DEG = Math.PI / 180;
const about = (x: number, y: number, z: number, deg: number) => new Quaternion().setFromAxisAngle(new Vector3(x, y, z), deg * DEG);
const send = (q: Quaternion, at = 0) => sense([q.x, q.y, q.z, q.w], at);
const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
beforeEach(() => forgetPose());

test('24 façons de tenir le cube, toutes différentes ; l’image et les lettres disent la même chose', () => {
  expect(new Set(HOLDS.map(holdText)).size).toBe(24);
  for (const hold of HOLDS) for (let f = 0; f < 6; f++) {
    const seen = new Vector3(...NORMALS[f]).applyQuaternion(holdQuaternion(hold)).round();
    const letter = 'URFDLB'[NORMALS.findIndex((n) => seen.distanceTo(new Vector3(...n)) < 0.01)];
    expect(heldMove(`${'URFDLB'[f]}'`, hold), hold).toBe(`${letter}'`);
  }
});

test('un mouvement vu dans les mains donne la même position, quelle que soit la tenue', () => {
  const cube = applyAlg(S, "R U F' L", 3);
  for (const hold of HOLDS) for (const m of ['R', "U'", 'F2', 'B']) {
    expect(equal(heldState(applyAlg(cube, m, 3), hold), applyAlg(heldState(cube, hold), heldMove(m, hold), 3)), `${hold} ${m}`).toBe(true);
  }
  expect(isSolved(heldState(S, "x y'"), 3)).toBe(true);
  expect([holdText(''), holdText('x2')]).toEqual(['blanc en haut, vert devant', 'jaune en haut, bleu devant']);
});

test('à la connexion, la direction ne compte pas ; ensuite, les rotations du cube sont suivies', () => {
  expect(heldNow()).toBe(null);
  const facing = about(0, 1, 0, 73), tilt = about(1, 0, 0, 25);
  send(facing.clone().multiply(tilt));
  expect(heldNow()).toBe('');
  for (const hold of ['y', "y'", 'x', 'x2', "z'"]) {
    send(facing.clone().multiply(tilt).multiply(holdQuaternion(hold)), 1);
    expect(heldNow(), hold).toBe(hold);
  }
});

test('un cube penché ne change pas de tenue pour un tremblement', () => {
  send(new Quaternion());
  send(about(1, 0, 0, 50), 1);
  expect(heldNow()).toBe('');
  send(about(1, 0, 0, 75), 2);
  expect(heldNow()).not.toBe('');
  const turned = heldNow();
  send(about(1, 0, 0, 42), 3);
  expect(heldNow()).toBe(turned);
});

test('la dérive lente du capteur est rattrapée', () => {
  for (let t = 0; t < 600; t++) send(about(0, 1, 0, t / 5), t * 100);
  expect(heldNow()).toBe('');
});

test('recentrer : la tenue du moment devient blanc en haut, vert devant', () => {
  send(new Quaternion());
  send(about(0, 1, 0, 90), 1);
  expect(heldNow()).not.toBe('');
  recentre();
  expect(heldNow()).toBe('');
  send(about(0, 0, 1, 90), 2);
  recentre();
  expect(getPose()!.angleTo(new Quaternion())).toBeLessThan(0.01);
});

test('leçons : juste si la lettre est bonne pour les couleurs ou pour la tenue', () => {
  expect(asMeant('R', 'R', null)).toBe('R');
  expect(asMeant('R', 'F', 'y')).toBe(heldMove('F', 'y'));
  expect(asMeant('R', 'R', 'y')).toBe('R');
  const right = 'URFDLB'.split('').find((f) => heldMove(f, 'x2 y') === 'R')!;
  expect(asMeant('R', right, 'x2 y')).toBe('R');
});

test('connecté de travers : un mouvement juste remet le devant à sa place', () => {
  send(new Quaternion());
  send(holdQuaternion('y'), 1);
  trust('U', '');
  expect(heldNow(), 'U ne dit rien du devant').toBe('y');
  trust('R', 'x2');
  expect(heldNow(), 'le haut, lui, est sûr').toBe('y');
  trust('R', '');
  expect(heldNow()).toBe('');
  send(holdQuaternion('y'), 2);
  expect(heldNow()).toBe('');
});
