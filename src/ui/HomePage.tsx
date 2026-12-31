import { useState } from 'preact/hooks';
import { SETS } from '../data/library.ts';
import algos from '../decor/algos.webp';
import couche from '../decor/couche.webp';
import chrono from '../decor/chrono.webp';
import debout from '../decor/debout.webp';
import lecons from '../decor/lecons.webp';
import cubes from '../decor/pieuvre-cubes.webp';
import joie from '../decor/pieuvre-joie.webp';
import { LESSONS, nextLesson } from '../learn/lessons.ts';
import { useLink } from '../smart/link.ts';
import { countLearned } from '../store/algs.ts';
import { best, format } from '../store/stats.ts';
import { useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { LiveCube } from './LiveCube.tsx';
import { SmartSheet } from './SmartSheet.tsx';
import '../home.css';

const TOTAL = SETS.reduce((n, s) => n + s.cases.length, 0);
const TOP = [['search', 'Chercher', 'search'], ['stats/cube:3', 'Stats', 'chart'], ['settings', 'Réglages', 'settings']] as const;
const DOCK = [['moves', 'Mouvements', 'turn'], ['timer/cases', 'Cas par cas', 'grid'], ['scan', 'Scan', 'scan'], ['videos', 'Vidéos', 'video']] as const;

/** L'accueil : le cube sur son socle, au bord de l'eau, et les trois grandes portes de l'app. */
export function HomePage() {
  const link = useLink(), [open, setOpen] = useState(false), on = link.status === 'on';
  const solves = useStore((d) => d.solves), progress = useStore((d) => d.progress), stars = useStore((d) => d.learn.stars);
  const learned = SETS.reduce((n, s) => n + countLearned(s, progress), 0), done = LESSONS.filter((l) => stars[l.id]).length;
  const next = nextLesson(stars), record = best(solves.filter((s) => s.k === 'cube:3'));
  return (
    <main class="home">
      <div class="scene">
        <picture><source media="(orientation: portrait)" srcset={debout} /><img src={couche} alt="" /></picture>
        <div class="sparks" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
        <div class="home-cube"><LiveCube key={link.status === 'on' ? 'on' : 'off'} /></div>
      </div>
      <button class="device" onClick={() => setOpen(true)}>
        {on && <small><span class="cell" style={{ '--level': (link.battery ?? 100) / 100 }} />{link.name}</small>}
        <span>{on ? 'Mon cube' : 'Connecter mon cube'}</span>
      </button>

      <header class="home-top">
        <h1><img src="./kubo-192.png" alt="" />Kubo</h1>
        <div class="purse">
          <a href="#/stats/cube:3" aria-label={`Meilleur temps au 3×3 : ${record === null ? 'aucun' : format(record)}`}><Icon name="timer" />{record === null ? '–' : format(record)}</a>
          <a href="#/algos" aria-label={`${learned} algorithmes appris sur ${TOTAL}`}><Icon name="star" />{learned}<small>/{TOTAL}</small></a>
        </div>
        <nav aria-label="Outils">{TOP.map(([to, label, icon]) => <a key={to} href={`#/${to}`}><Icon name={icon} />{label}</a>)}</nav>
      </header>

      <nav class="doors" aria-label="Rubriques">
        <a class="door green" href="#/learn"><img src={lecons} alt="" /><strong>Leçons</strong><small>{done} sur {LESSONS.length}</small></a>
        <a class="door blue" href="#/timer"><img src={chrono} alt="" /><strong>Chrono</strong><small>{solves.length ? `${solves.length} temps` : 'Premier temps'}</small></a>
        <a class="door big" href="#/algos"><img src={algos} alt="" /><img class="guest" src={joie} alt="" /><strong>Algorithmes</strong><small>Du 2×2 au 7×7</small></a>
      </nav>

      <a class="buddy" href={next ? `#/learn/${next.id}` : '#/learn/revision'}>
        <span>{next ? <>Prochaine leçon :<br /><b>{next.name}</b></> : <>Tout est appris.<br /><b>On révise ?</b></>}</span>
        <img src={cubes} alt="" />
      </a>

      <nav class="home-dock" aria-label="Autres rubriques">{DOCK.map(([to, label, icon]) => <a key={to} href={`#/${to}`}><i><Icon name={icon} /></i>{label}</a>)}</nav>
      {open && <SmartSheet onClose={() => setOpen(false)} />}
    </main>
  );
}
