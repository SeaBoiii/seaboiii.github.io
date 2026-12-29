/** Render a complete, accessible, portrait-rich encyclopedia even when JavaScript is disabled. */
import crypto from 'node:crypto';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const colors = {
  romance: '#c9536d',
  family: '#3d74b8',
  friend: '#3f8a5b',
  work: '#7a5fb5',
  crossover: '#b87d28',
  past: '#8f6d4f'
};

const labels = {
  romance: 'Romance',
  family: 'Family / pet',
  friend: 'Friendship',
  work: 'Professional',
  crossover: 'Crossover',
  past: 'Former / arranged'
};

export function renderAtlas(template, data, script) {
  const { books, nodes, links } = data;
  const byId = new Map(nodes.map(n => [n.id, n]));
  const byBook = new Map(books.map(b => [b.id, b]));
  const coreIds = new Set([...nodes.filter(n => n.main).map(n => n.id), ...books.flatMap(b => b.leads || [])]);
  const core = nodes.filter(n => coreIds.has(n.id));
  const picturedCount = nodes.filter(n => n.portraitType === 'portrait').length;

  const deg = new Map(nodes.map(n => [n.id, 0]));
  for (const e of links) {
    deg.set(e.a, (deg.get(e.a) || 0) + 1);
    deg.set(e.b, (deg.get(e.b) || 0) + 1);
  }

  // Curated core constellation: all thirteen lead couples and Somin.
  const pos = {
    winter: [160, 148],
    jimin: [420, 148],
    ning: [680, 148],
    aeri: [940, 148],
    mina: [1200, 148],
    sana: [1440, 148],
    minjae: [160, 356],
    ryu: [420, 356],
    jun: [680, 356],
    mirei: [940, 356],
    ijun: [1200, 356],
    tachibanaren: [1440, 356],
    hyun: [160, 588],
    yuna: [420, 588],
    somin: [290, 742],
    chae: [680, 588],
    itsuki: [940, 588],
    ren: [1180, 588],
    mali: [1440, 588],
    momo: [250, 932],
    noah: [550, 932],
    kana: [1000, 932],
    sota: [1300, 932],
    areum: [650, 1122],
    seung: [950, 1122],
    ohhye: [650, 1302],
    'kang-jiwon': [950, 1302]
  };
  const extra = core.filter(n => !pos[n.id]);
  extra.forEach((n, i) => {
    pos[n.id] = [160 + 260 * (i % 6), 1482 + 110 * Math.floor(i / 6)];
  });
  const width = 1600;
  const height = extra.length ? 1572 + 110 * Math.floor((extra.length - 1) / 6) : 1410;
  const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const pairs = links.filter(e => coreIds.has(e.a) && coreIds.has(e.b));

  const defs = '<defs>' +
    core.map(n => `<clipPath id="static-clip-${esc(n.id)}"><circle cx="-72" cy="0" r="23"/></clipPath>`).join('') +
    '</defs>';

  const zones =
    '<g class="zone-layer">' +
    '<rect x="30" y="54" width="1540" height="370" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="52" y="82" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.5">IDOL, ENGINEER &amp; CREATIVE CONSTELLATION · BOOKS I–IV, VI &amp; VIII</text>' +
    '<rect x="30" y="492" width="520" height="314" rx="24" fill="var(--prequel-fill)" stroke="var(--prequel-stroke)" stroke-dasharray="6 5"/>' +
    '<text x="52" y="520" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK VII · THE SERYUN PREQUEL</text>' +
    '<rect x="572" y="492" width="478" height="190" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="594" y="520" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK V · HAEDAM LANE</text>' +
    '<rect x="1068" y="492" width="502" height="190" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="1090" y="520" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK IX · THE NAME I CHOSE</text>' +
    '<rect x="30" y="842" width="748" height="166" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="52" y="870" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK X · THE STEPS NOBODY COUNTED</text>' +
    '<rect x="802" y="842" width="768" height="166" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="824" y="870" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK XI · A LIFE IN BOTH OUR NAMES</text>' +
    '<rect x="30" y="1032" width="1540" height="166" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="52" y="1060" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK XII · THE SEAT HE NEVER TOOK</text>' +
    '<rect x="30" y="1212" width="1540" height="166" rx="24" fill="var(--zone-fill)" stroke="var(--zone-stroke)"/>' +
    '<text x="52" y="1240" fill="var(--muted)" font-size="11.5" font-weight="700" letter-spacing="1.4">BOOK XIII · THE WOMAN WHO WAS NEVER THERE</text>' +
    '</g>';

  const edgesSvg = pairs.map(e => {
    const [x1, y1] = pos[e.a], [x2, y2] = pos[e.b];
    return `<line class="edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colors[e.type]}" stroke-width="${e.type === 'romance' ? 3.5 : 1.8}" stroke-dasharray="${e.draft || e.type === 'past' ? '5 5' : 'none'}" opacity="${e.type === 'romance' ? '.9' : '.52'}"><title>${esc(byId.get(e.a).name + ' — ' + e.label + ' — ' + byId.get(e.b).name)}</title></line>`;
  }).join('');

  const nodesSvg = core.map(n => {
    const [x, y] = pos[n.id];
    const color = esc(byBook.get(n.book).color);
    return `<g class="node static-node" transform="translate(${x} ${y})">` +
      `<title>${esc(n.name + ' — ' + n.desc)}</title>` +
      `<rect x="-106" y="-33" width="212" height="66" rx="14" fill="var(--node-bg)" stroke="${color}"/>` +
      `<circle cx="-72" cy="0" r="25" fill="var(--node-ring)" stroke="${color}" stroke-width="2.2"/>` +
      `<image href="${esc(n.portrait)}" x="-95" y="-23" width="46" height="46" preserveAspectRatio="xMidYMid slice" clip-path="url(#static-clip-${esc(n.id)})"/>` +
      `<text x="-38" y="-6" font-size="12.5" font-weight="700" fill="var(--ink)">${esc(clip(n.name, 20))}</text>` +
      `<text x="-38" y="13" font-size="10.5" fill="var(--muted)">${esc(clip(n.laterProfile?.role || n.role, 23))}</text>` +
      `</g>`;
  }).join('');

  const graph = defs + '<g>' + zones + edgesSvg + nodesSvg + '</g>';

  const leadsHtml = books.map(b => {
    const couple = (b.leads || []).map(id => byId.get(id)).filter(Boolean);
    return `<article class="couple-card" style="--book:${esc(b.color)}">` +
      `<div class="couple-head"><span class="couple-vol">Volume ${esc(b.id)}</span><a class="couple-vol-btn" href="/novel/${esc(b.slug)}/">Read →</a></div>` +
      `<div class="couple-pair">` +
      couple.map(n =>
        `<div class="couple-person">` +
        `<img src="${esc(n.portrait)}" alt="${esc(n.name)}" width="92" height="92" loading="lazy" decoding="async">` +
        `<strong>${esc(n.name)}</strong>` +
        `<span>${esc(n.laterProfile?.role || n.role)}</span>` +
        `</div>`
      ).join('') +
      `</div>` +
      `<div class="couple-foot"><span class="couple-foot-title">${esc(b.title)}</span></div>` +
      `</article>`;
  }).join('');

  const volumesHtml = books.map(b => {
    const leadThumbs = (b.leads || []).map(id => byId.get(id)).filter(Boolean).map(lead =>
      `<img src="${esc(lead.portrait)}" alt="${esc(lead.name)}" width="28" height="28" loading="lazy" decoding="async">`
    ).join('');
    return `<article class="volume-card" data-book="${esc(b.id)}" style="--book:${esc(b.color)}">` +
      `<img class="volume-cover" src="/images/${esc(b.slug)}-cover-320.webp" alt="" width="72" height="108" loading="lazy" decoding="async">` +
      `<div>` +
      `<div class="volume-meta"><span class="volume-num">Volume ${esc(b.id)}</span><span class="volume-count">${b.cast.length} cast</span></div>` +
      `<strong class="volume-title">${esc(b.title)}</strong>` +
      `<span class="volume-summary">${esc(b.summary)}</span>` +
      `<div class="volume-foot"><div class="avatar-stack">${leadThumbs}</div><a class="volume-open-label" href="/novel/${esc(b.slug)}/">Read novel →</a></div>` +
      `</div></article>`;
  }).join('');

  const directory = nodes.map(n => {
    const b = byBook.get(n.book);
    const rels = links.filter(e => e.a === n.id || e.b === n.id);
    return `<details class="static-person" style="--book:${esc(b.color)}">` +
      `<summary>` +
      `<img class="entry-avatar${n.portraitType === 'placeholder' ? ' is-placeholder' : ''}" src="${esc(n.portrait)}" alt="" width="56" height="56" loading="lazy" decoding="async">` +
      `<span class="entry-body"><strong>${esc(n.name)}${n.idea ? ' ★' : ''}</strong><span class="entry-role">${esc('Book ' + n.book + ' · ' + n.role)} · ${rels.length} ${rels.length === 1 ? 'link' : 'links'}</span></span>` +
      `</summary>` +
      `<p>${esc(n.laterProfile?.desc || n.desc)}</p>` +
      `<p><strong>Citations:</strong> ${esc(n.laterProfile?.refs || n.refs)}</p>` +
      `<ul>${rels.map(e => `<li><strong>${esc(byId.get(e.a === n.id ? e.b : e.a).name)}</strong> — ${esc(e.label)}${e.draft ? ' (provisional)' : ''} <small>(${esc(e.ref)})</small></li>`).join('')}</ul>` +
      (n.idea ? `<p><strong>Provisional expansion:</strong> ${esc(n.idea)}</p>` : '') +
      `</details>`;
  }).join('');

  const slots = {
    BOOK_COUNT: books.length,
    NODE_COUNT: nodes.length,
    LINK_COUNT: links.length,
    PORTRAIT_COUNT: picturedCount,
    DATE: esc(new Date(data.reviewedAt + 'T12:00:00Z').toLocaleDateString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    })),
    GRAPH_WIDTH: width,
    GRAPH_HEIGHT: height,
    GRAPH: graph,
    LEGEND: Object.keys(colors).map(t => `<span style="display:inline-flex;align-items:center;gap:6px"><i class="swatch" style="background:${colors[t]}"></i> ${labels[t]}</span>`).join(''),
    LEADS: leadsHtml,
    BOOKS: volumesHtml,
    DIRECTORY: directory,
    DIR_COUNT: nodes.length + ' entries across ' + books.length + ' volumes',
    DATA: JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026'),
    SCRIPT_HASH: crypto.createHash('sha256').update(script).digest('hex').slice(0, 12),
  };

  const result = template.replace(/__ATLAS_([A-Z_]+)__/g, (_, key) => {
    if (!(key in slots)) throw Error('Unknown atlas template slot ' + key);
    return slots[key];
  });

  if (
    (result.match(/class="node static-node"/g) || []).length !== core.length ||
    (result.match(/class="static-person"/g) || []).length !== nodes.length ||
    (result.match(/<line class="edge"/g) || []).length !== pairs.length ||
    !result.includes('atlas.js?v=' + slots.SCRIPT_HASH)
  ) {
    throw Error('Incomplete static atlas output');
  }
  return result;
}
