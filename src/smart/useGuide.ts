import { useEffect, useRef, useState } from 'preact/hooks';
import { applyAlg, equal, isSolved, solved, type State } from '../cube/cube.ts';
import { tokenize } from '../cube/moves.ts';
import { prepareSolver, solve3x3 } from '../cube/solver.ts';
import type { Remote } from '../ui/TimerPad.tsx';
import { follow, heldMove, heldState, relabel, track, type Track } from './follow.ts';
import { getLink, onCube, useLink } from './link.ts';

type Goal = { cases: boolean; done: (state: State) => boolean };
/** Au-delà de trois mouvements de trop, un nouveau chemin est plus court que le retour. */
const LOST = 3;
/** Le chemin se calcule quand le cube ne bouge plus. */
const CALM = 600;

/** Suit le mélange sur le cube connecté, puis lance et arrête le chrono. `goal` absent : ce cube n'est pas suivi. */
export function useGuide(scramble: string | undefined, goal: Goal | undefined, remote: { current: Remote | null }) {
  const on = useLink().status === 'on' && !!goal;
  const [shown, show] = useState<{ track: Track | null; detour: boolean }>({ track: null, detour: false });
  // Les mouvements arrivent plus vite que l'affichage : la vérité est ici.
  const now = useRef<{ track: Track | null; detour: boolean }>({ track: null, detour: false });
  const put = (t: Track | null, detour = now.current.detour) => { now.current = { track: t, detour }; show(now.current); };

  useEffect(() => { if (on) prepareSolver(); }, [on]);
  useEffect(() => {
    if (!on || !goal || !scramble) return put(null, false);
    let over = false, wait = 0;
    const target = applyAlg(solved(3), scramble, 3), here = () => heldState(getLink().state!, goal.cases);
    const plan = async () => {
      const from = here();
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
      const held = heldState(state, goal.cases), pad = remote.current, t = now.current.track;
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
      const next = follow(t, heldMove(move, goal.cases), held);
      if (tokenize(next.wrong).length > LOST) { put(null); return later(); }
      put(next);
    });
    return () => { over = true; clearTimeout(wait); stop(); };
  }, [on, scramble, goal]);
  return { on, track: shown.track, detour: shown.detour, ready: !!shown.track && complete(shown.track) };
}

const complete = (t: Track) => t.at === t.steps.length && !t.wrong;
