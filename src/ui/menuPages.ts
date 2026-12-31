import { btn, h, type MenuPage } from './menu';
import { saveSettings, settings, type Settings } from './settings';
import { canVibrate } from './haptics';
import { canFullScreen, goLandscape } from './landscape';
import { stats } from './stats';
import { VEHICLES, VEHICLE_TYPES } from '../vehicles/params';
import { CLIP_NAMES, clipInfo, sourceUrl, type Clip } from '../audio/clips';
import { TRACKS, TRACK_NAMES } from '../audio/music';

declare const __APP_VERSION__: string;

// Settings, Stats and About pages of the menu (TASKS H.2).

/** A row of choice buttons for one setting. */
function choice<K extends keyof Settings>(label: string, key: K, options: [Settings[K], string][], note = '', after?: () => void): HTMLElement {
  const row = h('div', 'setting');
  row.append(h('span', 'label', label));
  const opts = h('div', 'choices');
  for (const [value, text] of options) {
    const b = btn(text, settings()[key] === value ? 'on' : '', () => {
      saveSettings({ [key]: value } as Partial<Settings>);
      for (const c of opts.children) c.classList.remove('on');
      b.classList.add('on');
      after?.();
    });
    opts.append(b);
  }
  row.append(opts);
  if (note) row.append(h('small', '', note));
  return row;
}

/** What the Settings page can ask the game to do (phone controls, tasks M.4 and M.5). */
export interface ControlHooks {
  /** Close the menu and open the layout editor. */
  editControls(): void;
  /** Start tilt steering: null when it works, or why not. */
  startTilt(): Promise<string | null>;
  /** The way the phone is held now is straight ahead. */
  centreTilt(): void;
}

export function settingsPage(qualityNow: 'low' | 'high', controls: ControlHooks): MenuPage {
  return {
    id: 'settings',
    title: 'Settings',
    render: () => {
      const reload = h('p', 'note');
      reload.hidden = true;
      const reloadBtn = btn('Reload now', '', () => location.reload());
      reload.append('Quality changes after a reload (you stay in your room). ', reloadBtn);
      return [
        h('h2', '', 'Settings'),
        choice('Graphics quality', 'quality', [[null, 'Auto'], ['low', 'Low (phones)'], ['high', 'High (laptops)']], `Now: ${qualityNow}. Low has less traffic, shorter view and no lit windows. Auto and Low lower the graphics by themselves when the game runs slowly.`, () => (reload.hidden = false)),
        reload,
        choice('Camera distance', 'camera', [['near', 'Near'], ['normal', 'Normal'], ['far', 'Far']]),
        choice('Motion blur', 'blur', [[true, 'On'], [false, 'Off']], 'The road smears past when you drive fast.'),
        choice('Steering', 'steering', [['low', 'Gentle'], ['normal', 'Normal'], ['high', 'Quick']], 'How fast vehicles and you turn for the same stick or key.'),
        ...steeringRows(controls),
        ...fullScreenRow(),
        choice('Look speed', 'look', [['low', 'Slow'], ['normal', 'Normal'], ['high', 'Fast']], 'How far the camera turns when you drag on the screen (phones: right side; laptops: mouse).'),
        choice('Vibration', 'vibration', [[true, 'On'], [false, 'Off']], canVibrate ? 'Short buzz on button presses, getting in and out, and crashes.' : 'This browser cannot vibrate (iPhones never can).'),
        choice('Minimap', 'minimap', [[true, 'Show'], [false, 'Hide']]),
        choice('Sound', 'sound', [[true, 'On'], [false, 'Off']], 'Engine, horns, sirens and beeps. Starts after your first tap or key press.'),
        choice('Volume', 'volume', [['low', 'Low'], ['normal', 'Normal'], ['high', 'High']]),
        choice('Music', 'music', [['off', 'Off'], ['low', 'Low'], ['normal', 'Normal']], 'On the start screen, in races, at Sultan Mahal and in big police chases. About 2.3 MB of data per track, only when it plays.'),
        choice('Vehicle radio', 'radio', [[true, 'On'], [false, 'Off']], 'Kaburulu FM: short news in Telugu while you are in a vehicle, about the city and about how you drive. Silent only in the boss fight.'),
        h('p', 'note', 'Settings are saved on this device.'),
      ];
    },
  };
}

/** Mobiles that can: back to full screen after leaving it. */
function fullScreenRow(): HTMLElement[] {
  if (!canFullScreen || !window.matchMedia('(pointer: coarse)').matches) return [];
  const row = h('div', 'setting');
  row.append(h('span', 'label', 'Full screen'), btn('Go full screen', '', () => void goLandscape()));
  return [row];
}

