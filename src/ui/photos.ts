// Camera and gallery (task F.12). SeemaFonu's Bomma teeyi (camera) app hides the HUD and shows
// a shutter; a photo is the 3D view straight after a frame is drawn, with the game's name and
// the map credit written in the corner. Photos are kept on this device in IndexedDB (they
// survive a reload) and shown on the gallery page, which can share one through the
// phone's share sheet, save it as a file, or delete it. If the device cannot keep photos or
// share them, it says so: nothing is faked. All text is set with textContent.

import type { Game } from '../game';
import { btn, h, type Menu, type MenuPage } from './menu';
import { ICONS } from './icons';

const DB = 'kurnool-chaos-photos';
const STORE = 'photos';
/** The oldest go when there are more than this many. */
export const MAX_PHOTOS = 40;
/** Longest side of a saved photo, in pixels. */
const MAX_SIDE = 1600;
const CREDIT = '© OpenStreetMap contributors';

export interface Photo {
  id: number;
  at: number;
  blob: Blob;
}

/** Photos on this device. Every call fails with a clear Error if the browser has no IndexedDB. */
export class PhotoStore {
  private db: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    if (!this.db) {
      this.db = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('This browser cannot keep photos (no IndexedDB)'));
          return;
        }
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(new Error(`Photos could not be opened: ${req.error?.message ?? 'unknown error'}`));
      });
      this.db.catch(() => (this.db = null)); // try again next time
    }
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(new Error(`Photos: ${tx.error?.message ?? 'could not be saved'}`));
      tx.onabort = () => reject(new Error(`Photos: ${tx.error?.message ?? 'storage is full'}`));
    });
  }

  /** Newest first. */
  async list(): Promise<Photo[]> {
    const all = await this.run<Photo[]>('readonly', (s) => s.getAll() as IDBRequest<Photo[]>);
    return all.sort((a, b) => b.at - a.at);
  }

  async add(blob: Blob): Promise<void> {
    await this.run('readwrite', (s) => s.add({ at: Date.now(), blob }));
    const all = await this.list();
    for (const p of all.slice(MAX_PHOTOS)) await this.remove(p.id);
  }

  async remove(id: number): Promise<void> {
    await this.run('readwrite', (s) => s.delete(id));
  }
}

