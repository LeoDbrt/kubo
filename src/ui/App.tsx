import { useEffect } from 'preact/hooks';
import { useStore } from '../store/store.ts';
import { CasePage } from './CasePage.tsx';
import { HomePage } from './HomePage.tsx';
import { Decor, useRoute, type Scene } from './kit.tsx';
import { LearnPage } from './LearnPage.tsx';
import { LessonPage } from './LessonPage.tsx';
import { Library, Search } from './Library.tsx';
import { MovesPage } from './MovesPage.tsx';
import { ScanPage } from './ScanPage.tsx';
import { SetPage } from './SetPage.tsx';
import { SettingsPage } from './Settings.tsx';
import { StatsPage } from './StatsPage.tsx';
import { TimerPage } from './TimerPage.tsx';
import { VideoDock, VideosPage } from './Videos.tsx';

/** Le lieu de chaque écran ; les autres se passent devant la ville, floue. */
const PLACE: Record<string, Scene> = { timer: 'arene', stats: 'arene', learn: 'institut', moves: 'institut', videos: 'institut' };
const scroll = new Map<string, number>();

export function App() {
  const [page = '', a = '', b] = useRoute();
  const theme = useStore((d) => d.settings.theme);
  const key = [page, a].join('/');

  useEffect(() => {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-scroll]');
    if (!el) return;
    // On retrouve sa place dans la liste en revenant d'un cas.
    el.scrollTop = page === 'set' || page === 'algos' ? scroll.get(key) ?? 0 : 0;
    const save = () => scroll.set(key, el.scrollTop);
    el.addEventListener('scroll', save, { passive: true });
    return () => el.removeEventListener('scroll', save);
  }, [key]);

  return <>
    {!page ? <HomePage /> : <>
      <Decor scene={PLACE[page] ?? 'flou'} tint={page === 'scan' || page === 'settings' ? 'cyan' : 'rose'} />
      <main>
        {page === 'set' ? <SetPage key={a} id={a} />
          : page === 'case' ? <CasePage key={a + (b ?? '')} id={a} slot={b} />
            : page === 'search' ? <Search />
              : page === 'videos' ? <VideosPage />
                : page === 'learn' ? (a ? <LessonPage key={a} id={a} /> : <LearnPage />)
                  : page === 'moves' ? <MovesPage />
                    : page === 'timer' ? <TimerPage mode={a} />
                      : page === 'stats' ? <StatsPage key={a} k={a} />
                        : page === 'scan' ? <ScanPage />
                          : page === 'settings' ? <SettingsPage /> : <Library />}
      </main>
    </>}
    <VideoDock key="video" big={page === 'videos'} />
  </>;
}
