/** Render a complete, accessible, portrait-rich character atlas even when JavaScript is disabled. */
import crypto from 'node:crypto';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const colors = {
  romance: '#c9536d',
  family: '#4b82c8',
  friend: '#449865',
  work: '#8c72c7',
  crossover: '#d49a42',
  past: '#9c7c5e'
};

const labels = {
  romance: 'Romance',
  family: 'Family & pets',
  friend: 'Friendship',
  work: 'Professional',
  crossover: 'Crossover',
  past: 'Former / arranged'
};

export function renderAtlas(template, data, script) {
  const { books, nodes, links } = data;
  const byId = new Map(nodes.map(n => [n.id, n]));
  const byBook = new Map(books.map(b => [b.id, b]));
  const leadBookOf = new Map();
  for (const b of books) {
    for (const id of b.leads || []) leadBookOf.set(id, b.id);
  }
  const homeBook = n => byBook.get(leadBookOf.get(n.id) || n.book);

  const overviewLeads = b => (b.leads || []).slice(0, 2);
  const coreIds = new Set(books.flatMap(overviewLeads));
  const core = nodes.filter(n => coreIds.has(n.id));
  const picturedCount = nodes.filter(n => n.portraitType === 'portrait').length;
  const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

  // Balanced constellation layout: Books I–IX curated hub + dynamic 2-column paired grid for Books X+.
  const pos = {
    winter: [160, 142],
    jimin: [420, 142],
    ning: [680, 142],
    aeri: [940, 142],
    mina: [1200, 142],
    sana: [1440, 142],
    minjae: [160, 336],
    ryu: [420, 336],
    jun: [680, 336],
    mirei: [940, 336],
    ijun: [1200, 336],
    tachibanaren: [1440, 336],
    hyun: [160, 534],
    yuna: [420, 534],
    somin: [290, 660],
    chae: [696, 534],
    itsuki: [936, 534],
    ren: [1204, 534],
    mali: [1448, 534]
  };

  const zoneRects = [
    { x: 30, y: 44, w: 1540, h: 360, label: 'IDOL, ENGINEER & CREATIVE CONSTELLATION · BOOKS I–IV, VI & VIII' },
    { x: 30, y: 440, w: 520, h: 280, label: 'BOOK VII · THE SERYUN PREQUEL', prequel: true },
    { x: 574, y: 440, w: 484, h: 172, label: 'BOOK V · HAEDAM LANE' },
    { x: 1082, y: 440, w: 488, h: 172, label: 'BOOK IX · THE NAME I CHOSE' }
  ];

  const laterBooks = books.filter(b => b.order >= 10).sort((a, c) => a.order - c.order);
  let bottomY = 756;
  laterBooks.forEach((b, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const zx = col === 0 ? 30 : 812;
    const zy = 756 + row * 182;
    const zw = 758;
    const zh = 158;
    zoneRects.push({ x: zx, y: zy, w: zw, h: zh, label: `BOOK ${b.id} · ${b.title.toUpperCase()}` });
    const leads = overviewLeads(b).filter(id => byId.has(id));
    const span = leads.length === 2 ? 288 : Math.min(240, (zw - 120) / Math.max(1, leads.length));
    const startX = zx + zw / 2 - ((leads.length - 1) * span) / 2;
    leads.forEach((id, i) => {
      if (!pos[id]) pos[id] = [Math.round(startX + i * span), zy + 90];
    });
    bottomY = Math.max(bottomY, zy + zh + 34);
  });

  const extra = core.filter(n => !pos[n.id]);
  extra.forEach((n, i) => {
    pos[n.id] = [160 + 260 * (i % 6), bottomY + 54 + 110 * Math.floor(i / 6)];
  });
  const width = 1600;
  const height = extra.length ? bottomY + 120 + 110 * Math.floor((extra.length - 1) / 6) : Math.max(760, bottomY);
  const pairs = links.filter(e => coreIds.has(e.a) && coreIds.has(e.b));

  const defs = '<defs>' +
    core.map(n => `<clipPath id="static-clip-${esc(n.id)}"><circle cx="-72" cy="0" r="23"/></clipPath>`).join('') +
    '</defs>';

  const zones = '<g class="zone-layer">' + zoneRects.map(z =>
    `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="20" fill="${z.prequel ? 'var(--prequel-fill)' : 'var(--zone-fill)'}" stroke="${z.prequel ? 'var(--prequel-stroke)' : 'var(--zone-stroke)'}"${z.prequel ? ' stroke-dasharray="6 5"' : ''}/>` +
    `<text x="${z.x + 20}" y="${z.y + 26}" fill="var(--muted-svg)" font-size="11" font-weight="600" letter-spacing="1.3">${esc(z.label)}</text>`
  ).join('') + '</g>';

  const edgesSvg = pairs.map(e => {
    const [x1, y1] = pos[e.a], [x2, y2] = pos[e.b];
    return `<line class="edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${colors[e.type]}" stroke-width="${e.type === 'romance' ? 3.2 : 1.7}" stroke-dasharray="${e.draft || e.type === 'past' ? '5 5' : 'none'}" opacity="${e.type === 'romance' ? '.88' : '.48'}"><title>${esc(byId.get(e.a).name + ' — ' + e.label + ' — ' + byId.get(e.b).name)}</title></line>`;
  }).join('');

  const nodesSvg = core.map(n => {
    const [x, y] = pos[n.id];
    const color = esc(homeBook(n).color);
    return `<g class="node static-node" transform="translate(${x} ${y})">` +
      `<title>${esc(n.name + ' — ' + n.desc)}</title>` +
      `<rect x="-106" y="-33" width="212" height="66" rx="14" fill="var(--node-bg)" stroke="${color}" stroke-width="1.5"/>` +
      `<circle cx="-72" cy="0" r="25" fill="var(--node-ring)" stroke="${color}" stroke-width="2.2"/>` +
      `<image href="${esc(n.portrait)}" x="-95" y="-23" width="46" height="46" preserveAspectRatio="xMidYMid slice" clip-path="url(#static-clip-${esc(n.id)})"/>` +
      `<text x="-38" y="-5" font-size="12.4" font-weight="600" fill="var(--ink-svg)">${esc(clip(n.name, 20))}</text>` +
      `<text x="-38" y="13" font-size="10.4" fill="var(--muted-svg)">${esc(clip(n.laterProfile?.role || n.role, 23))}</text>` +
      `</g>`;
  }).join('');

  const graph = defs + '<g>' + zones + edgesSvg + nodesSvg + '</g>';

  const leadsHtml = books.map(b => {
    const featured = overviewLeads(b);
    const couple = featured.map(id => byId.get(id)).filter(Boolean);
    const remaining = [...new Set([...(b.leads || []), ...nodes.filter(n => homeBook(n).id === b.id && n.main).map(n => n.id)])].filter(id => !featured.includes(id)).map(id => byId.get(id)).filter(Boolean);
    return `<article class="couple-card" style="--book:${esc(b.color)}">` +
      `<div class="couple-head"><span class="couple-vol"><i class="couple-dot" aria-hidden="true"></i>Vol. ${esc(b.id)}</span><a class="couple-vol-btn" href="/novel/${esc(b.slug)}/">Read →</a></div>` +
      `<div class="couple-pair">` +
      couple.map(n =>
        `<div class="couple-person">` +
        `<img src="${esc(n.portrait)}" alt="${esc(n.name)}" width="74" height="74" loading="lazy" decoding="async">` +
        `<strong>${esc(n.name)}</strong>` +
        `<span>${esc(n.laterProfile?.role || n.role)}</span>` +
        `</div>`
      ).join('') +
      `</div>` +
      `<div class="couple-foot"><span class="couple-foot-title">${esc(b.title)}</span></div>` +
      (remaining.length ? `<details class="couple-more-static"><summary>+${remaining.length} more main cast</summary><ul>${remaining.map(n => `<li>${esc(n.name)} — ${esc(n.laterProfile?.role || n.role)}</li>`).join('')}</ul></details>` : '') +
      `</article>`;
  }).join('');

  const volumesHtml = books.map(b => {
    const leadThumbs = overviewLeads(b).map(id => byId.get(id)).filter(Boolean).map(lead =>
      `<img src="${esc(lead.portrait)}" alt="${esc(lead.name)}" width="26" height="26" loading="lazy" decoding="async">`
    ).join('');
    return `<article class="volume-card" data-book="${esc(b.id)}" style="--book:${esc(b.color)}">` +
      `<div class="cover-thumb volume-cover-wrap"><img src="/images/${esc(b.slug)}-cover-320.webp" alt="" width="72" height="108" loading="lazy" decoding="async"></div>` +
      `<div class="volume-copy">` +
      `<div class="volume-meta"><span class="volume-num"><i aria-hidden="true"></i>Vol. ${esc(b.id)}</span><span class="volume-count">${b.cast.length} cast</span></div>` +
      `<strong class="volume-title">${esc(b.title)}</strong>` +
      `<span class="volume-summary">${esc(b.summary)}</span>` +
      `<div class="volume-foot"><div class="avatar-stack">${leadThumbs}</div><a class="volume-open-label" href="/novel/${esc(b.slug)}/">Read novel →</a></div>` +
      `</div></article>`;
  }).join('');

  const directory = nodes.map(n => {
    const b = homeBook(n);
    const rels = links.filter(e => e.a === n.id || e.b === n.id);
    return `<details class="static-person" style="--book:${esc(b.color)}">` +
      `<summary>` +
      `<img class="entry-avatar${n.portraitType === 'placeholder' ? ' is-placeholder' : ''}" src="${esc(n.portrait)}" alt="" width="50" height="50" loading="lazy" decoding="async">` +
      `<span class="entry-body"><strong>${esc(n.name)}${n.idea ? ' ★' : ''}</strong><span class="entry-role">${esc('Vol. ' + b.id + ' · ' + (n.laterProfile?.role || n.role))} · ${rels.length} ${rels.length === 1 ? 'link' : 'links'}</span></span>` +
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
    DIR_COUNT: `Showing ${nodes.length} characters across ${books.length} volumes`,
    DATA: JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026'),
    SCRIPT_HASH: crypto.createHash('sha256').update(script).digest('hex').slice(0, 12)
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
