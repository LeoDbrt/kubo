import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyAlg, solved, type State } from '../cube/cube.ts';
import type { Slot } from '../cube/goals.ts';
import { scrambleCase, scrambleCube } from '../cube/scramble.ts';
import { caseById, SETS } from '../data/library.ts';
import type { Alg, AlgSet, Case } from '../data/types.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { caseColors, wcaColors } from '../render/colors.ts';
import { CaseDiagram, Net } from '../render/diagram.tsx';
import { countLearned, STATUS_LABEL, setStatus, useChosen } from '../store/algs.ts';
import { ao, best, final, format, parseTime, type Solve } from '../store/stats.ts';
import { get, newId, setSettings, update, useStore } from '../store/store.ts';
import { caseDone, holdText, left, undo } from '../smart/follow.ts';
import { useLink } from '../smart/link.ts';
import { useGuide } from '../smart/useGuide.ts';
import { Icon } from './icons.tsx';
import { CubeView } from './CubeView.tsx';
import { Entrainement, Page, plural, Segmented, Sheet } from './kit.tsx';
import { Kubo } from './Kubo.tsx';
import { LiveCube } from './LiveCube.tsx';
import { SLOT_NAMES } from './SetPage.tsx';
import { SmartButton } from './SmartSheet.tsx';
import { TimerPad, type Remote, type Result } from './TimerPad.tsx';

const addSolve = (s: Omit<Solve, 'id' | 'd'>) => update((d) => ({ solves: [...d.solves, { ...s, id: newId(), d: Date.now() }] }));
const patchSolve = (id: string, p: Solve['p']) => update((d) => ({ solves: d.solves.map((s) => (s.id === id ? { ...s, p } : s)) }));

export function TimerPage({ mode }: { mode: string }) {
  const cases = mode === 'cases';
  return (
    <Page title="Entraînement" bare class="timer-page" tabs={<Entrainement on={cases ? 'timer/cases' : 'timer'} />} actions={<><SmartButton /><TimerOptions /></>}>
      {cases ? <CaseTimer /> : <CubeTimer />}
    </Page>
  );
}

function TimerOptions() {
  const [open, setOpen] = useState(false);
  const { inspection, hideTime } = useStore((d) => d.settings);
  return <>
    <button class="round" aria-label="Options du chrono" onClick={() => setOpen(true)}><Icon name="settings" /></button>
    {open && (
      <Sheet title="Options du chrono" onClose={() => setOpen(false)}>
        <label class="switch"><span>Inspection de 15 secondes<small>+2 dès 15 s, DNF dès 17 s</small></span><input type="checkbox" checked={inspection} onChange={(e) => setSettings({ inspection: e.currentTarget.checked })} /></label>
        <label class="switch"><span>Cacher le temps pendant la résolution</span><input type="checkbox" checked={hideTime} onChange={(e) => setSettings({ hideTime: e.currentTarget.checked })} /></label>
      </Sheet>
    )}
  </>;
}

/** Garde les mélanges passés et prépare le suivant d'avance. */
function useQueue<T>(make: () => Promise<T>, deps: unknown[]) {
  const [list, setList] = useState<T[]>([]);
  const [at, setAt] = useState(0);
  const [error, setError] = useState(false);
  const token = useRef(0), busy = useRef(false);
  const fill = async (from: T[]) => {
    if (busy.current) return;
    busy.current = true;
    const mine = token.current;
    try {
      const item = await make();
      if (mine === token.current) { setList([...from, item]); setError(false); }
    } catch { if (mine === token.current) setError(true); } finally { busy.current = false; }
  };
  useEffect(() => { token.current++; busy.current = false; setList([]); setAt(0); setError(false); void fill([]); }, deps);
  // Toujours un mélange prêt derrière celui affiché.
  useEffect(() => { if (list.length && list.length < at + 2) void fill(list); }, [list, at]);
  return { item: list[at] as T | undefined, error, retry: () => void fill(list), next: () => setAt((a) => Math.min(a + 1, list.length)), prev: at > 0 ? () => setAt((a) => a - 1) : undefined };
}

