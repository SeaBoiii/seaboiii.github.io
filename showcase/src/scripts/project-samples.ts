type Step = readonly [column: number, row: number, decision: string, reading: string];
const steps: Step[] = [
  [0, 1, 'Scan ahead', 'The rover starts facing east. The next cell is clear.'],
  [1, 1, 'Move forward', 'One cell east. The sensor now sees an obstacle directly ahead.'],
  [1, 1, 'Turn north', 'The obstacle rule takes priority. The rover changes heading in place.'],
  [1, 0, 'Pass the obstacle', 'The cell to the north is clear. The rover moves up one row.'],
  [2, 0, 'Return east', 'The rover turns east and moves past the blocked cell.'],
  [4, 0, 'Reach the goal', 'Two clear cells remain. The rover crosses them and stops at the goal.'],
];

export function initializeSamples(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-sample]:not([data-ready])').forEach(sample => {
    if (sample.dataset.sample === 'train-a-tiny-ai') {
      const mix = sample.querySelector<HTMLInputElement>('[type=range]')!;
      const teach = sample.querySelector<HTMLInputElement>('[type=checkbox]')!;
      const output = sample.querySelector<HTMLElement>('[data-prediction]')!;
      const explanation = sample.querySelector<HTMLElement>('[data-explanation]')!;
      const purple = sample.querySelector<HTMLElement>('[data-purple]')!;
      function predict() {
        const ratio = Number(mix.value) / 100;
        const examples: [string, number][] = [['Red', 0], ['Blue', 1]];
        if (teach.checked) examples.push(['Purple', .5]);
        purple.hidden = !teach.checked;
        const distances = examples.map(([name, point]) => ({name, distance: Math.abs(point - ratio)})).sort((a,b) => a.distance - b.distance);
        const closest = distances.filter(item => Math.abs(item.distance - distances[0].distance) < .00001);
        output.textContent = closest.map(item => item.name).join(' / ');
        explanation.textContent = closest.length > 1 ? 'Both examples are equally close to this test colour.' :
          'The closest of the ' + examples.length + ' labelled examples is ' + closest[0].name.toLowerCase() + '.';
        mix.setAttribute('aria-valuetext', mix.value + ' percent blue');
        sample.style.setProperty('--mix', 'rgb(' + Math.round(223 - 158 * ratio) + ' ' + Math.round(62 + 39 * ratio) + ' ' + Math.round(76 + 144 * ratio) + ')');
      }
      mix.addEventListener('input', predict);
      teach.addEventListener('change', predict);
      predict();
    } else if (sample.dataset.sample === 'ai-rover') {
      let position = 0;
      const back = sample.querySelector<HTMLButtonElement>('[data-back]')!;
      const next = sample.querySelector<HTMLButtonElement>('[data-next]')!;
      function show(index: number) {
        position = index;
        const [x, y, decision, reading] = steps[index];
        sample.style.setProperty('--rover-column', String(x));
        sample.style.setProperty('--rover-row', String(y));
        sample.querySelector('[data-step-count]')!.textContent = 'Step ' + (index + 1) + ' of ' + steps.length;
        sample.querySelector('[data-decision]')!.textContent = decision;
        sample.querySelector('[data-reading]')!.textContent = reading;
        back.disabled = index === 0;
        next.textContent = index === steps.length - 1 ? 'Restart ↻' : 'Next step →';
      }
      back.addEventListener('click', () => show(Math.max(0, position - 1)));
      next.addEventListener('click', () => show((position + 1) % steps.length));
    }
    sample.dataset.ready = 'true';
  });
}
