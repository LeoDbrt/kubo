import Cube from 'cubejs';
import { FACE_NAMES, isSolved, type State } from './cube.ts';

let ready = false;
export function warmUp() {
  if (!ready) Cube.initSolver();
  ready = true;
}

/** Solution d'un 3×3 tenu à l'endroit (centres en place). */
export function solve3(state: ArrayLike<number>): string {
  if (isSolved(state, 3)) return '';
  warmUp();
  return Cube.fromString(Array.from(state, (v) => FACE_NAMES[v]).join('')).solve().trim();
}

export const random3 = (): State => Uint8Array.from(Cube.random().asString(), (c) => FACE_NAMES.indexOf(c));
