import { Quaternion, Vector3 } from 'three';
import { heldMove, HOLDS } from './follow.ts';

/**
 * Comment le vrai cube est tenu, d'après son gyroscope. Repère de l'écran : droite, haut, vers soi.
 * Le capteur connaît le haut, mais pas la direction où l'on regarde : elle est prise à la connexion, puis rattrapée doucement.
 */
const AXIS = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) }, NONE = new Quaternion();
/** Il faut pencher le cube au-delà pour changer de tenue : un tremblement ne compte pas. */
const FIRM = Math.PI / 3;
/** Durée du rattrapage, en ms. */
const SLOW = 15_000;

const holdQ = new Map(HOLDS.map((hold) => {
  const q = new Quaternion();
  for (const t of hold.split(' ')) if (t) q.premultiply(new Quaternion().setFromAxisAngle(AXIS[t[0] as 'x'], (-Math.PI / 2) * (t.endsWith('2') ? 2 : t.endsWith("'") ? -1 : 1)));
  return [hold, q];
}));
export const holdQuaternion = (hold: string): Quaternion => holdQ.get(hold)!.clone();

/** La part de cette rotation qui tourne autour de la verticale. */
const heading = (q: Quaternion) => (Math.hypot(q.y, q.w) < 0.2 ? new Quaternion() : new Quaternion(0, q.y, 0, q.w).normalize());

let raw: Quaternion | null = null, basis = new Quaternion(), hold = '', last = 0;
const watchers = new Set<(q: Quaternion) => void>();

const pose = () => basis.clone().multiply(raw!);
const nearest = (q: Quaternion) => HOLDS.reduce((a, b) => (q.angleTo(holdQ.get(b)!) < q.angleTo(holdQ.get(a)!) ? b : a));
const tell = () => { const q = pose(); watchers.forEach((f) => f(q)); };

export function sense(q: readonly [number, number, number, number], at: number) {
  const first = !raw, wait = Math.min(1000, Math.max(0, at - last));
  raw = new Quaternion(...q).normalize();
  last = at;
  if (first) { basis = heading(raw).invert(); hold = nearest(pose()); return tell(); }
  let now = pose();
  if (now.angleTo(holdQ.get(hold)!) > FIRM) hold = nearest(now);
  // On regarde presque toujours son cube bien en face : l'écart qui reste vient du capteur, ou de soi qui a tourné.
  const drift = heading(now.multiply(holdQuaternion(hold).invert()));
  basis.premultiply(drift.invert().slerp(NONE, 1 - wait / SLOW)).normalize();
  tell();
}

/** Ce mouvement était juste dans cette tenue : si le gyroscope ne se trompe que de devant, on le recale. Le haut, lui, est sûr. */
export function trust(move: string, right: string) {
  if (!raw || heldMove(move, hold) === heldMove(move, right)) return;
  const turn = holdQuaternion(right).multiply(holdQuaternion(hold).invert());
  if (Math.hypot(turn.x, turn.z) > 0.01) return;
  basis.premultiply(turn).normalize();
  hold = right;
  tell();
}

/** Le cube est tenu blanc en haut, vert devant, en ce moment. */
export function recentre() {
  if (!raw) return;
  basis = heading(raw).invert();
  if (pose().angleTo(NONE) > FIRM) basis = raw.clone().invert();
  hold = '';
  tell();
}
export function forgetPose() { raw = null; basis = new Quaternion(); hold = ''; last = 0; }

export const getPose = (): Quaternion | null => (raw ? pose() : null);
/** La tenue du moment, ou null sans gyroscope. */
export const heldNow = (): string | null => (raw ? hold : null);
export function onPose(f: (q: Quaternion) => void): () => void {
  watchers.add(f);
  if (raw) f(pose());
  return () => void watchers.delete(f);
}
