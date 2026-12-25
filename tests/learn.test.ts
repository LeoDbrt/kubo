import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { stickerPos } from '../src/cube/cube.ts';
import { parseMove } from '../src/cube/moves.ts';
import { LESSONS, nextLesson } from '../src/learn/lessons.ts';
import { answer, judge, makeSession, reviewSession, stars, type Question } from '../src/learn/session.ts';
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

const moves = (q: Question) => (q.kind === 'turn' ? q.moves : [q.move]);
const effect = (m: string) => { const { axis, from, to, turns } = parseMove(m, 3); return [axis, from, to, turns].join(); };
const inverse = (m: string) => (m.endsWith("'") ? m.slice(0, -1) : m.replace('2', '') + "'");

describe('leçons', () => {
  it('huit leçons, dans l’ordre prévu', () => {
    expect(LESSONS.map((l) => l.id)).toEqual(['cotes', 'etages', 'profondeur', 'demi', 'tranches', 'larges', 'rotations', 'suites']);
  });
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s : 200 séances bien formées', (id, lesson) => {
    const allowed = new Set(lesson.pool.flatMap((m) => m.split(' ')));
    for (let k = 0; k < 200; k++) {
      const { queue, total } = makeSession(lesson);
      expect(queue).toHaveLength(id === 'suites' ? 5 : 12);
      expect(total).toBe(queue.length);
      const asked = queue.map((q) => moves(q).join(' '));
      asked.forEach((m, i) => expect(m).not.toBe(asked[i - 1]));
      for (const m of id === 'demi' ? ['R2', 'L2', 'U2', 'D2', 'F2', 'B2'] : lesson.pool) expect(asked).toContain(m);
      for (const q of queue) {
        expect(lesson.kinds).toContain(q.kind);
        for (const m of moves(q)) expect(allowed.has(m), m).toBe(true);
        if (q.kind === 'turn') continue;
        expect(q.options).toHaveLength(4);
        expect(q.options).toContain(q.move);
        expect(q.options).toContain(inverse(q.move));
        if (q.move.endsWith('2')) expect(q.options).toContain(q.move.slice(0, -1));
        expect(new Set(q.options.map(effect)).size).toBe(4);
      }
      for (const kind of lesson.kinds) expect(queue.some((q) => q.kind === kind)).toBe(true);
    }
  });
  it('d’une séance à l’autre, un mouvement change de sorte d’exercice', () => {
    const larges = LESSONS.find((l) => l.id === 'larges')!, kinds = new Set<string>();
    for (let k = 0; k < 60; k++) for (const q of makeSession(larges).queue) if (moves(q)[0] === 'r') kinds.add(q.kind);
    expect([...kinds].sort()).toEqual(['name', 'pick']);
  });
  it('leçon suivante : la première non réussie', () => {
    expect(nextLesson({})?.id).toBe('cotes');
    expect(nextLesson({ cotes: 1 })?.id).toBe('etages');
    expect(nextLesson(Object.fromEntries(LESSONS.map((l) => [l.id, 3])))).toBeNull();
  });
});

describe('séance', () => {
  it('une erreur revient à la fin, un double appui ne compte pas', () => {
    const s = makeSession(LESSONS[0]), q = s.queue[0], ko = answer(s, q, false);
    expect(ko.queue.at(-1)).toBe(q);
    expect(ko.queue).toHaveLength(12);
    expect([ko.done, ko.missed]).toEqual([0, 1]);
    expect(answer(ko, q, true)).toBe(ko);
    expect(answer(s, q, true).done).toBe(1);
  });
  it('une question ratée deux fois compte une fois, et seule la première réponse est notée', () => {
    let s = { ...makeSession(LESSONS[0]) };
    const q = s.queue[0];
    s = { ...s, queue: [q], total: 1 };
    s = answer(answer(answer(s, q, false), q, false), q, true);
    expect([s.queue.length, s.done, s.missed]).toEqual([0, 1, 1]);
    expect(s.log).toEqual(moves(q).map((m) => [m, false]));
  });
  it('dans une suite, seul le mouvement raté est noté faux', () => {
    const s = makeSession(LESSONS.find((l) => l.id === 'suites')!), q: Question = { kind: 'turn', moves: ['R', 'U', "R'", "U'"] };
    expect(answer({ ...s, queue: [q] }, q, false, 2).log).toEqual([['R', true], ['U', true], ["R'", false]]);
    expect(answer({ ...s, queue: [q] }, q, true).log).toEqual([['R', true], ['U', true], ["R'", true], ["U'", true]]);
  });
  it('une couche hors de la leçon est un doigt qui dérape, pas une faute', () => {
    const known = LESSONS[0].pool;
    expect(judge('R', 'R', known)).toBe('ok');
    expect(judge('R', "R'", known)).toBe('ko');
    expect(judge('R', 'L', known)).toBe('ko');
    expect(judge('R', 'M', known)).toBe('retry');
  });
  it('étoiles', () => {
    const s = makeSession(LESSONS[0]);
    expect([0, 1, 2, 3, 9].map((missed) => stars({ ...s, missed }))).toEqual([3, 2, 2, 1, 1]);
  });
  it('la révision insiste sur les mouvements ratés, sans sortir des leçons faites', () => {
    for (let k = 0; k < 100; k++) {
      const { queue } = reviewSession(['cotes'], { "L'": [1, 5], R: [6, 0] }), asked = queue.flatMap(moves);
      expect(queue).toHaveLength(12);
      expect(asked.filter((m) => m === "L'").length).toBeGreaterThanOrEqual(2);
      for (const m of asked) expect(LESSONS[0].pool).toContain(m);
      queue.forEach((q, i) => i && expect(moves(q)).not.toEqual(moves(queue[i - 1])));
    }
  });
  it('réviser la seule leçon d’enchaînements marche aussi', () => {
    const { queue } = reviewSession(['suites'], {});
    expect(queue).toHaveLength(12);
    for (const q of queue) expect(q.kind).toBe('turn');
  });
});
