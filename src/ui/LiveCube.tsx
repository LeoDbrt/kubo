import { useEffect, useRef } from 'preact/hooks';
import { solved } from '../cube/cube.ts';
import { parseMove } from '../cube/moves.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { wcaColors } from '../render/colors.ts';
import { getLink, onCube } from '../smart/link.ts';
import { onPose } from '../smart/pose.ts';
import { useStore } from '../store/store.ts';
import { CubeView } from './CubeView.tsx';

const TURN = 130;

/** Le vrai cube, à l'écran, qui tourne en même temps : ses faces, et tout le cube s'il a un gyroscope. */
export function LiveCube({ full }: { full?: boolean }) {
  const palette = useStore((d) => d.settings.palette), cube = useRef<Cube3D | null>(null), frame = useRef(0);
  const shown = useRef(getLink().state ?? solved(3));
  useEffect(() => {
    const stop = onCube((move, state) => {
      cancelAnimationFrame(frame.current);
      const before = shown.current, c = cube.current;
      shown.current = state;
      if (!c) return;
      if (!move) return c.setState(shown.current);
      // Le mouvement précédent est fini d'un coup s'il tournait encore.
      c.setState(before);
      const m = parseMove(move, 3), t0 = performance.now();
      const tick = (at: number) => {
        const t = Math.min(1, Math.max(0, (at - t0) / TURN));
        if (t >= 1) return c.setState(shown.current);
        c.preview(m, t);
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    });
    return () => { stop(); cancelAnimationFrame(frame.current); };
  }, []);
  useEffect(() => onPose((q) => cube.current?.aim(q)), []);
  return <CubeView n={3} colors={wcaColors(palette)} state={shown.current} onReady={(c) => { cube.current = c; c?.setState(shown.current); }} full={full} label="Ton cube connecté, en direct" />;
}
