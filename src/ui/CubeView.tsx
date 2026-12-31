import { useEffect, useRef } from 'preact/hooks';
import type { State } from '../cube/cube.ts';
import { Cube3D } from '../render/cube3d.ts';
import { swipeMove } from '../render/swipe.ts';

type Props = { n: number; colors: string[]; state: State; onReady: (cube: Cube3D | null) => void; label: string; /** 3×3 : appelé quand le doigt fait tourner une couche */ onTurn?: (move: string) => void; /** faces pleines et brillantes */ full?: boolean };

/** Longueur d'un glissement franc, en pixels. */
const SWIPE = 18;

/** Cube 3D orientable au doigt. Double appui : vue de départ. */
export function CubeView({ n, colors, state, onReady, label, onTurn, full }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cube = useRef<Cube3D | null>(null);
  const drag = useRef<{ x: number; y: number; id: number; /** case de départ du geste */ from: number | null } | null>(null);
  const failed = useRef(false);

  useEffect(() => {
    try {
      cube.current = new Cube3D(host.current!, n, colors, full);
      cube.current.setState(state);
    } catch {
      failed.current = true;
      host.current!.textContent = 'La 3D n’est pas disponible sur ce navigateur.';
    }
    onReady(cube.current);
    return () => { cube.current?.dispose(); cube.current = null; onReady(null); };
  }, [n, colors.join()]);

  return (
    <div
      ref={host} class="cube-view" role="img" aria-label={label}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, from: onTurn ? cube.current?.hit(e.clientX, e.clientY) ?? null : null };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (d.from !== null) {
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (d.from < 0 || Math.hypot(dx, dy) < SWIPE || !cube.current) return;
          const move = swipeMove(d.from, dx, dy, cube.current.yaw, cube.current.pitch);
          d.from = -1; // un seul mouvement par geste
          if (move) onTurn?.(move);
          return;
        }
        cube.current?.orbit(e.clientX - d.x, e.clientY - d.y);
        d.x = e.clientX; d.y = e.clientY;
      }}
      onPointerUp={(e) => { if (drag.current?.id === e.pointerId) drag.current = null; }} onPointerCancel={(e) => { if (drag.current?.id === e.pointerId) drag.current = null; }}
      onDblClick={(e) => { if (!onTurn || cube.current?.hit(e.clientX, e.clientY) == null) cube.current?.resetView(); }}
    />
  );
}