function CubeTimer() {
  const n = useStore((d) => d.settings.timerCube), palette = useStore((d) => d.settings.palette);
  const q = useQueue(() => scrambleCube(n), [n]);
  const colors = wcaColors(palette), live = useLink().status === 'on' && n === 3;
  const state = useMemo(() => (q.item ? applyAlg(solved(n), q.item, n) : null), [q.item, n]);
  const cube = useRef<Cube3D | null>(null), start = useMemo(() => solved(n), [n]);
  useEffect(() => { if (state) cube.current?.setState(state); }, [state]);
  return (
    <Timer k={`cube:${n}`} ready={!!q.item} scramble={q.item} error={q.error} onRetry={q.retry} next={q.next} prev={q.prev} long={n > 4}
      top={<select class="chip" value={n} aria-label="Cube" onChange={(e) => setSettings({ timerCube: Number(e.currentTarget.value) })}>{[2, 3, 4, 5, 6, 7].map((k) => <option key={k} value={k}>{k}×{k}</option>)}</select>}
      note="Blanc en haut, vert devant" cube={n === 3 ? CUBE_GOAL : undefined}
      view={live ? <LiveCube /> : <CubeView key={n} n={n} colors={colors} state={state ?? start} onReady={(c) => (cube.current = c)} label="Le cube une fois mélangé" />}
      net={state && <Net state={state} n={n} colors={colors} />} />
  );
}

/** Ce que le cube connecté doit atteindre pour arrêter le chrono. */
type CubeGoal = { cases: boolean; done: (state: State) => boolean };
const CUBE_GOAL: CubeGoal = { cases: false, done: (s) => caseDone('ll', s) };

