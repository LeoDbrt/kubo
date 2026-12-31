import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyAlg, FACE_NAMES, isSolved, solved, type State } from '../cube/cube.ts';
import { recognise } from '../cube/recognise.ts';
import { solve2 } from '../cube/solve2.ts';
import { prepareSolver, solve3x3 } from '../cube/solver.ts';
import { normalize } from '../cube/goals.ts';
import type { Cube3D } from '../render/cube3d.ts';
import { wcaColors } from '../render/colors.ts';
import { CaseDiagram, Net } from '../render/diagram.tsx';
import { parseMove, tokenize } from '../cube/moves.ts';
import type { RGB } from '../scan/colors.ts';
import { decode, type Decoded } from '../scan/decode.ts';
import { validate } from '../scan/validate.ts';
import { newId, update, useStore } from '../store/store.ts';
import { CubeView } from './CubeView.tsx';
import { Icon } from './icons.tsx';
import { Confirm, Page, Segmented, Sheet } from './kit.tsx';
import { Kubo } from './Kubo.tsx';
import { modifyLast, MoveKeys } from './MoveKeys.tsx';
import { Player } from './Player.tsx';

/** Ordre de scan : on fait le tour du cube, puis le dessus et le dessous. Indices de face U R F D L B. */
const STEPS: { face: number; name: string; up: number; how: string }[] = [
  { face: 2, name: 'verte', up: 0, how: 'Commence avec le blanc en haut.' },
  { face: 1, name: 'rouge', up: 0, how: 'Tourne le cube pour voir la face de droite.' },
  { face: 5, name: 'bleue', up: 0, how: 'Continue dans le même sens.' },
  { face: 4, name: 'orange', up: 0, how: 'Continue dans le même sens.' },
  { face: 0, name: 'blanche', up: 5, how: 'Montre le dessus, bleu vers le haut.' },
  { face: 3, name: 'jaune', up: 2, how: 'Montre le dessous, vert vers le haut.' },
];
const COLOR_NAMES = ['blanc', 'rouge', 'vert', 'jaune', 'orange', 'bleu'];
/** Consignes des cubes pairs, qui n'ont pas de centre pour se repérer. */
const EVEN = ['Tiens le cube comme tu veux, et garde le même haut pour les quatre premières faces.', 'Tourne le cube pour voir la face de droite.', 'Continue dans le même sens.', 'Continue dans le même sens.', 'Reviens à la première face, puis bascule le dessus vers toi.', 'Reviens à la première face, puis bascule le dessous vers toi.'];
type Stage = { step: 'home' } | { step: 'camera'; n: number } | { step: 'edit'; n: number; state: State; read?: Decoded } | { step: 'cube'; n: number; state: State };

export function ScanPage() {
  const [stage, setStage] = useState<Stage>({ step: 'home' });
  const [n, setN] = useState(3);
  const saved = useStore((d) => d.cubes), colors = wcaColors(useStore((d) => d.settings.palette));
  const home = () => setStage({ step: 'home' });

  if (stage.step === 'camera') return <Camera n={stage.n} colors={colors} onCancel={home} onDone={(read) => setStage({ step: 'edit', n: stage.n, state: read.state, read })} />;
  if (stage.step === 'edit') return <Edit n={stage.n} start={stage.state} read={stage.read} onRescan={() => setStage({ step: 'camera', n: stage.n })} colors={colors} onCancel={home} onDone={(state) => setStage({ step: 'cube', n: stage.n, state })} />;
  if (stage.step === 'cube') return <Lab n={stage.n} start={stage.state} colors={colors} onClose={home} onEdit={(state) => setStage({ step: 'edit', n: stage.n, state })} />;
  return (
    <Page title="Scan" bare>
      <div class="main scroll split" data-scroll>
      <div class="panel stay scan-home">
      <p class="about">Montre les six faces de ton cube à la caméra pour le retrouver ici en 3D. Tu peux ensuite le tourner, reconnaître le cas ou voir la solution. Les images ne quittent pas ton téléphone.</p>
      <Segmented label="Taille du cube" value={n} onChange={setN} options={[2, 3, 4, 5, 6, 7].map((k) => [k, `${k}×${k}`])} />
      <button class="btn primary wide tall-btn" onClick={() => setStage({ step: 'camera', n })}><Icon name="camera" />Scanner un {n}×{n}</button>
      <div class="two">
        <button class="btn" onClick={() => setStage({ step: 'edit', n, state: solved(n) })}><Icon name="edit" />Colorier à la main</button>
        <button class="btn" onClick={() => setStage({ step: 'cube', n, state: solved(n) })}><Icon name="view" />Cube résolu</button>
      </div>
      {n > 3 && <p class="hint">La solution complète n’est disponible que pour le 2×2 et le 3×3.</p>}
      </div>
      <div class="panel">
      <section>
        <h2>Cubes enregistrés</h2>
        {!saved.length && <Kubo pose="cherche">Aucun pour l’instant. Après un scan, enregistre le cube pour le retrouver ici.</Kubo>}
        <div class="rows">{saved.map((c) => {
          const state = Uint8Array.from(c.state, (x) => FACE_NAMES.indexOf(x));
          return (
            <div key={c.id} class="row">
              <button class="row-link" onClick={() => setStage({ step: 'cube', n: c.n, state })}>
                <Net state={state} n={c.n} colors={colors} /><span class="row-main"><span class="row-name">{c.name}</span><small>{c.n}×{c.n}, {new Date(c.d).toLocaleDateString('fr-FR')}</small></span>
              </button>
              <Confirm class="icon-btn ghost" ask="Sûr ?" onConfirm={() => update((d) => ({ cubes: d.cubes.filter((x) => x.id !== c.id) }))}><Icon name="trash" /></Confirm>
            </div>
          );
        })}</div>
      </section>
      </div>
      </div>
    </Page>
  );
}

