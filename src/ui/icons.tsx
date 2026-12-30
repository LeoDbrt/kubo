const P: Record<string, string> = {
  grid: 'M4 4h4.5v4.5H4zM9.75 4h4.5v4.5h-4.5zM15.5 4H20v4.5h-4.5zM4 9.75h4.5v4.5H4zM9.75 9.75h4.5v4.5h-4.5zM15.5 9.75H20v4.5h-4.5zM4 15.5h4.5V20H4zM9.75 15.5h4.5V20h-4.5zM15.5 15.5H20V20h-4.5z',
  turn: 'M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5',
  timer: 'M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM12 13.5V9.5M9.5 2.5h5M18.2 6.3l1.3-1.3',
  scan: 'M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M9 9h6v6H9z',
  settings: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3M15 5v4M9 10v4M15 15v4',
  bluetooth: 'M7 7.5l10 9-5 4.5V3l5 4.5-10 9',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  chart: 'M4 19h16M5 15l4.5-5 3.5 3 6-7', edit: 'M4 20l1-4L16.5 4.5l3 3L8 19z', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20',
  video: 'M3.5 6.5h17v11h-17zM10.5 9.5v5l4-2.5z', undo: 'M8 5L4 9l4 4M4.5 9H14a5 5 0 0 1 0 10h-3', view: 'M12 3.5l7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7zM12 12l7.5-4.3M12 12L4.5 7.7M12 12v8.5',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z', filter: 'M4 6h16M7 12h10M10 18h4', mini: 'M4 5h16v14H4zM12 12.5h5.5v4H12z',
};
const SOLID: Record<string, string> = {
  star: 'M12 3l2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.8z',
  play: 'M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z',
  pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z',
  prev: 'M6 5h2.4v14H6zM19 5.4v13.2a.7.7 0 0 1-1.1.6L9 12.6a.7.7 0 0 1 0-1.2l8.9-6.6a.7.7 0 0 1 1.1.6z',
  fwd: 'M15.6 5H18v14h-2.4zM5 5.4v13.2c0 .6.6.9 1.1.6l8.9-6.6a.7.7 0 0 0 0-1.2L6.1 4.8a.7.7 0 0 0-1.1.6z',
};
export const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" class="icon" aria-hidden="true">
    {SOLID[name] ? <path d={SOLID[name]} fill="currentColor" /> : <path d={P[name]} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />}
  </svg>
);
