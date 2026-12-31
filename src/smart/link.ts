import { useEffect, useState } from 'preact/hooks';
import { applyAlg, equal, solved, type State } from '../cube/cube.ts';
import { readFacelets } from './follow.ts';
import { forgetPose, sense } from './pose.ts';

/** Ce qu'un cube envoie. `serial` : numéro du dernier mouvement compris dans la position. */
export type LinkEvent =
  | { type: 'move'; move: string; serial?: number }
  | { type: 'facelets'; facelets: string; serial?: number }
  | { type: 'battery'; level: number }
  /** orientation : droite, haut, vers soi, puis la partie réelle */
  | { type: 'gyro'; q: [number, number, number, number] }
  | { type: 'lost' };
export type DriverLink = {
  name: string; canReset: boolean;
  listen(f: (e: LinkEvent) => void): void;
  /** demande au cube sa position */
  refresh(): Promise<void>;
  /** dit au cube qu'il est résolu */
  reset(): Promise<void>;
  close(): Promise<void>;
};
/** Ouvre la liste Bluetooth et se connecte. À appeler directement dans un appui, sinon le navigateur refuse. */
export type Driver = (o: { askMac: (name: string) => Promise<string | null>; /** montrer tous les appareils, pas seulement les cubes reconnus */ all?: boolean }) => Promise<DriverLink>;

export type Link = {
  status: 'off' | 'connecting' | 'on';
  name: string; battery: number | null; error: string | null;
  /** position du cube, blanc en haut et vert devant */
  state: State | null;
  /** le cube dit comment il est tourné */
  gyro: boolean;
  /** nom du cube dont il faut l'adresse Bluetooth */
  asking: string | null;
};
const OFF: Link = { status: 'off', name: '', battery: null, error: null, state: null, gyro: false, asking: null };
/** Au-delà, un cube qui ne dit pas sa position est supposé résolu. */
const SILENT = 5000;

let link = OFF, session = 0, device: DriverLink | null = null, serial: number | undefined, deaf = false;
let answerMac: ((mac: string | null) => void) | null = null;
const watchers = new Set<() => void>(), followers = new Set<(move: string | null, state: State) => void>();

const set = (patch: Partial<Link>) => { link = { ...link, ...patch }; watchers.forEach((f) => f()); };
export const getLink = () => link;
export function useLink(): Link {
  const [value, setValue] = useState(link);
  useEffect(() => {
    const check = () => setValue(link);
    check();
    watchers.add(check);
    return () => void watchers.delete(check);
  }, []);
  return value;
}
/** Prévient à chaque mouvement du cube ; `null` quand sa position a changé autrement. */
export function onCube(f: (move: string | null, state: State) => void): () => void {
  followers.add(f);
  return () => void followers.delete(f);
}
function moved(state: State, move: string | null) {
  set({ state });
  [...followers].forEach((f) => f(move, state));
}

export const canBluetooth = () => typeof navigator !== 'undefined' && 'bluetooth' in navigator;

export function cleanMac(text: string): string | null {
  const hex = text.replace(/[\s:.-]/g, '').toUpperCase();
  return /^[0-9A-F]{12}$/.test(hex) ? hex.match(/../g)!.join(':') : null;
}
/** Répond à la demande d'adresse. Faux si l'adresse est mal écrite. */
export function giveMac(text: string): boolean {
  const mac = cleanMac(text);
  if (!mac || !answerMac) return false;
  answerMac(mac);
  answerMac = null;
  set({ asking: null });
  return true;
}

const explain = (e: unknown): string | null => {
  const { name = '', message = '' } = (e ?? {}) as Error;
  if (name === 'AbortError') return null;
  if (name === 'NotFoundError') return 'Aucun cube choisi. Tourne une face pour le réveiller, puis réessaie.';
  if (/MAC|cube data/i.test(message)) return 'Le cube répond, mais Kubo ne le comprend pas : son adresse Bluetooth est sans doute fausse.';
  if (/doesn't match/i.test(message)) return 'Kubo ne connaît pas cet appareil. Ce n’est peut-être pas un cube, ou son modèle n’est pas pris en charge.';
  return 'La connexion a échoué. Ferme les autres apps qui utilisent le cube, tourne une face, puis réessaie.';
};

export async function connect(driver: Driver, all = false): Promise<void> {
  disconnect();
  const mine = ++session;
  set({ ...OFF, status: 'connecting' });
  let d: DriverLink;
  try {
    d = await driver({ all, askMac: (name) => (mine !== session ? Promise.resolve(null) : new Promise((ok) => { answerMac = ok; set({ asking: name }); })) });
  } catch (e) {
    if (mine === session) set({ ...OFF, error: explain(e) });
    return;
  }
  if (mine !== session) return void d.close().catch(() => {});
  device = d; serial = undefined; deaf = false;
  await new Promise<void>((ready) => {
    const start = (state: State) => { clearTimeout(timer); set({ status: 'on', name: d.name, state, asking: null }); ready(); };
    const stop = (error: string) => { clearTimeout(timer); disconnect(); set({ error }); ready(); };
    const timer = setTimeout(() => (mine === session ? start(solved(3)) : ready()), SILENT);
    d.listen((e) => {
      if (mine !== session) return ready();
      if (e.type === 'battery') return set({ battery: e.level });
      if (e.type === 'gyro') { sense(e.q, performance.now()); if (!link.gyro) set({ gyro: true }); return; }
      if (e.type === 'lost') return stop('La connexion avec le cube est perdue.');
      if (e.type === 'move') {
        if (!link.state) return;
        serial = e.serial;
        return moved(applyAlg(link.state, e.move, 3), e.move);
      }
      if (e.facelets.length === 24) return stop('Kubo suit seulement les cubes connectés 3×3.');
      const state = readFacelets(e.facelets);
      if (!state) return;
      if (!link.state) return start(state);
      // Une position envoyée avant le dernier mouvement ne vaut plus rien. Les numéros se comparent sur 8 bits : les mouvements rattrapés n'ont que ceux-là.
      if (deaf || (e.serial !== undefined && serial !== undefined && ((e.serial ^ serial) & 255)) || equal(state, link.state)) return;
      moved(state, null);
    });
    d.refresh().catch(() => {});
  });
}

export function disconnect() {
  session++;
  answerMac?.(null);
  answerMac = null;
  device?.close().catch(() => {});
  device = null;
  forgetPose();
  if (link !== OFF) set(OFF);
}

/** Recale le cube quand sa position ne correspond plus à la vraie. */
export async function cubeIsSolved(): Promise<void> {
  if (!device || !link.state) return;
  if (device.canReset) await device.reset().catch(() => { deaf = true; });
  else deaf = true;
  if (link.state) moved(solved(3), null);
}