/** Couleur médiane du milieu de chaque case d'un carré de l'image. */
function sample(ctx: CanvasRenderingContext2D, size: number, n: number): RGB[] {
  const { data } = ctx.getImageData(0, 0, size, size), cell = size / n, out: RGB[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const px: number[][] = [[], [], []];
    const step = Math.max(1, Math.floor(cell / 24));
    for (let y = (r + 0.32) * cell; y < (r + 0.68) * cell; y += step) for (let x = (c + 0.32) * cell; x < (c + 0.68) * cell; x += step) {
      const i = (Math.floor(y) * size + Math.floor(x)) * 4;
      px[0].push(data[i]); px[1].push(data[i + 1]); px[2].push(data[i + 2]);
    }
    out.push(px.map((v) => v.sort((a, b) => a - b)[v.length >> 1]) as RGB);
  }
  return out;
}

/** Vrai si les deux prises montrent la même face (double appui, cube pas encore tourné). */
export const sameFace = (a: RGB[], b: RGB[]) => a.every((c, i) => c.every((v, j) => Math.abs(v - b[i][j]) < 22));

const SIZE = 360;
/** Part de l'image couverte par le cadre. */
const FRAME = 0.78;

function Camera({ n, colors, onDone, onCancel }: { n: number; colors: string[]; onDone: (d: Decoded) => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement | null>(null);
  const [faces, setFaces] = useState<RGB[][]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState<RGB[]>([]);
  const [twice, setTwice] = useState(false);
  const step = STEPS[faces.length];
  canvas.current ??= Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });

  useEffect(() => {
    let stream: MediaStream | null = null, over = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(window.isSecureContext ? 'Ce navigateur ne donne pas accès à la caméra.' : 'La caméra en direct a besoin d’une adresse sécurisée (https).');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
        if (over) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
        await video.current!.play();
        setReady(true);
      } catch (e) {
        const name = (e as Error).name;
        if (!over) setError(name === 'NotAllowedError' ? 'L’accès à la caméra est refusé. Autorise-la dans les réglages de Safari pour ce site.' : name === 'NotFoundError' ? 'Aucune caméra trouvée.' : 'La caméra ne démarre pas. Une autre app l’utilise peut-être.');
      }
    })();
    return () => { over = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const grab = (src: CanvasImageSource, w: number, h: number): RGB[] => {
    const side = Math.min(w, h) * FRAME, ctx = canvas.current!.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(src, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return sample(ctx, SIZE, n);
  };
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => { const v = video.current; if (v?.videoWidth) setLive(grab(v, v.videoWidth, v.videoHeight)); }, 160);
    return () => clearInterval(t);
  }, [ready]);

  const add = (rgb: RGB[]) => {
    const last = faces.at(-1);
    // On prévient une fois ; un second appui garde quand même la prise.
    if (last && !twice && sameFace(last, rgb)) return setTwice(true);
    setTwice(false);
    const next = [...faces, rgb];
    if (next.length < 6) return setFaces(next);
    onDone(decode(next, STEPS.map((s) => s.face), n));
  };
  const photo = async (file?: File) => {
    if (!file) return;
    try { const img = await createImageBitmap(file, { imageOrientation: 'from-image' }); add(grab(img, img.width, img.height)); img.close(); } catch { setError('Cette photo est illisible. Essaie avec une autre.'); }
  };
  const odd = n % 2 === 1;
  return (
    <Page title={`Face ${faces.length + 1} sur 6`} bare actions={<button class="round" aria-label="Annuler le scan" onClick={onCancel}><Icon name="close" /></button>}>
      <div class="main scroll split camera">
      <div class="scan-guide panel">
        <i class="sw" style={{ background: colors[step.face] }} />
        <p><strong>{odd ? `Face ${step.name}` : ['Devant', 'Droite', 'Derrière', 'Gauche', 'Dessus', 'Dessous'][faces.length]}</strong>{odd ? step.how : EVEN[faces.length]}{odd && <small>Centre {COLOR_NAMES[step.face]}, avec le {COLOR_NAMES[step.up]} en haut.</small>}</p>
      </div>
      <div class="cam stay">
        <video ref={video} playsInline muted aria-label="Image de la caméra" />
        {error ? <p class="cam-error">{error} Tu peux prendre une photo de chaque face à la place, en la cadrant au centre.</p>
          : <div class="cam-grid" style={{ '--n': n, width: `${FRAME * 100}%` }}>{Array.from({ length: n * n }, (_, i) => <i key={i}><b style={live[i] && { background: `rgb(${live[i].join()})` }} /></i>)}</div>}
      </div>
      <div class="panel">
      <div class="scan-dots" aria-hidden="true">{STEPS.map((s, i) => <i key={i} class={i < faces.length ? 'on' : ''} style={i < faces.length && odd ? { background: colors[s.face] } : undefined} />)}</div>
      <div class="scan-actions">
        <button class="btn" disabled={!faces.length} onClick={() => { setTwice(false); setFaces(faces.slice(0, -1)); }}><Icon name="undo" />Refaire</button>
        {error ? (
          <label class="btn primary file"><Icon name="camera" />Photo<input key={faces.length} type="file" accept="image/*" capture="environment" onChange={(e) => void photo(e.currentTarget.files?.[0])} /></label>
        ) : <button class="btn primary" disabled={!ready} onClick={() => { const v = video.current!; add(grab(v, v.videoWidth, v.videoHeight)); }}><Icon name="camera" />{ready ? 'Capturer' : 'Ouverture…'}</button>}
      </div>
      {twice && <p class="verdict ko" role="alert">C’est la même face que la précédente. Tourne le cube, puis capture à nouveau.</p>}
      <p class="hint">Remplis le cadre avec la face, et évite les reflets. Tu pourras corriger les couleurs à la fin.</p>
      </div>
      </div>
    </Page>
  );
}

