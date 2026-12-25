import { parseMove } from '../cube/moves.ts';

/** Ce qu'on voit bouger, cube tenu face à soi : le devant pour R et U, le dessus pour F. */
export type Way = 'monte' | 'descend' | 'gauche' | 'droite';

/** Par axe (R, U, F) : quart de tour, puis son inverse. */
const WAYS: [Way, Way][] = [['monte', 'descend'], ['gauche', 'droite'], ['droite', 'gauche']];
const FACE: Record<string, string> = { R: 'La face droite', L: 'La face gauche', U: 'La face du haut', D: 'La face du bas', F: 'La face avant', B: 'La face arrière' };
const WIDE: Record<string, string> = { R: 'Les deux couches de droite', L: 'Les deux couches de gauche', U: 'Les deux couches du haut', D: 'Les deux couches du bas', F: 'Les deux couches avant', B: 'Les deux couches arrière' };

/** Sens d'un quart de tour ; null pour un demi-tour. */
export function wayOf(text: string): Way | null {
  const { axis, turns } = parseMove(text, 3);
  return turns === 2 ? null : WAYS[axis][turns === 1 ? 0 : 1];
}

/** Une phrase qui dit ce qui bouge et vers où, pour un mouvement du 3×3. */
export function sentence(text: string): string {
  const { axis } = parseMove(text, 3), way = wayOf(text), letter = text[0];
  const whole = 'xyz'.includes(letter), wide = !whole && (text[1] === 'w' || letter === letter.toLowerCase());
  const layer = whole ? 'Tout le cube' : 'MES'.includes(letter) ? 'La tranche du milieu' : (wide ? WIDE : FACE)[letter.toUpperCase()];
  if (!way) return `${layer} ${wide ? 'font' : 'fait'} un demi-tour.`;
  const side = axis === 2 ? 'dessus' : 'devant', move = axis === 0 ? way : `part à ${way}`;
  if (whole) return `${layer} tourne : le ${side} ${move}.`;
  if (axis === 0) return `${layer} ${way}${wide ? (way === 'monte' ? 'nt' : 'ent') : ''}.`;
  return `Le ${side} ${wide ? 'des' : 'de la'} ${layer.replace(/^(La|Les) /, '')} ${move}.`;
}
