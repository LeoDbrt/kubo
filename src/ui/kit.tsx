import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import areneCouche from '../decor/arene-couche.webp';
import areneDebout from '../decor/arene-debout.webp';
import flouCouche from '../decor/flou-couche.webp';
import flouDebout from '../decor/flou-debout.webp';
import institutCouche from '../decor/institut-couche.webp';
import institutDebout from '../decor/institut-debout.webp';
import { useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';

/** Navigation par ancre : marche sur n'importe quel hébergement statique. */
export const go = (path: string, replace = false) => {
  if (replace) location.replace(`#/${path}`);
  else location.hash = `/${path}`;
};
export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const [route, set] = useState(read);
  useEffect(() => {
    const f = () => set(read());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return route;
}

const SCENES = { arene: [areneCouche, areneDebout], institut: [institutCouche, institutDebout], flou: [flouCouche, flouDebout] };
export type Scene = keyof typeof SCENES;
/** Le lieu derrière l'écran. Il reste en place quand on passe d'un écran à l'autre. */
export const Decor = ({ scene, tint = '' }: { scene: Scene; tint?: string }) => (
  <div class={`decor ${scene} ${tint}`} aria-hidden="true">
    <picture key={scene}><source media="(orientation: portrait)" srcset={SCENES[scene][1]} /><img src={SCENES[scene][0]} alt="" /></picture>
  </div>
);

export type Tab = { label: string; on: boolean; icon?: string; mark?: ComponentChildren } & ({ to: string } | { onClick: () => void });
/** Les rubans : à gauche quand le téléphone est couché, en haut quand il est debout. */
export const Ribbons = ({ label, tabs }: { label: string; tabs: Tab[] }) => (
  <nav class="ribbons" aria-label={label}>{tabs.map((t) => {
    const inside = <>{t.mark ?? (t.icon && <Icon name={t.icon} />)}<span>{t.label}</span></>;
    return 'to' in t ? <a key={t.label} href={`#/${t.to}`} aria-current={t.on ? 'page' : undefined}>{inside}</a> : <button key={t.label} aria-pressed={t.on} onClick={t.onClick}>{inside}</button>;
  })}</nav>
);

/** Les écrans de l'Institut, puis ceux du Chrono : ils partagent leurs rubans. */
export const Institut = ({ on }: { on: 'learn' | 'moves' | 'videos' }) => (
  <Ribbons label="Institut" tabs={([['learn', 'Leçons', 'star'], ['moves', 'Mouvements', 'turn'], ['videos', 'Vidéos', 'video']] as const).map(([to, label, icon]) => ({ to, label, icon, on: to === on }))} />
);
export const Entrainement = ({ on }: { on: 'timer' | 'timer/cases' | 'stats' }) => {
  const n = useStore((d) => d.settings.timerCube);
  return <Ribbons label="Entraînement" tabs={([['timer', 'Cube entier', 'timer'], ['timer/cases', 'Cas par cas', 'grid'], ['stats', 'Stats', 'chart']] as const).map(([to, label, icon]) => ({ to: to === 'stats' ? `stats/cube:${n}` : to, label, icon, on: to === on }))} />;
};

/** Un écran : barre du haut, rubans, puis un panneau de verre qui défile. `bare` : l'écran pose lui-même ses panneaux. */
export function Page({ title, back = '', actions, tabs, children, bare, class: cls = '' }: { title: string; back?: string; actions?: ComponentChildren; tabs?: ComponentChildren; children: ComponentChildren; bare?: boolean; class?: string }) {
  return (
    <div class={`page ${tabs ? 'tabbed' : ''} ${cls}`}>
      <header class="bar">
        <a class="round" href={`#/${back}`} aria-label={back ? 'Retour' : 'Accueil'}><Icon name="back" /></a>
        <h1>{title}</h1>
        <div class="bar-actions">{actions}</div>
      </header>
      {tabs}
      {bare ? children : <div class="main panel scroll" data-scroll>{children}</div>}
    </div>
  );
}

export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ComponentChildren; tall?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} class={`sheet ${tall ? 'tall' : ''}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}>
      <div class="sheet-head"><h2>{title}</h2><button class="round" aria-label="Fermer" onClick={onClose}><Icon name="close" /></button></div>
      <div class="sheet-body">{children}</div>
    </dialog>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div class="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

/** Bouton à deux appuis pour les actions qu'on ne peut pas annuler. */
export function Confirm({ children, ask, onConfirm, class: cls = 'btn danger' }: { children: ComponentChildren; ask: string; onConfirm: () => void; class?: string }) {
  const [armed, arm] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => arm(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return <button class={cls} onClick={() => (armed ? (arm(false), onConfirm()) : arm(true))}>{armed ? ask : children}</button>;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
