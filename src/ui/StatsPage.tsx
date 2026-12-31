import { useMemo, useState } from 'preact/hooks';
import { ao, best, final, format, mean, median, mo3, stdev, type Solve } from '../store/stats.ts';
import { update, useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { Confirm, Entrainement, Page, Sheet } from './kit.tsx';
import { Kubo } from './Kubo.tsx';
import { labelOf } from './TimerPage.tsx';

/** Courbe des derniers temps ; les DNF laissent un trou. */
function Trend({ solves }: { solves: Solve[] }) {
  const pts = solves.slice(-60).map(final), ok = pts.filter(Number.isFinite);
  if (ok.length < 2) return null;
  const lo = Math.min(...ok), hi = Math.max(...ok), span = hi - lo || 1, W = 320, H = 120;
  const x = (i: number) => 8 + (i / (pts.length - 1)) * (W - 16), y = (v: number) => H - 14 - ((v - lo) / span) * (H - 28);
  let d = '', pen = false;
  pts.forEach((v, i) => { if (!Number.isFinite(v)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; });
  const iBest = pts.indexOf(lo);
  return (
    <figure class="trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Courbe des ${pts.length} derniers temps, de ${format(lo)} à ${format(hi)}`}>
        <path d={d} fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
        <circle cx={x(iBest)} cy={y(lo)} r="4.5" class="best" />
      </svg>
      <figcaption><span>Plus lent {format(hi)}</span><span>Meilleur {format(lo)}</span></figcaption>
    </figure>
  );
}

export function StatsPage({ k }: { k: string }) {
  const all = useStore((d) => d.solves);
  const solves = useMemo(() => all.filter((s) => s.k === k), [all, k]);
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(100);
  const current = solves.find((s) => s.id === open), label = labelOf(k), isCube = k.startsWith('cube:');
  const days = useMemo(() => {
    const out = new Map<string, Solve[]>();
    for (const s of [...solves].reverse().slice(0, limit)) {
      const day = new Date(s.d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      out.set(day, [...(out.get(day) ?? []), s]);
    }
    return [...out];
  }, [solves, limit]);
  const set = (p: Solve['p']) => update((d) => ({ solves: d.solves.map((s) => (s.id === open ? { ...s, p } : s)) }));

  return (
    <Page title={label} bare back={isCube ? '' : `case/${k}`} tabs={isCube && <Entrainement on="stats" />}>
      {!solves.length ? <div class="main panel scroll pad-empty"><Kubo pose="cherche" /><p>Aucun temps enregistré.</p>{isCube && <a class="btn primary" href="#/timer">Faire un temps</a>}</div> : <div class="main scroll split" data-scroll>
        <div class="panel stay"><dl class="stats">
          {([['Meilleur', best(solves)], ['Moyenne de 3', mo3(solves)], ['Moyenne de 5', ao(solves, 5)], ['Moyenne de 12', ao(solves, 12)], ['Moyenne', mean(solves)], ['Médiane', median(solves)], ['Écart-type', stdev(solves)]] as const)
            .map(([name, v]) => <div key={name}><dt>{name}</dt><dd>{format(v)}</dd></div>)}
          <div><dt>Temps</dt><dd>{solves.length}</dd></div>
        </dl>
        <Trend solves={solves} /></div>
        <div class="panel">
        {days.map(([day, list]) => (
          <section key={day}>
            <h2>{day}</h2>
            <div class="history">{list.map((s) => (
              <button key={s.id} onClick={() => setOpen(s.id)}>
                <strong>{format(final(s))}{s.p === 2 ? '+' : ''}</strong><span class="alg">{s.s}</span>
                <time>{new Date(s.d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
              </button>
            ))}</div>
          </section>
        ))}
        {solves.length > limit && <button class="btn wide" onClick={() => setLimit(limit + 200)}>Voir plus ancien</button>}
        <Confirm class="btn danger wide" ask={`Appuie encore pour effacer ${solves.length} temps`} onConfirm={() => update((d) => ({ solves: d.solves.filter((s) => s.k !== k) }))}>Effacer tous ces temps</Confirm>
        </div>
      </div>}
      {current && (
        <Sheet title={format(final(current)) + (current.p === 2 ? '+' : '')} onClose={() => setOpen(null)}>
          {current.s && <p class="alg">{current.s}</p>}
          {current.i !== undefined && <p class="hint">Inspection : {format(current.i)} s</p>}
          <div class="after">
            <button class="chip" aria-pressed={current.p === 0} onClick={() => set(0)}>Normal</button>
            <button class="chip" aria-pressed={current.p === 2} onClick={() => set(2)}>+2</button>
            <button class="chip" aria-pressed={current.p === -1} onClick={() => set(-1)}>DNF</button>
          </div>
          <Confirm class="btn danger wide" ask="Appuie encore pour supprimer" onConfirm={() => { update((d) => ({ solves: d.solves.filter((s) => s.id !== current.id) })); setOpen(null); }}><Icon name="trash" />Supprimer ce temps</Confirm>
        </Sheet>
      )}
    </Page>
  );
}