type Task = { set: AlgSet; c: Case; alg: Alg; scramble: string };
function CaseTimer() {
  const cfg = useStore((d) => d.settings.practice), progress = useStore((d) => d.progress), palette = useStore((d) => d.settings.palette);
  const [choosing, setChoosing] = useState(false);
  const pick = useChosen(), onLink = useLink().status === 'on';
  const groups = useMemo(() => new Set(cfg.groups), [cfg.groups]);
  const inGroups = useMemo(() => SETS.flatMap((set) => set.cases.filter((c) => groups.has(`${set.id}|${c.group}`)).map((c) => ({ set, c }))), [groups]);
  const pool = inGroups.filter(({ c }) => cfg.filter === 'all' || progress[c.id] === 'learning' || (cfg.filter === 'known' && progress[c.id] === 'learned'));
  const live = useRef(pool);
  live.current = pool;
  const lastId = useRef('');
  const has = pool.length > 0;
  const q = useQueue<Task>(async () => {
    const from = live.current;
    if (!from.length) throw new Error('vide');
    // Jamais deux fois le même cas de suite.
    const options = from.length > 1 ? from.filter((x) => x.c.id !== lastId.current) : from;
    const { set, c } = options[Math.floor(Math.random() * options.length)];
    lastId.current = c.id;
    const slots = get().settings.practice.slots, slot: Slot | undefined = set.goal === 'f2l' ? slots[Math.floor(Math.random() * slots.length)] ?? 'FR' : undefined;
    const alg = pick(c, slot);
    return { set, c, alg, scramble: await scrambleCase(set, alg) };
  }, [cfg.groups, cfg.filter, cfg.slots, has]);
  const t = q.item;
  const goal = useMemo((): CubeGoal | undefined => (t?.set.n === 3 ? { cases: true, done: (s) => caseDone(t.set.goal, s) } : undefined), [t]);

  const chooser = <button class="chip" onClick={() => setChoosing(true)}><Icon name="filter" />{cfg.groups.length ? plural(pool.length, 'cas', 'cas') : 'Choisir les cas'}</button>;
  return <>
    {!has ? (
      <div class="main panel scroll pad-empty">
        <Kubo pose="cherche" />
        <p>{cfg.groups.length ? <>Aucun cas « {cfg.filter === 'learning' ? 'en cours' : 'connu'} » dans ta sélection.</> : 'Choisis les cas que tu veux travailler. Le mélange mène directement à l’un d’eux.'}</p>
        <button class="btn primary" onClick={() => setChoosing(true)}>Choisir les cas</button>
        {cfg.groups.length > 0 && cfg.filter !== 'all' && <button class="btn" onClick={() => setSettings({ practice: { ...cfg, filter: 'all' } })}>Prendre tous les cas</button>}
      </div>
    ) : (
      <Timer k={t?.c.id ?? ''} ready={!!t} scramble={t?.scramble} error={q.error} onRetry={q.retry} next={q.next} prev={q.prev} long={(t?.set.n ?? 3) > 3}
        top={chooser} note="Jaune en haut, bleu devant" cube={goal} view={onLink ? <LiveCube /> : <Kubo pose="chrono" />}
        foot={t && (
          <div class="hint-box">
            {cfg.hint ? <>
              <a href={`#/case/${t.c.id}`}><CaseDiagram set={t.set} alg={t.alg} colors={caseColors(palette)} /></a>
              <div>
                <strong>{labelOf(t.c.id)}{t.alg.slot ? `, ${SLOT_NAMES.find(([s]) => s === t.alg.slot)![1].toLowerCase()}` : ''}</strong>
                <span class="alg">{t.alg.alg}</span>
                <button class={`tag ${progress[t.c.id] ?? 'none'}`} onClick={() => setStatus(t.c.id, !progress[t.c.id] ? 'learning' : progress[t.c.id] === 'learning' ? 'learned' : null)}>{STATUS_LABEL[progress[t.c.id] ?? 'none']}</button>
              </div>
            </> : null}
            <button class="chip" onClick={() => setSettings({ practice: { ...cfg, hint: !cfg.hint } })}><Icon name="eye" />{cfg.hint ? 'Cacher' : 'Voir la solution'}</button>
          </div>
        )} />
    )}
    {choosing && <CasePicker onClose={() => setChoosing(false)} />}
  </>;
}

