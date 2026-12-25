import type { Slot } from '../cube/goals.ts';
import type { Alg, AlgSet, Case } from '../data/types.ts';
import { get, update, useStore, type Status } from './store.ts';

const prefKey = (c: Case, slot?: Slot) => (slot ? `${c.id}@${slot}` : c.id);

export const algsOf = (c: Case, custom: Record<string, Alg[]>, slot?: Slot): (Alg & { custom?: boolean })[] => [
  ...c.algs.filter((a) => a.slot === slot),
  ...(custom[c.id] ?? []).filter((a) => a.slot === slot).map((a) => ({ ...a, custom: true })),
];
export function chosen(c: Case, preferred: Record<string, string>, custom: Record<string, Alg[]>, slot?: Slot): Alg {
  const all = algsOf(c, custom, slot);
  return all.find((a) => a.alg === preferred[prefKey(c, slot)]) ?? all[0];
}
export const useChosen = () => {
  const preferred = useStore((d) => d.preferred), custom = useStore((d) => d.custom);
  return (c: Case, slot?: Slot) => chosen(c, preferred, custom, slot);
};
export const prefer = (c: Case, a: Alg) => update((d) => ({ preferred: { ...d.preferred, [prefKey(c, a.slot)]: a.alg } }));

export function addCustom(c: Case, a: Alg) {
  update((d) => ({ custom: { ...d.custom, [c.id]: [...(d.custom[c.id] ?? []).filter((x) => x.alg !== a.alg || x.slot !== a.slot), a] } }));
  prefer(c, a);
}
export function removeCustom(c: Case, a: Alg) {
  update((d) => {
    const preferred = { ...d.preferred }, key = prefKey(c, a.slot);
    if (preferred[key] === a.alg) delete preferred[key];
    return { preferred, custom: { ...d.custom, [c.id]: (d.custom[c.id] ?? []).filter((x) => x.alg !== a.alg || x.slot !== a.slot) } };
  });
}

export const setStatus = (id: string, s: Status | null) =>
  update((d) => {
    const progress = { ...d.progress };
    if (s) progress[id] = s; else delete progress[id];
    return { progress };
  });
/** non appris → en cours → appris → non appris */
export const cycleStatus = (id: string) => {
  const s = get().progress[id];
  setStatus(id, !s ? 'learning' : s === 'learning' ? 'learned' : null);
};
export const STATUS_LABEL = { none: 'Non appris', learning: 'En cours', learned: 'Appris' } as const;
export const countLearned = (set: AlgSet, progress: Record<string, Status>) => set.cases.filter((c) => progress[c.id] === 'learned').length;
