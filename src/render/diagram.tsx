import { applyAlg, U, F, type State } from '../cube/cube.ts';
import { caseState, edgeSlots, geometry, homeFace, SLOT_ROTATION, type GoalId } from '../cube/goals.ts';
import { invertAlg, type Move } from '../cube/moves.ts';
import type { AlgSet, Alg } from '../data/types.ts';

/** -1 = pièce sans importance pour ce cas (grise) */
type Paint = (i: number) => number;

function visible(goal: GoalId, s: State, n: number): Paint {
  const { piece, kind } = geometry(n);
  const colors = (i: number) => piece[i].map((j) => s[j]);
  const yellow: Paint = (i) => (s[i] === U ? U : -1);
  switch (goal) {
    case 'oll':
    case 'face2': return yellow;
    case 'coll': return (i) => (kind[i] === 'corner' || s[i] === U ? s[i] : -1);
    case 'f2l': return (i) => (kind[i] === 'center' ? (homeFace(i, n) === U ? -1 : s[i]) : colors(i).includes(U) ? -1 : s[i]);
    case 'vls': return (i) => (s[i] === U || (kind[i] !== 'center' && !colors(i).includes(U)) ? s[i] : -1);
    case 'l2c': return (i) => (kind[i] === 'center' ? s[i] : -1);
    case 'l2e': {
      const mine = new Set(edgeSlots(n).slice(0, 2).flat(2));
      return (i) => (mine.has(i) ? s[i] : -1);
    }
    default: return (i) => s[i];
  }
}

const GREY = 'var(--sticker-off)';

type Rect = { x: number; y: number; w: number; h: number; i: number };

