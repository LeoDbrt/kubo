import { useEffect, useMemo, useState } from 'preact/hooks';
import { checkAlg } from '../cube/check.ts';
import type { Slot } from '../cube/goals.ts';
import { invertAlg, tokenize } from '../cube/moves.ts';
import { caseById } from '../data/library.ts';
import type { Alg, AlgSet, Case } from '../data/types.ts';
import { caseColors } from '../render/colors.ts';
import { CaseDiagram } from '../render/diagram.tsx';
import { addCustom, algsOf, prefer, removeCustom, setStatus, useChosen } from '../store/algs.ts';
import { ao, best, format } from '../store/stats.ts';
import { useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { Confirm, go, Page, plural, Segmented, Sheet } from './kit.tsx';
import { modifyLast, MoveKeys } from './MoveKeys.tsx';
import { Player } from './Player.tsx';
import { SLOT_NAMES } from './SetPage.tsx';

export function CasePage({ id, slot: urlSlot }: { id: string; slot?: string }) {
  const found = caseById.get(id);
  const [slot, setSlot] = useState<Slot>((urlSlot as Slot) || 'FR');
  const [editing, setEditing] = useState(false);
  const palette = useStore((d) => d.settings.palette), custom = useStore((d) => d.custom), status = useStore((d) => d.progress[id]);
  const all = useStore((d) => d.solves);
  const pick = useChosen();
  const solves = useMemo(() => all.filter((s) => s.k === id), [all, id]);
  if (!found) return <Page title="Introuvable" back="algos"><p class="empty">Ce cas n’existe pas.</p></Page>;
  const { set, case: c } = found, colors = caseColors(palette);
  const where = set.goal === 'f2l' ? slot : undefined;
  const current = pick(c, where), list = algsOf(c, custom, where), at = set.cases.indexOf(c);
  const jump = (d: number) => go(`case/${set.cases[at + d].id}${where && where !== 'FR' ? `/${where}` : ''}`, true);

  return (
    <Page title={c.name} bare back={`set/${set.id}`} actions={<>
      <button class="round" aria-label="Cas précédent" disabled={at === 0} onClick={() => jump(-1)}><Icon name="back" /></button>
      <button class="round" aria-label="Cas suivant" disabled={at === set.cases.length - 1} onClick={() => jump(1)}><Icon name="next" /></button>
    </>}>
      <div class="main scroll split case" data-scroll>
      <div class="panel">
      <div class="case-top">
        <CaseDiagram set={set} alg={current} colors={colors} />
        <div>
          <p class="muted">{set.name} · {c.group}</p>
          <Segmented label="Statut" value={status ?? 'none'} onChange={(v) => setStatus(id, v === 'none' ? null : v)} options={[['none', 'Non appris'], ['learning', 'En cours'], ['learned', 'Appris']]} />
        </div>
      </div>
      {where && (
        <div class="slots" role="group" aria-label="Position de la paire">
          {SLOT_NAMES.map(([s, label]) => <button key={s} aria-pressed={s === slot} onClick={() => setSlot(s)}>{label}</button>)}
        </div>
      )}
      </div>
      <Player key={`${id}${where ?? ''}`} n={set.n} alg={current.alg} colors={colors} />
      <div class="panel">
      <section>
        <h2>{list.length > 1 ? 'Solutions' : 'Solution'}</h2>
        <div class="solutions">
          {list.map((a) => (
            <div key={a.alg} class="solution">
              <button aria-pressed={a.alg === current.alg} onClick={() => prefer(c, a)}><span class="radio" /><span class="alg">{a.alg}</span><small>{plural(tokenize(a.alg).length, 'mvt')}</small></button>
              {a.custom && <Confirm class="icon-btn ghost" ask="Sûr ?" onConfirm={() => removeCustom(c, a)}><Icon name="trash" /></Confirm>}
            </div>
          ))}
          <button class="btn wide" onClick={() => setEditing(true)}><Icon name="plus" />Ajouter ma solution</button>
        </div>
      </section>
      <section>
        <h2>Mise en place</h2>
        <p class="hint">Cube résolu, jaune en haut et bleu devant, fais ces mouvements pour obtenir le cas.</p>
        <p class="alg setup">{invertAlg(current.alg)}</p>
      </section>
      <section>
        <h2>Tes temps</h2>
        {solves.length ? (
          <a class="times-link" href={`#/stats/${id}`}>
            <span><small>Meilleur</small>{format(best(solves))}</span><span><small>Moy. de 5</small>{format(ao(solves, 5))}</span><span><small>Essais</small>{solves.length}</span><Icon name="next" />
          </a>
        ) : <p class="hint">Aucun temps pour ce cas. Ils apparaîtront ici après un entraînement.</p>}
      </section>
      </div>
      </div>
      {editing && <AlgEditor set={set} c={c} reference={{ ...c.algs.find((a) => a.slot === where)! }} colors={colors} onClose={() => setEditing(false)} />}
    </Page>
  );
}

function AlgEditor({ set, c, reference, colors, onClose }: { set: AlgSet; c: Case; reference: Alg; colors: string[]; onClose: () => void }) {
  const [text, setText] = useState('');
  const [depth, setDepth] = useState('');
  const words = tokenize(text), write = (w: string[]) => setText(w.join(' '));
  const check = useMemo(() => checkAlg(set, reference, text), [text]);
  const save = (alg: string) => { addCustom(c, { alg, ...(reference.slot && { slot: reference.slot }) }); onClose(); };
  useEffect(() => { if (!text) setDepth(''); }, [text]);
  return (
    <Sheet title={`Ma solution · ${c.name}`} onClose={onClose}>
      <div class="editor">
        <div class="editor-top">
          <CaseDiagram set={set} alg={reference} colors={colors} />
          <textarea class="field alg" rows={3} value={text} placeholder="Utilise les touches ou écris ici" aria-label="Algorithme" autocapitalize="off" autocorrect="off" spellcheck={false} inputMode="none"
            onInput={(e) => setText(e.currentTarget.value)} />
        </div>
        <p class={`verdict ${!words.length ? '' : check.ok ? 'ok' : 'ko'}`} role="status">
          {!words.length ? 'La vérification se fait pendant que tu écris.' : check.ok ? <><Icon name="check" />Cette solution résout bien le cas.</> : check.reason}
        </p>
        {check.fix && <button class="btn wide" onClick={() => setText(check.fix!)}>Corriger en <span class="alg">{check.fix}</span></button>}
        <MoveKeys n={set.n} depth={depth} setDepth={setDepth} onMove={(m) => write([...words, m])} onModify={(m) => write(modifyLast(words, m))} onBack={() => write(words.slice(0, -1))} />
        <button class="btn primary wide" disabled={!check.ok} onClick={() => save(text.trim())}>Enregistrer</button>
      </div>
    </Sheet>
  );
}