function Edit({ n, start, read, colors, onDone, onCancel, onRescan }: { n: number; start: State; read?: Decoded; onRescan: () => void; colors: string[]; onDone: (s: State) => void; onCancel: () => void }) {
  const [state, setState] = useState(start);
  useEffect(() => { if (n === 3) prepareSolver(); }, [n]);
  const [brush, setBrush] = useState(0);
  const [doubts, setDoubts] = useState(read?.doubts ?? []);
  const check = useMemo(() => validate(state, n), [state, n]);
  const counts = useMemo(() => { const c = new Array(6).fill(0); state.forEach((v) => c[v]++); return c as number[]; }, [state]);
  return (
    <Page title="Vérifie les couleurs" bare actions={<button class="round" aria-label="Annuler" onClick={onCancel}><Icon name="close" /></button>}>
      <div class="main scroll split">
      <div class="panel stay net-stage">
      {read?.unsure ? <p class="verdict ko" role="alert">La lecture est trop incertaine. Refais le scan sans reflet, une face à la fois.</p>
        : doubts.length > 0 && <p class="verdict" role="alert">{doubts.length === 1 ? 'Une case à vérifier : compare la case entourée avec ton cube.' : `${doubts.length} cases à vérifier : compare les cases entourées avec ton cube.`}</p>}
      <p class="hint">Choisis une couleur, puis touche les autocollants à corriger.</p>
      <Net state={state} n={n} colors={colors} marks={doubts} onTap={(i) => {
        // Les centres fixes d'un cube impair ne se changent pas.
        if (n % 2 && i % (n * n) === (n * n - 1) / 2) return;
        const next = state.slice(); next[i] = brush; setState(next); setDoubts(doubts.filter((d) => d !== i));
      }} />
      </div>
      <div class="panel">
      <div class="brushes" role="group" aria-label="Couleur">
        {colors.map((c, f) => <button key={f} aria-pressed={brush === f} aria-label={COLOR_NAMES[f]} onClick={() => setBrush(f)}><i style={{ background: c }} /><small class={counts[f] === n * n ? '' : 'ko'}>{counts[f]}/{n * n}</small></button>)}
      </div>
      <p class={`verdict ${check.ok ? 'ok' : 'ko'}`} role="status">{check.ok ? <><Icon name="check" />Ce cube peut exister.</> : check.reason}</p>
      {check.fixed && <button class="btn wide" onClick={() => setState(check.fixed!)}>Remettre la face dans le bon sens</button>}
      {read && <button class="btn wide" onClick={onRescan}><Icon name="camera" />Refaire le scan</button>}
      <button class="btn primary wide" disabled={!check.ok} onClick={() => onDone(state)}>Voir en 3D</button>
      </div>
      </div>
    </Page>
  );
}

