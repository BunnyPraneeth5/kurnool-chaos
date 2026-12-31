import { text, type Draw, type Kit } from '../../police/kit';
import { both, CHAR, DARK, GLASS, limb, line, mirrors, nose, over, RUBBER, seam, shell, STEEL, wheels, type Arch, type Wide } from './body';
import { yellowPlate } from './small';

// The two buses and the lorry (A.15f), light versions of docs/design/vehicles.

const CREAM = 0xf3e9cf, YELLOW = 0xf0b429, SKIRT = 0x34373e, RAIL = 0xc9ced3;
interface BusLook { board: [string, string]; side: string; foot: string; plate: string; bags: boolean }
export const CITY: BusLook = { board: ['KURNOOL CITY', 'BUS STAND - C CAMP'], side: 'KURNOOL CITY BUS', foot: 'MANA OORU MANA BUS', plate: 'AP 21 TOWN', bags: false };
export const EXPRESS: BusLook = { board: ['EXPRESS', 'KURNOOL - NANDYAL'], side: 'RAYALASEEMA EXPRESS', foot: 'KURNOOL BUS STAND', plate: 'AP 21 RUSH', bags: true };

export function bus(k: Kit, o: BusLook): void {
  const z1 = 4.8, z0 = -z1, r = 0.48, fz = z1 - 2.05, bz = z0 + 2.35, arches: Arch[] = [{ z: bz, y: r, r: 0.59 }, { z: fz, y: r, r: 0.59 }], w0 = 1.46, w1 = 2.38;
  const wide: Wide = (z, y) => 1.25 - nose(z, z0, z1, 0.2, 0.34) - 0.05 * Math.max(0, y - 1.5) - 0.03 * Math.max(0, (0.8 - y) / 0.4) ** 2;
  // One skin: skirt, light half, a bright line, windows with painted posts.
  const back = z0 + 0.35, end = z1 - 0.95, n = 7, step = (end - back) / n, post = (z: number): boolean => z < back || (z > end - 0.05 && z < end + 0.05) || (z < end && Math.abs((((z - back) / step + 0.5) % 1) - 0.5) * step < 0.05);
  shell(k, { z0, z1, low: over(0.44, arches), top: line([[z0, 2.86], [z0 + 0.25, 2.98], [z1 - 0.4, 3.0], [z1, 2.86]], 0.15), wide, side: [[0.62, SKIRT], [1.2, CREAM], [1.27, YELLOW], [w0, 'paint'], [w1, (z) => (post(z) ? 'paint' : GLASS)], [9, 'paint']], corner: 'paint', over: 'paint', arches, round: 0.24, crown: 0.06, step: 3, soft: 0.3, cuts: [back, end - 0.05, end + 0.05, ...Array.from({ length: n }, (_, i) => [back + step * i + 0.05, back + step * (i + 1) - 0.05]).flat()] });
  both((s) => {
    k.box(0.025, 0.05, end - back, RAIL, [s * (wide(0, 1.44) + 0.004), 1.44, (end + back) / 2]).box(0.02, 0.025, end - back, RAIL, [s * (wide(0, 1.84) + 0.004), 1.84, (end + back) / 2]);
    // Lamps: two round ones a side, indicators, tall tail lights.
    k.box(0.52, 0.26, 0.05, SKIRT, [s * 0.64, 0.86, z1 + 0.002]);
    for (const x of [0.51, 0.76]) k.round('head', 0.095, 0.04, [s * x, 0.86, z1 + 0.02]);
    k.lamp('amber', 0.16, 0.08, 0.04, [s * 0.66, 1.08, z1 + 0.01]).lamp('amber', 0.1, 0.06, 0.04, [s * 0.8, 2.83, z1 - 0.02]).lamp('tail', 0.14, 0.32, 0.05, [s * 0.94, 0.95, z0 - 0.01]).lamp('amber', 0.14, 0.12, 0.05, [s * 0.94, 0.72, z0 - 0.01]);
    // Big mirrors on arms.
    limb(k, [[s * 1.1, 2.5, z1 - 0.12, 0.04], [s * 1.33, 2.5, z1 + 0.06, 0.04], [s * 1.38, 2.3, z1 + 0.09, 0.04]], CHAR, 5, 4);
    k.box(0.2, 0.42, 0.09, CHAR, [s * 1.38, 2.08, z1 + 0.09]).box(0.16, 0.36, 0.01, 0x9db4bf, [s * 1.38, 2.08, z1 + 0.042]);
  });
  wheels(k, [[1.08, fz], [-1.08, fz], [1.08, bz], [-1.08, bz]], r, 0.32, 'steel', o.bags ? 'cyan' : undefined);
  // A thin light line along the roof's edge.
  both((s) => k.box(0.02, 0.03, 7.6, o.bags ? 'cyan' : 'gold', [s * (wide(0, 2.76) + 0.006), 2.76, -0.5]));
  // The folding door ahead of the left front wheel: two leaves with tall glass, and a step.
  const dz = z1 - 0.93, dx = wide(dz, 1.5);
  k.box(0.03, 1.82, 1.02, SKIRT, [dx + 0.004, 1.5, dz], [0, 0, 0.03]);
  for (const d of [-0.25, 0.25]) k.box(0.04, 1.7, 0.45, CREAM, [dx + 0.012, 1.5, dz + d], [0, 0, 0.03]).box(0.03, 1.24, 0.31, GLASS, [dx + 0.024, 1.68, dz + d], [0, 0, 0.03]);
  k.box(0.14, 0.05, 0.95, SKIRT, [1.24, 0.44, dz], undefined, 0);
  // Windscreen post, wipers, name board over it.
  k.box(0.05, w1 - w0, 0.03, 'paint', [0, (w0 + w1) / 2, z1 + 0.008]);
  for (const x of [-0.75, 0.2]) k.bar([x, 1.48, z1 + 0.02], [x + 0.55, 1.95, z1 + 0.02], 0.012, RUBBER);
  k.box(1.7, 0.36, 0.05, 0x17181c, [0, 2.63, z1 - 0.004]).sign(1.62, 0.31, [0, 2.63, z1 + 0.018], [0, 0, 0], 0x17181c, text(o.board, '#ffcf4a', { fill: 1.05 }));
  // Grille, bumpers, number.
  k.box(0.62, 0.34, 0.03, SKIRT, [0, 0.92, z1 + 0.006]);
  for (let i = 0; i < 4; i++) k.box(0.56, 0.03, 0.03, STEEL, [0, 0.82 + i * 0.07, z1 + 0.018]);
  k.box(2.3, 0.24, 0.24, SKIRT, [0, 0.5, z1 - 0.02], undefined, 0.08).box(2.3, 0.22, 0.2, SKIRT, [0, 0.5, z0], undefined, 0.08);
  k.sign(0.62, 0.15, [0, 0.52, z1 + 0.1], [0, 0, 0], SKIRT, yellowPlate(o.plate)).sign(0.62, 0.15, [0, 0.52, z0 - 0.1], [0, Math.PI, 0], SKIRT, yellowPlate(o.plate));
  // Behind: a wide window, the ladder, words.
  k.box(1.6, 0.66, 0.03, GLASS, [0, 1.96, z0 - 0.002]).sign(1.5, 0.17, [0, 1.36, z0 - 0.002], [0, Math.PI, 0], 0xffffff, text(o.foot, '#2a1512', { fill: 1.1 }), 'paint').sign(0.9, 0.17, [0, 0.95, z0 - 0.002], [0, Math.PI, 0], CREAM, text('SOUND HORN', '#2b2622', { fill: 1.1 }));
  const L = -0.78;
  both((s) => k.bar([L + s * 0.17, 0.72, z0 - 0.07], [L + s * 0.17, 3.0, z0 - 0.07], 0.018, STEEL).bar([L + s * 0.17, 3.0, z0 - 0.07], [L + s * 0.17, 3.09, z0 + 0.25], 0.018, STEEL));
  for (let i = 0; i < 7; i++) k.bar([L - 0.17, 0.84 + i * 0.32, z0 - 0.07], [L + 0.17, 0.84 + i * 0.32, z0 - 0.07], 0.014, STEEL);
  k.signs(3.0, 0.22, wide(0, 0.98) + 0.002, 0.95, 0.15, CREAM, text(o.side, '#8a241e', { fill: 1.15 })).signs(1.8, 0.2, wide(0, 2.56), 2.56, -0.4, 0xffffff, text('KURNOOL', '#2a1512', { fill: 1.15 }), 0.05, 0, 'paint');
  // Roof: hatches, or a rail with luggage.
  if (!o.bags) { for (const z of [-2.6, 0.2, 2.6]) k.box(0.8, 0.08, 0.8, CREAM, [0, 3.09, z], undefined, 0.03); return; }
  const rz = -0.7;
  both((s) => { k.bar([s * 0.92, 3.26, rz - 2.6], [s * 0.92, 3.26, rz + 2.6], 0.02, STEEL, 5); for (let i = 0; i < 6; i++) k.bar([s * 0.92, 3.0, rz - 2.6 + i * 1.04], [s * 0.92, 3.26, rz - 2.6 + i * 1.04], 0.016, STEEL); });
  for (const z of [rz - 2.6, rz + 2.6]) k.bar([-0.92, 3.26, z], [0.92, 3.26, z], 0.02, STEEL, 5);
  const bags: [number, number, number, number, number, number, number][] = [[-0.45, -2.1, 0.7, 0.42, 0.6, 0x8a4a2c, 0.1], [0.4, -2.0, 0.6, 0.34, 0.8, 0x2d5fa8, -0.1], [-0.3, -1.2, 0.8, 0.3, 0.55, 0xb23a3a, 0], [0.42, -1.0, 0.55, 0.46, 0.5, 0x6b7a3a, 0.2], [-0.4, -0.3, 0.6, 0.38, 0.7, 0xd9a441, -0.1], [0.4, 0.1, 0.72, 0.32, 0.6, 0x7a4a8a, 0], [-0.35, 0.8, 0.7, 0.4, 0.55, 0x2f7f86, 0.1], [0.45, 1.2, 0.5, 0.5, 0.5, 0xb98b56, 0], [-0.3, 1.8, 0.8, 0.3, 0.6, 0x39414e, 0]];
  for (const [x, z, w, h, d, c, t] of bags) k.box(w, h, d, c, [x, 3.06 + h / 2, rz + z], [0, t, 0], 0.06);
}

