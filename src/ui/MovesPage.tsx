import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { solved } from '../cube/cube.ts';
import { parseMove } from '../cube/moves.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { wcaColors } from '../render/colors.ts';
import { sentence } from '../learn/words.ts';
import { MoveIcon } from '../render/diagram.tsx';
import { useStore } from '../store/store.ts';
import { CubeView } from './CubeView.tsx';
import { Institut, Page } from './kit.tsx';

type Row = { base: string; title: string; also?: string };
type Family = { id: string; name: string; intro: string; rows: Row[] };

const SIDE = { R: 'droit', L: 'gauche', U: 'haut', D: 'bas', F: 'avant', B: 'arrière' } as const;
const FACE = { R: 'droite', L: 'gauche', U: 'du haut', D: 'du bas', F: 'avant', B: 'arrière' } as const;
const faces = Object.entries(FACE) as [keyof typeof FACE, string][];

function families(n: number): Family[] {
  const out: Family[] = [{
    id: 'faces', name: 'Faces', intro: 'Une seule couche tourne. La lettre vient de l’anglais : Right, Left, Up, Down, Front, Back.',
    rows: faces.map(([f, t]) => ({ base: f, title: `Face ${t}` })),
  }];
  if (n > 2) out.push({
    id: 'larges', name: 'Larges', intro: 'La face et la couche voisine tournent ensemble. Une minuscule veut dire la même chose : r = Rw.',
    rows: faces.map(([f]) => ({ base: `${f}w`, title: `2 couches, côté ${SIDE[f]}`, also: f.toLowerCase() })),
  }, {
    id: 'tranches', name: 'Tranches', intro: n % 2 ? 'Seule la couche du milieu tourne.' : 'Les deux couches du milieu tournent ensemble.',
    rows: [
      { base: 'M', title: 'Entre gauche et droite, comme L' }, { base: 'E', title: 'Entre haut et bas, comme D' }, { base: 'S', title: 'Entre avant et arrière, comme F' },
    ],
  });
  if (n > 3) out.push({
    id: 'interieures', name: 'Intérieures', intro: 'Un chiffre devant la lettre désigne une couche précise, comptée depuis la face.',
    rows: [
      ...faces.map(([f]) => ({ base: `2${f}`, title: `2ᵉ couche, côté ${SIDE[f]}` })),
      ...(n > 4 ? faces.map(([f]) => ({ base: `3${f}w`, title: `3 couches, côté ${SIDE[f]}` })) : []),
      ...(n > 5 ? faces.map(([f]) => ({ base: `3${f}`, title: `3ᵉ couche, côté ${SIDE[f]}` })) : []),
      ...(n > 5 ? faces.map(([f]) => ({ base: `2-3${f}`, title: `2ᵉ et 3ᵉ couches, côté ${SIDE[f]}` })) : []),
    ],
  });
  out.push({
    id: 'rotations', name: 'Rotations', intro: 'On tourne tout le cube dans ses mains, sans rien mélanger.',
    rows: [{ base: 'x', title: 'Tout le cube, comme R' }, { base: 'y', title: 'Tout le cube, comme U' }, { base: 'z', title: 'Tout le cube, comme F' }],
  });
  return out;
}

const AMOUNT: Record<string, string> = { '': 'quart de tour horaire', "'": 'quart de tour antihoraire', '2': 'demi-tour' };

export function MovesPage() {
  const [n, setN] = useState(3);
  const [current, setCurrent] = useState<{ base: string; mod: string } | null>(null);
  const palette = useStore((d) => d.settings.palette), speed = useStore((d) => d.settings.speed);
  const colors = wcaColors(palette), list = useMemo(() => families(n), [n]), start = useMemo(() => solved(n), [n]);
  const cube = useRef<Cube3D | null>(null), token = useRef(0);
  const row = current && list.flatMap((f) => f.rows).find((r) => r.base === current.base);

  const show = (base: string, mod: string) => {
    setCurrent({ base, mod });
    const mine = ++token.current, move = parseMove(base + mod, n), length = (move.turns === 2 ? 1000 : 700) / speed;
    cube.current?.setState(start);
    const t0 = performance.now() + 120;
    const step = (now: number) => {
      if (mine !== token.current) return;
      const t = Math.max(0, Math.min(1, (now - t0) / length));
      cube.current?.preview(move, t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      if (t < 1) requestAnimationFrame(step);
      else cube.current?.commit(move);
    };
    requestAnimationFrame(step);
  };
  useEffect(() => { token.current++; setCurrent(null); }, [n]);
  useEffect(() => () => void token.current++, []);

  return (
    <Page title="Institut" bare tabs={<Institut on="moves" />} actions={
      <select class="chip" value={n} aria-label="Taille du cube" onChange={(e) => setN(Number(e.currentTarget.value))}>
        {[2, 3, 4, 5, 6, 7].map((k) => <option key={k} value={k}>{k}×{k}</option>)}
      </select>}>
      <div class="main moves">
      <div class="moves-stage panel">
        <CubeView n={n} colors={colors} state={start} onReady={(c) => (cube.current = c)} label="Cube 3D montrant le mouvement choisi" />
        <div class="moves-now" aria-live="polite">
          {current && row ? <>
            <strong>{current.base}{current.mod}</strong><span>{row.title}</span><small>{n === 3 || /^[RLUDFBxyz]$/.test(current.base) ? sentence(current.base + current.mod) : AMOUNT[current.mod]}</small>
            <button class="btn small" onClick={() => show(current.base, current.mod)}>Revoir</button>
          </> : <span class="hint">Touche un mouvement pour le voir ici.</span>}
        </div>
        <nav class="jump" aria-label="Familles de mouvements">
          {list.map((f) => <button key={f.id} onClick={() => document.getElementById(`fam-${f.id}`)?.scrollIntoView({ behavior: 'smooth' })}>{f.name}</button>)}
        </nav>
      </div>
      <div class="moves-list panel scroll" data-scroll>
        <div class="move-head" aria-hidden="true"><span>Sens horaire</span><span>Inverse (′)</span><span>Demi-tour (2)</span></div>
        {list.map((f) => (
          <section key={f.id} id={`fam-${f.id}`}>
            <h2>{f.name}</h2>
            <p class="hint">{f.intro}</p>
            {f.rows.map((r) => (
              <div key={r.base} class="move-row">
                <h3>{r.title}{r.also && <small> ou {r.also}</small>}</h3>
                <div class="move-cards">
                  {['', "'", '2'].map((mod) => (
                    <button key={mod} aria-pressed={current?.base === r.base && current.mod === mod} aria-label={`${r.base}${mod} : ${r.title}, ${AMOUNT[mod]}`} onClick={() => show(r.base, mod)}>
                      <MoveIcon move={parseMove(r.base + mod, n)} n={n} colors={colors} />
                      <strong>{r.base}{mod}</strong>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
      </div>
    </Page>
  );
}
