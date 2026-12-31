import type { ComponentChildren } from 'preact';
import championne from '../decor/pieuvre-championne.webp';
import cherche from '../decor/pieuvre-cherche.webp';
import chrono from '../decor/pieuvre-chrono.webp';
import cubes from '../decor/pieuvre-cubes.webp';
import joie from '../decor/pieuvre-joie.webp';
import prof from '../decor/pieuvre-prof.webp';
import triste from '../decor/pieuvre-triste.webp';

const POSES = { championne, cherche, chrono, cubes, joie, prof, triste };
export type Pose = keyof typeof POSES;

/** La pieuvre, avec ou sans bulle. */
export const Kubo = ({ pose, children, class: cls = '' }: { pose: Pose; children?: ComponentChildren; class?: string }) => (
  <div class={`kubo ${cls}`}>{children && <div class="bubble">{children}</div>}<img src={POSES[pose]} alt="" /></div>
);
