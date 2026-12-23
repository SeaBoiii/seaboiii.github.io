export const columns = 9;
export const rows = 5;
export const start = { x: 0, y: 3, heading: 0 };
export const flag = { x: 8, y: 1 };
export const crates = ['2,3', '4,2', '4,3', '4,4', '6,1', '7,0'];

export type Rule = 'stop' | 'turn-away' | 'turn-toward' | 'drive';
export interface Rover { x: number; y: number; heading: number }
export interface Step { rover: Rover; rule: Rule }
export type Outcome = 'flag' | 'loop' | 'trapped';

const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const wrap = (heading: number) => ((heading % 4) + 4) % 4;

/** The first matching rule decides, exactly like the ordered list on screen. */
export function decide(rover: Rover, blocked: Set<string>, justTurned: boolean): Step {
  const facing = wrap(rover.heading);
  const open = (heading: number) => {
    const [dx, dy] = directions[wrap(heading)];
    const x = rover.x + dx;
    const y = rover.y + dy;
    return x >= 0 && y >= 0 && x < columns && y < rows && !blocked.has(`${x},${y}`);
  };
  const gain = (heading: number) => {
    const [dx, dy] = directions[wrap(heading)];
    return dx * Math.sign(flag.x - rover.x) + dy * Math.sign(flag.y - rover.y);
  };
  if (rover.x === flag.x && rover.y === flag.y) return { rover, rule: 'stop' };
  if (!open(facing)) {
    const sides = [rover.heading + 1, rover.heading - 1].filter(open).sort((a, b) => gain(b) - gain(a));
    return { rover: { ...rover, heading: sides[0] ?? rover.heading + 1 }, rule: 'turn-away' };
  }
  if (!justTurned && gain(facing) < 1) {
    const toward = [rover.heading + 1, rover.heading - 1].find(side => open(side) && gain(side) > 0);
    if (toward !== undefined) return { rover: { ...rover, heading: toward }, rule: 'turn-toward' };
  }
  const [dx, dy] = directions[facing];
  return { rover: { ...rover, x: rover.x + dx, y: rover.y + dy }, rule: 'drive' };
}

/** Runs the whole mission. A repeated state means the rules can never escape. */
export function plan(blocked: Set<string>): { steps: Step[]; outcome: Outcome } {
  const steps: Step[] = [];
  const seen = new Set<string>();
  let rover: Rover = { ...start };
  let justTurned = false;
  const boxed = directions.every(([dx, dy]) => {
    const x = start.x + dx;
    const y = start.y + dy;
    return x < 0 || y < 0 || x >= columns || y >= rows || blocked.has(`${x},${y}`);
  });
  while (steps.length < 200) {
    const key = [rover.x, rover.y, wrap(rover.heading), justTurned].join();
    if (seen.has(key)) return { steps, outcome: boxed ? 'trapped' : 'loop' };
    seen.add(key);
    const step = decide(rover, blocked, justTurned);
    steps.push(step);
    if (step.rule === 'stop') return { steps, outcome: 'flag' };
    justTurned = step.rule !== 'drive';
    rover = step.rover;
  }
  return { steps, outcome: 'loop' };
}
