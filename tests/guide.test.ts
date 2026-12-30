import { h, render } from 'preact';
import { useState } from 'preact/hooks';
import { afterEach, expect, test, vi } from 'vitest';
import { caseDone } from '../src/smart/follow.ts';
import { connect, disconnect, type LinkEvent } from '../src/smart/link.ts';
import { useGuide } from '../src/smart/useGuide.ts';
import { solved, type State } from '../src/cube/cube.ts';

/** Juste de quoi afficher un composant vide : le test porte sur le suivi, pas sur l'écran. */
const root = { nodeType: 1, childNodes: [], firstChild: null, ownerDocument: {}, insertBefore: (n: unknown) => n, contains: () => true, removeChild() {} } as unknown as Element;
const text = Array.from(solved(3), (v) => 'URFDLB'[v]).join('');
const goal = { cases: false, done: (s: State) => caseDone('ll', s) };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Un chrono et un cube, sur des mélanges très courts. */
async function setup() {
  let send: (e: LinkEvent) => void = () => {}, guide: ReturnType<typeof useGuide>, next = () => {}, run = false;
  const log: string[] = [], stop = () => { run = false; next(); };
  const remote = { current: { running: () => run, begin: () => { run = true; log.push('départ'); }, finish: () => { log.push('fin'); stop(); } } };
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { createTextNode: (data: string) => ({ nodeType: 3, data, childNodes: [] }) });
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 16));
  vi.stubGlobal('cancelAnimationFrame', clearTimeout);
  await connect(async () => ({ name: '', canReset: true, listen: (f) => { send = f; }, refresh: async () => send({ type: 'facelets', facelets: text }), reset: async () => {}, close: async () => {} }));
  const Host = () => {
    const [n, set] = useState(0);
    next = () => set((v) => v + 1);
    guide = useGuide(['R', 'F', 'L'][n], goal, remote);
    return null;
  };
  render(h(Host, null), root);
  await vi.waitFor(() => expect(guide.track?.steps).toEqual(['R']));
  return { log, stop, touch: () => { run = true; }, guide: () => guide, say: (moves: string) => moves.split(' ').forEach((move) => send({ type: 'move', move })) };
}
afterEach(() => { render(null, root); disconnect(); vi.unstubAllGlobals(); });

test('un mouvement de trop juste après la résolution ne relance pas le chrono', async () => {
  const c = await setup();
  c.say("R U U' R'");
  c.say("U U'");
  await wait(100);
  expect(c.log).toEqual(['départ', 'fin']);
  // Le mélange suivant est suivi normalement.
  expect(c.guide().track?.steps).toEqual(['F']);
  c.say('F F');
  expect(c.log).toEqual(['départ', 'fin', 'départ']);
});

test('écran touché juste avant le dernier mouvement : pas de second chrono', async () => {
  const c = await setup();
  c.say("R U U'");
  c.stop();
  c.say("R'");
  await wait(100);
  expect(c.log).toEqual(['départ']);
});

test('chrono lancé au doigt : la fin ne laisse pas partir un second chrono', async () => {
  const c = await setup();
  c.say('R');
  c.touch();
  c.say("U U' R' U");
  await wait(100);
  expect(c.log).toEqual(['fin']);
});
