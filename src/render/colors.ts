import type { Palette } from '../store/store.ts';

/** Couleur de chaque face U R F D L B. Cas : jaune en haut, bleu devant. */
export const caseColors = (p: Palette) => [p.yellow, p.red, p.blue, p.white, p.orange, p.green];
/** Mélanges et scan : blanc en haut, vert devant. */
export const wcaColors = (p: Palette) => [p.white, p.red, p.green, p.yellow, p.orange, p.blue];
