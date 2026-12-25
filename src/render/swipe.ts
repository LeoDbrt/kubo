import { Box3, Euler, Matrix4, Vector3, type Ray } from 'three';
import { stickerIndex, stickerPos } from '../cube/cube.ts';
import { parseMove } from '../cube/moves.ts';

const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
/** Lettre de chaque couche du 3×3, par axe, depuis R, U ou F. */
const LAYERS = [['R', 'M', 'L'], ['U', 'E', 'D'], ['F', 'S', 'B']];

/** Case touchée par un rayon (repère du cube), ou null s'il passe à côté. */
export function stickerAt(ray: Ray, n: number): number | null {
  const half = n / 2, hit = ray.intersectBox(new Box3(new Vector3(-half, -half, -half), new Vector3(half, half, half)), new Vector3())?.toArray();
  if (!hit) return null;
  const face = [0, 1, 2].reduce((a, k) => (Math.abs(hit[k]) > Math.abs(hit[a]) ? k : a), 0);
  const p = hit.map((v) => Math.max(0, Math.min(n - 1, Math.floor(v + half)))) as [number, number, number];
  const normal = [0, 1, 2].map((k) => (k === face ? Math.sign(hit[k]) : 0)) as [number, number, number];
  return stickerIndex(p, normal, n);
}

/** Mouvement du 3×3 demandé par un glissement parti d'une case. `dy` va vers le bas de l'écran. */
export function swipeMove(sticker: number, dx: number, dy: number, yaw: number, pitch: number): string | null {
  const { p, normal } = stickerPos(sticker, 3), out = new Vector3(...normal);
  const view = new Matrix4().makeRotationFromEuler(new Euler(pitch, yaw, 0, 'XYZ'));
  let best = 0, move: string | null = null;
  for (const a of [0, 1, 2]) {
    if (normal[a]) continue;
    // Quart de tour horaire autour de l'axe a : la face glisse selon normale × a.
    const dir = new Vector3().crossVectors(out, AXES[a]).applyMatrix4(view);
    const dot = (dir.x * dx - dir.y * dy) / Math.hypot(dir.x, dir.y);
    if (Math.abs(dot) <= Math.abs(best)) continue;
    best = dot;
    const base = LAYERS[a][2 - p[a]];
    move = base + ((dot > 0) === (parseMove(base, 3).turns === 1) ? '' : "'");
  }
  return move;
}
