// Line icons for the touch buttons (task M.2). Our own simple 24x24 drawings, white strokes.

const svg = (body: string): string =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  gas: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  brake: svg('<path d="M12 5v14M5 12l7 7 7-7"/>'),
  left: svg('<path d="M15 4l-8 8 8 8"/>'),
  right: svg('<path d="M9 4l8 8-8 8"/>'),
  run: svg('<circle cx="15" cy="4" r="2"/><path d="M8 21l3-6 3 2v4M6 11l3-3h5l3 4h3M11 15l1-7"/>'),
  drift: svg('<circle cx="12" cy="12" r="5.5"/><path d="M5 5.5a9 9 0 0 0 0 13M19 5.5a9 9 0 0 1 0 13M12 9v3.5M12 15v.2"/>'),
  getIn: svg('<path d="M14 4h5v16h-5M3 12h11M10 8l4 4-4 4"/>'),
  getOut: svg('<path d="M10 4H5v16h5M9 12h12M17 8l4 4-4 4"/>'),
  ride: svg('<path d="M5 17h14l-2-6H7l-2 6zM7 17v2M17 17v2M9 11l1-4h4l1 4"/>'),
  horn: svg('<path d="M3 10v4h4l6 4V6l-6 4H3zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>'),
  boost: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>'),
  unstuck: svg('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'),
  map: svg('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>'),
  back: svg('<path d="M15 4l-8 8 8 8"/>'),
  fist: svg('<path d="M7 11V8a1.5 1.5 0 0 1 3 0v2M10 10V7a1.5 1.5 0 0 1 3 0v3M13 10V8a1.5 1.5 0 0 1 3 0v3M16 11v-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3a1.5 1.5 0 0 1 2.4-1.8L7 13"/>'),
  bat: svg('<path d="M4 20l3-3M7 17l10-11a2.5 2.5 0 0 1 3.5 3.5L9.5 19.5z"/>'),
  gun: svg('<path d="M3 8h17v4h-9l-1 2H8l-1 5H4l1-7H3z"/><path d="M14 12v2"/>'),
  throwIt: svg('<circle cx="17" cy="6" r="3"/><path d="M4 20c2-6 6-10 11-12"/><path d="M4 14v6h6"/>'),
  jump: svg('<path d="M12 3v11M7 8l5-5 5 5M5 20h14"/>'),
  crouch: svg('<circle cx="12" cy="7" r="2"/><path d="M8 20l2-5 4 1 2 4M9 13l3-3 4 2"/>'),
  swap: svg('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
  emote: svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5a4 4 0 0 0 7 0M9 9.5v.5M15 9.5v.5"/>'),
  // Start screen and menu (Phase U).
  car: svg('<path d="M4 16h16v-3l-2-5H6l-2 5v3zM4 13h16M7 16v2M17 16v2"/><circle cx="7.5" cy="13" r=".6"/><circle cx="16.5" cy="13" r=".6"/>'),
  star: svg('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/>'),
  people: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3c3 .1 5.5 2.3 5.5 5.7"/>'),
  flag: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5-12-7.5z"/>'),
  book: svg('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 1 2-2h13"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M2 20h20"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  exit: svg('<path d="M10 4H5v16h5M9 12h12M17 8l4 4-4 4"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  keyboard: svg('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
  phone: svg('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  // SeemaFonu apps (Phase F).
  chat: svg('<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9.5h8M8 12.5h5"/>'),
  bag: svg('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  garage: svg('<path d="M3 10l9-6 9 6v10H3V10z"/><path d="M7 20v-7h10v7M7 16h10"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4V8z"/><circle cx="12" cy="13" r="3.5"/>'),
  photos: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4.5a3.5 3.5 0 0 0 3.7 4M16 6h3.5a3.5 3.5 0 0 1-3.7 4M12 13v4M8 20h8M9.5 17h5"/>'),
  wand: svg('<path d="M4 20l11-11M14 4v3M19 9h-3M17.5 5.5l-2 2M12 6.5l1 1M17.5 11.5l-1-1"/>'),
  share: svg('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>'),
  more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>'),
  download: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
} as const;

export type IconName = keyof typeof ICONS;
