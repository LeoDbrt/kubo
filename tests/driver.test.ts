import { afterEach, expect, test, vi } from 'vitest';
import { applyAlg, equal, type State } from '../src/cube/cube.ts';
import { loadDriver } from '../src/smart/driver.ts';
import { readFacelets } from '../src/smart/follow.ts';
import { getPose, heldNow, holdQuaternion } from '../src/smart/pose.ts';
import { connect, disconnect, getLink, giveMac, onCube } from '../src/smart/link.ts';
import capture from './gan-i4.json' with { type: 'json' };

/** Un vrai GAN i4, rejoué paquet par paquet : mêmes octets chiffrés, mêmes services Bluetooth. */
function replay() {
  const SERVICE = '00000010-0000-fff7-fff6-fff5fff4fff0', left = capture.notify.slice();
  const bytes = (hex: string) => new DataView(Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16)).buffer);
  class Characteristic extends EventTarget {
    value: DataView | null = null; properties = { write: true, writeWithoutResponse: true, notify: true };
    uuid: string; service: unknown;
    constructor(uuid: string) { super(); this.uuid = uuid; }
    async startNotifications() { return this; } async stopNotifications() { return this; }
    async writeValue() { next(3); } writeValueWithResponse = this.writeValue; writeValueWithoutResponse = this.writeValue;
  }
  const state = new Characteristic('0000fff6-0000-1000-8000-00805f9b34fb'), command = new Characteristic('0000fff5-0000-1000-8000-00805f9b34fb');
  const next = (n: number) => { for (const data of left.splice(0, n)) { state.value = bytes(data); state.dispatchEvent(new Event('characteristicvaluechanged')); } };
  const service = { uuid: SERVICE, getCharacteristic: async (u: string) => (u === state.uuid ? state : command), getCharacteristics: async () => [state, command] };
  const device = Object.assign(new EventTarget(), { id: 'essai', name: capture.name, gatt: { connected: false, async connect() { this.connected = true; return this; }, disconnect() { this.connected = false; }, getPrimaryServices: async () => [service], getPrimaryService: async () => service } });
  Object.assign(device.gatt, { device });
  state.service = command.service = Object.assign(service, { device });
  let asked: any;
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async (o: unknown) => { asked = o; return device; } } });
  return { left, next, device, options: () => asked };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
afterEach(() => { disconnect(); vi.unstubAllGlobals(); });

test('un GAN i4 enregistré : adresse demandée, position et mouvements exacts', async () => {
  const cube = replay(), seen: string[] = [], driver = await loadDriver();
  const done = connect(driver);
  await vi.waitFor(() => expect(getLink().asking).toBe('GANi4_A26E'), 8000);
  giveMac(capture.mac);
  const feed = setInterval(() => { if (getLink().status !== 'on') cube.next(1); }, 1);
  await done;
  clearInterval(feed);
  expect([getLink().status, getLink().name]).toEqual(['on', 'GANi4_A26E']);
  onCube((m) => { if (m) seen.push(m); });
  while (cube.left.length) { cube.next(1); await tick(); }
  await tick();
  // Ce que le cube avait vraiment fait, d'après l'enregistrement.
  let want: State | null = null;
  const moves: string[] = [];
  for (const e of capture.events) {
    if (e.type === 'FACELETS') want = readFacelets(e.facelets!);
    else if (e.type === 'MOVE') { moves.push(e.move!); if (want) want = applyAlg(want, e.move!, 3); }
  }
  expect(moves.length).toBeGreaterThan(3);
  expect(seen.length).toBeGreaterThan(3);
  expect(moves.slice(-seen.length)).toEqual(seen);
  expect(equal(getLink().state!, want!)).toBe(true);
  // Pendant l'enregistrement, le cube est resté à plat, blanc en haut : le gyroscope le dit aussi.
  expect([getLink().gyro, heldNow()]).toEqual([true, '']);
  expect(getPose()!.angleTo(holdQuaternion(''))).toBeLessThan(0.5);
}, 20_000);

test('la recherche vise les cubes, ou tous les appareils si on le demande', async () => {
  const driver = await loadDriver();
  for (const all of [false, true]) {
    const cube = replay(), p = connect(driver, all);
    await vi.waitFor(() => expect(cube.options()).toBeTruthy());
    expect(!!cube.options().acceptAllDevices).toBe(all);
    if (!all) expect(cube.options().filters).toContainEqual({ namePrefix: 'GAN' });
    disconnect();
    await p;
  }
}, 30_000);

/** Bluefy (iPhone) donne les annonces en octets bruts : numéro du fabricant, puis les données, adresse à l'envers à la fin. */
function bluefy(company: number[], after = 100) {
  const cube = replay(), mac = capture.mac.split(':').map((h) => parseInt(h, 16)).reverse();
  Object.assign(cube.device, { watchAdvertisements: async () => {
    // Un cube connecté n'envoie plus d'annonces.
    setTimeout(() => { if (!cube.device.gatt.connected) cube.device.dispatchEvent(Object.assign(new Event('advertisementreceived'), { manufacturerData: new DataView(Uint8Array.from([...company, 0, 0, 0, ...mac]).buffer) })); }, after);
  } });
  return cube;
}
test.each([
  ['fabricant connu', [0x01, 0x05], 100],
  ['fabricant inconnu, mais adresse qui finit comme le nom du cube', [0x34, 0x12], 100],
  ['annonce tardive', [0x01, 0x05], 4000],
])('dans Bluefy, l’adresse est trouvée seule : %s', async (_, company, after) => {
  const cube = bluefy(company, after), driver = await loadDriver();
  let asked = false;
  const feed = setInterval(() => { if (getLink().asking !== null) { asked = true; disconnect(); } else if (getLink().status !== 'on') cube.device.gatt.connected && cube.next(1); }, 1);
  await connect(driver);
  clearInterval(feed);
  expect([asked, getLink().status]).toEqual([false, 'on']);
}, 20_000);
