import { useRef, useState } from 'preact/hooks';
import { APP_NAME } from '../config.ts';
import { SETS } from '../data/library.ts';
import { caseColors } from '../render/colors.ts';
import { CaseDiagram } from '../render/diagram.tsx';
import { DEFAULT_PALETTE, exportBackup, importBackup, resetAll, setSettings, storageFailed, useStore, type Palette } from '../store/store.ts';
import license from '../../data/sources/LICENSE?raw';
import smartLicense from '../../vendor/smartcube-LICENSE.txt?raw';
import { Confirm, Page, plural, Ribbons, Segmented, Sheet } from './kit.tsx';

const PARTS = [['look', 'Apparence', 'eye'], ['play', 'Utilisation', 'timer'], ['data', 'Données', 'grid']] as const;

const NAMES: [keyof Palette, string][] = [['white', 'Blanc'], ['yellow', 'Jaune'], ['red', 'Rouge'], ['orange', 'Orange'], ['green', 'Vert'], ['blue', 'Bleu']];

export function SettingsPage() {
  const s = useStore((d) => d.settings), solves = useStore((d) => d.solves.length), learned = useStore((d) => Object.values(d.progress).filter((v) => v === 'learned').length);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [credits, setCredits] = useState(false), [part, setPart] = useState<(typeof PARTS)[number][0]>('look');
  const file = useRef<HTMLInputElement>(null);
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;

  const save = async () => {
    const name = `${APP_NAME.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`;
    const f = new File([exportBackup()], name, { type: 'application/json' });
    // Sur iPhone, la feuille de partage permet « Enregistrer dans Fichiers » (iCloud Drive).
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [f] }); } catch { /* partage annulé */ }
      return;
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  };
  const load = async (f?: File) => {
    if (!f) return;
    const r = importBackup(await f.text());
    setMessage({ ok: r.ok, text: r.ok ? 'Sauvegarde restaurée.' : r.error! });
    file.current!.value = '';
  };

  return (
    <Page title="Réglages" tabs={<Ribbons label="Réglages" tabs={PARTS.map(([id, label, icon]) => ({ label, icon, on: id === part, onClick: () => setPart(id) }))} />}>
      {!installed && part === 'look' && (
        <section class="note">
          <h2>Installer sur l’iPhone</h2>
          <p>Dans Safari, touche Partager, puis « Sur l’écran d’accueil ». L’app s’ouvre alors en plein écran, marche hors ligne, et iOS garde tes données. Sans cela, Safari peut les effacer après sept jours sans visite.</p>
        </section>
      )}
      {storageFailed && <p class="verdict ko">Le navigateur refuse d’enregistrer tes données. Vérifie que tu n’es pas en navigation privée.</p>}
      {part === 'look' && <section>
        <h2>Thème</h2>
        <Segmented label="Thème" value={s.theme} onChange={(theme) => setSettings({ theme })} options={[['auto', 'Automatique'], ['light', 'Jour'], ['dark', 'Nuit']]} />
        <h3>Couleurs du cube</h3>
        <div class="palette">
          <CaseDiagram set={SETS.find((x) => x.id === 'pll')!} alg={SETS.find((x) => x.id === 'pll')!.cases[6].algs[0]} colors={caseColors(s.palette)} />
          <div class="palette-grid">{NAMES.map(([k, label]) => (
            <label key={k}><input type="color" value={s.palette[k]} onChange={(e) => setSettings({ palette: { ...s.palette, [k]: e.currentTarget.value } })} />{label}</label>
          ))}</div>
        </div>
        <button class="btn" onClick={() => setSettings({ palette: { ...DEFAULT_PALETTE } })}>Couleurs d’origine</button>
      </section>}
      {part === 'play' && <><section>
        <h2>Lecture 3D</h2>
        <Segmented label="Vitesse" value={s.speed} onChange={(speed) => setSettings({ speed })} options={[[0.5, '0,5×'], [1, '1×'], [1.5, '1,5×'], [2, '2×'], [3, '3×']]} />
      </section>
      <section>
        <h2>Chrono</h2>
        <label class="switch"><span>Inspection de 15 secondes</span><input type="checkbox" checked={s.inspection} onChange={(e) => setSettings({ inspection: e.currentTarget.checked })} /></label>
        <label class="switch"><span>Cacher le temps pendant la résolution</span><input type="checkbox" checked={s.hideTime} onChange={(e) => setSettings({ hideTime: e.currentTarget.checked })} /></label>
      </section></>}
      {part === 'data' && <><section>
        <h2>Tes données</h2>
        <p class="hint">{plural(learned, 'cas appris', 'cas appris')}, {plural(solves, 'temps enregistré', 'temps enregistrés')}. Tout reste sur cet appareil : fais une sauvegarde pour changer de téléphone.</p>
        <div class="two"><button class="btn" onClick={() => void save()}>Sauvegarder</button><button class="btn" onClick={() => file.current!.click()}>Restaurer</button></div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => void load(e.currentTarget.files?.[0])} />
        {message && <p class={`verdict ${message.ok ? 'ok' : 'ko'}`} role="status">{message.text}</p>}
        <Confirm class="btn danger wide" ask="Appuie encore pour tout effacer" onConfirm={() => { resetAll(); setMessage({ ok: true, text: 'Tout a été effacé.' }); }}>Effacer toutes les données</Confirm>
      </section>
      <button class="linklike" onClick={() => setCredits(true)}>Crédits</button></>}
      {credits && (
        <Sheet title="Crédits" onClose={() => setCredits(false)}>
          <p>Une grande partie des algorithmes vient du projet libre cubingapp de Spencer Chubb. Les autres ont été calculés pour cette app. Les {SETS.reduce((a, x) => a + x.cases.length, 0)} cas ont tous été vérifiés par simulation.</p>
          <pre class="license">{license}</pre>
          <p>Les cubes connectés passent par smartcube-web-bluetooth, de Pau Oliva et Andy Fedotov.</p>
          <pre class="license">{smartLicense}</pre>
          <p class="hint">Autres bibliothèques : three.js, cubejs, Preact, aes-js, lz-string (licence MIT), RxJS (licence Apache 2.0).</p>
        </Sheet>
      )}
    </Page>
  );
}
