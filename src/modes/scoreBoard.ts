import { results, type RoundStats } from './freeRoam';

// What the Old City's two score boards say (task A.7d).

export interface ScoreBoard {
  title: string;
  /** name and number, best first */
  rows: readonly (readonly [string, string])[];
}

export interface BestSoFar {
  topSpeed: number;
  chase: number;
  crash: number;
  copsEscaped: number;
}

/** What the score boards say. `race`: places now, best first (empty: no race). */
export function scoreBoard(race: ScoreBoard['rows'], people: { id: string; nick: string; stats: RoundStats }[], best: BestSoFar): ScoreBoard {
  if (race.length) return { title: 'Race live', rows: race.map(([n, v], i) => [`${i + 1}. ${n}`, v] as const) };
  if (people.length > 1) return { title: 'Top players', rows: results(0, people).table.map((p, i) => [`${i + 1}. ${p.nick}`, String(Math.round(p.stats.score))] as const) };
  return {
    title: 'Your best',
    rows: [
      ['Top speed', `${Math.round(best.topSpeed * 3.6)} km/h`],
      ['Longest chase', `${Math.floor(best.chase / 60)}:${String(Math.floor(best.chase) % 60).padStart(2, '0')}`],
      ['Biggest crash', String(Math.round(best.crash))],
      ['Cops escaped', String(best.copsEscaped)],
    ],
  };
}
