// Dessine les propositions de logo (512×512, bords pleins : iOS arrondit lui-même les coins).
import { writeFileSync } from 'node:fs';
const DARK = '#1b1d22', Y = '#ffd400', W = '#f6f7f9', R = '#e0263c', B = '#1f6bea', G = '#12a150';
const C = Math.cos(Math.PI / 6), dir = import.meta.dirname;
const pts = (a) => a.map((p) => p.map((v) => +v.toFixed(1)).join(' ')).join('L');
const poly = (a, fill, round = 0) => `<path d="M${pts(a)}Z" fill="${fill}"${round ? ` stroke="${fill}" stroke-width="${round}" stroke-linejoin="round"` : ''}/>`;
const svg = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/>${body}</svg>\n`;
/** Rétrécit un polygone convexe vers l'intérieur de d pixels. */
function inset(p, d) {
  const n = p.length, c = p.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n], [0, 0]);
  const lines = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let N = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; if ((c[0] - a[0]) * N[0] + (c[1] - a[1]) * N[1] < 0) N = [-N[0], -N[1]]; return [N, N[0] * a[0] + N[1] * a[1] + d]; });
  return lines.map((l2, i) => { const l1 = lines[(i + n - 1) % n], det = l1[0][0] * l2[0][1] - l1[0][1] * l2[0][0]; return [(l1[1] * l2[0][1] - l1[0][1] * l2[1]) / det, (l1[0][0] * l2[1] - l1[1] * l2[0][0]) / det]; });
}
const soft = (p, fill, gap, round) => poly(inset(p, gap / 2 + round / 2), fill, round);

// 1. K en carreaux : sur une face 3×3, sept carreaux dessinent un K.
{
  const on = [1, 0, 1, 1, 1, 0, 1, 0, 1], s = 104, g = 16, o = (512 - 3 * s - 2 * g) / 2;
  writeFileSync(`${dir}/1-carreaux.svg`, svg(DARK, on.map((v, i) => `<rect x="${o + (i % 3) * (s + g)}" y="${o + Math.floor(i / 3) * (s + g)}" width="${s}" height="${s}" rx="24" fill="${v ? Y : '#363a43'}"/>`).join('')));
}
// 2. K en creux : un cube vu de coin, coupé par les traits d'un K.
{
  const r = 192, h = (k) => [256 + r * Math.sin((k * Math.PI) / 3), 256 - r * Math.cos((k * Math.PI) / 3)], c = [256, 256];
  const [T, UR, LR, Bo, LL, UL] = [0, 1, 2, 3, 4, 5].map(h);
  writeFileSync(`${dir}/2-creux.svg`, svg(DARK, soft([T, Bo, LL, UL], Y, 30, 22) + soft([T, UR, c], W, 30, 18) + soft([UR, LR, c], R, 30, 18) + soft([LR, Bo, c], B, 30, 18)));
}
// 3. Quart de tour : la face avant tourne devant le reste du cube.
{
  const t = 84, g = 13, o = -(3 * t + 2 * g) / 2;
  const tiles = Array.from({ length: 9 }, (_, i) => `<rect x="${o + (i % 3) * (t + g)}" y="${o + Math.floor(i / 3) * (t + g)}" width="${t}" height="${t}" rx="18" fill="${i === 4 ? Y : W}"/>`).join('');
  writeFileSync(`${dir}/3-quart-de-tour.svg`, svg(Y, `<rect x="98" y="98" width="316" height="316" rx="46" fill="#c79f00"/><g transform="translate(256 256) rotate(24)"><rect x="-160" y="-160" width="320" height="320" rx="44" fill="${DARK}"/>${tiles}</g>`));
}
// 4. Cube K : le K en carreaux posé sur un vrai cube.
{
  const k = 66, iso = (x, y, z) => [256 + (x - z) * C * k, 256 + ((x + z) / 2 - y) * k], K = [1, 0, 1, 1, 1, 0, 1, 0, 1]; let o = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const q = [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]];
    o += soft(q.map(([a, b]) => iso(a, 3, b)), '#4a505c', 9, 10) + soft(q.map(([a, b]) => iso(3, 3 - b, 3 - a)), '#2f333b', 9, 10) + soft(q.map(([a, b]) => iso(a, 3 - b, 3)), K[r * 3 + c] ? Y : '#3b3f49', 9, 10);
  }
  writeFileSync(`${dir}/4-cube-k.svg`, svg('#101114', o));
}
// 5. Cube pur : trois losanges, trois couleurs.
{
  const r = 196, h = (k) => [256 + r * Math.sin((k * Math.PI) / 3), 256 - r * Math.cos((k * Math.PI) / 3)], c = [256, 256];
  const [T, UR, LR, Bo, LL, UL] = [0, 1, 2, 3, 4, 5].map(h);
  writeFileSync(`${dir}/5-pur.svg`, svg(W, soft([T, UR, c, UL], Y, 18, 34) + soft([c, UR, LR, Bo], DARK, 18, 34) + soft([UL, c, Bo, LL], B, 18, 34)));
}
// 6. K et flèche : la lettre dont un bras est un mouvement.
{
  writeFileSync(`${dir}/6-fleche.svg`, svg(DARK, `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="52"><path d="M158 116V396" stroke="${W}"/><path d="M214 256L362 116M214 256L354 396" stroke="${Y}"/><path d="M264 116H362V214" stroke="${Y}"/></g>`));
}
