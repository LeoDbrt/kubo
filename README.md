# Kubo

App web pour apprendre les algorithmes de Rubik's Cube, du 2×2 au 7×7, pensée pour l'iPhone.

- 844 cas (F2L, OLL, PLL, CLL, COLL, WV, SV, ZBLL, parités…), chacun joué en 3D, mouvement par mouvement
- Page des mouvements de base, du 2×2 au 7×7
- Huit petites leçons pour retenir dans quel sens tourne chaque mouvement, avec exercices au doigt sur le cube 3D
- Chrono avec mélanges, inspection, moyennes, et entraînement cas par cas
- Scan du cube par la caméra : le cube revient en 3D, avec la solution pour le 2×2 et le 3×3
- Cube connecté 3×3 (GAN, MoYu, QiYi, Giiker, GoCube) : le chrono part et s'arrête seul, les leçons se font sur le vrai cube. Sur iPhone, dans le navigateur Bluefy
- Marche hors ligne ; les données restent sur l'appareil

## Lancer

```
npm install
npm run dev
```

`npm test` lance les tests, `npm run build` crée le site dans `dist/`. Il se pose sur n'importe quel hébergement statique en HTTPS (la caméra et l'installation l'exigent).

## Algorithmes

`npm run algs` assemble les sources de `data/` et vérifie chaque algorithme par simulation avant d'écrire `src/data/algs.json`.
Une grande partie vient de [cubingapp](https://github.com/spencerchubb/cubingapp) (licence MIT, voir `data/sources/LICENSE`). Les autres sont calculés par `scripts/compute.ts`.
