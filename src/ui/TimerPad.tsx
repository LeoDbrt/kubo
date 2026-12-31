import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { format } from '../store/stats.ts';

type Phase = 'idle' | 'inspect' | 'hold' | 'ready' | 'run';
/** Temps d'appui avant que le chrono soit prêt. */
const HOLD = 300;
export type Result = { t: number; p: 0 | 2 | -1; i?: number };
/** Ce que le cube connecté peut faire au chrono. */
export type Remote = { begin(at: number): void; finish(at: number): void; running(): boolean };

/** Pénalité d'inspection : +2 dès 15 s, DNF dès 17 s. */
export const inspectionPenalty = (ms: number): 0 | 2 | -1 => (ms >= 17_000 ? -1 : ms >= 15_000 ? 2 : 0);

/** Zone tactile du chrono : maintenir, relâcher pour partir, toucher pour arrêter. */
export function TimerPad({ inspection, hideTime, last, ready, onResult, children, view, remote, cubeOn = false }: {
  inspection: boolean; hideTime: boolean; last: string; ready: boolean; onResult: (r: Result) => void; children?: ComponentChildren; /** le cube, au centre de l'arène */ view?: ComponentChildren;
  remote?: { current: Remote | null }; /** un cube connecté surveille la résolution */ cubeOn?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [, tick] = useState(0);
  // Horloge du téléphone, pas un compteur d'images : le temps reste juste même écran verrouillé.
  const s = useRef({ phase: 'idle' as Phase, start: 0, inspect: 0, before: 'idle' as Phase, hold: 0, lock: 0, penalty: 0 as 0 | 2 | -1, used: 0, auto: false });
  const to = (p: Phase) => { s.current.phase = p; setPhase(p); };

  useEffect(() => {
    if (phase !== 'run' && phase !== 'inspect' && phase !== 'hold' && phase !== 'ready') return;
    let f = 0;
    const loop = () => { tick((v) => v + 1); f = requestAnimationFrame(loop); };
    f = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(f);
  }, [phase]);

  useEffect(() => {
    if (phase === 'idle' || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, over = false;
    navigator.wakeLock.request('screen').then((l) => (over ? void l.release() : (lock = l)), () => {});
    return () => { over = true; void lock?.release(); };
  }, [phase === 'idle']);

  const begin = (at: number, inspected: boolean, auto: boolean) => {
    const c = s.current;
    c.used = inspected ? at - c.inspect : 0;
    c.penalty = inspected ? inspectionPenalty(c.used) : 0;
    c.start = at;
    c.auto = auto;
    to('run');
  };
  const finish = (at: number, dnf: boolean) => {
    const c = s.current;
    c.lock = Date.now() + 400; // évite un redémarrage quand les deux mains frappent l'écran
    to('idle');
    onResult({ t: at - c.start, p: dnf ? -1 : c.penalty, ...(inspection && { i: c.used }) });
  };
  const inspected = () => { const c = s.current; return c.phase === 'inspect' || (['hold', 'ready'].includes(c.phase) && c.before === 'inspect'); };
  if (remote) remote.current = {
    running: () => s.current.phase === 'run',
    begin: (at) => { if (s.current.phase === 'run') return; clearTimeout(s.current.hold); begin(at, inspected(), true); },
    finish: (at) => { if (s.current.phase === 'run') finish(at, false); },
  };

  const down = () => {
    const c = s.current;
    // Lancé par le cube : toucher l'écran avant la fin, c'est abandonner.
    if (c.phase === 'run') return finish(Date.now(), c.auto && cubeOn);
    if (!ready || Date.now() < c.lock) return;
    if (inspection && c.phase === 'idle') { c.inspect = Date.now(); to('inspect'); c.lock = Date.now() + 150; return; }
    c.before = c.phase;
    to('hold');
    c.hold = window.setTimeout(() => s.current.phase === 'hold' && to('ready'), HOLD);
  };
  const up = () => {
    const c = s.current;
    clearTimeout(c.hold);
    if (c.phase === 'ready') begin(Date.now(), inspection, false);
    else if (c.phase === 'hold') to(c.before);
  };
  const cancel = () => { clearTimeout(s.current.hold); if (['hold', 'ready'].includes(s.current.phase)) to(s.current.before); };

  const api = useRef({ down, up });
  api.current = { down, up };
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement).closest?.('input,textarea,select,dialog,button,a');
    const kd = (e: KeyboardEvent) => { if (e.repeat || (typing(e) && s.current.phase !== 'run')) return; if (e.code === 'Space' || s.current.phase === 'run') { e.preventDefault(); api.current.down(); } };
    const ku = (e: KeyboardEvent) => { if (e.code === 'Space') api.current.up(); };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); clearTimeout(s.current.hold); };
  }, []);

  const c = s.current, left = 15 - Math.floor((Date.now() - c.inspect) / 1000);
  const inspecting = inspected();
  const text = phase === 'run' ? (hideTime ? 'Résous' : format(Date.now() - c.start).slice(0, -1))
    : inspecting ? (left > 0 ? String(left) : left > -2 ? '+2' : 'DNF')
      : phase === 'hold' || phase === 'ready' ? '0.00' : last;
  return (
    <div class={`pad ${phase}`} onPointerDown={(e) => { if ((e.target as HTMLElement).closest('button,a')) return; e.preventDefault(); down(); }}
      onPointerUp={up} onPointerCancel={cancel} onContextMenu={(e) => e.preventDefault()}>
      {view && <div class="pad-cube">{view}</div>}
      <div class="pad-side">
        <output class="time">{text}</output>
        {phase === 'idle' ? children : <span class="pad-hint">{phase === 'run' ? (c.auto && cubeOn ? 'Le chrono s’arrête tout seul. Touche pour abandonner.' : 'Touche l’écran pour arrêter') : phase === 'ready' ? 'Relâche pour partir' : phase === 'inspect' ? 'Maintiens pour démarrer' : ' '}</span>}
      </div>
    </div>
  );
}
