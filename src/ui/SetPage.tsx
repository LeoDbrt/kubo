import { useState } from 'preact/hooks';
import type { Slot } from '../cube/goals.ts';
import { setById } from '../data/library.ts';
import type { Alg, AlgSet, Case } from '../data/types.ts';
import { caseColors } from '../render/colors.ts';
import { CaseDiagram } from '../render/diagram.tsx';
import { countLearned, cycleStatus, STATUS_LABEL, useChosen } from '../store/algs.ts';
import { setSettings, useStore, type Status } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { go, Page, plural, Ribbons, Sheet } from './kit.tsx';
import { Player } from './Player.tsx';

export const SLOT_NAMES: [Slot, string][] = [['FL', 'Avant gauche'], ['FR', 'Avant droite'], ['BL', 'Arrière gauche'], ['BR', 'Arrière droite']];
type Filter = 'all' | 'none' | Status;
const FILTERS: [Filter, string][] = [['all', 'Tous'], ['none', 'Non appris'], ['learning', 'En cours'], ['learned', 'Appris']];
const memory = new Map<string, { filter: Filter; slot: Slot }>();

export function SetPage({ id }: { id: string }) {
  const set = setById.get(id);
  const saved = memory.get(id);
  const [filter, setFilter] = useState<Filter>(saved?.filter ?? 'all');
  const [slot, setSlot] = useState<Slot>(saved?.slot ?? 'FR');
  const [playing, setPlaying] = useState<{ c: Case; alg: Alg } | null>(null);
  const progress = useStore((d) => d.progress), palette = useStore((d) => d.settings.palette), practice = useStore((d) => d.settings.practice);
  const pick = useChosen();
  if (!set) return <Page title="Introuvable" back="algos"><p class="empty">Ce set n’existe pas.</p></Page>;
  memory.set(id, { filter, slot });
  const colors = caseColors(palette), isF2L = set.goal === 'f2l';
  const shown = set.cases.filter((c) => filter === 'all' || (progress[c.id] ?? 'none') === filter);

  return (
    <Page title={set.family ? `${set.family} ${set.short}` : set.name.length > 17 ? set.short : set.name} back="algos" tabs={<Ribbons label="Filtrer" tabs={FILTERS.map(([v, label]) => ({ label, on: v === filter, onClick: () => setFilter(v) }))} />} actions={
      <button class="btn primary small" onClick={() => {
        setSettings({ practice: { ...practice, groups: set.groups.map((g) => `${set.id}|${g}`), filter: 'all' } });
        go('timer/cases');
      }}><Icon name="timer" />S’entraîner</button>}>
      <p class="about">{set.about} <span class="muted">{countLearned(set, progress)} sur {plural(set.cases.length, 'cas', 'cas')} appris.</span></p>
      {isF2L && (
        <div class="slots" role="group" aria-label="Position de la paire">
          {SLOT_NAMES.map(([s, label]) => <button key={s} aria-pressed={s === slot} onClick={() => setSlot(s)}>{label}</button>)}
        </div>
      )}
      {set.groups.map((g) => {
        const list = shown.filter((c) => c.group === g);
        return list.length > 0 && (
          <section key={g}>
            {set.groups.length > 1 && <h2>{g}</h2>}
            <div class="rows cards">{list.map((c) => <CaseRow key={c.id} set={set} c={c} alg={pick(c, isF2L ? slot : undefined)} status={progress[c.id]} colors={colors} onPlay={(alg) => setPlaying({ c, alg })} />)}</div>
          </section>
        );
      })}
      {!shown.length && <p class="empty">Aucun cas ici. Touche la pastille d’un cas pour changer son statut.</p>}
      {playing && (
        <Sheet title={playing.c.name} onClose={() => setPlaying(null)} tall>
          <Player n={set.n} alg={playing.alg.alg} colors={colors} autoplay />
        </Sheet>
      )}
    </Page>
  );
}

function CaseRow({ set, c, alg, status, colors, onPlay }: { set: AlgSet; c: Case; alg: Alg; status?: Status; colors: string[]; onPlay: (a: Alg) => void }) {
  return (
    <div class="row">
      <a class="row-link" href={`#/case/${c.id}${alg.slot && alg.slot !== 'FR' ? `/${alg.slot}` : ''}`}>
        <CaseDiagram set={set} alg={alg} colors={colors} />
        <span class="row-main"><span class="row-name">{c.name}</span><span class="alg">{alg.alg}</span></span>
      </a>
      <StatusDot id={c.id} status={status} name={c.name} />
      <button class="icon-btn play" aria-label={`Voir ${c.name} en 3D`} onClick={() => onPlay(alg)}><Icon name="play" /></button>
    </div>
  );
}

export const StatusDot = ({ id, status, name }: { id: string; status?: Status; name: string }) => (
  <button class={`status ${status ?? 'none'}`} onClick={() => cycleStatus(id)} aria-label={`${name} : ${STATUS_LABEL[status ?? 'none']}. Changer`}><i /></button>
);
