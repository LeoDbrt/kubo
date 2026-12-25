/** Voir puis nommer, lire puis choisir le dessin, lire puis tourner au doigt. */
export type Kind = 'name' | 'pick' | 'turn';
export type Lesson = {
  id: string; name: string; goal: string;
  /** lettres présentées avant les questions */
  teach: string[];
  /** mouvements interrogés (ou suites de mouvements) */
  pool: string[];
  kinds: Kind[];
};

const both = (letters: string) => letters.split(' ').flatMap((l) => [l, `${l}'`]);
const ALL: Kind[] = ['name', 'pick', 'turn'], LOOK: Kind[] = ['name', 'pick'];

export const LESSONS: Lesson[] = [
  { id: 'cotes', name: 'Droite et gauche', goal: 'Les faces R (droite) et L (gauche).', teach: ['R', 'L'], pool: both('R L'), kinds: ALL },
  { id: 'etages', name: 'Haut et bas', goal: 'Les faces U (haut) et D (bas).', teach: ['U', 'D'], pool: both('U D'), kinds: ALL },
  { id: 'profondeur', name: 'Avant et arrière', goal: 'Les faces F (avant) et B (arrière).', teach: ['F', 'B'], pool: both('F B'), kinds: ALL },
  { id: 'demi', name: 'Demi-tours', goal: 'Le 2 veut dire deux quarts de tour. On révise aussi toutes les faces.', teach: ['R2'], pool: ['R2', 'L2', 'U2', 'D2', 'F2', 'B2', ...both('R L U D F B')], kinds: LOOK },
  { id: 'tranches', name: 'Tranches', goal: 'M, E et S : seule la couche du milieu tourne.', teach: ['M', 'E', 'S'], pool: both('M E S'), kinds: ALL },
  { id: 'larges', name: 'Larges', goal: 'En minuscule, deux couches tournent ensemble. r s’écrit aussi Rw.', teach: ['r', 'l', 'u', 'd', 'f', 'b'], pool: both('r l u d f b'), kinds: LOOK },
  { id: 'rotations', name: 'Rotations', goal: 'x, y et z : on tourne tout le cube dans ses mains.', teach: ['x', 'y', 'z'], pool: both('x y z'), kinds: LOOK },
  { id: 'suites', name: 'Enchaînements', goal: 'Plusieurs mouvements à la suite, comme dans les algorithmes.', teach: [], pool: ["R U R' U'", "R' F R F'", "U R U' R'", "L' U' L U", "F R U R' U' F'"], kinds: ['turn'] },
];

/** Première leçon pas encore réussie, ou null quand tout est fait. */
export const nextLesson = (stars: Record<string, number>): Lesson | null => LESSONS.find((l) => !stars[l.id]) ?? null;