function Timer({ k, ready, scramble, error, onRetry, next, prev, top, foot, net, view, note, long, cube }: {
  k: string; ready: boolean; scramble?: string; error: boolean; onRetry: () => void; next: () => void; prev?: () => void;
  top: preact.ComponentChildren; /** la solution */ foot?: preact.ComponentChildren; /** le patron du cube mélangé */ net?: preact.ComponentChildren; /** le cube au centre de l'arène */ view?: preact.ComponentChildren; note: string; long?: boolean; cube?: CubeGoal;
}) {
  const { inspection, hideTime } = useStore((d) => d.settings), all = useStore((d) => d.solves);
  const [lastId, setLastId] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const last = lastId ? all.find((s) => s.id === lastId) : undefined;
  const key = last?.k ?? k;
  const solves = useMemo(() => all.filter((s) => s.k === (k.startsWith('cube:') ? k : key)), [all, key, k]);
  useEffect(() => { if (k.startsWith('cube:')) setLastId(null); }, [k]);

  const record = (r: Result) => {
    addSolve({ k, t: r.t, p: r.p, s: scramble, ...(r.i !== undefined && { i: r.i }) });
    setLastId(get().solves.at(-1)!.id);
    next();
  };
  const remote = useRef<Remote | null>(null), guide = useGuide(scramble, cube, remote), t = guide.track;
  const isRecord = !!last && last.p !== -1 && solves.length > 1 && final(last) === best(solves), stats = `#/stats/${key || k}`;
  const penalty = (p: 2 | -1) => last && patchSolve(last.id, last.p === p ? 0 : p);
  return (
    <div class="main timer">
      <div class="scramble panel">
        <div class="scramble-bar">
          {top}<span class="muted">{guide.on ? holdText(guide.hold).replace(/^./, (c) => c.toUpperCase()) : note}</span>
          <button class="icon-btn ghost" aria-label="Mélange précédent" disabled={!prev} onClick={prev}><Icon name="back" /></button>
          <button class="icon-btn ghost" aria-label="Mélange suivant" disabled={!ready} onClick={next}><Icon name="next" /></button>
        </div>
        {error && !scramble ? <button class="btn" onClick={onRetry}>Le mélange n’a pas pu être créé. Réessayer</button>
          : guide.on && scramble ? <>
            <p class="alg guide">{t ? t.steps.map((m, i) => <span key={i} class={i < t.at ? 'done' : i === t.at ? (t.wrong ? 'now off' : 'now') : ''}>{i === t.at ? left(t) || m : m}</span>) : <span class="muted">…</span>}</p>
            <p class={`guide-say ${t?.wrong ? 'ko' : guide.ready ? 'ok' : ''}`} role="status">{!t ? 'Pose le cube un instant : Kubo calcule la suite.' : t.wrong ? <>Erreur. Pour revenir : <b class="alg">{undo(t)}</b>{guide.turned && <><br />Ton cube a tourné dans tes mains : {holdText(guide.hold)}.</>}</> : guide.ready ? 'Prêt. Le chrono part à ton premier mouvement.' : guide.detour ? 'Mouvements depuis la position actuelle de ton cube.' : 'Mélange ton cube, Kubo te suit.'}</p>
          </>
          : <p class={`alg ${long ? 'long' : ''}`}>{scramble ?? <span class="muted">Préparation du mélange…</span>}</p>}
      </div>
      <TimerPad remote={remote} cubeOn={guide.on} inspection={inspection} hideTime={hideTime} ready={ready} view={view} last={last ? format(final(last)) + (last.p === 2 ? '+' : '') : '0.00'} onResult={record}>
        {isRecord && <Kubo pose="championne" class="record">Nouveau record !</Kubo>}
        {last ? (
          <div class="after">
            <button class="chip" aria-pressed={last.p === 2} onClick={() => penalty(2)}>+2</button>
            <button class="chip" aria-pressed={last.p === -1} onClick={() => penalty(-1)}>DNF</button>
            <button class="chip" aria-label="Supprimer ce temps" onClick={() => { update((d) => ({ solves: d.solves.filter((s) => s.id !== last.id) })); setLastId(null); }}><Icon name="trash" /></button>
          </div>
        ) : <span class="pad-hint go">{inspection ? 'Touche pour lancer l’inspection' : guide.on ? 'Ton cube lance et arrête le chrono' : 'Maintiens, puis relâche pour partir'}</span>}
      </TimerPad>
      {foot && <div class="timer-foot panel">{foot}</div>}
      {net && <div class="timer-net">{net}</div>}
      <aside class="times" aria-label="Derniers temps">
        {solves.length ? <ol>{solves.slice(-5).reverse().map((s, i) => <li key={s.id}><a href={stats}><small>{solves.length - i}</small>{format(final(s))}{s.p === 2 ? '+' : ''}</a></li>)}</ol>
          : <Kubo pose="chrono">Prêt pour ton premier temps ?</Kubo>}
        <div class="averages">
          <a href={stats}><small>Moy. 5</small>{format(ao(solves, 5))}</a>
          <a href={stats}><small>Moy. 12</small>{format(ao(solves, 12))}</a>
          <a href={stats}><small>Temps</small>{solves.length}</a>
          <button onClick={() => setTyping(true)} aria-label="Saisir un temps à la main"><Icon name="edit" /></button>
        </div>
      </aside>
      {typing && <TypeTime onClose={() => setTyping(false)} onSave={(t) => { record({ t, p: 0 }); setTyping(false); }} />}
    </div>
  );
}

