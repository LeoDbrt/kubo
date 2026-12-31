import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyAlg, solved, type State } from '../cube/cube.ts';
import { parseMove } from '../cube/moves.ts';
import { LESSONS, nextLesson } from '../learn/lessons.ts';
import { finish } from '../learn/progress.ts';
import { answer, judge, makeSession, reviewSession, stars, type Question, type Session } from '../learn/session.ts';
import { sentence } from '../learn/words.ts';
import { wcaColors } from '../render/colors.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { MoveIcon } from '../render/diagram.tsx';
import { asMeant } from '../smart/follow.ts';
import { onCube, useLink } from '../smart/link.ts';
import { heldNow, trust } from '../smart/pose.ts';
import { get, update, useStore } from '../store/store.ts';
import { CubeView } from './CubeView.tsx';
import { Icon } from './icons.tsx';
import { Confirm, go, plural } from './kit.tsx';
import { Kubo } from './Kubo.tsx';

const START = solved(3);

/** Vrai juste après un changement d'écran : le second appui d'un double appui ne doit pas agir sur la suite. */
function useTooSoon(...changes: unknown[]) {
  const since = useRef(0);
  useLayoutEffect(() => { since.current = performance.now(); }, changes);
  return () => performance.now() - since.current < 350;
}

type Verdict = { ok: boolean; question: Question; /** le bon mouvement */ move: string; given: string };

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={`${plural(n, 'étoile')} sur 3`}>{[1, 2, 3].map((k) => <span key={k} class={k <= n ? 'on' : ''}><Icon name="star" /></span>)}</span>
);

/** Une leçon : on découvre les lettres, on répond à des questions, puis le bilan. */
export function LessonPage({ id }: { id: string }) {
  const review = id === 'revision', lesson = LESSONS.find((l) => l.id === id);
  const done = Object.keys(get().learn.stars), valid = !!lesson || (review && done.length > 0);
  useEffect(() => { if (!valid) go('learn', true); }, []);
  return valid ? <Lesson id={id} /> : null;
}

