import type { Driver, LinkEvent } from './link.ts';

/**
 * Charge de quoi parler aux cubes (GAN, MoYu, QiYi, Giiker, GoCube). À faire avant l'appui sur « Connecter » :
 * le navigateur n'ouvre la liste Bluetooth que dans l'appui même.
 */
export async function loadDriver(): Promise<Driver> {
  const { connectSmartCube } = await import('smartcube-web-bluetooth');
  return async ({ askMac, all }) => {
    const cube = await connectSmartCube({
      deviceSelection: all ? 'any' : 'filtered',
      // Laisse 8 s au cube, au lieu de 2,5 s, pour donner son adresse : une fois connecté, il ne la dit plus.
      enableAddressSearch: true,
      // Premier appel : la bibliothèque peut encore trouver l'adresse seule. On ne la demande qu'en dernier recours.
      macAddressProvider: (device, last) => (last ? askMac(device.name ?? '') : Promise.resolve(null)),
    });
    // Les axes du capteur ne sont connus que pour les GAN : droite, arrière, haut.
    const gyro = cube.protocol.id.startsWith('gan');
    return {
      name: cube.deviceName, canReset: cube.capabilities.reset,
      listen: (tell: (e: LinkEvent) => void) => {
        cube.events$.subscribe((e) => {
          if (e.type === 'MOVE') tell({ type: 'move', move: e.move, serial: e.serial });
          else if (e.type === 'FACELETS') tell({ type: 'facelets', facelets: e.facelets, serial: e.serial });
          else if (e.type === 'GYRO') { const { x, y, z, w } = e.quaternion; if (gyro) tell({ type: 'gyro', q: [x, z, -y, w] }); }
          else if (e.type === 'BATTERY') tell({ type: 'battery', level: e.batteryLevel });
          else if (e.type === 'DISCONNECT') tell({ type: 'lost' });
        });
        if (cube.capabilities.battery) cube.sendCommand({ type: 'REQUEST_BATTERY' }).catch(() => {});
      },
      refresh: () => cube.sendCommand({ type: 'REQUEST_FACELETS' }),
      reset: () => cube.sendCommand({ type: 'REQUEST_RESET' }),
      close: () => cube.disconnect(),
    };
  };
}