/** Phone steering: joystick, arrow buttons or tilt, plus Centre tilt and Edit controls. */
function steeringRows(controls: ControlHooks): HTMLElement[] {
  const note = h('p', 'note');
  note.hidden = true;
  const centre = btn('Centre tilt (hold the phone straight, then tap)', '', () => {
    controls.centreTilt();
    note.hidden = false;
    note.textContent = 'Tilt centred.';
  });
  const showCentre = (): void => {
    centre.hidden = settings().steerMode !== 'tilt';
  };
  showCentre();
  const mode = choice(
    'Phone steering',
    'steerMode',
    [['stick', 'Joystick'], ['arrows', 'Arrow buttons'], ['tilt', 'Tilt the phone']],
    'Joystick: one stick walks and drives. Arrow buttons: left and right on the left, Gas and Brake on the right. Tilt: turn the phone like a steering wheel, Gas and Brake on the right.',
    () => {
      showCentre();
      note.hidden = true;
      if (settings().steerMode !== 'tilt') return;
      note.hidden = false;
      note.textContent = 'Checking the motion sensor…';
      void controls.startTilt().then((why) => {
        note.textContent = why ?? 'Tilt works. It centres itself each time you get in; use Centre tilt to set it again.';
      });
    },
  );
  const edit = h('div', 'setting');
  edit.append(h('span', 'label', 'Touch buttons'), btn('Edit controls', '', () => controls.editControls()), h('small', '', 'Move and resize the buttons and joystick, and change how see-through they are.'));
  return [mode, centre, note, edit];
}

function km(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

export function statsPage(chaosNow: () => { total: number; best: number }): MenuPage {
  return {
    id: 'stats',
    title: 'Stats',
    render: () => {
      const mins = Math.floor((performance.now() - stats.startedAt) / 60000);
      const rows: [string, string][] = [
        ['Playing for', `${mins} min`],
        ['Chaos points', String(chaosNow().total)],
        ['Best chaos round', String(chaosNow().best)],
        ['On foot', km(stats.distance.foot)],
        ...VEHICLE_TYPES.map((t): [string, string] => [`By ${VEHICLES[t].name.toLowerCase()}`, km(stats.distance[t])]),
        ['Top speed', `${Math.round(stats.topSpeed * 3.6)} km/h`],
        ['Hard crashes', String(stats.crashes)],
        ['Vehicles borrowed from traffic', String(stats.borrowed)],
        ['Rides with friends', String(stats.rides)],
        ['Police stars earned', String(stats.stars)],
        ['Cops escaped', String(stats.copsEscaped)],
        ['Times busted', String(stats.busted)],
      ];
      const table = h('table', 'stats');
      for (const [k, v] of rows) {
        const tr = h('tr');
        tr.append(h('th', '', k), h('td', '', v));
        table.append(tr);
      }
      return [h('h2', '', 'Stats (this session)'), table, h('p', 'note', 'These reset when you close the game.')];
    },
  };
}

/** Every recording with what it is used for, its name, author and page. */
function soundList(): HTMLUListElement {
  const list = h('ul', 'sounds');
  // One line per recording: several clips can come from the same one.
  const uses = new Map<number, { clip: Clip; use: Set<string> }>();
  for (const name of CLIP_NAMES) {
    const clip = clipInfo(name);
    const known = uses.get(clip.source.id);
    if (known) known.use.add(clip.use);
    else uses.set(clip.source.id, { clip, use: new Set([clip.use]) });
  }
  for (const { clip, use } of uses.values()) {
    const link = h('a', '', `freesound.org/s/${clip.source.id}`);
    link.href = sourceUrl(clip);
    link.target = '_blank';
    link.rel = 'noopener';
    const item = h('li', '', `${[...use].join(', ')}: “${clip.source.title}” by ${clip.source.author}, `);
    item.append(link);
    const by = clip.source.by;
    if (by) {
      const licence = h('a', '', `CC BY ${by}`);
      licence.href = `https://creativecommons.org/licenses/by/${by}/`;
      licence.target = '_blank';
      licence.rel = 'noopener';
      item.append(', ', licence);
    }
    list.append(item);
  }
  return list;
}

export function aboutPage(): MenuPage {
  return {
    id: 'about',
    title: 'About',
    render: () => {
      const p = (t: string): HTMLParagraphElement => h('p', '', t);
      return [
        h('h2', '', 'About Kurnool Chaos'),
        p(`Version ${__APP_VERSION__}. A browser game for friends, set in a low-poly Kurnool at dusk. Made by Bunny with Claude Code.`),
        p('Multiplayer: each player sends where they are about 5 times a second through Supabase Realtime, and friends are drawn a moment in the past so they move smoothly. Traffic, cops and pedestrians are your own; friends have theirs.'),
        h('h3', '', 'Data and credits'),
        p('Map © OpenStreetMap contributors (ODbL). Buildings: Overture Maps Foundation (ODbL), Google Open Buildings (CC BY 4.0). Water: Dynamic World (CC BY 4.0). Ground heights: Copernicus DEM, produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the EU and ESA.'),
        p('Telugu text: Noto Sans Telugu by the Noto Project Authors, SIL Open Font License 1.1. 3D: three.js (MIT). Realtime: Supabase.'),
        p('Source code: github.com/BunnyPraneeth5/kurnool-chaos'),
        h('h3', '', 'Sounds'),
        p('Recordings from Freesound, cut short, cleaned up and made smaller for the game. All are CC0 1.0 (public domain), except the ones marked CC BY.'),
        soundList(),
        h('h3', '', 'Music'),
        p(`Made by Bunny with Google Gemini. ${TRACK_NAMES.map((n) => `${TRACKS[n].title}: ${TRACKS[n].use}`).join('; ')}.`),
        h('h3', '', 'Radio voice'),
        p('Kaburulu FM: jokes, not real news. The voice is computer-made, by Bunny with Sarvam AI.'),
      ];
    },
  };
}
