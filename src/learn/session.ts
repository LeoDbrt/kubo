import { parseMove } from '../cube/moves.ts';
import { LESSONS, type Kind, type Lesson } from './lessons.ts';

export type Question = { kind: 'name' | 'pick'; move: string; options: string[] } | { kind: 'turn'; moves: string[] };
export type Session = {
  queue: Question[]; total: number; done: number;
  /** questions ratées au moins une fois */
  missed: number; retry: Question[];
  /** première réponse à chaque question, par mouvement */
  log: [move: string, ok: boolean][];
};
type Random = () => number;
/** Un mouvement (ou une suite) à demander, avec sa leçon d'origine. */
type Unit = { text: string; lesson: Lesson };

const LENGTH = 12;

function shuffle<T>(list: T[], random: Random): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const effect = (text: string) => { const { axis, from, to, turns } = parseMove(text, 3); return [axis, from, to, turns].join(); };

/** Quatre réponses : la bonne, son inverse (le piège principal), puis d'autres de la même leçon. */
function optionsFor(move: string, pool: string[], random: Random): string[] {
  const letter = move.replace(/[2']/g, ''), half = move.endsWith('2');
  const close = half ? [letter, `${letter}'`] : [move.endsWith("'") ? letter : `${letter}'`];
  const out: string[] = [], seen = new Set<string>();
  for (const m of [move, ...close, ...shuffle(pool, random)]) {
    if (out.length === 4 || seen.has(effect(m))) continue;
    seen.add(effect(m));
    out.push(m);
  }
  return shuffle(out, random);
}

/** Ordre au hasard, sans demander deux fois de suite la même chose. */
function spread(units: Unit[], random: Random): Unit[] {
  const left = shuffle(units, random), out: Unit[] = [];
  while (left.length) {
    const last = out.at(-1)?.text, count = (t: string) => left.filter((u) => u.text === t).length;
    // Un mouvement qui remplit la moitié du reste doit passer maintenant.
    const urgent = left.findIndex((u) => u.text !== last && count(u.text) * 2 > left.length);
    const free = left.findIndex((u) => u.text !== last);
    out.push(...left.splice(Math.max(0, urgent >= 0 ? urgent : free), 1));
  }
  return out;
}

function start(units: Unit[], random: Random): Session {
  const seen = new Map<string, number>(), shift = Math.floor(random() * 6);
  const queue = spread(units, random).map(({ text, lesson }): Question => {
    // Chaque passage d'un même mouvement change de sorte d'exercice.
    const turn = seen.get(text) ?? lesson.pool.indexOf(text) + shift;
    seen.set(text, turn + 1);
    const kind: Kind = lesson.kinds[turn % lesson.kinds.length];
    return kind === 'turn' ? { kind, moves: text.split(' ') } : { kind, move: text, options: optionsFor(text, lesson.pool, random) };
  });
  return { queue, total: queue.length, done: 0, missed: 0, retry: [], log: [] };
}

const cycle = (units: Unit[], n: number) => Array.from({ length: n }, (_, i) => units[i % units.length]);

export function makeSession(lesson: Lesson, random: Random = Math.random): Session {
  const units = shuffle(lesson.pool, random).sort((a, b) => Number(b.endsWith('2')) - Number(a.endsWith('2'))).map((text) => ({ text, lesson }));
  return start(cycle(units, lesson.id === 'suites' ? lesson.pool.length : LENGTH), random);
}

/** Révision des leçons faites, en commençant par les mouvements les plus ratés. */
export function reviewSession(doneIds: string[], score: Record<string, [good: number, bad: number]>, random: Random = Math.random): Session {
  const fails = (text: string) => Math.max(...text.split(' ').map((m) => { const [good, bad] = score[m] ?? [0, 0]; return good + bad ? bad / (good + bad) : 0; }));
  const known = new Map<string, Unit>();
  for (const lesson of LESSONS) if (doneIds.includes(lesson.id)) for (const text of lesson.pool) if (!known.has(text)) known.set(text, { text, lesson });
  const units = shuffle([...known.values()], random).sort((a, b) => fails(b.text) - fails(a.text));
  const hard = units.filter((u) => fails(u.text) > 0).slice(0, 4);
  return start([...hard, ...cycle(units, LENGTH - hard.length)], random);
}

const asked = (q: Question) => (q.kind === 'turn' ? q.moves : [q.move]);

/** Un geste sur une couche que la leçon n'utilise pas est un doigt qui dérape : on laisse réessayer. */
export const judge = (want: string, given: string, known: string[]): 'ok' | 'ko' | 'retry' => (given === want ? 'ok' : known.includes(given) ? 'ko' : 'retry');

/**
 * Enregistre une réponse à la question en cours ; toute autre question est ignorée.
 * `at` : place du mouvement raté dans une suite. Ceux d'avant sont justes, ceux d'après n'ont pas été essayés.
 */
export function answer(s: Session, question: Question, ok: boolean, at = 0): Session {
  if (s.queue[0] !== question) return s;
  const rest = s.queue.slice(1), again = s.retry.includes(question);
  return {
    ...s,
    queue: ok ? rest : [...rest, question],
    done: s.done + (ok ? 1 : 0),
    missed: s.missed + (ok || again ? 0 : 1),
    retry: ok || again ? s.retry : [...s.retry, question],
    log: again ? s.log : [...s.log, ...(ok ? asked(question) : asked(question).slice(0, at + 1)).map((m, i): [string, boolean] => [m, ok || i < at])],
  };
}

export const stars = (s: Session): 1 | 2 | 3 => (s.missed === 0 ? 3 : s.missed <= 2 ? 2 : 1);
