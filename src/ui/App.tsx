import { useEffect } from 'preact/hooks';
import { useStore } from '../store/store.ts';
import { CasePage } from './CasePage.tsx';
import { Icon } from './icons.tsx';
import { HomePage } from './HomePage.tsx';
import { useRoute } from './kit.tsx';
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

const TABS = [['algos', 'Algos', 'grid'], ['moves', 'Mouvements', 'turn'], ['timer', 'Chrono', 'timer'], ['scan', 'Scan', 'scan'], ['settings', 'Réglages', 'settings']] as const;
const scroll = new Map<string, number>();

export function App() {
  const [page = '', a = '', b] = useRoute();
  const theme = useStore((d) => d.settings.theme);
  const tab = page === 'stats' ? 'timer' : page === 'learn' ? 'moves' : TABS.some(([t]) => t === page) ? page : 'algos';
  const key = [page, a].join('/');

  useEffect(() => {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    // On retrouve sa place dans la liste en revenant d'un cas.
    window.scrollTo(0, page === 'set' || page === 'algos' ? scroll.get(key) ?? 0 : 0);
    const save = () => scroll.set(key, window.scrollY);
    addEventListener('scroll', save, { passive: true });
    return () => removeEventListener('scroll', save);
  }, [key]);

  if (!page) return <HomePage />;
  return <>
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
    <VideoDock big={page === 'videos'} />
    <nav class="tabs" aria-label="Navigation">
      {TABS.map(([t, label, icon]) => <a key={t} href={`#/${t}`} aria-current={t === tab ? 'page' : undefined}><Icon name={icon} />{label}</a>)}
    </nav>
  </>;
}
