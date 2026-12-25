import { Icon } from './icons.tsx';

/**
 * Clavier de notation. Une lettre ajoute un mouvement ; ' et 2 modifient le dernier ;
 * « larges » et la profondeur s'appliquent aux lettres suivantes.
 */
export function MoveKeys({ n, onMove, onModify, onBack, depth, setDepth, modifiers = true }: {
  n: number; onMove: (m: string) => void; onModify?: (m: "'" | '2') => void; onBack: () => void;
  depth: string; setDepth: (d: string) => void; modifiers?: boolean;
}) {
  const depths: [string, string][] = [['', 'Face']];
  if (n > 2) depths.push(['w', 'Large']);
  if (n > 3) depths.push(['2', '2ᵉ']);
  if (n > 4) depths.push(['3w', '3 couches']);
  if (n > 5) depths.push(['3', '3ᵉ'], ['2-3', '2ᵉ+3ᵉ']);
  const name = (f: string) => (depth.endsWith('w') ? `${depth.slice(0, -1)}${f}w` : `${depth}${f}`);
  return (
    <div class="keys">
      {depths.length > 1 && (
        <div class="key-row depth">{depths.map(([d, label]) => <button key={d} aria-pressed={d === depth} onClick={() => setDepth(d)}>{label}</button>)}</div>
      )}
      <div class="key-row">{['R', 'L', 'U', 'D', 'F', 'B'].map((f) => <button key={f} onClick={() => onMove(name(f))}>{name(f)}</button>)}</div>
      <div class="key-row">
        {[...(n > 2 ? ['M', 'E', 'S'] : []), 'x', 'y', 'z'].map((f) => <button key={f} class="soft" onClick={() => onMove(f)}>{f}</button>)}
      </div>
      <div class="key-row">
        {modifiers && <><button class="mod" aria-label="Sens inverse" onClick={() => onModify?.("'")}>′</button><button class="mod" aria-label="Demi-tour" onClick={() => onModify?.('2')}>2</button></>}
        <button class="mod" aria-label="Effacer le dernier mouvement" onClick={onBack}><Icon name="undo" /></button>
      </div>
    </div>
  );
}

/** Applique ' ou 2 au dernier mouvement ; un second appui l'enlève. */
export function modifyLast(words: string[], mod: "'" | '2'): string[] {
  const last = words.at(-1);
  if (!last) return words;
  const base = last.replace(/[2']+$/, ''), has = last.slice(base.length);
  return [...words.slice(0, -1), has === mod ? base : base + mod];
}
