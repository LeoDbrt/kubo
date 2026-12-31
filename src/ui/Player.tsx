import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyMoves, type State } from '../cube/cube.ts';
import { caseState } from '../cube/goals.ts';
import { parseAlg, tokenize } from '../cube/moves.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { setSettings, useStore } from '../store/store.ts';
import { CubeView } from './CubeView.tsx';
import { Icon } from './icons.tsx';

const SPEEDS = [0.5, 1, 1.5, 2, 3];
/** Durée d'un quart de tour à vitesse 1. */
const QUARTER = 480;

type Props = { n: number; alg: string; colors: string[]; /** par défaut : le cas que cet algo résout */ start?: State; autoplay?: boolean };

/** Joue un algorithme en 3D : lecture, pas à pas, curseur, et lettres cliquables. */
export function Player({ n, alg, colors, start, autoplay }: Props) {
  const speed = useStore((d) => d.settings.speed);
  const moves = useMemo(() => parseAlg(alg, n), [alg, n]);
  const words = useMemo(() => tokenize(alg), [alg]);
  const states = useMemo(() => {
    const out = [start ?? caseState(alg, n)];
    for (const m of moves) out.push(applyMoves(out.at(-1)!, [m], n));
    return out;
  }, [alg, n, start]);

  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const cube = useRef<Cube3D | null>(null);
  const run = useRef(0); // change pour annuler l'animation en cours
  const live = useRef({ pos: 0, speed });
  live.current.speed = speed;

  const stop = () => { run.current++; setPlaying(false); };
  const seek = (to: number) => {
    stop();
    live.current.pos = to;
    setPos(to);
    cube.current?.setState(states[to]);
  };

  const animate = (index: number, back: boolean, token: number) =>
    new Promise<boolean>((done) => {
      const move = moves[index], t0 = performance.now();
      if (back) cube.current?.setState(states[index]);
      const length = (QUARTER * (move.turns === 2 ? 1.5 : 1));
      let shown = 0, last = t0;
      const step = (now: number) => {
        if (token !== run.current) return done(false);
        // La vitesse peut changer en cours de route.
        shown = Math.min(1, shown + ((now - last) * live.current.speed) / length);
        last = now;
        const e = shown < 0.5 ? 2 * shown * shown : 1 - (2 - 2 * shown) ** 2 / 2;
        cube.current?.preview(move, back ? 1 - e : e);
        if (shown < 1) return void requestAnimationFrame(step);
        const next = back ? index : index + 1;
        cube.current?.setState(states[next]);
        live.current.pos = next;
        setPos(next);
        done(true);
      };
      requestAnimationFrame(step);
    });

  const play = async () => {
    const token = ++run.current;
    setPlaying(true);
    if (live.current.pos >= moves.length) {
      live.current.pos = 0;
      setPos(0);
      cube.current?.setState(states[0]);
      await new Promise((r) => setTimeout(r, 350));
    }
    while (token === run.current && live.current.pos < moves.length) {
      if (!(await animate(live.current.pos, false, token))) return;
      await new Promise((r) => setTimeout(r, 90 / live.current.speed));
    }
    if (token === run.current) setPlaying(false);
  };
  const stepBy = (d: 1 | -1) => {
    // Un appui pendant une animation la termine d'abord.
    const token = ++run.current, at = live.current.pos;
    setPlaying(false);
    if (d === 1 && at < moves.length) void animate(at, false, token);
    else if (d === -1 && at > 0) void animate(at - 1, true, token);
  };

  useEffect(() => {
    seek(0);
    if (!autoplay) return;
    const t = setTimeout(play, 450);
    return () => { clearTimeout(t); run.current++; };
  }, [states]);
  useEffect(() => () => void run.current++, []);

  return (
    <div class="player panel stay">
      <div class="player-stage">
        <CubeView n={n} colors={colors} state={states[live.current.pos] ?? states[0]} label={`Cube 3D, ${pos} mouvement${pos > 1 ? 's' : ''} sur ${moves.length}`}
          onReady={(c) => { cube.current = c; c?.setState(states[live.current.pos] ?? states[0]); }} />
        <button class="round corner" aria-label="Remettre la vue de départ" onClick={() => cube.current?.resetView()}><Icon name="view" /></button>
      </div>
      <div class="player-moves" role="group" aria-label="Mouvements">
        {words.map((w, i) => (
          <button key={i} class={`mv ${i < pos ? 'done' : ''} ${i === pos ? 'now' : ''}`} onClick={() => seek(i + 1)} aria-label={`Aller après ${w}`}>{w}</button>
        ))}
      </div>
      <input type="range" min="0" max={moves.length} value={pos} aria-label="Position" style={{ '--p': `${moves.length ? (pos / moves.length) * 100 : 0}%` }}
        onInput={(e) => seek(Number(e.currentTarget.value))} />
      <div class="player-bar">
        <button class="chip" onClick={() => setSettings({ speed: SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] })} aria-label={`Vitesse ${speed}, changer`}>
          {String(speed).replace('.', ',')}×
        </button>
        <button class="icon-btn" aria-label="Mouvement précédent" disabled={pos === 0} onClick={() => stepBy(-1)}><Icon name="prev" /></button>
        <button class="play-btn" aria-label={playing ? 'Pause' : 'Lire'} onClick={() => (playing ? seek(live.current.pos) : void play())}><Icon name={playing ? 'pause' : 'play'} /></button>
        <button class="icon-btn" aria-label="Mouvement suivant" disabled={pos === moves.length} onClick={() => stepBy(1)}><Icon name="fwd" /></button>
        <span class="count">{pos}/{moves.length}</span>
      </div>
    </div>
  );
}