/** Le cube scanné : on le tourne librement, on cherche le cas ou la solution. */
function Lab({ n, start, colors, onClose, onEdit }: { n: number; start: State; colors: string[]; onClose: () => void; onEdit: (s: State) => void }) {
  const [words, setWords] = useState<string[]>([]);
  const [depth, setDepth] = useState('');
  const [solution, setSolution] = useState<{ alg: string; from: State } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cube = useRef<Cube3D | null>(null), anim = useRef(0);
  const state = useMemo(() => applyAlg(start, words.join(' '), n), [start, words, n]);
  const matches = useMemo(() => (n < 6 ? recognise(state, n) : []), [state, n]);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const write = (next: string[]) => {
    cancelAnimationFrame(anim.current);
    const before = applyAlg(start, words.join(' '), n), added = next.length === words.length + 1;
    setWords(next); setNote(null);
    if (!added) return cube.current?.setState(applyAlg(start, next.join(' '), n));
    const move = parseMove(next.at(-1)!, n), t0 = performance.now();
    cube.current?.setState(before);
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 220);
      cube.current?.preview(move, t);
      if (t < 1) anim.current = requestAnimationFrame(step); else cube.current?.commit(move);
    };
    anim.current = requestAnimationFrame(step);
  };
  const solve = async () => {
    setBusy(true);
    try {
      const s = normalize(state, n), alg = n === 2 ? solve2(s) : await solve3x3(s);
      if (alg == null) setNote('Ce cube n’a pas de solution. Vérifie les couleurs.');
      else setSolution({ alg, from: state });
    } catch { setNote('La recherche a échoué. Réessaie.'); }
    setBusy(false);
  };
  const save = () => {
    const name = `Cube du ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    update((d) => ({ cubes: [{ id: newId(), name, n, d: Date.now(), state: Array.from(state, (v) => FACE_NAMES[v]).join('') }, ...d.cubes] }));
    setNote('Cube enregistré.');
  };
  const done = isSolved(state, n);
  return (
    <Page title={`Mon ${n}×${n}`} bare actions={<button class="round" aria-label="Fermer" onClick={onClose}><Icon name="close" /></button>}>
      <div class="main scroll split">
      <div class="lab-stage panel stay"><CubeView n={n} colors={colors} state={state} onReady={(c) => { cube.current = c; c?.setState(state); }} label="Ton cube en 3D" /></div>
      <div class="panel">
      <p class="alg typed">{words.length ? words.join(' ') : <span class="hint">Tourne-le avec les touches ci-dessous.</span>}</p>
      <div class="two">
        {n < 4 && <button class="btn primary" disabled={done || busy} onClick={solve}>{busy ? 'Recherche…' : done ? 'Résolu' : 'Voir la solution'}</button>}
        <button class="btn" onClick={save}>Enregistrer</button>
        <button class="btn" onClick={() => onEdit(state)}>Couleurs</button>
      </div>
      {note && <p class="verdict" role="status">{note}</p>}
      <MoveKeys n={n} depth={depth} setDepth={setDepth} onMove={(m) => write([...words, m])} onModify={(m) => write(modifyLast(words, m))} onBack={() => write(words.slice(0, -1))} />
      {matches.length > 0 && (
        <section>
          <h2>Cas reconnu</h2>
          <div class="rows">{matches.map((m) => (
            <a key={m.case.id} class="row link" href={`#/case/${m.case.id}`}>
              <CaseDiagram set={m.set} alg={m.case.algs[0]} colors={libraryColors(colors)} />
              <span class="row-main"><span class="row-name">{m.set.family ?? m.set.name} · {m.case.name}</span><span class="alg">{m.case.algs[0].alg}</span>{m.rotation && <small>Tiens d’abord le cube autrement : {m.rotation}</small>}</span>
            </a>
          ))}</div>
        </section>
      )}
      </div>
      </div>
      {solution && <Sheet title={`${tokenize(solution.alg).length} mouvements`} onClose={() => setSolution(null)} tall><Player n={n} alg={solution.alg} start={solution.from} colors={colors} /></Sheet>}
    </Page>
  );
}
/** Le schéma d'un cas reste jaune en haut, comme dans la bibliothèque. */
const libraryColors = (c: string[]) => [c[3], c[1], c[5], c[0], c[4], c[2]];
