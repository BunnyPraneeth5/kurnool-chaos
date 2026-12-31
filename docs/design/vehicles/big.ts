// Sample buses and lorry.
import * as THREE from 'three';
import { Kit, text } from '../police/kit';
import { CHAR, CREAM, GLASS, RUBBER, STEEL, band, both, line, limb, nose, over, shell, type Arch } from './body';

const yellowPlate = (s: string) => text(s, '#14171a', { back: '#f4c22a', edge: '#1e2228', fill: 0.6 });
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
export interface BusLook { name: string; paint: number; low: number; line: number; board: [string, string]; side: string; foot: string; plate: string; luggage: boolean; ink: string }
export const CITY: BusLook = { name: 'City bus', paint: 0xc93a30, low: CREAM, line: 0xf0b429, board: ['KURNOOL CITY', 'BUS STAND - C CAMP'], side: 'KURNOOL CITY BUS', foot: 'MANA OORU MANA BUS', plate: 'AP 21 TOWN', luggage: false, ink: '#fff4d6' };
export const EXPRESS: BusLook = { name: 'Express bus', paint: 0x1f8a57, low: CREAM, line: 0xf0b429, board: ['EXPRESS', 'KURNOOL - NANDYAL'], side: 'RAYALASEEMA EXPRESS', foot: 'KURNOOL BUS STAND', plate: 'AP 21 RUSH', luggage: true, ink: '#fff4d6' };

