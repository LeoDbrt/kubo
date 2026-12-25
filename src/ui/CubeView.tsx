import { useEffect, useRef } from 'preact/hooks';
import type { State } from '../cube/cube.ts';
import { Cube3D } from '../render/cube3d.ts';

type Props = { n: number; colors: string[]; state: State; onReady: (cube: Cube3D | null) => void; label: string };

/** Cube 3D orientable au doigt. Double appui : vue de départ. */
export function CubeView({ n, colors, state, onReady, label }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const cube = useRef<Cube3D | null>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const failed = useRef(false);

  useEffect(() => {
    try {
      cube.current = new Cube3D(host.current!, n, colors);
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
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        cube.current?.orbit(e.clientX - d.x, e.clientY - d.y);
        d.x = e.clientX; d.y = e.clientY;
      }}
      onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
      onDblClick={() => cube.current?.resetView()}
    />
  );
}
