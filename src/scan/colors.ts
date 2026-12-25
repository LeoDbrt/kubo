export type RGB = [number, number, number];

/**
 * Proportions de rouge, vert et bleu, presque indépendantes de la luminosité : une face dans l'ombre
 * garde les mêmes. La luminosité ne compte que pour départager (blanc / jaune, rouge / orange).
 */
export function feature([r, g, b]: RGB): number[] {
  const m = Math.hypot(r, g, b) + 15;
  return [(r / m) * 100, (g / m) * 100, (b / m) * 100, (m / 255) * 8];
}

export const dist = (a: number[], b: number[]) => a.reduce((t, v, k) => t + (v - b[k]) ** 2, 0);

/** Couleurs habituelles, dans l'ordre des faces U R F D L B (blanc en haut, vert devant). */
export const TYPICAL: RGB[] = [[235, 235, 235], [190, 25, 40], [0, 150, 75], [245, 215, 0], [255, 110, 20], [0, 75, 175]];

/**
 * Attribue une face à chaque autocollant. `samples[f]` = couleurs lues sur la face f, ligne par ligne.
 * Cube impair : les centres servent de référence, donc l'éclairage importe peu.
 * Chaque couleur reçoit exactement n² autocollants. `given` impose des cases déjà connues et les couleurs de départ.
 */
export function classify(samples: RGB[][], n: number, given?: { known: Map<number, number>; refs: number[][] }): Uint8Array {
  const all = samples.flat().map(feature), size = n * n;
  const mid = (size - 1) / 2;
  let refs = given ? given.refs : n % 2 ? samples.map((f) => feature(f[mid])) : TYPICAL.map(feature);
  const fixed = given ? (i: number) => given.known.get(i) ?? -1 : n % 2 ? (i: number) => (i % size === mid ? Math.floor(i / size) : -1) : () => -1;
  let out: Uint8Array = new Uint8Array(all.length);
  for (let round = 0; round < 8; round++) {
    const next = assign(all, refs, size, fixed);
    const stable = round > 0 && next.every((v, i) => v === out[i]);
    out = next;
    if (stable) break;
    refs = refs.map((ref, f) => {
      const mine = all.filter((_, i) => out[i] === f);
      if (!mine.length) return ref;
      return ref.map((_, k) => mine.reduce((a, c) => a + c[k], 0) / mine.length);
    });
  }
  return out;
}

/** Affectation à effectif imposé : la plus proche d'abord, puis échanges tant que ça améliore. */
function assign(all: number[][], refs: number[][], size: number, fixed: (i: number) => number): Uint8Array {
  const cost = all.map((c) => refs.map((r) => dist(c, r)));
  const out = new Uint8Array(all.length).fill(255), room = refs.map(() => size);
  all.forEach((_, i) => { const f = fixed(i); if (f >= 0) { out[i] = f; room[f]--; } });
  // Les plus sûrs choisissent en premier.
  const order = all.map((_, i) => i).filter((i) => out[i] === 255).map((i) => {
    const s = [...cost[i]].sort((a, b) => a - b);
    return { i, margin: s[1] - s[0] };
  }).sort((a, b) => b.margin - a.margin);
  for (const { i } of order) {
    let best = -1;
    for (let f = 0; f < 6; f++) if (room[f] && (best < 0 || cost[i][f] < cost[i][best])) best = f;
    out[i] = best;
    room[best]--;
  }
  for (let changed = true, guard = 0; changed && guard < 20; guard++) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      if (fixed(i) >= 0) continue;
      for (let j = i + 1; j < out.length; j++) {
        if (out[i] === out[j] || fixed(j) >= 0) continue;
        if (cost[i][out[j]] + cost[j][out[i]] < cost[i][out[i]] + cost[j][out[j]] - 1e-9) {
          [out[i], out[j]] = [out[j], out[i]];
          changed = true;
        }
      }
    }
  }
  return out;
}
