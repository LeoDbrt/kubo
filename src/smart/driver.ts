import type { Driver } from './link.ts';

/** Charge de quoi parler aux cubes. À faire avant l'appui sur « Connecter » : le navigateur veut une réponse immédiate. */
export const loadDriver = async (): Promise<Driver> => { throw new Error('Bibliothèque absente'); };
