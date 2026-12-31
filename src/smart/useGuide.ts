import { useEffect, useRef, useState } from 'preact/hooks';
import { applyAlg, equal, isSolved, solved, type State } from '../cube/cube.ts';
import { tokenize } from '../cube/moves.ts';
import { prepareSolver, solve3x3 } from '../cube/solver.ts';
import type { Remote } from '../ui/TimerPad.tsx';
import { follow, heldMove, heldState, HOLDS, regrip, relabel, track, type Track } from './follow.ts';
import { getLink, onCube, useLink } from './link.ts';
import { heldNow, trust } from './pose.ts';

type Goal = { cases: boolean; done: (state: State) => boolean };
/** Au-delà de trois mouvements de trop, un nouveau chemin est plus court que le retour. */
const LOST = 3;
/** Le chemin se calcule quand le cube ne bouge plus. */
const CALM = 600;

/** Suit le mélange sur le cube connecté, puis lance et arrête le chrono. `goal` absent : ce cube n'est pas suivi. */
export function useGuide(scramble: string | undefined, goal: Goal | undefined, remote: { current: Remote | null }) {
  const on = useLink().status === 'on' && !!goal;
  const usual = goal?.cases ? 'x2' : '';
  const [shown, show] = useState<{ track: Track | null; detour: boolean; hold: string }>({ track: null, detour: false, hold: usual });
  // Les mouvements arrivent plus vite que l'affichage : la vérité est ici.
  const now = useRef(shown);
  const put = (t: Track | null, detour = now.current.detour, hold = now.current.hold) => { now.current = { track: t, detour, hold }; show(now.current); };
  useEffect(() => { now.current.hold = usual; }, [usual, on]);

  useEffect(() => { if (on) prepareSolver(); }, [on]);
  useEffect(() => {
    if (!on || !goal || !scramble) return put(null, false);
    let over = false, wait = 0, start: State | null = null;
    const target = applyAlg(solved(3), scramble, 3), here = () => heldState(getLink().state!, now.current.hold);
    const plan = async () => {
      const from = here();
      start = getLink().state!;
      if (isSolved(from, 3)) return put(track(from, tokenize(scramble)), false);
      const path = await solve3x3(relabel(from, target)).catch(() => null);
      if (over || !getLink().state) return;
      // Le cube a bougé pendant le calcul, ou le solveur a échoué : on recommence au calme.
      if (path === null || !equal(from, here())) return later();
      put(track(from, tokenize(path)), true);
    };
    const later = () => { clearTimeout(wait); wait = window.setTimeout(() => void plan(), CALM); };
    put(null, false);
    void plan();
    const stop = onCube((move, state) => {
      const hold = now.current.hold, held = heldState(state, hold), pad = remote.current, t = now.current.track;
      // Un mélange suivi ne sert qu'à un départ : un mouvement de trop après la fin ne relance rien.
      const spend = () => { now.current = { ...now.current, track: null }; };
      if (pad?.running()) {
        spend();
        if (goal.done(held)) pad.finish(Date.now());
        return;
      }
      if (!move) { put(null); clearTimeout(wait); return void plan(); }
      if (!t) return later();
      if (complete(t)) { spend(); return pad?.begin(Date.now()); }
      const next = follow(t, heldMove(move, hold), held);
      if (next.wrong && !now.current.detour && start) {
        const other = otherHold(start, t.steps, state, usual);
        if (other) { trust(move, other.hold); return put(other.track, false, other.hold); }
      }
      if (tokenize(next.wrong).length > LOST) { put(null, now.current.detour, heldNow() ?? hold); return later(); }
      if (!next.wrong && next.at > t.at) trust(move, hold);
      put(next);
    });
    return () => { over = true; clearTimeout(wait); stop(); };
  }, [on, scramble, goal]);
  return { on, track: shown.track, detour: shown.detour, hold: shown.hold,
    /** le cube n'est plus tenu comme au début du mélange */
    turned: !!shown.track?.wrong && heldNow() !== null && heldNow() !== shown.hold, ready: !!shown.track && complete(shown.track) };
}

/** Un mélange faux dans une tenue est peut-être juste dans une autre : celle du gyroscope, l'habituelle, ou la seule possible. */
function otherHold(start: State, steps: string[], state: State, usual: string) {
  for (const hold of [heldNow(), usual]) {
    const t = hold === null ? null : regrip(start, steps, state, hold);
    if (t) return { hold: hold!, track: t };
  }
  // Un premier mouvement va avec quatre tenues : on attend d'être sûr.
  const fits = HOLDS.map((hold) => ({ hold, track: regrip(start, steps, state, hold)! })).filter((x) => x.track?.at >= 2);
  return fits.length === 1 ? fits[0] : null;
}

const complete = (t: Track) => t.at === t.steps.length && !t.wrong;
