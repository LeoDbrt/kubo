import { LESSONS, nextLesson } from '../learn/lessons.ts';
import { parseMove, tokenize } from '../cube/moves.ts';
import { wcaColors } from '../render/colors.ts';
import { MoveIcon } from '../render/diagram.tsx';
import { useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { Page } from './kit.tsx';
import { Stars } from './LessonPage.tsx';
import { SmartButton } from './SmartSheet.tsx';

/** Le parcours : huit leçons à la suite, toutes ouvertes. */
export function LearnPage() {
  const stars = useStore((d) => d.learn.stars), colors = wcaColors(useStore((d) => d.settings.palette)), next = nextLesson(stars);
  return (
    <Page title="Apprendre" back="moves" actions={<SmartButton />}>
      <p class="about">Des petites leçons pour savoir dans quel sens tourne chaque mouvement. Commence où tu veux.</p>
      {Object.keys(stars).length > 0 && <a class="btn wide" href="#/learn/revision"><Icon name="undo" />Réviser mes points faibles</a>}
      <ol class="path">
        {LESSONS.map((l) => (
          <li key={l.id} class={stars[l.id] ? 'done' : l === next ? 'next' : ''}>
            <a href={`#/learn/${l.id}`}>
              <MoveIcon move={parseMove(l.teach[0] ?? tokenize(l.pool[0])[0], 3)} n={3} colors={colors} />
              <span class="row-main">
                <span class="row-name">{l.name}</span>
                <small>{l.goal}</small>
                {stars[l.id] ? <Stars n={stars[l.id]} /> : l === next && <span class="btn primary small">Commencer</span>}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </Page>
  );
}

/** Carte d'entrée, en haut de la page Mouvements. */
export function LearnCard() {
  const stars = useStore((d) => d.learn.stars), done = LESSONS.filter((l) => stars[l.id]).length, next = nextLesson(stars);
  return (
    <a class="learn-card" href="#/learn">
      <span class="row-main">
        <strong>Apprendre les mouvements</strong>
        <small>{done ? `${done} ${done > 1 ? 'leçons réussies' : 'leçon réussie'} sur ${LESSONS.length}` : 'Huit petites leçons pour retenir dans quel sens ça tourne.'}</small>
        <span class="learn-bar" aria-hidden="true"><i style={{ transform: `scaleX(${done / LESSONS.length})` }} /></span>
      </span>
      <span class="btn primary small">{!next ? 'Réviser' : done ? 'Continuer' : 'Commencer'}</span>
    </a>
  );
}
