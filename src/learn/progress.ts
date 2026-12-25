import type { Data } from '../store/store.ts';
import { stars, type Session } from './session.ts';

/** Ajoute une séance finie aux progrès. `lessonId` null = révision, sans étoiles. */
export function finish(learn: Data['learn'], lessonId: string | null, s: Session): Data['learn'] {
  if (s.queue.length) return learn;
  const moves = { ...learn.moves };
  for (const [move, ok] of s.log) {
    const [good, bad] = moves[move] ?? [0, 0];
    moves[move] = ok ? [good + 1, bad] : [good, bad + 1];
  }
  if (!lessonId) return { ...learn, moves };
  const won = stars(s), best = learn.stars[lessonId] ?? 0;
  return { stars: won > best ? { ...learn.stars, [lessonId]: won } : learn.stars, moves };
}