function TypeTime({ onClose, onSave }: { onClose: () => void; onSave: (ms: number) => void }) {
  const [text, setText] = useState('');
  const ms = parseTime(text);
  return (
    <Sheet title="Saisir un temps" onClose={onClose}>
      <form class="stack" onSubmit={(e) => { e.preventDefault(); if (ms) onSave(ms); }}>
        <input class="field big" inputMode="decimal" autofocus placeholder="12.34" value={text} onInput={(e) => setText(e.currentTarget.value)} aria-label="Temps" />
        <p class="hint">{text && !ms ? 'Écris par exemple 12.34 ou 1:02.50.' : ms ? `Sera enregistré : ${format(ms)}` : '1234 est lu comme 12.34.'}</p>
        <button class="btn primary wide" disabled={!ms}>Enregistrer</button>
      </form>
    </Sheet>
  );
}

function CasePicker({ onClose }: { onClose: () => void }) {
  const cfg = useStore((d) => d.settings.practice), progress = useStore((d) => d.progress);
  const [open, setOpen] = useState<string | null>(null);
  const on = new Set(cfg.groups);
  const save = (patch: Partial<typeof cfg>) => setSettings({ practice: { ...cfg, ...patch } });
  const toggle = (keys: string[]) => {
    const next = new Set(on), full = keys.every((k) => next.has(k));
    keys.forEach((k) => (full ? next.delete(k) : next.add(k)));
    save({ groups: [...next] });
  };
  return (
    <Sheet title="Cas à travailler" onClose={onClose} tall>
      <Segmented label="Statut" value={cfg.filter} onChange={(filter) => save({ filter })} options={[['all', 'Tous'], ['learning', 'En cours'], ['known', 'En cours + appris']]} />
      {cfg.groups.some((g) => g.startsWith('f2l|')) && (
        <div class="slots" role="group" aria-label="Positions F2L">
          {SLOT_NAMES.map(([s, label]) => (
            <button key={s} aria-pressed={cfg.slots.includes(s)} onClick={() => {
              const slots = cfg.slots.includes(s) ? cfg.slots.filter((x) => x !== s) : [...cfg.slots, s];
              if (slots.length) save({ slots });
            }}>{label}</button>
          ))}
        </div>
      )}
      {[2, 3, 4, 5, 6, 7].map((n) => (
        <section key={n}>
          <h3>{n}×{n}</h3>
          {SETS.filter((s) => s.n === n).map((s) => {
            const keys = s.groups.map((g) => `${s.id}|${g}`), count = keys.filter((k) => on.has(k)).length;
            return (
              <div key={s.id} class="pick">
                <div class="pick-row">
                  <button class="check" role="checkbox" aria-checked={count === keys.length ? 'true' : count ? 'mixed' : 'false'} onClick={() => toggle(keys)}>
                    <i><Icon name="check" /></i><span>{s.family ? `${s.family} ${s.short}` : s.name}<small>{countLearned(s, progress)}/{s.cases.length}</small></span>
                  </button>
                  {s.groups.length > 1 && <button class="icon-btn ghost" aria-expanded={open === s.id} aria-label={`Détail de ${s.name}`} onClick={() => setOpen(open === s.id ? null : s.id)}><Icon name={open === s.id ? 'close' : 'plus'} /></button>}
                </div>
                {open === s.id && <div class="pick-groups">{s.groups.map((g, i) => <button key={g} class="chip" aria-pressed={on.has(keys[i])} onClick={() => toggle([keys[i]])}>{g}</button>)}</div>}
              </div>
            );
          })}
        </section>
      ))}
      <div class="sheet-foot">
        <button class="btn" onClick={() => save({ groups: [] })}>Tout enlever</button>
        <button class="btn primary" onClick={onClose}>Terminé</button>
      </div>
    </Sheet>
  );
}

export const labelOf = (k: string) => {
  if (k.startsWith('cube:')) return `Cube ${k.slice(5)}×${k.slice(5)}`;
  const f = caseById.get(k);
  if (!f) return 'Cas';
  return f.case.name.startsWith(f.set.short) ? f.case.name : `${f.set.short} ${f.case.name}`;
};
