export type Point = readonly [number, number];
export type Stroke = Point[];
export interface Example { label: string; strokes: Stroke[]; feature: number[][] }

const grid = 18;
const spokes = 24;

/** People draw at a slant, so each drawing is also described tilted both ways. */
export function describe(strokes: Stroke[]): number[][] {
  return [0, -.24, .24].map(angle => features(strokes.map(stroke => stroke.map(([x, y]) => [
    x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle),
  ] as const))));
}

/** Position and size are removed; the shape is compared on a small soft grid. */
function features(strokes: Stroke[]): number[] {
  const points = strokes.flatMap(stroke => stroke.flatMap((point, index) => {
    const previous = stroke[index - 1];
    if (!previous) return [point];
    const count = Math.max(1, Math.ceil(Math.hypot(point[0] - previous[0], point[1] - previous[1]) / 3));
    return Array.from({ length: count }, (_, step) => {
      const t = (step + 1) / count;
      return [previous[0] + (point[0] - previous[0]) * t, previous[1] + (point[1] - previous[1]) * t] as const;
    });
  }));
  const xs = points.map(point => point[0]);
  const ys = points.map(point => point[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - left, Math.max(...ys) - top, 1);
  const offsetX = (size - (Math.max(...xs) - left)) / 2;
  const offsetY = (size - (Math.max(...ys) - top)) / 2;
  const normal = points.map(([x, y]) => [(x - left + offsetX) / size, (y - top + offsetY) / size] as const);

  const cells = new Array<number>(grid * grid).fill(0);
  for (const [x, y] of normal) {
    const cx = x * (grid - 3) + 1;
    const cy = y * (grid - 3) + 1;
    for (let row = Math.floor(cy) - 1; row <= Math.floor(cy) + 2; row++) for (let column = Math.floor(cx) - 1; column <= Math.floor(cx) + 2; column++) {
      if (row < 0 || column < 0 || row >= grid || column >= grid) continue;
      cells[row * grid + column] = Math.max(cells[row * grid + column], Math.exp(-((column - cx) ** 2 + (row - cy) ** 2) / 1.5));
    }
  }
  // How far the outline sits from the middle in each direction. Corners show up
  // as peaks, which the soft grid alone tends to blur away.
  const midX = (Math.min(...normal.map(point => point[0])) + Math.max(...normal.map(point => point[0]))) / 2;
  const midY = (Math.min(...normal.map(point => point[1])) + Math.max(...normal.map(point => point[1]))) / 2;
  const reach = new Array<number>(spokes).fill(0);
  for (const [x, y] of normal) {
    const spoke = Math.floor(((Math.atan2(y - midY, x - midX) / (2 * Math.PI)) + 1) * spokes) % spokes;
    reach[spoke] = Math.max(reach[spoke], Math.hypot(x - midX, y - midY));
  }
  const unit = (values: number[], weight: number) => {
    const length = Math.hypot(...values) || 1;
    return values.map(value => value / length * weight);
  };
  const mean = reach.reduce((sum, value) => sum + value, 0) / spokes;
  return [...unit(cells, 1), ...reach.map(value => (value - mean) * .85)];
}

const distance = (a: number[], b: number[]) => Math.hypot(...a.map((value, index) => value - b[index]));

/** Nearest neighbours: the closest labelled example decides. */
export function nearest(drawing: number[][], examples: Example[]) {
  return examples
    .map((example, index) => ({ index, label: example.label, distance: Math.min(...drawing.map(tilted => distance(tilted, example.feature[0]))) }))
    .sort((a, b) => a.distance - b.distance);
}

export const shapes = ['Circle', 'Triangle', 'Square', 'Star'] as const;

/** A hand-drawn looking outline in a 200 × 200 space. */
export function sketch(shape: string, next: () => number = Math.random): Stroke[] {
  const size = 58 + next() * 16;
  const lean = (next() - .5) * .22;
  const squash = 1 + (next() - .5) * .22;
  const cx = 100 + (next() - .5) * 16;
  const cy = 100 + (next() - .5) * 16;
  const wobble = () => (next() - .5) * 3.4;
  let corners: Point[];
  if (shape === 'Circle') {
    const begin = -Math.PI / 2 + (next() - .5);
    corners = Array.from({ length: 34 }, (_, index) => {
      const angle = begin + index / 32 * Math.PI * 2;
      const drift = 1 + Math.sin(angle * 2 + size) * .03;
      return [Math.cos(angle) * size * drift, Math.sin(angle) * size * drift] as const;
    });
  } else {
    const sides = shape === 'Triangle' ? 3 : shape === 'Square' ? 4 : 10;
    const begin = shape === 'Square' ? -Math.PI * .75 : -Math.PI / 2;
    corners = Array.from({ length: sides + 1 }, (_, index) => {
      const angle = begin + (index % sides) / sides * Math.PI * 2;
      const radius = size * (sides === 10 && index % 2 ? .45 : sides === 4 ? 1.18 : 1.08);
      return [Math.cos(angle) * radius + wobble() * 1.4, Math.sin(angle) * radius + wobble() * 1.4] as const;
    });
  }
  const outline: Stroke = [];
  corners.forEach((corner, index) => {
    const following = corners[index + 1];
    if (!following) { outline.push(corner); return; }
    const count = Math.max(1, Math.round(Math.hypot(following[0] - corner[0], following[1] - corner[1]) / 11));
    for (let step = 0; step < count; step++) {
      const t = step / count;
      outline.push([corner[0] + (following[0] - corner[0]) * t + wobble() * .45, corner[1] + (following[1] - corner[1]) * t + wobble() * .45]);
    }
  });
  return [outline.map(([x, y]) => [
    cx + (x * Math.cos(lean) - y * Math.sin(lean)) * squash,
    cy + x * Math.sin(lean) + y * Math.cos(lean),
  ] as const)];
}