/** A file name for a photo: kurnool-chaos-2026-12-06-1530.jpg */
export function photoName(at: number): string {
  const d = new Date(at);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `kurnool-chaos-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
}

/**
 * Copy the 3D view into a picture with the name and credit in the corner. Must run straight
 * after renderer.render in the same frame (the WebGL picture is gone after it is shown).
 */
function snapshot(gl: HTMLCanvasElement): HTMLCanvasElement {
  const k = Math.min(1, MAX_SIDE / Math.max(gl.width, gl.height));
  const c = document.createElement('canvas');
  c.width = Math.round(gl.width * k);
  c.height = Math.round(gl.height * k);
  const g = c.getContext('2d');
  if (!g) throw new Error('This browser cannot make pictures (no 2D canvas)');
  g.drawImage(gl, 0, 0, c.width, c.height);
  const s = Math.max(12, Math.round(c.height / 40));
  g.textBaseline = 'bottom';
  g.shadowColor = 'rgb(0 0 0 / 0.7)';
  g.shadowBlur = s / 3;
  g.fillStyle = '#ffd21f';
  g.font = `800 ${Math.round(s * 1.4)}px 'Baloo 2', system-ui, sans-serif`;
  g.fillText('Kurnool Chaos', s, c.height - s * 1.6);
  g.fillStyle = '#f5f1e6';
  g.font = `600 ${s}px system-ui, sans-serif`;
  g.fillText(CREDIT, s, c.height - s * 0.5);
  return c;
}

function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('The photo could not be made'))), 'image/jpeg', 0.88));
}

/** Photo mode: hides the HUD, a shutter at the bottom. */
export class PhotoMode {
  readonly store = new PhotoStore();
  private readonly bar = h('div');
  private readonly flash = h('div');
  private want = false;
  private busy = false;
  /** Saved a photo (the gallery shows it next time). */
  onSaved: () => void = () => {};
  onToggle: (on: boolean) => void = () => {};

  constructor(
    private readonly game: Game,
    private readonly menu: Menu,
  ) {
    this.bar.id = 'photobar';
    this.bar.hidden = true;
    this.bar.setAttribute('role', 'toolbar');
    this.bar.setAttribute('aria-label', 'Camera');
    const close = btn('', 'pbx', () => this.close());
    close.innerHTML = ICONS.close;
    close.setAttribute('aria-label', 'Leave the camera (Esc)');
    const shoot = btn('', 'pbshoot', () => (this.want = true));
    shoot.setAttribute('aria-label', 'Take a photo (Enter)');
    const gal = btn('', 'pbgal', () => {
      this.close();
      this.menu.open('gallery');
    });
    gal.innerHTML = ICONS.photos;
    gal.setAttribute('aria-label', 'Open the gallery');
    const tip = h('span', 'pbtip', window.matchMedia('(pointer: coarse)').matches ? 'Tap to take' : 'Enter or click to take · Esc to leave');
    this.bar.append(tip, close, shoot, gal);
    this.flash.id = 'photoflash';
    this.flash.hidden = true;
    document.body.append(this.bar, this.flash);
    window.addEventListener('keydown', (e) => {
      if (!this.isOn) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        this.close();
      } else if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyK') && !e.repeat) {
        e.preventDefault();
        this.want = true;
      }
    });
  }

  get isOn(): boolean {
    return !this.bar.hidden;
  }

  open(): void {
    this.bar.hidden = false;
    document.body.classList.add('photomode');
    this.onToggle(true);
    this.bar.querySelector<HTMLElement>('.pbshoot')?.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.isOn) return;
    this.bar.hidden = true;
    document.body.classList.remove('photomode');
    this.onToggle(false);
  }

  /** Call straight after renderer.render: takes the photo if the shutter was pressed. */
  afterRender(gl: HTMLCanvasElement): void {
    if (!this.want) return;
    this.want = false;
    if (this.busy) return;
    let pic: HTMLCanvasElement;
    try {
      pic = snapshot(gl);
    } catch (e) {
      this.game.toast(e instanceof Error ? e.message : 'The photo could not be made', 'bad');
      return;
    }
    this.flash.hidden = false;
    window.setTimeout(() => (this.flash.hidden = true), 180);
    this.busy = true;
    void toJpeg(pic)
      .then((b) => this.store.add(b))
      .then(() => {
        this.game.toast('Photo adhirindi! Saved in the gallery');
        this.onSaved();
      })
      .catch((e: unknown) => this.game.toast(e instanceof Error ? e.message : 'The photo could not be saved', 'bad'))
      .finally(() => (this.busy = false));
  }
}

/** Share a photo through the phone's share sheet; false (with why) where the browser cannot. */
async function sharePhoto(p: Photo): Promise<{ ok: boolean; msg: string }> {
  const file = new File([p.blob], photoName(p.at), { type: 'image/jpeg' });
  const data: ShareData = { files: [file], title: 'Kurnool Chaos', text: 'From Kurnool Chaos' };
  if (!navigator.share || !navigator.canShare?.(data)) return { ok: false, msg: 'This browser cannot share pictures. Use Save instead' };
  try {
    await navigator.share(data);
    return { ok: true, msg: 'Shared' };
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return { ok: true, msg: '' };
    return { ok: false, msg: `Could not share: ${e instanceof Error ? e.message : 'unknown error'}` };
  }
}

function savePhoto(p: Photo): void {
  const url = URL.createObjectURL(p.blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: photoName(p.at) });
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The Photolu (gallery) page. */
export function galleryPage(store: PhotoStore, refresh: () => void, openCamera: () => void): { page: MenuPage; reload: () => void } {
  let photos: Photo[] | null = null;
  let error = '';
  let loading = false;
  let viewing: number | null = null;
  let msg = '';
  let armed = false;
  const urls = new Map<number, string>();
  const urlOf = (p: Photo): string => {
    let u = urls.get(p.id);
    if (!u) {
      u = URL.createObjectURL(p.blob);
      urls.set(p.id, u);
    }
    return u;
  };
  const load = (): void => {
    if (loading) return;
    loading = true;
    store
      .list()
      .then((list) => {
        photos = list;
        error = '';
        for (const [id, u] of urls) {
          if (!list.some((p) => p.id === id)) {
            URL.revokeObjectURL(u);
            urls.delete(id);
          }
        }
      })
      .catch((e: unknown) => (error = e instanceof Error ? e.message : 'Photos could not be read'))
      .finally(() => {
        loading = false;
        refresh();
      });
  };
  const page: MenuPage = {
    id: 'gallery',
    title: 'Gallery',
    render() {
      const out: HTMLElement[] = [];
      if (photos === null && !error) {
        load();
        out.push(h('p', 'note', 'Loading photos…'));
        return out;
      }
      if (error) {
        out.push(h('p', 'shopmsg bad', error));
        out.push(btn('Try again', '', () => ((error = ''), (photos = null), refresh())));
        return out;
      }
      const list = photos ?? [];
      const p = viewing !== null ? list.find((q) => q.id === viewing) : undefined;
      if (p) {
        // One photo, big, with Share / Save / Delete.
        const img = h('img', 'gview');
        img.src = urlOf(p);
        img.alt = `Photo from ${new Date(p.at).toLocaleString()}`;
        out.push(img);
        out.push(h('p', 'note', new Date(p.at).toLocaleString()));
        const row = h('div', 'gacts');
        const share = btn('Share', 'primary', () => {
          void sharePhoto(p).then((r) => {
            msg = r.msg;
            refresh();
          });
        });
        share.insertAdjacentHTML('afterbegin', ICONS.share);
        const save = btn('Save', '', () => savePhoto(p));
        save.insertAdjacentHTML('afterbegin', ICONS.download);
        const del = btn(armed ? 'Delete?' : 'Delete', armed ? 'danger' : '', () => {
          if (!armed) {
            armed = true;
            refresh();
            return;
          }
          armed = false;
          void store
            .remove(p.id)
            .then(() => {
              viewing = null;
              msg = 'Deleted';
              load();
            })
            .catch((e: unknown) => {
              msg = e instanceof Error ? e.message : 'Could not delete';
              refresh();
            });
        });
        del.insertAdjacentHTML('afterbegin', ICONS.trash);
        row.append(share, save, del);
        out.push(row);
        if (msg) out.push(h('p', 'shopmsg', msg));
        out.push(btn('All photos', '', () => ((viewing = null), (msg = ''), (armed = false), refresh())));
        return out;
      }
      const top = h('div', 'card gtop');
      top.append(h('span', '', list.length ? `${list.length} photo${list.length === 1 ? '' : 's'} on this device` : 'No photos yet'));
      const cam = btn('Camera', 'primary', openCamera);
      cam.insertAdjacentHTML('afterbegin', ICONS.camera);
      top.append(cam);
      out.push(top);
      if (msg) out.push(h('p', 'shopmsg', msg));
      if (!list.length) {
        out.push(h('p', 'note', 'Open the Camera app, line up a crash or your friends, and tap the shutter. Photos stay on this device.'));
        return out;
      }
      const grid = h('div', 'ggrid');
      for (const q of list) {
        const b = btn('', 'gthumb', () => {
          viewing = q.id;
          msg = '';
          armed = false;
          refresh();
        });
        const img = h('img');
        img.src = urlOf(q);
        img.alt = '';
        img.loading = 'lazy';
        b.append(img);
        b.setAttribute('aria-label', `Photo from ${new Date(q.at).toLocaleString()}`);
        grid.append(b);
      }
      out.push(grid);
      out.push(h('p', 'note', `The newest ${MAX_PHOTOS} are kept.`));
      return out;
    },
  };
  /** Read the photos again next time the page shows (one was just taken). */
  const reload = (): void => {
    photos = null;
    viewing = null;
  };
  return { page, reload };
}