function Lesson({ id }: { id: string }) {
  const lesson = LESSONS.find((l) => l.id === id) ?? null;
  const [session, setSession] = useState<Session>(() => (lesson ? makeSession(lesson) : reviewSession(Object.keys(get().learn.stars), get().learn.moves)));
  /** cartes de découverte : une par lettre, puis le geste */
  const cards = useMemo(() => (lesson ? [...lesson.teach, ...(lesson.kinds.includes('turn') ? ['geste'] : [])] : []), []);
  const [card, setCard] = useState(0), [shown, setShown] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null), [round, setRound] = useState(0), [step, setStep] = useState(0);
  const [ready, setReady] = useState<boolean | null>(null);
  const palette = useStore((d) => d.settings.palette), speed = useStore((d) => d.settings.speed), colors = wcaColors(palette);
  const cube = useRef<Cube3D | null>(null), frame = useRef(0), busy = useRef(false), state = useRef<State>(START), next = useRef<HTMLButtonElement>(null);

  const tooSoon = useTooSoon(card, round, verdict);
  /** mouvements au programme : un geste sur une autre couche ne compte pas */
  const known = useMemo(() => LESSONS.filter((l) => (lesson ? l === lesson : get().learn.stars[l.id])).flatMap((l) => l.pool.flatMap((m) => m.split(' '))), []);
  const teaching = card < cards.length ? cards[card] : null;
  const question = teaching ? null : verdict?.question ?? session.queue[0] ?? null;

  /** Joue un mouvement à partir d'un état donné. Le geste du doigt attend la fin. */
  const play = (move: string, from: State, ms: number, wait = 0) => {
    cancelAnimationFrame(frame.current);
    state.current = applyAlg(from, move, 3);
    const c = cube.current, m = parseMove(move, 3);
    if (!c) return;
    c.setState(from);
    busy.current = true;
    const t0 = performance.now() + wait;
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      c.preview(m, t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else { c.commit(m); busy.current = false; }
    };
    frame.current = requestAnimationFrame(tick);
  };
  const demo = (move: string, from = START) => play(move, from, (move.endsWith('2') ? 1200 : 850) / speed, 250);
  const rest = () => {
    cancelAnimationFrame(frame.current);
    busy.current = false;
    state.current = START;
    cube.current?.setState(START);
    cube.current?.resetView();
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Nouvelle carte ou nouvelle question : le cube repart résolu.
  useEffect(() => {
    if (!ready) return;
    rest();
    setStep(0); setShown(null);
    if (teaching && teaching !== 'geste') show(teaching);
    else if (question?.kind === 'name') demo(question.move);
  }, [ready, card, round]);
  useEffect(() => { if (verdict) next.current?.focus({ preventScroll: true }); }, [verdict]);

  const show = (move: string) => { setShown(move); demo(move); };

  const reply = (ok: boolean, move: string, given: string, before = START) => {
    if (verdict || !question || tooSoon()) return;
    const after = answer(session, question, ok, step);
    setSession(after);
    setVerdict({ ok, question, move, given });
    if (!after.queue.length) update((d) => ({ learn: finish(d.learn, lesson?.id ?? null, after) }));
    if (!ok || question.kind === 'pick') demo(move, before);
  };
  const turn = (move: string, real = false) => {
    // Au doigt, on attend la fin de l'animation. Le vrai cube, lui, n'attend pas.
    if ((busy.current && !real) || verdict || tooSoon()) return;
    if (teaching === 'geste') { setShown(move); play(move, state.current, 220); return; }
    if (question?.kind !== 'turn') return;
    const want = question.moves[step];
    const result = judge(want, move, known);
    setShown(result === 'retry' ? move : null);
    if (result === 'retry') return;
    if (result === 'ko') return reply(false, want, move, state.current);
    play(move, state.current, 220);
    setStep(step + 1);
    if (step + 1 === question.moves.length) reply(true, want, move);
  };
  // Cube connecté : ses mouvements passent un par un, même s'ils arrivent plus vite que l'affichage.
  const live = useLink().status === 'on', inbox = useRef<{ move: string; hold: string | null }[]>([]), [, poke] = useState(0);
  /** Il ne signale que les faces : une tranche se fait au doigt. */
  const byCube = live && (teaching === 'geste' || (question?.kind === 'turn' && question.moves.every((m) => /^[RLUDFB]['2]?$/.test(m))));
  useEffect(() => onCube((move) => { if (move) { inbox.current.push({ move, hold: heldNow() }); poke((v) => v + 1); } }), []);
  useEffect(() => {
    const next = inbox.current.shift();
    if (!next) return;
    if (byCube && !verdict) {
      const want = question?.kind === 'turn' ? question.moves[step] : undefined;
      // Juste blanc en haut, vert devant, comme demandé : c'est donc bien ainsi que le cube est tenu.
      if (next.move === want) trust(next.move, '');
      turn(asMeant(want, next.move, next.hold), true);
    }
    if (inbox.current.length) poke((v) => v + 1);
  });

  const forward = () => {
    if (tooSoon()) return;
    if (teaching) return setCard(card + 1);
    setVerdict(null);
    setRound(round + 1);
  };

  if (!teaching && !question) return <Result session={session} review={!lesson} lessonId={lesson?.id ?? null} />;
  const active = teaching === 'geste' || (question?.kind === 'turn' && !verdict);
  const title = teaching === 'geste' ? 'À toi de tourner' : !question ? 'Nouveau mouvement'
    : question.kind === 'turn' ? (question.moves.length > 1 ? 'Fais la suite' : <>Fais <b>{question.moves[0]}</b></>)
      : question.kind === 'name' ? 'Quel est ce mouvement ?' : <>Lequel est <b>{question.move}</b> ?</>;
  const quit = <Icon name="close" />;
  return (
    <div class={`page lesson ${verdict ? 'judged' : ''}`}>
      <header class="bar">
        {session.log.length ? <Confirm class="round quit" ask="Quitter ?" onConfirm={() => go('learn')}>{quit}<span class="sr">Quitter la leçon</span></Confirm>
          : <a class="round quit" href="#/learn" aria-label="Quitter la leçon">{quit}</a>}
        <div class="lesson-bar" role="progressbar" aria-label="Avancée de la leçon" aria-valuemin={0} aria-valuemax={session.total} aria-valuenow={session.done}><i style={{ transform: `scaleX(${session.done / session.total})` }} /></div>
      </header>
      <div class="main lesson-main">
      <h1 class="ask">{title}</h1>
      <div class={`lesson-stage panel ${active ? 'active' : ''} ${question?.kind === 'pick' ? 'short' : question?.kind === 'turn' || teaching === 'geste' ? 'tall' : ''}`}>
        <CubeView n={3} colors={colors} state={START} onReady={(c) => { cube.current = c; setReady(!!c); }} label="Cube 3D" onTurn={active ? (m) => turn(m) : undefined} />
      </div>
      <div class="lesson-side">
      {ready === false && <p class="verdict ko">Cette leçon a besoin de la 3D, qui ne marche pas sur ce navigateur.</p>}

      {teaching && <div class="teach">
        {teaching === 'geste' ? <p class="say">{shown ? <><b>{shown}</b> {sentence(shown)}</> : live ? 'Tourne ton cube, ou glisse ton doigt sur celui de l’écran.' : 'Glisse ton doigt sur le cube pour tourner une couche.'}</p> : <>
          <p class="say" aria-live="polite">{shown && <><b>{shown}</b> {sentence(shown)}</>}</p>
          <div class="two">{(teaching.endsWith('2') ? [teaching.slice(0, -1), teaching] : [teaching, `${teaching}'`]).map((m) => (
            <button key={m} class="btn move-btn" aria-pressed={shown === m} onClick={() => show(m)}>{m}</button>
          ))}</div>
        </>}
        <p class="hint">{teaching === 'geste' ? 'À côté du cube, ton doigt le fait pivoter pour voir derrière. Deux appuis à côté : vue de départ.' : 'Le devant du cube est la face verte, à gauche sur l’image.'}</p>
        <button class="btn primary wide tall-btn" onClick={forward}>Continuer</button>
      </div>}

      {question?.kind === 'name' && <>
        <button class="btn small again" onClick={() => demo(question.move)}><Icon name="undo" />Revoir</button>
        <div class="choices">{question.options.map((o) => (
          <button key={o} class={`btn move-btn ${mark(verdict, o)}`} disabled={!!verdict && !mark(verdict, o)} onClick={() => reply(o === question.move, question.move, o)}>{o}<Tick verdict={verdict} option={o} /></button>
        ))}</div>
      </>}
      {question?.kind === 'pick' && <div class="choices">{question.options.map((o) => (
        <button key={o} class={`btn icon-choice ${mark(verdict, o)}`} disabled={!!verdict && !mark(verdict, o)} aria-label={sentence(o)} onClick={() => reply(o === question.move, question.move, o)}>
          <MoveIcon move={parseMove(o, 3)} n={3} colors={colors} />{verdict && <strong>{o}</strong>}<Tick verdict={verdict} option={o} />
        </button>
      ))}</div>}
      {question?.kind === 'turn' && <>
        {question.moves.length > 1 && <p class="steps" aria-label={`${step} faits sur ${question.moves.length}`}>{question.moves.map((m, i) => <span key={i} class={i < step ? 'done' : i === step ? 'now' : ''}>{m}</span>)}</p>}
        <div role="status">{!verdict && <Kubo pose="prof"><span>{shown ? <>Tu as tourné une autre couche (<b>{shown}</b>). Réessaie, ça ne compte pas.</> : byCube ? 'Tourne ton cube : blanc en haut, vert devant.' : live ? 'Au doigt : ton cube connecté ne voit pas les tranches.' : 'Glisse ton doigt sur la couche à tourner.'}</span></Kubo>}</div>
      </>}

      </div>
      {verdict && <div class={`feedback ${verdict.ok ? 'ok' : 'ko'}`}>
        <Kubo pose={verdict.ok ? 'joie' : 'triste'} />
        <div role="status">
          <strong><Icon name={verdict.ok ? 'check' : 'close'} />{verdict.ok ? 'Juste' : question!.kind === 'turn' ? `Raté : tu as fait ${verdict.given}, il fallait ${verdict.move}` : question!.kind === 'pick' ? `Raté : tu as choisi ${verdict.given}, pas ${verdict.move}` : `Raté, c’était ${verdict.move}`}</strong>
          {(question!.kind !== 'turn' || question!.moves.length === 1 || !verdict.ok) && <p>{sentence(verdict.move)}</p>}
        </div>
        <button ref={next} class="btn primary wide" onClick={forward}>Continuer</button>
      </div>}
      </div>
    </div>
  );
}

const mark = (v: Verdict | null, option: string) => (!v ? '' : option === v.move ? 'right' : option === v.given ? 'wrong' : '');
const Tick = ({ verdict, option }: { verdict: Verdict | null; option: string }) => {
  const m = mark(verdict, option);
  return m ? <Icon name={m === 'right' ? 'check' : 'close'} /> : null;
};

function Result({ session, review, lessonId }: { session: Session; review: boolean; lessonId: string | null }) {
  const best = useStore((d) => d.learn.stars), following = nextLesson(best), first = session.total - session.missed;
  const wrong = [...new Set(session.log.filter(([, ok]) => !ok).map(([m]) => m))];
  const tooSoon = useTooSoon();
  return (
    <div class="page result">
      <div class="main panel scroll">
      <Kubo pose={review || stars(session) === 3 ? 'championne' : 'joie'} />
      <h1>{review ? 'Révision terminée' : 'Leçon terminée'}</h1>
      {!review && <Stars n={stars(session)} />}
      <p class="score"><strong>{first} sur {session.total}</strong> du premier coup</p>
      {!review && lessonId && best[lessonId] > stars(session) && <p class="hint">Ton meilleur résultat reste {plural(best[lessonId], 'étoile')}.</p>}
      {wrong.length > 0 && <section><h2>À revoir</h2><ul class="wrong">{wrong.map((m) => <li key={m}><b>{m}</b> {sentence(m)}</li>)}</ul></section>}
      <div class="stack" onClickCapture={(e) => { if (tooSoon()) { e.preventDefault(); e.stopPropagation(); } }}>
        <a class="btn primary wide tall-btn" href={`#/learn/${following?.id ?? 'revision'}`} onClick={(e) => { if (review && !following) { e.preventDefault(); go('learn'); } }}>{following ? `Leçon suivante : ${following.name}` : review ? 'Terminé' : 'Réviser'}</a>
        <a class="btn wide" href="#/learn">Retour au parcours</a>
      </div>
      </div>
    </div>
  );
}