/** Vue de dessus avec les côtés rabattus. `rows` = nombre de couches montrées sur les côtés. */
function topRects(n: number, rows: number): Rect[] {
  const nn = n * n, cell = 60 / n, t = 7, gap = 1.5, o = rows * (t + gap), out: Rect[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push({ x: o + c * cell, y: o + r * cell, w: cell, h: cell, i: r * n + c });
  for (let k = 0; k < rows; k++) {
    const near = o - (k + 1) * (t + gap) + 0, far = o + 60 + gap + k * (t + gap);
    for (let j = 0; j < n; j++) {
      out.push({ x: o + j * cell, y: far, w: cell, h: t, i: 2 * nn + k * n + j });
      out.push({ x: far, y: o + j * cell, w: t, h: cell, i: nn + k * n + (n - 1 - j) });
      out.push({ x: o + j * cell, y: near, w: cell, h: t, i: 5 * nn + k * n + (n - 1 - j) });
      out.push({ x: near, y: o + j * cell, w: t, h: cell, i: 4 * nn + k * n + j });
    }
  }
  return out;
}

const Cells = ({ rects, paint, colors, pad }: { rects: Rect[]; paint: Paint; colors: string[]; pad: number }) => (
  <>
    {rects.map(({ x, y, w, h, i }) => {
      const v = paint(i);
      return <rect key={i} x={x + pad} y={y + pad} width={w - 2 * pad} height={h - 2 * pad} rx={Math.min(w, h) * 0.16} fill={v < 0 ? GREY : colors[v]} />;
    })}
  </>
);

/** Flèches de permutation : où va chaque pièce du haut. */
function arrows(s: State): [number, number][] {
  const { piece } = geometry(3);
  const spots = [0, 1, 2, 3, 5, 6, 7, 8];
  const ring = [2, 4, 5, 1];
  let best: [number, number][] | null = null;
  for (let k = 0; k < 4; k++) {
    const shift = (v: number) => (v === U ? U : ring[(ring.indexOf(v) + k) % 4]);
    const list = spots.flatMap((i): [number, number][] => {
      const want = piece[i].map((j) => shift(s[j])).sort().join();
      const to = spots.find((t) => piece[t].map((j) => homeFace(j, 3)).sort().join() === want)!;
      return to === i ? [] : [[i, to]];
    });
    if (!best || list.length < best.length) best = list;
  }
  return best!;
}

function Arrows({ s }: { s: State }) {
  const list = arrows(s), o = 8.5, at = (i: number) => [o + (i % 3) * 20 + 10, o + Math.floor(i / 3) * 20 + 10];
  return (
    <g class="arrows">
      {list.map(([a, b]) => {
        const both = list.some(([x, y]) => x === b && y === a);
        if (both && a > b) return null;
        const [x1, y1] = at(a), [x2, y2] = at(b), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
        const head = (x: number, y: number, dir: number) => {
          const [hx, hy] = [ux * dir, uy * dir];
          return `M${x} ${y}L${x - hx * 5.5 - hy * 3.2} ${y - hy * 5.5 + hx * 3.2}L${x - hx * 5.5 + hy * 3.2} ${y - hy * 5.5 - hx * 3.2}Z`;
        };
        const [sx, sy, ex, ey] = [x1 + ux * 4, y1 + uy * 4, x2 - ux * 4, y2 - uy * 4];
        return (
          <g key={`${a}-${b}`}>
            <path d={`M${sx + (both ? ux * 4 : 0)} ${sy + (both ? uy * 4 : 0)}L${ex - ux * 4} ${ey - uy * 4}`} class="line" />
            <path d={head(ex, ey, 1) + (both ? head(sx, sy, -1) : '')} class="head" />
          </g>
        );
      })}
    </g>
  );
}

const COS = Math.cos(Math.PI / 6);
const iso = (x: number, y: number, z: number, n: number): [number, number] => {
  const k = 48 / n;
  return [50 + (x - z) * COS * k, 50 + ((x + z) * 0.5 - y) * k];
};
/** Coins à l'écran d'un autocollant des faces U, R ou F. */
function isoQuad(i: number, n: number): [number, number][] {
  const nn = n * n, f = Math.floor(i / nn), r = Math.floor((i % nn) / n), c = i % n, e = 0.05;
  const q = [[c + e, r + e], [c + 1 - e, r + e], [c + 1 - e, r + 1 - e], [c + e, r + 1 - e]];
  return q.map(([a, b]) => (f === 0 ? iso(a, n, b, n) : f === 1 ? iso(n, n - b, n - a, n) : iso(a, n - b, n, n)));
}
const path = (q: [number, number][]) => `M${q.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}Z`;

function Iso({ n, paint, colors, faint }: { n: number; paint: Paint; colors: string[]; faint?: (i: number) => boolean }) {
  const hull = [iso(0, n, 0, n), iso(n, n, 0, n), iso(n, 0, 0, n), iso(n, 0, n, n), iso(0, 0, n, n), iso(0, n, n, n)];
  return (
    <>
      <path d={path(hull)} fill="var(--plastic)" stroke="var(--plastic)" stroke-width="3" stroke-linejoin="round" />
      {Array.from({ length: 3 * n * n }, (_, i) => {
        const v = paint(i);
        return <path key={i} d={path(isoQuad(i, n))} fill={v < 0 ? GREY : colors[v]} opacity={faint?.(i) ? 0.35 : 1} />;
      })}
    </>
  );
}

/** Schéma d'un cas, dessiné à partir du moteur : il correspond toujours à l'algo affiché. */
export function CaseDiagram({ set, alg, colors, size }: { set: AlgSet; alg: Alg; colors: string[]; size?: number }) {
  const { n, goal } = set;
  let s = caseState(alg.alg, n);
  const props = { class: 'diagram', width: size, height: size, 'aria-hidden': true } as const;
  if (goal === 'f2l') {
    const paint = visible(goal, s, n);
    const mark = s.map((v, i) => (paint(i) < 0 ? 6 : v)) as State;
    // On regarde le cube depuis la position à remplir.
    s = alg.slot ? applyAlg(mark, invertAlg(SLOT_ROTATION[alg.slot]), n) : mark;
    return <svg viewBox="0 0 100 100" {...props}><Iso n={n} paint={(i) => (s[i] === 6 ? -1 : s[i])} colors={colors} /></svg>;
  }
  const paint = visible(goal, s, n), pad = n > 4 ? 0.55 : 0.9;
  if (goal === 'l2c') {
    // Les deux centres seulement : U au-dessus, F en dessous.
    const cell = 100 / 7.4, rects: Rect[] = [];
    for (const f of [U, F]) for (let r = 1; r < 4; r++) for (let c = 1; c < 4; c++)
      rects.push({ x: 50 + (c - 2.5) * cell, y: (r - 1 + (f === F ? 3.6 : 0) + 0.4) * cell, w: cell, h: cell, i: f * 25 + r * 5 + c });
    return (
      <svg viewBox="0 0 100 100" {...props}>
        {[0, 3.6].map((d) => <rect key={d} x={50 - 1.6 * cell} y={(d + 0.3) * cell} width={3.2 * cell} height={3.2 * cell} rx="4" fill="var(--plastic)" />)}
        <Cells rects={rects} paint={paint} colors={colors} pad={0.8} />
      </svg>
    );
  }
  const rows = goal === 'pbl' ? 2 : 1, side = 60 + rows * 17;
  const o = rows * 8.5;
  return (
    <svg viewBox={`0 0 ${side} ${side}`} {...props}>
      <rect x={o - 0.8} y={o - 0.8} width="61.6" height="61.6" rx="4" fill="var(--plastic)" />
      <Cells rects={topRects(n, rows)} paint={paint} colors={colors} pad={pad} />
      {(set.id === 'pll' || set.id === 'pll2look') && <Arrows s={s} />}
    </svg>
  );
}

/** Patron à plat des six faces. */
export function Net({ state, n, colors, onTap, active, marks = [] }: { state: ArrayLike<number>; n: number; colors: string[]; onTap?: (i: number) => void; active?: number; /** cases entourées, à vérifier */ marks?: number[] }) {
  const at = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [3, 1]], cell = 30 / n, pad = Math.max(0.35, 0.9 - n * 0.08);
  return (
    <svg viewBox="0 0 126 94" class="net" role={onTap ? 'group' : 'img'} aria-label="Patron du cube">
      {at.map(([fx, fy], f) => {
        const x = fx * 32, y = fy * 32;
        return (
          <g key={f} transform={`translate(${x} ${y})`}>
            <rect width="30" height="30" rx="2.5" fill="var(--plastic)" class={active === f ? 'active' : ''} />
            {Array.from({ length: n * n }, (_, k) => {
              const i = f * n * n + k, v = state[i];
              return (
                <rect key={k} x={(k % n) * cell + pad} y={Math.floor(k / n) * cell + pad} width={cell - 2 * pad} height={cell - 2 * pad}
                  rx={cell * 0.14} fill={v > 5 ? GREY : colors[v]} onClick={onTap && (() => onTap(i))} />
              );
            })}
            {marks.filter((i) => Math.floor(i / (n * n)) === f).map((i) => {
              const k = i % (n * n), box = { x: (k % n) * cell + pad / 2, y: Math.floor(k / n) * cell + pad / 2, width: cell - pad, height: cell - pad, rx: cell * 0.16 };
              return <g key={`m${k}`} class="mark"><rect class="out" {...box} /><rect class="in" {...box} /></g>;
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** Couleurs de la flèche d'un mouvement : le corps, et le liseré qui l'entoure. */
export const ARROW = { body: '#111111', edge: '#ffffff' };

/** Icône d'un mouvement : la couche qui bouge est colorée, une flèche donne le sens. */
export function MoveIcon({ move, n, colors }: { move: Move; n: number; colors: string[] }) {
  const lit = (i: number) => {
    const nn = n * n, f = Math.floor(i / nn), r = Math.floor((i % nn) / n), c = i % n;
    const depth = [
      [n - 1 - c, 0, n - 1 - r], // U : profondeur sur R, U, F
      [0, r, c],
      [n - 1 - c, r, 0],
    ][f][move.axis];
    return depth >= move.from && depth <= move.to;
  };
  // La flèche longe la couche sur la face visible la plus parlante.
  const d = (move.from + move.to + 1) / 2, back = move.turns === 3, m = 0.55;
  const line: [number, number][] = move.axis === 0
    ? [iso(n - d, m, n, n), iso(n - d, n - m, n, n)] // sur F, vers le haut
    : move.axis === 1
      ? [iso(n - m, n - d, n, n), iso(m, n - d, n, n)] // sur F, vers la gauche
      : [iso(m, n, n - d, n), iso(n - m, n, n - d, n)]; // sur U, vers la droite
  if (back) line.reverse();
  const [[x1, y1], [x2, y2]] = line, l = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / l, uy = (y2 - y1) / l;
  const head = (x: number, y: number) => `M${x} ${y}L${x - ux * 9 - uy * 6.5} ${y - uy * 9 + ux * 6.5}L${x - ux * 9 + uy * 6.5} ${y - uy * 9 - ux * 6.5}Z`;
  return (
    <svg viewBox="0 0 100 100" class="move-icon" aria-hidden="true">
      <Iso n={n} paint={(i) => (lit(i) ? Math.floor(i / (n * n)) : -1)} colors={colors} />
      {([[ARROW.edge, 4.4], [ARROW.body, 0]] as const).map(([color, more]) => (
        <g key={color} fill={color} stroke={color} stroke-linejoin="round" stroke-linecap="round">
          <path d={`M${x1} ${y1}L${x2 - ux * 6} ${y2 - uy * 6}`} stroke-width={5 + more} />
          <path d={head(x2, y2) + (move.turns === 2 ? head(x2 - ux * 9, y2 - uy * 9) : '')} stroke-width={more} />
        </g>
      ))}
    </svg>
  );
}
