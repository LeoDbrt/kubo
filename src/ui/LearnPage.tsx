import { LESSONS, nextLesson } from '../learn/lessons.ts';
import { parseMove, tokenize } from '../cube/moves.ts';
import { wcaColors } from '../render/colors.ts';
import { MoveIcon } from '../render/diagram.tsx';
import { useStore } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { Institut, Page, plural } from './kit.tsx';
import { Kubo } from './Kubo.tsx';
import { Stars } from './LessonPage.tsx';
import { SmartButton } from './SmartSheet.tsx';

/** Le parcours : huit leçons à la suite, toutes ouvertes, et la pieuvre qui guide. */
export function LearnPage() {
  const stars = useStore((d) => d.learn.stars), colors = wcaColors(useStore((d) => d.settings.palette)), next = nextLesson(stars);
  const done = LESSONS.filter((l) => stars[l.id]).length;
  return (
    <Page title="Institut" bare tabs={<Institut on="learn" />} actions={<SmartButton />}>
      <div class="main learn">
        <div class="teacher">
          <Kubo pose="prof">
            <p>{!done ? 'Des petites leçons pour savoir dans quel sens tourne chaque mouvement. Commence où tu veux.' : next ? <>Déjà {plural(done, 'leçon réussie', 'leçons réussies')} sur {LESSONS.length}&nbsp;!</> : 'Bravo, tu as réussi toutes les leçons !'}</p>
            <div class="answers">
              {next && <a class="btn primary small" href={`#/learn/${next.id}`}>{done ? 'Continuer' : 'Commencer'}</a>}
              {done > 0 && <a class="btn small" href="#/learn/revision"><Icon name="undo" />Réviser</a>}
            </div>
          </Kubo>
        </div>
        <ol class="panel scroll path" data-scroll>
          {LESSONS.map((l, i) => (
            <li key={l.id} class={stars[l.id] ? 'done' : l === next ? 'next' : ''}>
              <a href={`#/learn/${l.id}`}>
                <MoveIcon move={parseMove(l.teach[0] ?? tokenize(l.pool[0])[0], 3)} n={3} colors={colors} />
                <span class="row-main">
                  <span class="row-name"><b>{i + 1}</b>{l.name}</span>
                  <small>{l.goal}</small>
                  {stars[l.id] && <Stars n={stars[l.id]} />}
                </span>
                {stars[l.id] ? <i class="tick"><Icon name="check" /></i> : <Icon name="next" />}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </Page>
  );
}
