# Bibliothèques jointes

`smartcube-web-bluetooth-4.1.0-kubo.1.tgz` : https://github.com/poliva/smartcube-web-bluetooth, commit `2077416d6c828ec926dee424cf1bbfe4c0f25a47`, licence MIT, avec les changements de `smartcube-kubo.patch` :

- Bluefy (iPhone) donne les annonces Bluetooth en octets bruts : elles étaient ignorées, donc l'adresse du cube n'était jamais trouvée seule ;
- pour un GAN de fabricant inconnu, l'adresse est acceptée si elle finit comme le nom du cube.

Elle n'est pas publiée sur npm. Construction : appliquer le patch, `npm ci --ignore-scripts`, `npm run build`, `npm pack --ignore-scripts`.
