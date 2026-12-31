import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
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

export function Page({ title, back = '', actions, children, flush }: { title: string; back?: string; actions?: ComponentChildren; children: ComponentChildren; flush?: boolean }) {
  return (
    <div class={`page ${flush ? 'flush' : ''}`}>
      <header class="bar">
        <a class="icon-btn ghost" href={`#/${back}`} aria-label={back ? 'Retour' : 'Accueil'}><Icon name="back" /></a>
        <h1>{title}</h1>
        <div class="bar-actions">{actions}</div>
      </header>
      {children}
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
      <div class="sheet-body">
        <div class="sheet-head"><h2>{title}</h2><button class="icon-btn ghost" aria-label="Fermer" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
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
