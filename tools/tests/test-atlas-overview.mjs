import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderAtlas } from '../render-three-steps-away-atlas.mjs';

test('overview caps featured portraits, while every ensemble lead remains discoverable', () => {
  const read = name => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  const data = JSON.parse(read('three_steps_away_atlas.json'));
  const html = renderAtlas(read('three_steps_away_atlas_template.html'), data, read('three_steps_away_atlas.js'));
  const cards = [...html.matchAll(/<article class="couple-card"[\s\S]*?<\/article>/g)].map(m => m[0]);
  assert.equal(cards.length, data.books.length);
  for (const card of cards) {
    assert.ok((card.match(/class="couple-person"/g) || []).length <= 2);
  }
  const record = cards.find(card => card.includes('Eight Names on the Record'));
  assert.ok(record);
  assert.equal((record.match(/class="couple-person"/g) || []).length, 2);
  assert.match(record, /\+6 more main cast/);
  const volume = data.books.find(book => book.slug === 'eight-names-on-the-record');
  assert.equal(volume.leads.length, 8);
  assert.ok(volume.cast.includes('seonmi'));
  for (const lead of volume.leads) {
    const name = data.nodes.find(n => n.id === lead).name;
    assert.ok(record.includes(name), 'Missing lead in static overview or disclosure: ' + lead);
  }
});
