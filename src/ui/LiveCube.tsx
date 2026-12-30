import { useEffect, useRef } from 'preact/hooks';
import { solved } from '../cube/cube.ts';
import { parseMove } from '../cube/moves.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { caseColors, wcaColors } from '../render/colors.ts';
import { heldMove, heldState } from '../smart/follow.ts';
import { getLink, onCube } from '../smart/link.ts';
import { useStore } from '../store/store.ts';
import { CubeView } from './CubeView.tsx';

const TURN = 130;

/** Le vrai cube, à l'écran, qui tourne en même temps. `cases` : tenu jaune en haut, bleu devant. */
export function LiveCube({ cases = false }: { cases?: boolean }) {
  const palette = useStore((d) => d.settings.palette), cube = useRef<Cube3D | null>(null), frame = useRef(0);
  const now = () => { const s = getLink().state; return s ? heldState(s, cases) : solved(3); };
  const shown = useRef(now());
  useEffect(() => {
    const stop = onCube((move, state) => {
      cancelAnimationFrame(frame.current);
      const before = shown.current, c = cube.current;
      shown.current = heldState(state, cases);
      if (!c) return;
      if (!move) return c.setState(shown.current);
      // Le mouvement précédent est fini d'un coup s'il tournait encore.
      c.setState(before);
      const m = parseMove(heldMove(move, cases), 3), t0 = performance.now();
      const tick = (at: number) => {
        const t = Math.min(1, Math.max(0, (at - t0) / TURN));
        if (t >= 1) return c.setState(shown.current);
        c.preview(m, t);
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    });
    return () => { stop(); cancelAnimationFrame(frame.current); };
  }, [cases]);
  return <CubeView n={3} colors={cases ? caseColors(palette) : wcaColors(palette)} state={shown.current} onReady={(c) => { cube.current = c; c?.setState(shown.current); }} label="Ton cube connecté, en direct" />;
}
