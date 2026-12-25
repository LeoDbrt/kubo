/** p : 0 = normal, 2 = +2 secondes, -1 = DNF */
export type Solve = { id: string; k: string; t: number; p: 0 | 2 | -1; d: number; s?: string; i?: number };

/** Temps final en ms ; Infinity = DNF. */
export const final = (s: Solve) => (s.p === -1 ? Infinity : s.t + s.p * 1000);

/** Moyenne des n derniers, en retirant le meilleur et le pire. null s'il en manque. */
export function ao(solves: Solve[], n: number): number | null {
  if (solves.length < n) return null;
  const t = solves.slice(-n).map(final).sort((a, b) => a - b);
  const cut = Math.max(1, Math.ceil(n * 0.05));
  const kept = t.slice(cut, n - cut);
  return kept.reduce((a, b) => a + b, 0) / kept.length;
}
export function mo3(solves: Solve[]): number | null {
  if (solves.length < 3) return null;
  return solves.slice(-3).map(final).reduce((a, b) => a + b, 0) / 3;
}
const valid = (solves: Solve[]) => solves.map(final).filter(Number.isFinite);
export const best = (solves: Solve[]) => { const v = valid(solves); return v.length ? Math.min(...v) : null; };
export const mean = (solves: Solve[]) => { const v = valid(solves); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
export function median(solves: Solve[]): number | null {
  const v = valid(solves).sort((a, b) => a - b), m = v.length >> 1;
  return v.length ? (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) : null;
}
export function stdev(solves: Solve[]): number | null {
  const v = valid(solves), m = mean(solves);
  return v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m!) ** 2, 0) / (v.length - 1)) : null;
}

/** 83456 → 1:23.45 (tronqué, comme en compétition). */
export function format(ms: number | null | undefined): string {
  if (ms == null) return '–';
  if (!Number.isFinite(ms)) return 'DNF';
  const cs = Math.floor(ms / 10 + 1e-6), min = Math.floor(cs / 6000);
  const s = ((cs % 6000) / 100).toFixed(2);
  return min ? `${min}:${s.padStart(5, '0')}` : s;
}

/** « 12.34 », « 1:02,5 » ou « 1234 » (= 12.34) → ms. */
export function parseTime(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (/^\d+$/.test(t) && t.length > 2) return parseTime(`${t.slice(0, -4) ? t.slice(0, -4) + ':' : ''}${t.slice(-4, -2)}.${t.slice(-2)}`);
  const m = /^(?:(\d+):)?(\d{1,2}(?:\.\d{1,3})?)$/.exec(t);
  if (!m) return null;
  const s = Number(m[2]);
  if (m[1] && s >= 60) return null;
  const ms = Math.round((Number(m[1] ?? 0) * 60 + s) * 1000);
  return ms > 0 ? ms : null;
}