/** The painted lorry: colours, flowers, and words behind. */
export function lorry(k: Kit): void {
  const BLUE = 0x2456a6, YEL = 0xf6c52c, RED = 0xc92f2a, WOOD = 0xa5683a, r = 0.5, fz = 2.5, bz = -1.95, bz2 = -2.98;
  k.box(0.9, 0.24, 7.2, CHAR, [0, 0.86, -0.1], undefined, 0).box(1.7, 0.3, 1.5, DARK, [0, 0.8, 1.2], undefined, 0);
  // Cab: tall, rounded, a little narrower at the top.
  const z0 = 1.62, z1 = 3.72, arches: Arch[] = [{ z: fz, y: r, r: 0.63 }], wide: Wide = (z, y) => 1.17 - nose(z, z0, z1, 0.08, 0.36) - 0.07 * Math.max(0, y - 1.7) - 0.05 * Math.max(0, (0.9 - y) / 0.4) ** 2;
  const glass = (z: number): boolean => (z > 2.0 && z < 2.79) || (z > 2.85 && z < 3.12) || z > z1 - 0.3;
  shell(k, { z0, z1, low: over(0.62, arches), top: line([[z0, 2.62], [z1 - 0.5, 2.66], [z1, 2.5]], 0.16), wide, side: [[0.8, BLUE], [1.36, 'paint'], [1.42, BLUE], [1.5, YEL], [1.6, 'paint'], [2.28, (z) => (glass(z) ? GLASS : 'paint')], [9, 'paint']], corner: 'paint', over: 'paint', arches, round: 0.22, crown: 0.06, step: 0.5, soft: 0.3, cuts: [2.0, 2.79, 2.85, 3.12, z1 - 0.3] });
  seam(k, 1.92, 0.9, 2.36, wide, 0x3a2015);
  seam(k, 3.18, 1.0, 2.36, wide, 0x3a2015);
  wheels(k, [[0.98, fz], [-0.98, fz]], r, 0.3, 'lorry', 'gold');
  wheels(k, [[1.02, bz], [-1.02, bz], [1.02, bz2], [-1.02, bz2]], r, 0.44, 'lorry', 'gold');
  mirrors(k, [1.05, 2.2, 3.4], [1.34, 2.03, 3.6], [0.2, 0.4, 0.07], CHAR);
  both((s) => {
    k.box(0.035, 0.04, 0.2, STEEL, [s * (wide(2.1, 1.3) + 0.01), 1.28, 2.1]).box(0.2, 0.05, 0.5, CHAR, [s * 1.06, 0.55, 1.75], undefined, 0);
    k.drum(0.16, 0.06, STEEL, [s * 0.68, 1.02, 3.73], 'z', undefined, 12).round('head', 0.13, 0.04, [s * 0.68, 1.02, 3.76]).lamp('amber', 0.15, 0.08, 0.05, [s * 0.68, 1.25, 3.73]);
    k.lamp('tail', 0.24, 0.12, 0.05, [s * 0.9, 0.86, -3.82]).lamp('amber', 0.12, 0.12, 0.05, [s * 0.68, 0.86, -3.82]);
    // Mudguards and flaps behind.
    for (const z of [bz, bz2]) k.box(0.5, 0.03, 0.8, CHAR, [s * 1.02, 1.04, z]);
    k.box(0.46, 0.4, 0.03, 0x1d1e22, [s, 0.44, -3.66]);
    k.drum(0.075, 0.28, STEEL, [s * 0.8, 2.66, 3.68], 'z', 0.025, 8).bar([s * 0.98, 1.6, 3.6], [s * 0.35, 1.62, 3.74], 0.012, RUBBER);
    for (let i = 0; i < 5; i++) k.box(0.05, 0.13, 0.03, i % 2 ? RED : 0x1d1e22, [s * (0.12 + i * 0.2), 2.255, 4.03]);
  });
  // Fuel tank one side, box of tools the other.
  k.drum(0.27, 0.95, STEEL, [0.92, 0.72, 0.6], 'z', undefined, 14).box(0.58, 0.58, 0.05, RED, [0.92, 0.72, 0.32]).box(0.58, 0.58, 0.05, RED, [0.92, 0.72, 0.88]).box(0.42, 0.5, 0.95, BLUE, [-0.95, 0.74, 0.6], undefined, 0);
  // Sun visor, crown board, and light lines on the brow and along the bed.
  k.box(1.9, 0.024, 0.02, 'cyan', [0, 2.325, 4.055]);
  both((s) => k.box(0.02, 0.03, 4.9, 'cyan', [s * 1.262, 1.14, -1.17]));
  k.box(2.0, 0.05, 0.4, BLUE, [0, 2.4, 3.86], [0.32, 0, 0]).box(2.1, 0.44, 0.1, BLUE, [0, 2.94, 3.3], undefined, 0).box(2.16, 0.05, 0.14, YEL, [0, 3.17, 3.3]).box(2.16, 0.05, 0.14, YEL, [0, 2.72, 3.3]);
  const flower = (g: CanvasRenderingContext2D, x: number, y: number, q: number, petal: string, eye = '#f6c52c'): void => { g.fillStyle = petal; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * q * 0.55, y + Math.sin(a) * q * 0.55, q * 0.42, q * 0.24, a, 0, 7); g.fill(); } g.fillStyle = eye; g.beginPath(); g.arc(x, y, q * 0.3, 0, 7); g.fill(); };
  k.sign(2.02, 0.36, [0, 2.945, 3.35], [0, 0, 0], BLUE, (g, w, h) => { flower(g, h * 0.5, h / 2, h * 0.38, '#f3efe2', '#e8762c'); flower(g, w - h * 0.5, h / 2, h * 0.38, '#f3efe2', '#e8762c'); g.translate(h * 0.95, 0); text('KURNOOL GOODS', '#ffd23a', { fill: 0.95 })(g, w - h * 1.9, h); });
  // Face: grille with painted slats and a heavy bumper.
  k.box(0.86, 0.46, 0.05, CHAR, [0, 1.1, 3.72], undefined, 0);
  for (let i = 0; i < 5; i++) k.box(0.78, 0.035, 0.03, i % 2 ? YEL : STEEL, [0, 0.95 + i * 0.075, 3.75]);
  k.box(2.36, 0.3, 0.26, YEL, [0, 0.62, 3.76], undefined, 0.07);
  k.sign(2.2, 0.2, [0, 0.62, 3.89], [0, 0, 0], YEL, (g, w, h) => { g.fillStyle = '#17181c'; for (let x = -h; x < w; x += h * 1.4) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.7, h); g.lineTo(x + h * 1.3, 0); g.lineTo(x + h * 0.6, 0); g.fill(); } yellowPlateAt(g, w, h); });
  // The load bed: planks in a painted frame, a painted panel between the posts.
  const b0 = -3.75, b1 = 1.42, bc = (b0 + b1) / 2, bl = b1 - b0, by = 1.12, bh = 1.28, n = 5;
  k.box(2.44, 0.12, bl, BLUE, [0, by - 0.04, bc], undefined, 0).box(2.3, bh, 0.08, WOOD, [0, by + bh / 2, b1 - 0.04], undefined, 0).box(2.3, bh, 0.08, 'paint', [0, by + bh / 2, b0 + 0.04], undefined, 0);
  both((s) => {
    for (let i = 0; i < 4; i++) k.box(0.07, 0.27, bl - 0.06, i % 2 ? 0x9a5f34 : 0xb0733f, [s * 1.17, by + 0.18 + i * 0.3, bc], undefined, 0);
    for (let i = 0; i <= n; i++) k.box(0.12, bh + 0.1, 0.1, 'paint', [s * 1.195, by + bh / 2, b0 + 0.05 + ((bl - 0.1) * i) / n], undefined, 0);
    for (const y of [by + 0.02, by + bh]) k.box(0.13, 0.09, bl, y > 2 ? YEL : BLUE, [s * 1.19, y, bc], undefined, 0);
  });
  const PANEL = ['#c92f2a', '#1f8a57', '#2456a6', '#1f8a57', '#c92f2a'];
  k.signs(bl - 0.1, 0.62, 1.206, by + 0.64, bc, 0x9a5f34, (g, w, h) => {
    PANEL.forEach((c, i) => {
      const x = (w * i) / n + h * 0.12, q = w / n - h * 0.24;
      g.fillStyle = c; g.fillRect(x, 0, q, h);
      g.strokeStyle = '#f6c52c'; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(x + h * 0.08, h * 0.08, q - h * 0.16, h * 0.84, h * 0.12); g.stroke();
      flower(g, x + q / 2, h / 2, h * 0.3, i % 2 ? '#f3a6b4' : '#f3efe2');
      for (const f of [0.2, 0.8]) flower(g, x + q * f, h / 2, h * 0.13, '#f3efe2', '#e8762c');
    });
  });
  // Back board.
  k.box(2.42, 0.1, 0.12, YEL, [0, by + bh, b0 + 0.02], undefined, 0).box(2.2, 0.18, 0.1, YEL, [0, 0.62, -3.78], undefined, 0).box(2.42, 0.26, 0.08, BLUE, [0, 0.98, b0 + 0.02], undefined, 0);
  k.sign(2.1, 0.42, [0, by + 0.94, b0], [0, Math.PI, 0], 0xffffff, text('HORN OK PLEASE', '#ffffff', { back: '#c92f2a', edge: '#f6c52c', round: 0, fill: 0.85 }));
  k.sign(2.1, 0.56, [0, by + 0.38, b0], [0, Math.PI, 0], 0xffffff, (g, w, h) => { flower(g, h * 0.4, h / 2, h * 0.32, '#5a2a18', '#ffffff'); flower(g, w - h * 0.4, h / 2, h * 0.32, '#5a2a18', '#ffffff'); g.translate(h * 0.75, 0); text(['MELLAGA VELLU', 'SAFE GA RAA'], '#14264d', { fill: 1 })(g, w - h * 1.5, h); }, 'paint');
  k.sign(0.62, 0.16, [0, 0.98, b0 - 0.02], [0, Math.PI, 0], BLUE, yellowPlate('AP 21 LOAD'));
  // The load: sacks under a tied sheet.
  const top = line([[b0, 2.5], [b0 + 0.5, 2.78], [-1.6, 2.95], [-0.4, 2.86], [0.8, 2.92], [b1 - 0.35, 2.76], [b1, 2.5]], 0.25);
  shell(k, { z0: b0 + 0.12, z1: b1 - 0.12, low: () => by + bh - 0.12, top, wide: (z, y) => 1.08 - 0.28 * Math.max(0, y - 2.4) - nose(z, b0 + 0.12, b1 - 0.12, 0.3), side: [[9, 0x3f6f8a]], corner: 0x3f6f8a, over: 0x3f6f8a, round: 0.3, crown: 0.07, step: 0.45, soft: 0.3 });
  for (let z = b0 + 0.75; z < b1 - 0.4; z += 1.05) { const t = top(z); limb(k, [[-1.24, by + bh, z, 0.035], [-1.06, by + bh + 0.1, z, 0.035], [-0.92, t - 0.09, z, 0.035], [-0.5, t + 0.05, z, 0.035], [0, t + 0.085, z, 0.035], [0.5, t + 0.05, z, 0.035], [0.92, t - 0.09, z, 0.035], [1.06, by + bh + 0.1, z, 0.035], [1.24, by + bh, z, 0.035]], 0xe9ddc0, 4, 15, [0, 0, 1]); }
}
const yellowPlateAt: Draw = (g, w, h) => { g.save(); g.translate(w * 0.36, h * 0.08); yellowPlate('AP 21 LOAD')(g, w * 0.28, h * 0.84); g.restore(); };
