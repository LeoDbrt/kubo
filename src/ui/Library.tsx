import { useMemo, useState } from 'preact/hooks';
import { SETS } from '../data/library.ts';
import type { AlgSet, Level } from '../data/types.ts';
import { caseColors } from '../render/colors.ts';
import { CaseDiagram } from '../render/diagram.tsx';
import { countLearned } from '../store/algs.ts';
import { useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { Page, plural, Ribbons } from './kit.tsx';
import { Kubo } from './Kubo.tsx';

const LEVELS: [Level, string][] = [['Intermédiaire', 'vert'], ['Avancé', 'bleu'], ['Expert', 'rouge']];
let lastCube = 3;

/** Un cas représentatif pour illustrer chaque set. */
const COVER: Record<string, number> = { f2l: 3, oll: 20, pll: 6, coll: 14, wv: 3, sv: 4, cll2: 12, oll4: 0, pll4: 0, l2c5: 3, l2e5: 3 };

export function Library() {
  const [n, setN] = useState(lastCube);
  const progress = useStore((d) => d.progress), palette = useStore((d) => d.settings.palette);
  const colors = caseColors(palette);
  const sets = SETS.filter((s) => s.n === n);
  const choose = (k: number) => { lastCube = k; setN(k); };

  return (
    <Page title="Algorithmes" actions={<><a class="round" href="#/videos" aria-label="Vidéos"><Icon name="video" /></a><a class="round" href="#/search" aria-label="Rechercher"><Icon name="search" /></a></>}
      tabs={<Ribbons label="Taille du cube" tabs={[2, 3, 4, 5, 6, 7].map((k) => ({ label: `${k}×${k}`, on: k === n, onClick: () => choose(k), mark: (
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
          {Array.from({ length: k * k }, (_, i) => <rect key={i} x={(i % k) * (24 / k) + 0.6} y={Math.floor(i / k) * (24 / k) + 0.6} width={24 / k - 1.2} height={24 / k - 1.2} rx={4 / k} fill="currentColor" />)}
        </svg>) }))} />}>
      {LEVELS.map(([level, tone]) => {
        const mine = sets.filter((s) => s.level === level && !s.family), family = sets.filter((s) => s.level === level && s.family);
        if (!mine.length && !family.length) return null;
        return (
          <section key={level}>
            <h2>{level}</h2>
            <div class="sets">
              {mine.map((s) => {
                const done = countLearned(s, progress), cover = s.cases[COVER[s.id] ?? 0];
                return (
                  <a key={s.id} class={`badge ${tone}`} href={`#/set/${s.id}`}>
                    <span class="badge-art"><CaseDiagram set={s} alg={cover.algs[0]} colors={colors} /></span>
                    <strong>{s.name}</strong><span class="badge-text"><small>{done ? `${done} sur ${s.cases.length} appris` : plural(s.cases.length, 'cas', 'cas')}</small></span>
                    <Progress done={done} total={s.cases.length} />
                  </a>
                );
              })}
            </div>
            {family.length > 0 && <Family sets={family} colors={colors} progress={progress} />}
          </section>
        );
      })}
    </Page>
  );
}

const Progress = ({ done, total }: { done: number; total: number }) => (done ? <span class="progress" style={{ '--p': done / total }} /> : null);

function Family({ sets, colors, progress }: { sets: AlgSet[]; colors: string[]; progress: Record<string, 'learning' | 'learned'> }) {
  return (
    <div class="family">
      <h3>ZBLL <small>{sets.reduce((a, s) => a + s.cases.length, 0)} cas en 7 sets</small></h3>
      <div class="family-grid">
        {sets.map((s) => (
          <a key={s.id} href={`#/set/${s.id}`}>
            <CaseDiagram set={{ ...s, goal: 'oll' }} alg={s.cases[0].algs[0]} colors={colors} />
            <strong>{s.short}</strong><small>{countLearned(s, progress)}/{s.cases.length}</small>
          </a>
        ))}
      </div>
    </div>
  );
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function Search() {
  const [q, setQ] = useState('');
  const palette = useStore((d) => d.settings.palette);
  const hits = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    // « perm T », « 4x4 parité », « oll 21 » ou un bout d'algorithme.
    const alg = q.replace(/[()\s]/g, '');
    return SETS.flatMap((set) => set.cases.map((c) => ({ set, c }))).filter(({ set, c }) => {
      const perm = set.id.startsWith('pll') ? 'perm' : '';
      const name = plain(`${set.name} ${set.short} ${c.group} ${c.name} ${set.n}x${set.n} ${set.n}×${set.n} ${perm}`).split(/\s+/);
      return words.every((w) => name.some((x) => (w.length > 2 ? x.startsWith(w) : x === w)))
        || (alg.length > 3 && /^[RLUDFBrludfbMESxyzw2'’-]+$/.test(alg) && c.algs.some((a) => a.alg.replace(/[()\s]/g, '').includes(alg)));
    }).sort((a, b) => Number(b.set.n === 3) - Number(a.set.n === 3)).slice(0, 60);
  }, [q]);
  return (
    <Page title="Rechercher" back="algos">
      <input class="field" type="search" autofocus placeholder="Perm T, OLL 21, R U R' U'…" value={q} onInput={(e) => setQ(e.currentTarget.value)} aria-label="Rechercher" autocapitalize="off" autocorrect="off" spellcheck={false} />
      <div class="rows">
        {hits.map(({ set, c }) => (
          <a key={c.id} class="row link" href={`#/case/${c.id}`}>
            <CaseDiagram set={set} alg={c.algs[0]} colors={caseColors(palette)} />
            <span class="row-main"><span class="row-name">{set.name} · {c.name}</span><span class="alg">{c.algs[0].alg}</span></span>
          </a>
        ))}
      </div>
      {!hits.length && <Kubo pose="cherche">{q.trim() ? 'Aucun cas trouvé. Essaie le nom d’un set, un numéro ou un bout d’algorithme.' : 'Donne-moi un nom, un numéro ou un bout d’algorithme.'}</Kubo>}
    </Page>
  );
}
