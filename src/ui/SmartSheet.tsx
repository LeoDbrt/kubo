import { useEffect, useState } from 'preact/hooks';
import { loadDriver } from '../smart/driver.ts';
import { canBluetooth, connect, cubeIsSolved, disconnect, giveMac, useLink, type Driver } from '../smart/link.ts';
import { recentre } from '../smart/pose.ts';
import { Icon } from './icons.tsx';
import { Sheet } from './kit.tsx';
import { LiveCube } from './LiveCube.tsx';

const BLUEFY = 'https://apps.apple.com/app/id1492822055';
const onApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Bouton « cube connecté », avec un point quand un cube est là. */
export function SmartButton() {
  const [open, setOpen] = useState(false), on = useLink().status === 'on';
  return <>
    <button class={`round smart-btn ${on ? 'on' : ''}`} aria-label={on ? 'Cube connecté' : 'Connecter mon cube'} onClick={() => setOpen(true)}><Icon name="bluetooth" /></button>
    {open && <SmartSheet onClose={() => setOpen(false)} />}
  </>;
}

export function SmartSheet({ onClose }: { onClose: () => void }) {
  const link = useLink();
  return (
    <Sheet title="Cube connecté" onClose={onClose}>
      {!canBluetooth() ? <NoBluetooth /> : link.asking !== null ? <AskMac name={link.asking} /> : link.status === 'on' ? (
        <div class="smart-on">
          <div class="smart-live"><LiveCube /></div>
          <div class="stack">
          <p class="smart-name"><strong>{link.name}</strong>{link.battery !== null && <span class="muted"><span class="cell" style={{ '--level': link.battery / 100 }} />Batterie {link.battery} %</span>}</p>
          <p class="hint">Tourne une face : le cube à l’écran suit. S’il ne ressemble plus au tien, résous ton cube puis touche « Mon cube est résolu ».</p>
          {link.gyro && <><p class="hint">Le cube à l’écran est de travers ? Tiens le tien blanc en haut, vert devant, puis touche « Recentrer ».</p>
            <button class="btn wide" onClick={recentre}>Recentrer</button></>}
          <div class="two"><button class="btn" onClick={() => void cubeIsSolved()}>Mon cube est résolu</button><button class="btn" onClick={disconnect}>Déconnecter</button></div>
          <button class="btn primary wide" onClick={onClose}>C’est parti</button>
          </div>
        </div>
      ) : <Start busy={link.status === 'connecting'} error={link.error} />}
    </Sheet>
  );
}

function Start({ busy, error }: { busy: boolean; error: string | null }) {
  // Chargé d'avance : la liste Bluetooth doit s'ouvrir dans l'appui même.
  const [driver, setDriver] = useState<Driver | null>(null), [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); loadDriver().then((d) => setDriver(() => d), () => setFailed(true)); };
  useEffect(load, []);
  return <>
    <p>Kubo suit ton cube 3×3 : le chrono part et s’arrête tout seul, et tu fais les leçons sur ton vrai cube.</p>
    <p class="hint">Marques reconnues : GAN, MoYu, QiYi, Giiker, GoCube et Rubik’s Connected. Tourne une face pour réveiller le cube, et ferme l’app de sa marque.</p>
    {error && <p class="verdict ko" role="alert">{error}</p>}
    {failed ? <button class="btn wide" onClick={load}>Le chargement a échoué. Réessayer</button>
      : busy ? <div class="two"><button class="btn primary" disabled>Connexion…</button><button class="btn" onClick={disconnect}>Annuler</button></div>
        : <button class="btn primary wide" disabled={!driver} onClick={() => void connect(driver!)}>Connecter mon cube</button>}
    {error && !busy && driver && <button class="btn wide" onClick={() => void connect(driver, true)}>Mon cube n’est pas dans la liste</button>}
  </>;
}

function AskMac({ name }: { name: string }) {
  const [text, setText] = useState(''), [bad, setBad] = useState(false);
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); setBad(!giveMac(text)); }}>
      <p>{name ? <><strong>{name}</strong> a besoin de son adresse Bluetooth</> : 'Ce cube a besoin de son adresse Bluetooth'} pour que Kubo le comprenne.</p>
      <p class="hint">Le plus simple dans Bluefy : ouvre ses réglages, active « Enable BLE Advertisements », puis réessaie. Sinon, l’app de la marque l’affiche souvent dans les infos du cube.</p>
      <input class="field" value={text} onInput={(e) => { setText(e.currentTarget.value); setBad(false); }} placeholder="AB:12:CD:34:EF:56" aria-label="Adresse Bluetooth du cube" autocapitalize="characters" autocomplete="off" spellcheck={false} />
      {bad && <p class="verdict ko" role="alert">Il faut 12 chiffres ou lettres de A à F.</p>}
      <div class="two"><button class="btn primary">Continuer</button><button type="button" class="btn" onClick={disconnect}>Annuler</button></div>
    </form>
  );
}

function NoBluetooth() {
  const [copied, setCopied] = useState<boolean | null>(null), address = location.origin + location.pathname;
  if (!onApple()) return <p>Ce navigateur n’a pas le Bluetooth. Ouvre Kubo dans Chrome, sur Android ou sur ordinateur.</p>;
  return <>
    <p>Sur iPhone, Safari ne laisse pas les sites utiliser le Bluetooth. Il faut ouvrir Kubo dans <strong>Bluefy</strong>, un navigateur qui sait le faire.</p>
    <ol class="how">
      <li>Installe Bluefy depuis l’App Store.</li>
      <li>Dans ses réglages, active « Enable BLE Advertisements ».</li>
      <li>Ouvre l’adresse de Kubo dans Bluefy, puis reviens ici.</li>
    </ol>
    <div class="two">
      <a class="btn primary" href={BLUEFY} target="_blank" rel="noreferrer">Voir Bluefy</a>
      <button class="btn" onClick={() => navigator.clipboard.writeText(address).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Adresse copiée' : 'Copier l’adresse'}</button>
    </div>
    {copied === false && <p class="hint">Adresse à taper : {address}</p>}
    <p class="hint">Bluefy ne voit pas tes temps ni tes étoiles d’ici. Pour les emporter : Réglages, Sauvegarder, puis Restaurer dans Bluefy.</p>
  </>;
}
