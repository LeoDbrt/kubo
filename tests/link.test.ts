import { beforeEach, expect, test, vi } from 'vitest';
import { applyAlg, equal, solved, type State } from '../src/cube/cube.ts';
import { cleanMac, connect, cubeIsSolved, disconnect, getLink, giveMac, onCube, type Driver, type LinkEvent } from '../src/smart/link.ts';

const S = solved(3), text = (s: State) => Array.from(s, (v) => 'URFDLB'[v]).join('');
/** Un faux cube : `say` envoie ce qu'un vrai cube enverrait. */
function fake(options: { start?: State; canReset?: boolean; ask?: boolean } = {}) {
  let send: (e: LinkEvent) => void = () => {};
  const calls: string[] = [];
  const driver: Driver = async (o) => {
    if (options.ask) { const mac = await o.askMac('GAN-1234'); calls.push(String(mac)); if (!mac) throw new DOMException('Aborted', 'AbortError'); }
    return {
      name: 'Faux cube', canReset: options.canReset ?? true,
      listen: (f) => { send = f; }, refresh: async () => send({ type: 'facelets', facelets: text(options.start ?? S) }),
      reset: async () => { calls.push('reset'); }, close: async () => { calls.push('close'); },
    };
  };
  return { driver, calls, say: (e: LinkEvent) => send(e) };
}
beforeEach(() => disconnect());

test('la connexion donne le nom et la position du cube', async () => {
  const start = applyAlg(S, "R U F'", 3);
  await connect(fake({ start }).driver);
  expect([getLink().status, getLink().name]).toEqual(['on', 'Faux cube']);
  expect(equal(getLink().state!, start)).toBe(true);
});

test('des mouvements reçus d’un coup sont tous pris, dans l’ordre', async () => {
  const c = fake(), seen: string[] = [];
  await connect(c.driver);
  const stop = onCube((m) => seen.push(m!));
  for (const move of ['R', 'U', "R'", "U'"]) c.say({ type: 'move', move });
  stop();
  c.say({ type: 'move', move: 'F' });
  expect(seen).toEqual(['R', 'U', "R'", "U'"]);
  expect(equal(getLink().state!, applyAlg(S, "R U R' U' F", 3))).toBe(true);
});

test('une position en retard n’efface pas le dernier mouvement ; une position à jour corrige', async () => {
  const c = fake(), seen: (string | null)[] = [];
  await connect(c.driver);
  onCube((m) => seen.push(m));
  c.say({ type: 'move', move: 'R', serial: 7 });
  c.say({ type: 'move', move: 'U', serial: 8 });
  c.say({ type: 'facelets', facelets: text(applyAlg(S, 'R', 3)), serial: 7 });
  expect(equal(getLink().state!, applyAlg(S, 'R U', 3))).toBe(true);
  // Un mouvement s'est perdu en route : la position vraie arrive.
  c.say({ type: 'facelets', facelets: text(applyAlg(S, 'R U F', 3)), serial: 8 });
  expect(equal(getLink().state!, applyAlg(S, 'R U F', 3))).toBe(true);
  // La même position, encore : rien à signaler.
  c.say({ type: 'facelets', facelets: text(applyAlg(S, 'R U F', 3)), serial: 8 });
  expect(seen).toEqual(['R', 'U', null]);
});

test('« Mon cube est résolu » recale le cube, même s’il ne sait pas se recaler', async () => {
  for (const canReset of [true, false]) {
    const c = fake({ start: applyAlg(S, 'R', 3), canReset });
    await connect(c.driver);
    await cubeIsSolved();
    expect(equal(getLink().state!, S)).toBe(true);
    expect(c.calls.includes('reset')).toBe(canReset);
    if (!canReset) c.say({ type: 'facelets', facelets: text(applyAlg(S, 'R', 3)) });
    expect(equal(getLink().state!, S)).toBe(true);
    disconnect();
  }
});

test('un 2×2 est refusé avec une explication', async () => {
  const c = fake();
  const driver: Driver = async (o) => ({ ...(await c.driver(o)), refresh: async () => c.say({ type: 'facelets', facelets: 'UUUURRRRFFFFDDDDLLLLBBBB' }) });
  await connect(driver);
  expect(getLink().status).toBe('off');
  expect(getLink().error).toMatch(/3×3/);
  expect(c.calls).toContain('close');
});

test('un cube muet est supposé résolu après quelques secondes', async () => {
  vi.useFakeTimers();
  const c = fake();
  const p = connect(async (o) => ({ ...(await c.driver(o)), refresh: async () => {} }));
  await vi.advanceTimersByTimeAsync(6000);
  await p;
  vi.useRealTimers();
  expect(getLink().status).toBe('on');
  expect(equal(getLink().state!, S)).toBe(true);
});

test('connexion perdue : on garde un message, plus de position', async () => {
  const c = fake();
  await connect(c.driver);
  c.say({ type: 'lost' });
  expect([getLink().status, getLink().state]).toEqual(['off', null]);
  expect(getLink().error).toMatch(/perdu/);
});

test('se déconnecter soi-même ne laisse pas de message', async () => {
  const c = fake();
  await connect(c.driver);
  disconnect();
  c.say({ type: 'lost' });
  expect([getLink().status, getLink().error, c.calls.includes('close')]).toEqual(['off', null, true]);
});

test('annuler pendant la connexion : le cube qui répond trop tard est relâché', async () => {
  const c = fake({ ask: true }), p = connect(c.driver);
  await vi.waitFor(() => expect(getLink().asking).toBe('GAN-1234'));
  expect(giveMac('pas une adresse')).toBe(false);
  disconnect();
  await p;
  expect([getLink().status, getLink().error, getLink().asking]).toEqual(['off', null, null]);
});

test('adresse du cube : écrite avec ou sans deux-points', async () => {
  expect([cleanMac('ab12cd34ef56'), cleanMac(' AB:12:cd:34:EF:56 '), cleanMac('AB-12-CD-34-EF-56'), cleanMac('AB:12'), cleanMac('ZZ12cd34ef56')])
    .toEqual(['AB:12:CD:34:EF:56', 'AB:12:CD:34:EF:56', 'AB:12:CD:34:EF:56', null, null]);
  const c = fake({ ask: true }), p = connect(c.driver);
  await vi.waitFor(() => expect(getLink().asking).toBe('GAN-1234'));
  expect(giveMac('ab12cd34ef56')).toBe(true);
  await p;
  expect([getLink().status, c.calls[0]]).toEqual(['on', 'AB:12:CD:34:EF:56']);
});

test('les échecs sont expliqués en français', async () => {
  const fail = async (e: unknown) => { await connect(async () => { throw e; }); return getLink().error; };
  expect(await fail(new DOMException('User cancelled', 'NotFoundError'))).toMatch(/Aucun cube choisi/);
  expect(await fail(new Error('Timed out waiting for cube data. Check the Bluetooth MAC address and try again.'))).toMatch(/adresse/);
  expect(await fail(new Error("Selected device doesn't match any registered smartcube protocol"))).toMatch(/ne connaît pas/);
  expect(await fail(new Error('GATT connection timeout'))).toMatch(/réessaie/);
});