export function bus(o: BusLook, len = 9.6): THREE.Group {
  const k = new Kit(), z1 = len / 2, z0 = -z1, r = 0.48, fz = z1 - 2.05, bz = z0 + 2.35, arches: Arch[] = [{ z: bz, y: r, r: 0.59 }, { z: fz, y: r, r: 0.59 }];
  const wide = (z: number, y: number): number => 1.25 - nose(z, z0, z1, 0.2, 0.34) - 0.05 * Math.max(0, y - 1.5) - 0.03 * Math.max(0, (0.8 - y) / 0.4) ** 2, skin = { z0, z1, wide, arches, fine: 0.16 };
  k.box(1.7, 0.7, len - 0.8, 0x141518, [0, 0.72, 0], undefined, 0.02);
  shell(k, { ...skin, low: over(0.44, arches), top: line([[z0, 2.86], [z0 + 0.25, 2.98], [z1 - 0.4, 3.0], [z1, 2.86]], 0.15), round: 0.24, crown: 0.06 }, o.paint);
  // Light lower half, a bright line, dark skirt.
  band(k, skin, over(0.6, arches), (z) => Math.max(over(0.6, arches)(z), 1.2), o.low, 0.007, 'both');
  band(k, skin, 1.2, 1.26, o.line, 0.012, 'both');
  band(k, skin, over(0.42, arches), (z) => Math.max(over(0.44, arches)(z), 0.62), 0x34373e, 0.014, 'both');
  // Windows: one dark band with painted posts and a sliding rail.
  const doorA = z1 - 1.5, doorB = z1 - 0.5, back = z0 + 0.35, w0 = 1.5, w1 = 2.34;
  band(k, { ...skin, z0: back, z1: doorA - 0.12 }, w0, w1, GLASS, 0.008, 'none', 1);
  band(k, { ...skin, z0: back, z1: z1 - 1.05 }, w0, w1, GLASS, 0.008, 'none', -1);
  both((s) => {
    const end = s > 0 ? doorA - 0.12 : z1 - 1.05, n = s > 0 ? 6 : 7, step = (end - back) / n, tilt = s * 0.05;
    for (let i = 0; i <= n; i++) k.box(0.03, w1 - w0 + 0.06, i === 0 || i === n ? 0.1 : 0.085, o.paint, [s * (wide(0, 1.92) + 0.012), (w0 + w1) / 2, back + step * i], [0, 0, tilt], 0.012);
    for (let i = 0; i < n; i++) {
      const c = back + step * (i + 0.5);
      k.box(0.02, w1 - w0, 0.025, 0x8f979f, [s * (wide(0, 1.92) + 0.012), (w0 + w1) / 2, c], [0, 0, tilt], 0.006);
      for (const y of [1.68, 1.84]) k.box(0.018, 0.02, step - 0.08, 0xc9ced3, [s * (wide(0, y) + 0.024), y, c], undefined, 0.006);
    }
    k.box(0.025, 0.05, end - back + 0.1, 0xc9ced3, [s * (wide(0, 1.47) + 0.012), 1.47, (end + back) / 2], undefined, 0.01);
    k.wheel(s * 1.05, r, fz, r, 0.3, { rim: 0xb9bfc6, spokes: 8, hub: 0xc8322c }).wheel(s * 1.05, r, bz, r, 0.34, { rim: 0xb9bfc6, spokes: 8, hub: 0xc8322c });
    // Lamps: two round ones a side, indicators, tall tail lights.
    k.box(0.52, 0.26, 0.04, 0x34373e, [s * 0.62, 0.86, z1 + 0.004], undefined, 0.1, 3);
    for (const x of [0.5, 0.74]) k.drum(0.105, 0.03, STEEL, [s * x, 0.86, z1 + 0.02], 'z');
    k.round('head', 0.088, 0.03, [s * 0.5, 0.86, z1 + 0.03]).round('head', 0.088, 0.03, [s * 0.74, 0.86, z1 + 0.03]);
    k.lamp('amber', 0.16, 0.08, 0.04, [s * 0.66, 1.1, z1 + 0.012], false).lamp('amber', 0.1, 0.06, 0.04, [s * 0.8, 2.86, z1 - 0.02], false).lamp('tail', 0.14, 0.32, 0.05, [s * 0.92, 0.95, z0 - 0.01]).lamp('amber', 0.14, 0.12, 0.05, [s * 0.92, 0.72, z0 - 0.01], false).lamp('tail', 0.1, 0.06, 0.04, [s * 0.8, 2.84, z0 - 0.0], false);
    // Big mirrors on arms.
    limb(k, [[s * 1.1, 2.5, z1 - 0.12, 0.035], [s * 1.36, 2.5, z1 + 0.12, 0.035], [s * 1.42, 2.3, z1 + 0.16, 0.035]], CHAR, 7, 8);
    k.box(0.2, 0.42, 0.09, CHAR, [s * 1.42, 2.08, z1 + 0.16], undefined, 0.05, 2).box(0.16, 0.36, 0.01, 0x9db4bf, [s * 1.42, 2.08, z1 + 0.112]);
  });
  // The folding door ahead of the left front wheel: two leaves with tall glass, and a step.
  k.box(0.03, 1.82, 1.02, 0x34373e, [wide(0, 1.5) + 0.006, 1.5, (doorA + doorB) / 2 - 0.06], [0, 0, 0.03], 0.012);
  for (const d of [-0.25, 0.25]) k.box(0.04, 1.7, 0.45, o.low, [wide(0, 1.5) + 0.014, 1.5, (doorA + doorB) / 2 - 0.06 + d], [0, 0, 0.03], 0.02, 2).box(0.03, 1.24, 0.31, GLASS, [wide(0, 1.68) + 0.03, 1.68, (doorA + doorB) / 2 - 0.06 + d], [0, 0, 0.03], 0.02, 2);
  k.box(0.14, 0.05, 0.95, 0x34373e, [1.24, 0.44, (doorA + doorB) / 2 - 0.06], undefined, 0.02);
  // The driver's own window and door on the right.
  band(k, { ...skin, z0: z1 - 0.93, z1: z1 - 0.42 }, 1.42, w1, GLASS, 0.01, 'none', -1);
  limb(k, [0, 1, 2, 3].map((i) => { const y = 0.75 + i * 0.52; return [-wide(z1 - 1.0, y) - 0.012, y, z1 - 0.99, 0.012, 0.014] as [number, number, number, number, number]; }), 0x4a4f57, 5, 5);
  // Windscreen round the corners, a post in the middle, wipers, name board over it.
  band(k, { ...skin, z0: z1 - 0.32, z1 }, 1.36, 2.42, GLASS, 0.012, 'front');
  k.box(0.05, 1.06, 0.03, o.paint, [0, 1.89, z1 + 0.018], undefined, 0.012).bar([-0.75, 1.4, z1 + 0.03], [-0.2, 1.95, z1 + 0.03], 0.01, RUBBER, 5).bar([0.2, 1.4, z1 + 0.03], [0.75, 1.95, z1 + 0.03], 0.01, RUBBER, 5);
  k.box(1.7, 0.38, 0.05, 0x17181c, [0, 2.66, z1 - 0.002], undefined, 0.05, 2);
  k.sign(1.62, 0.31, [0, 2.66, z1 + 0.026], [0, 0, 0], text([o.board[0], o.board[1]], '#ffcf4a', { fill: 1.05 }));
  // Grille, bumper, number.
  k.box(0.62, 0.34, 0.03, 0x34373e, [0, 0.92, z1 + 0.008], undefined, 0.04, 2);
  for (let i = 0; i < 4; i++) k.box(0.56, 0.03, 0.03, STEEL, [0, 0.82 + i * 0.07, z1 + 0.022], undefined, 0.01);
  k.box(2.3, 0.24, 0.24, 0x34373e, [0, 0.5, z1 - 0.02], undefined, 0.09, 2).box(2.3, 0.22, 0.2, 0x34373e, [0, 0.5, z0 + 0.0], undefined, 0.08, 2);
  k.sign(0.62, 0.15, [0, 0.52, z1 + 0.104], [0, 0, 0], yellowPlate(o.plate)).sign(0.62, 0.15, [-0.0, 0.52, z0 - 0.104], [0, Math.PI, 0], yellowPlate(o.plate));
  // Behind: a wide window, the ladder, words.
  k.box(1.6, 0.66, 0.03, GLASS, [0, 1.96, z0 - 0.004], undefined, 0.06, 2).sign(1.5, 0.17, [0, 1.42, z0 - 0.014], [0, Math.PI, 0], text(o.foot, o.ink, { fill: 1.1 })).sign(0.9, 0.17, [0, 1.0, z0 - 0.014], [0, Math.PI, 0], text('SOUND HORN', '#2b2622', { fill: 1.1 }));
  const L = -0.78;
  both((s) => k.bar([L + s * 0.17, 0.72, z0 - 0.07], [L + s * 0.17, 3.0, z0 - 0.07], 0.016, STEEL, 7).bar([L + s * 0.17, 3.0, z0 - 0.07], [L + s * 0.17, 3.09, z0 + 0.25], 0.016, STEEL, 7));
  for (let i = 0; i < 7; i++) k.bar([L - 0.17, 0.84 + i * 0.32, z0 - 0.07], [L + 0.17, 0.84 + i * 0.32, z0 - 0.07], 0.013, STEEL, 6);
  k.signs(3.1, 0.24, wide(0, 1.02) + 0.014, 1.0, -0.15, text(o.side, '#8a241e', { fill: 1.15 })).signs(2.4, 0.22, wide(0, 2.55) + 0.006, 2.55, -0.4, text('KURNOOL', o.ink, { fill: 1.15 }), 0.05);
  // Roof: hatches, or a rail with luggage under a net.
  const rz = -0.7;
  if (o.luggage) {
    both((s) => { k.bar([s * 0.92, 3.26, rz - 2.6], [s * 0.92, 3.26, rz + 2.6], 0.018, STEEL, 7); for (let i = 0; i < 6; i++) k.bar([s * 0.92, 3.0, rz - 2.6 + i * 1.04], [s * 0.92, 3.26, rz - 2.6 + i * 1.04], 0.014, STEEL, 6); });
    for (const z of [rz - 2.6, rz + 2.6]) k.bar([-0.92, 3.26, z], [0.92, 3.26, z], 0.018, STEEL, 7);
    const bags: [number, number, number, number, number, number, number][] = [[-0.45, -2.1, 0.7, 0.42, 0.6, 0x8a4a2c, 0.1], [0.4, -2.0, 0.6, 0.34, 0.8, 0x2d5fa8, -0.1], [-0.3, -1.2, 0.8, 0.3, 0.55, 0xb23a3a, 0], [0.42, -1.0, 0.55, 0.46, 0.5, 0x6b7a3a, 0.2], [-0.4, -0.3, 0.6, 0.38, 0.7, 0xd9a441, -0.1], [0.4, 0.1, 0.72, 0.32, 0.6, 0x7a4a8a, 0], [-0.35, 0.8, 0.7, 0.4, 0.55, 0x2f7f86, 0.1], [0.45, 1.2, 0.5, 0.5, 0.5, 0xb98b56, 0], [-0.3, 1.8, 0.8, 0.3, 0.6, 0x39414e, 0]];
    for (const [x, z, w, h, d, c, t] of bags) k.box(w, h, d, c, [x, 3.06 + h / 2, rz + z], [0, t, 0], 0.07, 2).box(0.05, h + 0.012, d + 0.012, 0x2b2320, [x - w * 0.22, 3.06 + h / 2, rz + z], [0, t, 0], 0.02);
  } else for (const z of [-2.6, 0.2, 2.6]) k.box(0.8, 0.08, 0.8, o.low, [0, 3.09, z], undefined, 0.035, 2);
  return k.done(o.name);
}

