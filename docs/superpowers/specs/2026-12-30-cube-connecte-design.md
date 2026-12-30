# Cube connecté : conception

Validée par l'utilisateur le 2026-12-30 (« je veux bien que tu fasses avec un cube connecté »), sur la proposition faite le 2026-12-25.

**But.** Kubo suit le vrai cube 3×3 : chrono sans toucher l'écran, leçons faites sur le vrai cube.

**Ce qu'on voit**
- **Connexion** : bouton dans Chrono et dans Apprendre. Il ouvre une feuille : connecter, nom, batterie si connue, cube 3D en direct, « Mon cube est résolu » (recale), déconnecter. Sans Bluetooth : explication pour passer par Bluefy, avec rappel que les données ne suivent pas (sauvegarde).
- **Chrono 3×3** : le mélange avance avec le cube ; une erreur affiche les mouvements qui la défont. Mélange fini : le chrono part au premier mouvement et s'arrête cube résolu. Cube pas résolu avant de mélanger : le mélange est recalculé depuis sa position.
- **Cas par cas 3×3** : pareil, l'arrêt se fait quand le but du set est atteint. Tenue jaune en haut, bleu devant.
- **Leçons** : « Fais R » accepte le vrai cube, blanc en haut, vert devant. Seuls les tours de faces comptent ; tranches au doigt.
- Sans cube connecté, rien ne change.

**Hors sujet.** 2×2 connecté, gyroscope, reconstruction des résolutions, minuteurs Bluetooth.

**Contraintes.** iPhone : Bluefy seulement, Safari n'a pas le Bluetooth. Rien ne part sur le réseau. Le reste de l'app ne grossit pas : la bibliothèque se charge à l'ouverture de la feuille.

**Approches.** (1) Site + Bluefy : retenue. (2) Vraie app iPhone : Mac et autre projet. (3) Écrire les protocoles soi-même : long et invérifiable sans les cubes.

**Laissé au constructeur.** Bibliothèque `smartcube-web-bluetooth` (MIT ; GAN, MoYu, QiYi, Giiker, GoCube), derrière une interface à nous pour pouvoir en changer.
