import { useEffect, useRef, useState } from 'preact/hooks';
import { SETS, setById } from '../data/library.ts';
import { SEED_VIDEOS } from '../data/videos.ts';
import { get, update, useStore, type Video } from '../store/store.ts';
import { Icon } from './icons.tsx';
import { Confirm, Institut, Page, Sheet } from './kit.tsx';

/** Accepte un lien YouTube sous toutes ses formes, ou l'identifiant seul. */
export function youtubeId(text: string): string | null {
  const m = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/.exec(text) ?? /^([\w-]{11})$/.exec(text.trim());
  return m?.[1] ?? null;
}

let current: string | null = null;
const listeners = new Set<() => void>();
const open = (id: string | null) => { current = id; listeners.forEach((f) => f()); };
function useCurrent() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((v) => v + 1); listeners.add(f); return () => void listeners.delete(f); }, []);
  return current;
}
const allVideos = (mine: Video[]): Video[] => [...mine, ...SEED_VIDEOS.filter((s) => !mine.some((m) => m.id === s.id)).map((s) => ({ ...s, at: 0, length: 0 }))];
const remember = (id: string, patch: Partial<Video>) => update((d) => {
  const known = d.videos.find((v) => v.id === id) ?? allVideos(d.videos).find((v) => v.id === id);
  if (!known) return {};
  return { videos: [...d.videos.filter((v) => v.id !== id), { ...known, ...patch }] };
});

export function VideosPage() {
  const mine = useStore((d) => d.videos), list = allVideos(mine), now = useCurrent();
  const [adding, setAdding] = useState(false);
  const sets = [...new Set(list.map((v) => v.set))].sort((a, b) => SETS.findIndex((s) => s.id === a) - SETS.findIndex((s) => s.id === b));
  return (
    <Page title="Institut" bare tabs={<Institut on="videos" />} actions={<button class="round" aria-label="Ajouter une vidéo" onClick={() => setAdding(true)}><Icon name="plus" /></button>}>
      <div class={`main watch ${now ? 'on' : ''}`}>
      {now && <div class="video-space" />}
      <div class="panel scroll" data-scroll>
      <p class="about">Les vidéos viennent de YouTube et demandent une connexion. Elles continuent en petit pendant que tu navigues dans l’app.</p>
      {sets.map((id) => (
        <section key={id}>
          <h2>{setById.get(id)?.name ?? 'Autres'}</h2>
          <div class="videos">{list.filter((v) => v.set === id).map((v) => (
            <div key={v.id} class="video">
              <button onClick={() => open(v.id)} aria-label={`Lire ${v.title}`}>
                <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" width="320" height="180" />
                {v.length > 0 && <span class="progress" style={{ '--p': Math.min(1, v.at / v.length) }} />}
                <strong>{v.title}</strong>
              </button>
              {!SEED_VIDEOS.some((s) => s.id === v.id) && <Confirm class="icon-btn ghost" ask="Sûr ?" onConfirm={() => { if (now === v.id) open(null); update((d) => ({ videos: d.videos.filter((x) => x.id !== v.id) })); }}><Icon name="trash" /></Confirm>}
            </div>
          ))}</div>
        </section>
      ))}
      {!list.length && <p class="empty">Aucune vidéo. Ajoute un lien YouTube avec le bouton +.</p>}
      </div>
      </div>
      {adding && <AddVideo onClose={() => setAdding(false)} />}
    </Page>
  );
}

function AddVideo({ onClose }: { onClose: () => void }) {
  const [link, setLink] = useState(''), [title, setTitle] = useState(''), [set, setSet] = useState('oll');
  const id = youtubeId(link);
  return (
    <Sheet title="Ajouter une vidéo" onClose={onClose}>
      <form class="stack" onSubmit={(e) => { e.preventDefault(); if (!id) return; update((d) => ({ videos: [...d.videos.filter((v) => v.id !== id), { id, title: title.trim() || 'Ma vidéo', set, at: 0, length: 0 }] })); onClose(); }}>
        <label>Lien YouTube<input class="field" inputMode="url" value={link} onInput={(e) => setLink(e.currentTarget.value)} placeholder="https://youtu.be/…" autocapitalize="off" /></label>
        {link && !id && <p class="verdict ko">Ce lien n’est pas une vidéo YouTube.</p>}
        <label>Titre<input class="field" value={title} onInput={(e) => setTitle(e.currentTarget.value)} /></label>
        <label>Set<select class="field" value={set} onChange={(e) => setSet(e.currentTarget.value)}>{SETS.map((s) => <option key={s.id} value={s.id}>{s.n}×{s.n} · {s.name}</option>)}</select></label>
        <button class="btn primary wide" disabled={!id}>Ajouter</button>
      </form>
    </Sheet>
  );
}

/** Lecteur unique, à la racine de l'app : il change de taille mais n'est jamais rechargé. */
export function VideoDock({ big }: { big: boolean }) {
  const id = useCurrent(), frame = useRef<HTMLIFrameElement>(null);
  const start = useRef({ id: '', at: 0 });
  if (id && start.current.id !== id) {
    const v = get().videos.find((x) => x.id === id);
    // Vidéo presque finie : on reprend au début.
    start.current = { id, at: v && v.at < v.length - 10 ? Math.floor(v.at) : 0 };
  }
  useEffect(() => {
    if (!id) return;
    let at = 0, length = 0, saved = 0;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
      try {
        const info = JSON.parse(e.data)?.info;
        if (typeof info?.currentTime === 'number') at = info.currentTime;
        if (typeof info?.duration === 'number' && info.duration) length = info.duration;
        if (length && Math.abs(at - saved) >= 5) { saved = at; remember(id, { at, length }); }
      } catch { /* message sans rapport */ }
    };
    addEventListener('message', onMessage);
    return () => { removeEventListener('message', onMessage); if (length && at !== saved) remember(id, { at, length }); };
  }, [id]);
  if (!id) return null;
  return (
    <div class={`dock ${big ? 'big' : ''}`}>
      <iframe ref={frame} key={id} title="Vidéo YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"
        src={`https://www.youtube-nocookie.com/embed/${id}?enablejsapi=1&playsinline=1&autoplay=1&rel=0&start=${start.current.at}&origin=${encodeURIComponent(location.origin)}`}
        onLoad={() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*')} />
      <button class="icon-btn" aria-label="Fermer la vidéo" onClick={() => open(null)}><Icon name="close" /></button>
      {!big && <a class="icon-btn" href="#/videos" aria-label="Agrandir"><Icon name="mini" /></a>}
    </div>
  );
}