/** The painted lorry: colours, flowers, and words behind. */
export function lorry(paint = 0xe8762c): THREE.Group {
  const k = new Kit(), BLUE = 0x2456a6, YEL = 0xf6c52c, RED = 0xc92f2a, GRN = 0x1f8a57, WOOD = 0xa5683a, r = 0.5, fz = 2.5, bz = -1.95, bz2 = -2.98;
  // The frame, tanks, wheels (two axles behind).
  k.box(0.9, 0.24, 7.2, CHAR, [0, 0.86, -0.1]).box(1.7, 0.3, 1.9, 0x141518, [0, 0.8, 2.6]);
  // Cab: tall, rounded, a little narrower at the top.
  const z0 = 1.62, z1 = 3.72, arch: Arch[] = [{ z: fz, y: r, r: 0.63 }], wide = (z: number, y: number): number => 1.17 - nose(z, z0, z1, 0.08, 0.36) - 0.07 * Math.max(0, y - 1.7) - 0.05 * Math.max(0, (0.9 - y) / 0.4) ** 2, skin = { z0, z1, wide, arches: arch, fine: 0.1 };
  shell(k, { ...skin, low: over(0.62, arch), top: line([[z0, 2.62], [z1 - 0.5, 2.66], [z1, 2.5]], 0.16), round: 0.22, crown: 0.06 }, paint);
  band(k, skin, over(0.6, arch), (z) => Math.max(over(0.62, arch)(z), 0.8), BLUE, 0.014, 'front');
  band(k, skin, 1.42, 1.5, YEL, 0.01, 'front');
  band(k, skin, 1.36, 1.42, BLUE, 0.01, 'front');
  band(k, { ...skin, z0: 2.0, z1: 3.1 }, 1.6, 2.28, GLASS, 0.01);
  band(k, { ...skin, z0: z1 - 0.34, z1 }, 1.58, 2.3, GLASS, 0.014, 'front');
  both((s) => {
    k.wheel(s * 0.98, r, fz, r, 0.3, { rim: YEL, spokes: 8, hub: RED });
    for (const z of [bz, bz2]) k.wheel(s * 1.02, r, z, r, 0.44, { rim: YEL, spokes: 8, hub: RED });
    // Door seams, handle, quarter post, steps.
    for (const [z, a, b] of [[1.92, 0.9, 2.36], [3.18, 1.0, 2.36]] as const) limb(k, [0, 1, 2, 3, 4].map((i) => { const y = a + ((b - a) * i) / 4; return [s * (wide(z, y) + 0.002), y, z, 0.012, 0.014] as [number, number, number, number, number]; }), 0x3a2015, 5, 6);
    k.box(0.03, 0.7, 0.05, paint, [s * (wide(2.8, 1.94) + 0.012), 1.94, 2.82], [0, 0, s * 0.07], 0.012).box(0.035, 0.04, 0.2, STEEL, [s * (wide(2.1, 1.3) + 0.016), 1.28, 2.1], undefined, 0.014).box(0.2, 0.05, 0.5, CHAR, [s * 1.06, 0.55, 1.75], undefined, 0.02);
    // Mirrors, headlights in chrome, indicators.
    limb(k, [[s * 1.02, 2.3, 3.4, 0.03], [s * 1.34, 2.3, 3.62, 0.03], [s * 1.36, 1.75, 3.62, 0.03], [s * 1.08, 1.7, 3.4, 0.03]], STEEL, 7, 14);
    k.box(0.2, 0.4, 0.07, CHAR, [s * 1.36, 2.03, 3.62], undefined, 0.04, 2).box(0.16, 0.34, 0.01, 0x9db4bf, [s * 1.36, 2.03, 3.58]);
    k.drum(0.16, 0.06, STEEL, [s * 0.68, 1.02, 3.73], 'z').round('head', 0.13, 0.04, [s * 0.68, 1.02, 3.76]).lamp('amber', 0.15, 0.08, 0.05, [s * 0.68, 1.25, 3.73], false);
    k.lamp('tail', 0.24, 0.12, 0.05, [s * 0.9, 0.86, -3.82]).lamp('amber', 0.12, 0.12, 0.05, [s * 0.68, 0.86, -3.82], false);
    // Fuel tank one side, box of tools the other.
    if (s > 0) k.drum(0.27, 0.95, STEEL, [0.92, 0.72, 0.6], 'z', undefined, 22).box(0.58, 0.58, 0.05, RED, [0.92, 0.72, 0.32], undefined, 0.02).box(0.58, 0.58, 0.05, RED, [0.92, 0.72, 0.88], undefined, 0.02); else k.box(0.42, 0.5, 0.95, BLUE, [-0.95, 0.74, 0.6], undefined, 0.05, 2).box(0.02, 0.06, 0.2, YEL, [-1.17, 0.78, 0.6]);
    guard(s);
  });
  function guard(s: number): void { for (const z of [bz, bz2]) { const p: [number, number, number, number, number][] = []; for (let i = 0; i <= 8; i++) { const a = 0.5 + (i / 8) * (Math.PI - 1); p.push([s * 1.02, r + Math.sin(a) * (r + 0.07), z + Math.cos(a) * (r + 0.07), 0.5, 0.025]); } limb(k, p, CHAR, 8, 12); } k.box(0.46, 0.4, 0.03, 0x1d1e22, [s * 1.0, 0.44, -3.66], undefined, 0.02); }
  // Sun visor, crown board, horns, a string of black tassels, wipers.
  k.box(2.0, 0.05, 0.4, BLUE, [0, 2.4, 3.86], [0.32, 0, 0], 0.02, 2).box(2.1, 0.44, 0.1, BLUE, [0, 2.94, 3.3], undefined, 0.04, 2).box(2.16, 0.05, 0.14, YEL, [0, 3.17, 3.3], undefined, 0.02).box(2.16, 0.05, 0.14, YEL, [0, 2.72, 3.3], undefined, 0.02);
  const flower = (g: CanvasRenderingContext2D, x: number, y: number, q: number, petal: string, eye = '#f6c52c'): void => { g.fillStyle = petal; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * q * 0.55, y + Math.sin(a) * q * 0.55, q * 0.42, q * 0.24, a, 0, 7); g.fill(); } g.fillStyle = eye; g.beginPath(); g.arc(x, y, q * 0.3, 0, 7); g.fill(); };
  const title: Draw = (g, w, h) => { flower(g, h * 0.6, h / 2, h * 0.42, '#f3efe2', '#e8762c'); flower(g, w - h * 0.6, h / 2, h * 0.42, '#f3efe2', '#e8762c'); g.save(); g.translate(h * 1.2, 0); text('KURNOOL GOODS', '#ffd23a', { fill: 0.95 })(g, w - h * 2.4, h); g.restore(); };
  k.sign(2.02, 0.36, [0, 2.945, 3.354], [0, 0, 0], title);
  both((s) => { k.drum(0.075, 0.28, STEEL, [s * 0.8, 2.66, 3.68], 'z', 0.025).bar([s * 0.98, 1.6, 3.62], [s * 0.35, 1.61, 3.75], 0.01, RUBBER, 5); for (let i = 0; i < 5; i++) k.box(0.05, 0.13, 0.03, i % 2 ? RED : 0x1d1e22, [s * (0.12 + i * 0.2), 2.255, 4.03], undefined, 0.014); });
  // Face: grille with painted slats, a strip of flowers, a heavy bumper.
  k.box(0.86, 0.46, 0.04, CHAR, [0, 1.1, 3.725], undefined, 0.05, 2);
  for (let i = 0; i < 5; i++) k.box(0.78, 0.035, 0.03, i % 2 ? YEL : STEEL, [0, 0.95 + i * 0.075, 3.75], undefined, 0.012);
  k.box(2.36, 0.3, 0.26, YEL, [0, 0.62, 3.76], undefined, 0.08, 2);
  k.sign(2.2, 0.2, [0, 0.62, 3.893], [0, 0, 0], (g, w, h) => { g.fillStyle = '#17181c'; for (let x = -h; x < w; x += h * 1.4) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.7, h); g.lineTo(x + h * 1.3, 0); g.lineTo(x + h * 0.6, 0); g.fill(); } }).sign(0.62, 0.16, [0, 0.62, 3.9], [0, 0, 0], yellowPlate('AP 21 LOAD'));
  // The load bed: planks in a painted frame.
  const b0 = -3.75, b1 = 1.42, bc = (b0 + b1) / 2, bl = b1 - b0, by = 1.12, bh = 1.28;
  k.box(2.44, 0.12, bl, BLUE, [0, by - 0.04, bc], undefined, 0.03).box(2.3, bh, 0.08, WOOD, [0, by + bh / 2, b1 - 0.04], undefined, 0.02).box(2.3, bh, 0.08, paint, [0, by + bh / 2, b0 + 0.04], undefined, 0.02);
  const PANEL = [RED, GRN, BLUE, GRN, RED], n = 5, step = bl / n;
  both((s) => {
    for (let i = 0; i < 4; i++) k.box(0.07, 0.27, bl - 0.06, i % 2 ? 0x9a5f34 : 0xb0733f, [s * 1.17, by + 0.18 + i * 0.3, bc], undefined, 0.025);
    for (let i = 0; i <= n; i++) k.box(0.12, bh + 0.1, 0.1, paint, [s * 1.19, by + bh / 2, b0 + 0.05 + ((bl - 0.1) * i) / n], undefined, 0.03);
    for (const y of [by + 0.02, by + bh]) k.box(0.13, 0.09, bl, y > 2 ? YEL : BLUE, [s * 1.19, y, bc], undefined, 0.03);
    for (let i = 0; i < n; i++) k.box(0.03, 0.62, step - 0.3, PANEL[i], [s * 1.215, by + 0.64, b0 + step * (i + 0.5)], undefined, 0.012, 2);
  });
  const panel = (petal: string): Draw => (g, w, h) => { g.strokeStyle = '#f6c52c'; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84, h * 0.12); g.stroke(); flower(g, w / 2, h / 2, h * 0.3, petal); for (const x of [0.2, 0.8]) flower(g, w * x, h / 2, h * 0.13, '#f3efe2', '#e8762c'); };
  for (let i = 0; i < n; i++) k.signs(step - 0.34, 0.58, 1.234, by + 0.64, b0 + step * (i + 0.5), panel(i % 2 ? '#f3a6b4' : '#f3efe2'));
  // Back board.
  k.box(2.42, 0.1, 0.12, YEL, [0, by + bh, b0 + 0.02], undefined, 0.03).box(2.2, 0.18, 0.1, YEL, [0, 0.62, -3.78], undefined, 0.04, 2).box(2.42, 0.26, 0.08, BLUE, [0, 0.98, b0 + 0.02], undefined, 0.02);
  k.sign(2.1, 0.42, [0, by + 0.94, b0 - 0.004], [0, Math.PI, 0], text('HORN OK PLEASE', '#ffffff', { back: '#c92f2a', edge: '#f6c52c', round: 0.16, fill: 0.85 }));
  k.sign(2.1, 0.56, [0, by + 0.38, b0 - 0.004], [0, Math.PI, 0], (g, w, h) => { flower(g, h * 0.4, h / 2, h * 0.32, '#f3efe2', '#c92f2a'); flower(g, w - h * 0.4, h / 2, h * 0.32, '#f3efe2', '#c92f2a'); g.save(); g.translate(h * 0.75, 0); text(['MELLAGA VELLU', 'SAFE GA RAA'], '#1d3f7d', { fill: 1 })(g, w - h * 1.5, h); g.restore(); });
  k.sign(0.62, 0.16, [0, 0.98, b0 - 0.03], [0, Math.PI, 0], yellowPlate('AP 21 LOAD'));
  // The load: sacks under a tied sheet.
  const heap = { z0: b0 + 0.12, z1: b1 - 0.12, low: () => by + bh - 0.12, top: line([[b0, 2.5], [b0 + 0.5, 2.78], [-1.6, 2.95], [-0.4, 2.86], [0.8, 2.92], [b1 - 0.35, 2.76], [b1, 2.5]], 0.25), wide: (z: number, y: number) => 1.08 - 0.28 * Math.max(0, y - 2.4) + 0.012 * Math.sin(z * 9) - nose(z, b0 + 0.12, b1 - 0.12, 0.3), round: 0.3, crown: 0.07, fine: 0.09 };
  shell(k, heap, 0x3f6f8a);
  for (let z = b0 + 0.6; z < b1 - 0.4; z += 0.85) { const t = heap.top(z), p: [number, number, number, number][] = []; for (const [x, y] of [[-1.24, by + bh], [-1.08, by + bh + 0.1], [-0.92, t - 0.09], [-0.5, t + 0.045], [0, t + 0.085], [0.5, t + 0.045], [0.92, t - 0.09], [1.08, by + bh + 0.1], [1.24, by + bh]]) p.push([x, y, z, 0.035]); limb(k, p, 0xe9ddc0, 6, 26, [0, 0, 1]); }
  return k.done('Lorry');
}
