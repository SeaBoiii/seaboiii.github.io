(() => {
  'use strict';

  const data = JSON.parse(document.getElementById('atlas').textContent);
  const N = data.nodes;
  const E = data.links;
  const B = data.books;
  const M = Object.fromEntries(N.map(n => [n.id, n]));
  const BM = Object.fromEntries(B.map(b => [b.id, b]));
  const BOOK_ORDER = Object.fromEntries(B.map(b => [b.id, b.order]));

  const COLORS = {
    romance: '#c9536d',
    family: '#3d74b8',
    friend: '#3f8a5b',
    work: '#7a5fb5',
    crossover: '#b87d28',
    past: '#8f6d4f'
  };
  const LABELS = {
    romance: 'Romance',
    family: 'Family & Pets',
    friend: 'Friendship',
    work: 'Professional',
    crossover: 'Series Crossover',
    past: 'Former / Arranged'
  };
  const TYPE_ORDER = ['romance', 'crossover', 'family', 'friend', 'work', 'past'];

  const CORE_IDS = new Set([...N.filter(n => n.main).map(n => n.id), ...B.flatMap(b => b.leads || [])]);
  const CORE_POS = {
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

  // Precompute earliest book citation per edge for spoiler shield
  const ROMAN_SET = new Set(B.map(b => b.id));
  const EDGE_MIN_ORDER = new Map(E.map(e => {
    const orders = [];
    for (const part of String(e.ref || '').split(/[;,]/)) {
      const m = part.trim().match(/^([IVX]+)\b/);
      if (m && ROMAN_SET.has(m[1])) orders.push(BOOK_ORDER[m[1]]);
    }
    if (!orders.length) orders.push(Math.max(BOOK_ORDER[M[e.a].book] || 1, BOOK_ORDER[M[e.b].book] || 1));
    return [e, Math.min(...orders)];
  }));

  // Precompute all books each character appears in + their lead volume & earliest appearance
  const CHAR_BOOKS = new Map(N.map(n => [n.id, new Set([n.book])]));
  const LEAD_BOOK_OF = {};
  for (const b of B) {
    for (const id of b.leads || []) LEAD_BOOK_OF[id] = b.id;
    for (const id of b.cast || []) {
      if (CHAR_BOOKS.has(id)) CHAR_BOOKS.get(id).add(b.id);
    }
  }
  const FIRST_BOOK_ORDER = new Map(N.map(n => {
    const orders = [...(CHAR_BOOKS.get(n.id) || [n.book])].map(bid => BOOK_ORDER[bid] || 99);
    return [n.id, Math.min(...orders)];
  }));
  function profileFor(n) {
    const later = n.laterProfile;
    return later && (BOOK_ORDER[later.book] || 99) <= state.spoilerCap ? { ...n, ...later } : n;
  }
  function nodeRole(n) { return profileFor(n).role; }
  function nodeDesc(n) { return profileFor(n).desc; }
  function nodeRefs(n) { return profileFor(n).refs; }
  function homeBookId(n) {
    const target = LEAD_BOOK_OF[n.id] || n.book;
    if ((BOOK_ORDER[target] || 1) <= state.spoilerCap) return target;
    const unlocked = [...(CHAR_BOOKS.get(n.id) || [n.book])].filter(bid => (BOOK_ORDER[bid] || 99) <= state.spoilerCap).sort((a, c) => BOOK_ORDER[a] - BOOK_ORDER[c]);
    return unlocked[0] || target;
  }

  const state = {
    tab: 'browse', // 'browse' | 'dossier' | 'volume' | 'trace' | 'map'
    prevTab: 'browse',
    dossierId: '',
    dossierRelTab: 'direct', // 'direct' | 'hop2' | 'books'
    volumeId: '',
    idxFilter: 'all', // 'all' | 'main' | 'pictured' | 'idea'
    idxBook: '',
    search: '',
    spoilerCap: 99,
    traceSub: 'path', // 'path' | 'ripple'
    pathFrom: 'somin',
    pathTo: 'tachibanaren',
    rippleCenter: 'ryu',
    rippleDepth: 2,
    mapMode: 'core', // 'core' | 'universe'
    mapCrossOnly: false,
    mapSelected: '',
    mapTypes: new Set(TYPE_ORDER),
    zoom: 1,
    baseW: 1600,
    baseH: 840
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const svgNS = 'http://www.w3.org/2000/svg';
  const S = (tag, attrs = {}, txt) => {
    const el = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (txt !== undefined) el.textContent = txt;
    return el;
  };

  // ---- THEME TOGGLE (Paper light default, Midnight dark optional) ----
  function syncThemeIcon() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    $('themeToggle').textContent = isDark ? '☀' : '☾';
    $('themeToggle').title = isDark ? 'Switch to Archival Paper (light)' : 'Switch to Midnight Library (dark)';
  }
  syncThemeIcon();
  $('themeToggle').onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('tsa_atlas_theme', next); } catch {}
    syncThemeIcon();
  };

  // ---- GRAPH DATA QUERIES (respecting spoilerCap) ----
  function allowedNode(n) {
    return Boolean(n) && (FIRST_BOOK_ORDER.get(n.id) || 1) <= state.spoilerCap;
  }
  function getAllowedNodes() {
    return N.filter(allowedNode);
  }
  function getAllowedEdges(typeSet = null, crossOnly = false) {
    const allowedSet = new Set(getAllowedNodes().map(n => n.id));
    return E.filter(e => {
      if (typeSet && !typeSet.has(e.type)) return false;
      if (!allowedSet.has(e.a) || !allowedSet.has(e.b)) return false;
      if (EDGE_MIN_ORDER.get(e) > state.spoilerCap) return false;
      if (crossOnly && M[e.a].book === M[e.b].book) return false;
      return true;
    });
  }
  function getDegreeMap() {
    const deg = {};
    for (const e of getAllowedEdges()) {
      deg[e.a] = (deg[e.a] || 0) + 1;
      deg[e.b] = (deg[e.b] || 0) + 1;
    }
    return deg;
  }
  function buildAdjacency(edges) {
    const adj = new Map();
    for (const e of edges) {
      if (!adj.has(e.a)) adj.set(e.a, []);
      if (!adj.has(e.b)) adj.set(e.b, []);
      adj.get(e.a).push({ to: e.b, edge: e });
      adj.get(e.b).push({ to: e.a, edge: e });
    }
    return adj;
  }
  function computeRipple(startId, maxDepth = 3) {
    const adj = buildAdjacency(getAllowedEdges());
    const dist = new Map([[startId, 0]]);
    const parent = new Map();
    const queue = [startId];
    while (queue.length) {
      const cur = queue.shift();
      const d = dist.get(cur);
      if (d >= maxDepth) continue;
      for (const { to, edge } of adj.get(cur) || []) {
        if (!dist.has(to)) {
          dist.set(to, d + 1);
          parent.set(to, { via: cur, edge });
          queue.push(to);
        }
      }
    }
    const rings = [[], [], [], []];
    const bookMinDist = new Map();
    for (const [id, d] of dist.entries()) {
      if (d <= 3) rings[d].push(id);
      const bk = M[id].book;
      if (!bookMinDist.has(bk) || d < bookMinDist.get(bk)) bookMinDist.set(bk, d);
    }
    return { dist, parent, rings, bookMinDist };
  }
  function findShortestPath(fromId, toId) {
    if (!fromId || !toId || !allowedNode(M[fromId]) || !allowedNode(M[toId])) return null;
    if (fromId === toId) return { nodes: [fromId], edges: [] };
    const adj = buildAdjacency(getAllowedEdges());
    const visited = new Set([fromId]);
    const prev = new Map();
    const queue = [fromId];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === toId) break;
      for (const { to, edge } of adj.get(cur) || []) {
        if (!visited.has(to)) {
          visited.add(to);
          prev.set(to, { from: cur, edge });
          queue.push(to);
        }
      }
    }
    if (!visited.has(toId)) return null;
    const nodes = [], edges = [];
    let cur = toId;
    while (cur !== fromId) {
      nodes.push(cur);
      const step = prev.get(cur);
      edges.push(step.edge);
      cur = step.from;
    }
    nodes.push(fromId);
    nodes.reverse();
    edges.reverse();
    return { nodes, edges };
  }

  // ---- POPULATE CONTROLS ----
  function populateSelects() {
    $('spoilerCap').innerHTML = '<option value="99">All ' + B.length + ' books</option>' +
      B.slice(0, -1).map(b => '<option value="' + b.order + '">Up to Book ' + b.id + '</option>').join('');
    $('spoilerCap').value = state.spoilerCap >= B.length ? '99' : String(state.spoilerCap);

    $('indexBookFilter').innerHTML = '<option value="">Every volume</option>' +
      B.filter(b => b.order <= state.spoilerCap).map(b =>
        '<option value="' + b.id + '">Book ' + b.id + ' · ' + esc(clip(b.title, 30)) + '</option>'
      ).join('');
    $('indexBookFilter').value = state.idxBook;

    const sorted = getAllowedNodes().slice().sort((a, c) =>
      (!!c.main - !!a.main) || (BOOK_ORDER[a.book] - BOOK_ORDER[c.book]) || a.name.localeCompare(c.name)
    );
    const opts = sorted.map(n =>
      '<option value="' + n.id + '">Book ' + n.book + ' · ' + esc(n.name) + (n.main ? ' ★' : '') + '</option>'
    ).join('');
    for (const id of ['pathFrom', 'pathTo', 'rippleSelect']) $(id).innerHTML = opts;
    if (!sorted.some(n => n.id === state.pathFrom)) state.pathFrom = sorted[0]?.id || 'jimin';
    if (!sorted.some(n => n.id === state.pathTo)) state.pathTo = sorted[sorted.length - 1]?.id || 'ryu';
    if (!sorted.some(n => n.id === state.rippleCenter)) state.rippleCenter = sorted[0]?.id || 'ryu';
    $('pathFrom').value = state.pathFrom;
    $('pathTo').value = state.pathTo;
    $('rippleSelect').value = state.rippleCenter;
  }

  function updateStats() {
    const allowedN = getAllowedNodes();
    const allowedE = getAllowedEdges();
    const unlockedB = B.filter(b => b.order <= state.spoilerCap);
    $('countBooks').textContent = unlockedB.length;
    $('countNodes').textContent = allowedN.length;
    $('countLinks').textContent = allowedE.length;
    $('countPortraits').textContent = allowedN.filter(n => n.portraitType === 'portrait').length;
    $('reviewedDate').textContent = new Date((data.reviewedAt || B.map(b => b.reviewed).sort().at(-1)) + 'T12:00:00Z')
      .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  // ==================== VIEW 1: ENCYCLOPEDIA HOME ====================
  function renderBrowse() {
    // 1. The Nine Main Couples — each novel's protagonists highlighted together in their own volume
    const unlockedBooks = B.filter(b => b.order <= state.spoilerCap);
    $('leadsRail').innerHTML = unlockedBooks.map(b => {
      const couple = (b.leads || []).map(id => M[id]).filter(allowedNode);
      const extraMains = N.filter(n => n.book === b.id && n.main && !(b.leads || []).includes(n.id) && allowedNode(n));
      return '<article class="couple-card" style="--book:' + b.color + '">' +
        '<div class="couple-head"><span class="couple-vol">Volume ' + b.id + '</span>' +
        '<button type="button" class="couple-vol-btn" data-open-book="' + b.id + '">Open volume →</button></div>' +
        '<div class="couple-pair">' +
        couple.map(n =>
          '<button type="button" class="couple-person" data-open-person="' + n.id + '">' +
          '<img src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '" width="92" height="92" loading="lazy">' +
          '<strong>' + esc(n.name) + '</strong>' +
          '<span>' + esc(clip(nodeRole(n), 26)) + '</span>' +
          '</button>'
        ).join('') +
        '</div>' +
        '<div class="couple-foot">' +
        '<span class="couple-foot-title">' + esc(b.title) + '</span>' +
        extraMains.map(x =>
          '<button type="button" class="couple-also-chip" data-open-person="' + x.id + '" title="Open ' + esc(x.name) + '"><img src="' + esc(x.portrait) + '" alt="">' + esc(x.name) + '</button>'
        ).join('') +
        '</div></article>';
    }).join('');

    // 2. Nine Archival Volume Cards (with Lead Couple + Crossover Cameo preview!)
    $('volumesGrid').innerHTML = B.map(b => {
      const locked = b.order > state.spoilerCap;
      const leadThumbs = (b.leads || []).map(id => M[id]).filter(Boolean).map(l =>
        '<img src="' + esc(l.portrait) + '" alt="' + esc(l.name) + '" width="28" height="28" loading="lazy">'
      ).join('');
      const cameos = (b.cast || [])
        .map(id => M[id])
        .filter(n => n && allowedNode(n) && homeBookId(n) !== b.id)
        .sort((a, c) => (!!LEAD_BOOK_OF[c.id] - !!LEAD_BOOK_OF[a.id]) || (BOOK_ORDER[homeBookId(a)] - BOOK_ORDER[homeBookId(c)]));
      const cameoRow = (!locked && cameos.length)
        ? '<div class="volume-cameos"><span class="cameo-mini-stack">' +
          cameos.slice(0, 6).map(c => '<img src="' + esc(c.portrait) + '" alt="' + esc(c.name) + '" style="--book:' + BM[homeBookId(c)].color + '" width="22" height="22" loading="lazy">').join('') +
          '</span><span>+ ' + cameos.length + ' from other volumes</span></div>'
        : '';
      return '<button type="button" class="volume-card' + (locked ? ' locked' : '') + '" data-open-book="' + b.id + '" style="--book:' + b.color + '">' +
        '<img class="volume-cover" src="/images/' + esc(b.slug) + '-cover-320.webp" alt="" width="72" height="108" loading="lazy">' +
        '<div>' +
        '<div class="volume-meta"><span class="volume-num">Volume ' + b.id + '</span><span class="volume-count">' + (locked ? 'Spoiler-hidden' : b.cast.length + ' cast') + '</span></div>' +
        '<strong class="volume-title">' + esc(b.title) + '</strong>' +
        '<span class="volume-summary">' + esc(b.summary) + '</span>' +
        '<div class="volume-foot"><div class="avatar-stack">' + leadThumbs + '</div><span class="volume-open-label">Open volume →</span></div>' +
        cameoRow +
        '</div></button>';
    }).join('');

    renderIndex();

    $('leadsRail').querySelectorAll('[data-open-person]').forEach(el => {
      el.onclick = () => openDossier(el.dataset.openPerson);
    });
    $('leadsRail').querySelectorAll('[data-open-book]').forEach(el => {
      el.onclick = () => openVolume(el.dataset.openBook);
    });
    $('volumesGrid').querySelectorAll('[data-open-book]').forEach(el => {
      el.onclick = () => openVolume(el.dataset.openBook);
    });
  }

  function renderIndex() {
    const deg = getDegreeMap();
    const q = state.search.toLowerCase();
    let list = getAllowedNodes().filter(n => {
      if (state.idxFilter === 'main' && !n.main) return false;
      if (state.idxFilter === 'pictured' && n.portraitType !== 'portrait') return false;
      if (state.idxFilter === 'idea' && !n.idea) return false;
      if (state.idxBook && n.book !== state.idxBook && !(BM[state.idxBook]?.cast || []).includes(n.id)) return false;
      if (q) {
        const hay = [n.name, nodeRole(n), nodeDesc(n), nodeRefs(n), n.idea, 'book ' + n.book, BM[n.book].title].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list.sort((a, c) =>
      (!!c.main - !!a.main) ||
      ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')) ||
      ((deg[c.id] || 0) - (deg[a.id] || 0)) ||
      a.name.localeCompare(c.name)
    );
    $('indexCount').textContent = list.length + ' ' + (list.length === 1 ? 'entry' : 'entries') + ' · tap any character to open their full encyclopedia article';
    $('directory').innerHTML = list.map(n => {
      const b = BM[n.book];
      const count = deg[n.id] || 0;
      return '<button type="button" class="entry-card" data-open-person="' + n.id + '" style="--book:' + b.color + '">' +
        '<img class="entry-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="56" height="56" loading="lazy">' +
        '<span class="entry-body">' +
        '<span class="entry-top"><strong>' + esc(n.name) + (n.idea ? ' ★' : '') + '</strong></span>' +
        '<span class="entry-role">' + esc(nodeRole(n)) + '</span>' +
        '<span class="entry-tags"><span class="entry-pill">Book ' + n.book + '</span><span>' + count + ' ' + (count === 1 ? 'connection' : 'connections') + '</span></span>' +
        '</span></button>';
    }).join('');
    $('directory').querySelectorAll('[data-open-person]').forEach(el => {
      el.onclick = () => openDossier(el.dataset.openPerson);
    });
  }

  // ==================== VIEW 2A: CHARACTER DOSSIER ====================
  function renderLocalWebSvg(centerId, directEdges) {
    const center = M[centerId];
    const neighbors = [...new Set(directEdges.map(e => e.a === centerId ? e.b : e.a))].slice(0, 14);
    const W = 440, H = 360, cx = W / 2, cy = H / 2;
    const R = neighbors.length <= 6 ? 118 : 132;

    const edgeByNeighbor = new Map();
    for (const e of directEdges) {
      const other = e.a === centerId ? e.b : e.a;
      if (!edgeByNeighbor.has(other) || e.type === 'romance') edgeByNeighbor.set(other, e);
    }

    let defs = '<defs><clipPath id="lw-c"><circle cx="0" cy="0" r="30"/></clipPath><clipPath id="lw-n"><circle cx="0" cy="0" r="19"/></clipPath></defs>';
    let lines = '';
    let nodes = '';

    neighbors.forEach((id, i) => {
      const n = M[id], b = BM[n.book], e = edgeByNeighbor.get(id);
      const a = (2 * Math.PI * i) / Math.max(1, neighbors.length) - Math.PI / 2;
      const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      lines += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + COLORS[e.type] + '" stroke-width="' + (e.type === 'romance' ? 3.2 : 1.8) + '" stroke-dasharray="' + (e.type === 'past' ? '4 4' : 'none') + '" opacity=".85"/>';
      const short = clip(n.name.includes('·') ? n.name.split('·')[1].trim() : n.name, 13);
      nodes += '<g class="node" data-local-jump="' + id + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')" tabindex="0" role="button" aria-label="Open ' + esc(n.name) + '">' +
        '<circle cx="0" cy="0" r="21" fill="var(--node-ring)" stroke="' + b.color + '" stroke-width="2.2"/>' +
        '<image href="' + esc(n.portrait) + '" x="-19" y="-19" width="38" height="38" preserveAspectRatio="xMidYMid slice" clip-path="url(#lw-n)"/>' +
        '<rect x="-42" y="23" width="84" height="16" rx="6" fill="var(--pill-bg)" opacity=".92"/>' +
        '<text x="0" y="34" font-size="9.6" font-weight="650" fill="var(--ink)" text-anchor="middle">' + esc(short) + '</text>' +
        '</g>';
    });

    const cb = BM[center.book];
    const centerNode = '<g transform="translate(' + cx + ' ' + cy + ')">' +
      '<circle cx="0" cy="0" r="33" fill="var(--node-ring)" stroke="' + cb.color + '" stroke-width="3"/>' +
      '<image href="' + esc(center.portrait) + '" x="-30" y="-30" width="60" height="60" preserveAspectRatio="xMidYMid slice" clip-path="url(#lw-c)"/>' +
      '</g>';

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Local connection diagram for ' + esc(center.name) + '">' + defs + lines + nodes + centerNode + '</svg>';
  }

  function renderDossier(id) {
    const n = M[id];
    if (!n) return switchTab('browse');
    const b = BM[n.book];
    const ripple = computeRipple(id, 3);
    const directEdges = getAllowedEdges().filter(e => e.a === id || e.b === id);
    const total2 = ripple.rings[1].length + ripple.rings[2].length;

    // 9-Book Reach Grid
    const reachGrid = B.filter(bk => bk.order <= state.spoilerCap).map(bk => {
      const d = ripple.bookMinDist.has(bk.id) ? ripple.bookMinDist.get(bk.id) : -1;
      const cls = d === 0 ? 'd0' : d === 1 ? 'd1' : d === 2 ? 'd2' : d === 3 ? 'd3' : '';
      const sub = d === 0 ? 'Home' : d > 0 ? d + (d === 1 ? ' step' : ' steps') : '—';
      return '<button type="button" class="br-pill ' + cls + '" data-open-book="' + bk.id + '" style="--book:' + bk.color + '" title="Open Volume ' + bk.id + ': ' + esc(bk.title) + '"><b>Bk ' + bk.id + '</b><span>' + sub + '</span></button>';
    }).join('');

    // Build readable relationship cards for active sub-tab
    let relBody = '';
    if (state.dossierRelTab === 'direct') {
      if (!directEdges.length) {
        relBody = '<p style="color:var(--muted)">No direct connections visible under the current reading-progress filter.</p>';
      } else {
        for (const t of TYPE_ORDER) {
          const group = directEdges.filter(e => e.type === t);
          if (!group.length) continue;
          relBody += '<div class="rel-group"><div class="rel-group-head"><i class="swatch" style="background:' + COLORS[t] + '"></i>' + LABELS[t] + ' · ' + group.length + '</div><div class="rel-cards">' +
            group.map(e => {
              const other = M[e.a === id ? e.b : e.a], ob = BM[other.book];
              return '<button type="button" class="rel-card" data-open-person="' + other.id + '" style="--edge-c:' + COLORS[e.type] + ';--book:' + ob.color + '">' +
                '<img src="' + esc(other.portrait) + '" alt="" width="48" height="48">' +
                '<span class="rel-card-text">' +
                '<span class="rel-card-name"><strong>' + esc(other.name) + '</strong><span class="rel-card-book">Book ' + other.book + '</span></span>' +
                '<span class="rel-card-desc">' + esc(e.label) + '</span>' +
                '<span class="rel-card-cite">' + esc(nodeRole(other)) + ' · Citations: ' + esc(e.ref) + '</span>' +
                '</span></button>';
            }).join('') + '</div></div>';
        }
      }
    } else if (state.dossierRelTab === 'hop2') {
      const hop2 = ripple.rings[2];
      if (!hop2.length) {
        relBody = '<p style="color:var(--muted)">No 2nd-degree connections visible under the current filter.</p>';
      } else {
        const byVia = new Map();
        for (const tid of hop2) {
          const info = ripple.parent.get(tid);
          if (!info) continue;
          if (!byVia.has(info.via)) byVia.set(info.via, []);
          byVia.get(info.via).push({ id: tid, edge: info.edge });
        }
        for (const [viaId, items] of byVia.entries()) {
          const via = M[viaId];
          relBody += '<div class="rel-group"><div class="rel-group-head">Connected through ' + esc(via.name) + ' (Book ' + via.book + ') · ' + items.length + '</div><div class="rel-cards">' +
            items.map(({ id: tid, edge }) => {
              const other = M[tid], ob = BM[other.book];
              return '<button type="button" class="rel-card" data-open-person="' + other.id + '" style="--edge-c:' + COLORS[edge.type] + ';--book:' + ob.color + '">' +
                '<img src="' + esc(other.portrait) + '" alt="" width="48" height="48">' +
                '<span class="rel-card-text">' +
                '<span class="rel-card-name"><strong>' + esc(other.name) + '</strong><span class="rel-card-book">Book ' + other.book + '</span></span>' +
                '<span class="rel-card-desc">' + esc(via.name.split('·')[0].trim()) + ' ↔ ' + esc(edge.label) + '</span>' +
                '<span class="rel-card-cite">' + esc(nodeRole(other)) + '</span>' +
                '</span></button>';
            }).join('') + '</div></div>';
        }
      }
    } else {
      const books = [...(CHAR_BOOKS.get(id) || [n.book])]
        .map(bid => BM[bid])
        .filter(bk => bk && bk.order <= state.spoilerCap)
        .sort((a, c) => a.order - c.order);
      relBody = '<div class="rel-cards">' + books.map(bk =>
        '<button type="button" class="rel-card" data-open-book="' + bk.id + '" style="--edge-c:' + bk.color + ';--book:' + bk.color + '">' +
        '<img src="/images/' + esc(bk.slug) + '-cover-320.webp" alt="" style="border-radius:6px;width:44px;height:66px">' +
        '<span class="rel-card-text">' +
        '<span class="rel-card-name"><strong>Volume ' + bk.id + ' · ' + esc(bk.title) + '</strong></span>' +
        '<span class="rel-card-desc">' + esc(bk.summary) + '</span>' +
        '<span class="rel-card-cite">' + (bk.id === n.book ? 'Primary volume' : 'Appears / crosses over') + ' · Click to view volume cast</span>' +
        '</span></button>'
      ).join('') + '</div>';
    }

    const appearsBooks = [...(CHAR_BOOKS.get(id) || [n.book])]
      .map(bid => BM[bid])
      .filter(bk => bk && bk.order <= state.spoilerCap)
      .sort((a, c) => a.order - c.order);
    const journeyHtml = appearsBooks.length > 1
      ? '<div class="journey-strip"><span class="journey-label">Across the series</span>' +
        appearsBooks.map((bk, idx) => {
          const isLead = (bk.leads || []).includes(id);
          const roleTag = isLead ? 'Leads' : idx === 0 ? 'First appears' : 'Also appears';
          return (idx > 0 ? '<span class="journey-arrow" aria-hidden="true">→</span>' : '') +
            '<button type="button" class="journey-pill' + (isLead ? ' is-lead' : '') + '" data-open-book="' + bk.id + '" style="--book:' + bk.color + '">' +
            'Vol. ' + bk.id + ' <small>' + roleTag + '</small></button>';
        }).join('') + '</div>'
      : '';

    const view = $('viewDossier');
    view.innerHTML =
      '<div class="breadcrumb-bar">' +
      '<button type="button" class="crumb-btn" id="dossierBack">← Back to Encyclopedia</button>' +
      '<button type="button" class="crumb-btn" data-open-book="' + b.id + '">Volume ' + b.id + ' · ' + esc(clip(b.title, 32)) + ' →</button>' +
      '</div>' +

      '<article class="dossier-hero" style="--book:' + b.color + '">' +
      '<img class="dossier-portrait' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '">' +
      '<div>' +
      '<div class="dossier-badges">' +
      '<span class="badge badge-book" style="--book:' + b.color + '">Volume ' + n.book + (LEAD_BOOK_OF[id] === n.book ? ' · Protagonist' : '') + '</span>' +
      (n.main && LEAD_BOOK_OF[id] !== n.book ? '<span class="badge">✦ Main Cast</span>' : '') +
      '<span class="badge">' + (n.portraitType === 'portrait' ? 'Illustrated portrait' : '? Unpictured canon entry') + '</span>' +
      '</div>' +
      '<h1>' + esc(n.name) + '</h1>' +
      '<div class="dossier-role">' + esc(nodeRole(n)) + '</div>' +
      '<p class="dossier-bio">' + esc(nodeDesc(n)) + '</p>' +
      journeyHtml +
      '<div class="dossier-refs"><strong>Canon citations:</strong> ' + esc(nodeRefs(n)) + '</div>' +
      (n.idea ? '<div class="idea-callout"><strong>Provisional spin-off thread · not canon</strong>' + esc(n.idea) + '</div>' : '') +
      '<div class="dossier-actions">' +
      '<button type="button" class="primary" id="dossierTraceBtn">⇢ Trace Connection From Here</button>' +
      '<button type="button" id="dossierRippleBtn">◉ Explore 3-Step Ripple</button>' +
      '<a class="action-link" href="/novel/' + esc(b.slug) + '/">Read Volume ' + b.id + ' ↗</a>' +
      '</div></div></article>' +

      '<div class="dossier-grid">' +
      '<div class="folio-card">' +
      '<h3>Relationships &amp; Universe Connections</h3>' +
      '<p class="folio-sub">Tap any character below to continue reading their encyclopedia entry.</p>' +
      '<div class="rel-tabs" role="tablist">' +
      '<button type="button" class="chip' + (state.dossierRelTab === 'direct' ? ' active' : '') + '" data-rtab="direct">Direct Links (' + directEdges.length + ')</button>' +
      '<button type="button" class="chip' + (state.dossierRelTab === 'hop2' ? ' active' : '') + '" data-rtab="hop2">2 Steps Away (' + ripple.rings[2].length + ')</button>' +
      '<button type="button" class="chip' + (state.dossierRelTab === 'books' ? ' active' : '') + '" data-rtab="books">Volumes (' + (CHAR_BOOKS.get(id)?.size || 1) + ')</button>' +
      '</div>' +
      relBody +
      '</div>' +

      '<div>' +
      '<div class="folio-card">' +
      '<h3>Universe Ripple</h3>' +
      '<p class="folio-sub">' + esc(n.name.split('·')[0].trim()) + ' connects directly to <strong>' + ripple.rings[1].length + '</strong> people, reaches <strong>' + total2 + '</strong> within 2 steps, and touches <strong>' + ripple.bookMinDist.size + ' of ' + B.length + ' volumes</strong> within 3 steps.</p>' +
      '<div class="ripple-kpis">' +
      '<div class="kpi-box"><strong>' + ripple.rings[1].length + '</strong><span>Direct People</span></div>' +
      '<div class="kpi-box"><strong>' + ripple.rings[2].length + '</strong><span>2 Steps Away</span></div>' +
      '<div class="kpi-box"><strong>' + ripple.rings[3].length + '</strong><span>3 Steps Away</span></div>' +
      '</div>' +
      '<div class="book-reach-grid">' + reachGrid + '</div>' +
      '</div>' +

      '<div class="folio-card">' +
      '<h3>Direct Web at a Glance</h3>' +
      '<p class="folio-sub">Tap any portrait in the ring to jump straight to their entry.</p>' +
      '<div class="local-web-wrap">' + renderLocalWebSvg(id, directEdges) + '</div>' +
      '<button type="button" id="openInMapBtn" style="width:100%;margin-top:12px;padding:10px;border-radius:12px;font-weight:600">◎ Locate on Full Universe Map</button>' +
      '</div>' +
      '</div></div>';

    $('dossierBack').onclick = () => switchTab(state.prevTab === 'dossier' ? 'browse' : state.prevTab);
    $('dossierTraceBtn').onclick = () => openTrace(id, id === 'tachibanaren' ? 'somin' : 'tachibanaren');
    $('dossierRippleBtn').onclick = () => openRippleList(id, 2);
    $('openInMapBtn').onclick = () => {
      state.mapMode = 'universe';
      state.mapSelected = id;
      switchTab('map');
    };
    view.querySelectorAll('[data-rtab]').forEach(btn => {
      btn.onclick = () => { state.dossierRelTab = btn.dataset.rtab; renderDossier(id); };
    });
    view.querySelectorAll('[data-open-person],[data-local-jump]').forEach(el => {
      el.onclick = () => openDossier(el.dataset.openPerson || el.dataset.localJump);
    });
    view.querySelectorAll('[data-open-book]').forEach(el => {
      el.onclick = () => openVolume(el.dataset.openBook);
    });
  }

  // ==================== VIEW 2B: VOLUME ENCYCLOPEDIA PAGE ====================
  function renderVolume(bookId) {
    const b = BM[bookId];
    if (!b) return switchTab('browse');
    if (b.order > state.spoilerCap) {
      state.spoilerCap = b.order;
      populateSelects();
      updateStats();
    }
    const deg = getDegreeMap();
    const leadSet = new Set(b.leads || []);
    const allBookIds = new Set([...(b.cast || []), ...N.filter(n => n.book === b.id).map(n => n.id)]);
    const allBookNodes = [...allBookIds].map(id => M[id]).filter(allowedNode);
    const leads = allBookNodes.filter(n => leadSet.has(n.id));
    const introduced = allBookNodes.filter(n => !leadSet.has(n.id) && n.book === b.id)
      .sort((a, c) => ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')) || ((deg[c.id] || 0) - (deg[a.id] || 0)));
    const guests = allBookNodes.filter(n => !leadSet.has(n.id) && n.book !== b.id)
      .sort((a, c) => (BOOK_ORDER[a.book] - BOOK_ORDER[c.book]) || ((deg[c.id] || 0) - (deg[a.id] || 0)));

    const renderCards = list => list.map(n => {
      const nb = BM[n.book];
      return '<button type="button" class="entry-card" data-open-person="' + n.id + '" style="--book:' + nb.color + '">' +
        '<img class="entry-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="56" height="56" loading="lazy">' +
        '<span class="entry-body"><strong>' + esc(n.name) + (n.idea ? ' ★' : '') + '</strong>' +
        '<span class="entry-role">' + esc(nodeRole(n)) + '</span>' +
        '<span class="entry-tags"><span class="entry-pill">Book ' + n.book + '</span><span>' + (deg[n.id] || 0) + ' connections</span></span>' +
        '</span></button>';
    }).join('');

    const view = $('viewDossier');
    view.innerHTML =
      '<div class="breadcrumb-bar">' +
      '<button type="button" class="crumb-btn" id="volBack">← Back to All Volumes</button>' +
      '<div class="chip-row">' +
      (b.order > 1 ? '<button type="button" class="crumb-btn" data-open-book="' + B[b.order - 2].id + '">← Volume ' + B[b.order - 2].id + '</button>' : '') +
      (b.order < B.length ? '<button type="button" class="crumb-btn" data-open-book="' + B[b.order].id + '">Volume ' + B[b.order].id + ' →</button>' : '') +
      '</div></div>' +

      '<article class="dossier-hero" style="--book:' + b.color + '">' +
      '<img class="dossier-portrait" src="/images/' + esc(b.slug) + '-cover-320.webp" alt="' + esc(b.title) + ' cover" style="width:126px;height:189px;border-radius:8px 14px 14px 8px">' +
      '<div>' +
      '<div class="dossier-badges"><span class="badge badge-book" style="--book:' + b.color + '">Volume ' + b.id + ' of ' + B.length + '</span><span class="badge">' + allBookNodes.length + ' cast entries</span><span class="badge">' + guests.length + ' crossover guests</span></div>' +
      '<h1>' + esc(b.title) + '</h1>' +
      '<p class="dossier-bio">' + esc(b.summary) + '</p>' +
      '<div class="dossier-actions">' +
      '<a class="action-link" style="background:var(--emerald);color:var(--on-primary);border-color:var(--emerald)" href="/novel/' + esc(b.slug) + '/">Start Reading Volume ' + b.id + ' ↗</a>' +
      '</div></div></article>' +

      '<div class="section-block"><div class="section-head"><div><div class="kicker">Central Leads</div><h2>Volume ' + b.id + ' Protagonists</h2></div></div>' +
      '<div class="leads-rail">' + leads.map(n =>
        '<button type="button" class="lead-card" data-open-person="' + n.id + '" style="--book:' + BM[n.book].color + '">' +
        '<div class="lead-photo-wrap"><img src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '"><span class="lead-book-tag">Lead</span></div>' +
        '<div class="lead-card-body"><strong>' + esc(n.name) + '</strong><span>' + esc(nodeRole(n)) + '</span><div class="lead-card-meta">Open dossier →</div></div></button>'
      ).join('') + '</div></div>' +

      (introduced.length ? '<div class="section-block"><div class="section-head"><div><div class="kicker">Primary Cast</div><h2>Introduced in Volume ' + b.id + ' (' + introduced.length + ')</h2></div></div><div class="index-grid">' + renderCards(introduced) + '</div></div>' : '') +

      (guests.length ? '<div class="section-block"><div class="section-head"><div><div class="kicker">Shared Universe</div><h2>Crossovers &amp; Returning Characters (' + guests.length + ')</h2><p>Characters introduced in other volumes who intersect with this story.</p></div></div><div class="index-grid">' + renderCards(guests) + '</div></div>' : '');

    $('volBack').onclick = () => { switchTab('browse'); $('volumesSection').scrollIntoView({ behavior: 'smooth' }); };
    view.querySelectorAll('[data-open-person]').forEach(el => { el.onclick = () => openDossier(el.dataset.openPerson); });
    view.querySelectorAll('[data-open-book]').forEach(el => { el.onclick = () => openVolume(el.dataset.openBook); });
  }

  // ==================== VIEW 3: CONNECTIONS & RIPPLE TRACER ====================
  function renderTrace() {
    $('subTracePath').classList.toggle('active', state.traceSub === 'path');
    $('subTraceRipple').classList.toggle('active', state.traceSub === 'ripple');
    $('tracePathControls').style.display = state.traceSub === 'path' ? 'block' : 'none';
    $('traceRippleControls').style.display = state.traceSub === 'ripple' ? 'block' : 'none';

    const out = $('traceOutput');
    if (state.traceSub === 'path') {
      const res = findShortestPath(state.pathFrom, state.pathTo);
      if (!res) {
        out.innerHTML = '<div class="story-chain"><div class="chain-summary"><strong>No canon connection found</strong><span>Try switching the reading-progress selector to All ' + B.length + ' books.</span></div></div>';
        return;
      }
      const steps = res.edges.length;
      const books = [...new Set(res.nodes.map(id => M[id].book))];
      let html = '<div class="story-chain"><div class="chain-summary">' +
        '<strong>' + (steps === 0 ? 'Same character selected' : 'Connected in ' + steps + (steps === 1 ? ' step' : ' steps')) + '</strong>' +
        '<span>Spans ' + books.length + ' ' + (books.length === 1 ? 'volume' : 'volumes') + ' (Books ' + books.join(', ') + ') · Tap any person to read their full dossier</span>' +
        '</div>';

      res.nodes.forEach((id, i) => {
        const n = M[id], b = BM[n.book];
        const isEnd = i === 0 || i === res.nodes.length - 1;
        html += '<button type="button" class="chain-node' + (isEnd ? ' is-end' : '') + '" data-open-person="' + id + '" style="--book:' + b.color + '">' +
          '<img src="' + esc(n.portrait) + '" alt="" width="64" height="64">' +
          '<div><span class="chain-step-badge">' + (i === 0 ? 'Start · Book ' + n.book : i === res.nodes.length - 1 ? 'Destination · Book ' + n.book : 'Step ' + i + ' · Book ' + n.book) + '</span>' +
          '<strong>' + esc(n.name) + '</strong><small>' + esc(nodeRole(n)) + '</small></div></button>';
        if (i < res.edges.length) {
          const e = res.edges[i];
          html += '<div class="chain-link" style="--edge-c:' + COLORS[e.type] + '">' +
            '<div class="chain-link-pill"><strong>' + esc(e.label) + '</strong><span>' + LABELS[e.type] + ' · Canon citations: ' + esc(e.ref) + '</span></div></div>';
        }
      });
      html += '</div>';
      out.innerHTML = html;
    } else {
      const center = M[state.rippleCenter];
      const ripple = computeRipple(state.rippleCenter, state.rippleDepth);
      const total = ripple.rings[1].length + (state.rippleDepth >= 2 ? ripple.rings[2].length : 0) + (state.rippleDepth >= 3 ? ripple.rings[3].length : 0);
      let html = '<div style="margin-top:20px" class="chain-summary"><strong>' + esc(center.name) + ' reaches ' + total + ' people across ' + ripple.bookMinDist.size + ' of ' + B.length + ' volumes</strong><span>Showing everyone within ' + state.rippleDepth + (state.rippleDepth === 1 ? ' step' : ' steps') + ' · Tap any card to open their dossier</span></div>';

      for (let d = 1; d <= state.rippleDepth; d++) {
        const ids = ripple.rings[d].slice().sort((a, c) => (BOOK_ORDER[M[a].book] - BOOK_ORDER[M[c].book]) || M[a].name.localeCompare(M[c].name));
        if (!ids.length) continue;
        html += '<div class="ripple-step-section"><div class="ripple-step-head"><strong>' + (d === 1 ? '1 Step Away · Direct Connections' : d + ' Steps Away · Indirect Reach') + '</strong><span>' + ids.length + ' characters</span></div><div class="index-grid">' +
          ids.map(tid => {
            const n = M[tid], b = BM[n.book], viaInfo = ripple.parent.get(tid);
            const viaText = d === 1 ? viaInfo?.edge?.label : 'Via ' + (M[viaInfo?.via]?.name.split('·')[0].trim() || '') + ' · ' + (viaInfo?.edge?.label || '');
            return '<button type="button" class="entry-card" data-open-person="' + tid + '" style="--book:' + b.color + '">' +
              '<img class="entry-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="56" height="56" loading="lazy">' +
              '<span class="entry-body"><strong>' + esc(n.name) + '</strong>' +
              '<span class="entry-role">' + esc(viaText) + '</span>' +
              '<span class="entry-tags"><span class="entry-pill">Book ' + n.book + '</span><span>' + esc(clip(nodeRole(n), 24)) + '</span></span>' +
              '</span></button>';
          }).join('') + '</div></div>';
      }
      out.innerHTML = html;
    }

    out.querySelectorAll('[data-open-person]').forEach(el => {
      el.onclick = () => openDossier(el.dataset.openPerson);
    });
  }

  // ==================== VIEW 4: FULL-WIDTH VISUAL MAP ====================
  const svg = $('graph');
  const pane = $('graphscroll');

  function renderMapLegend() {
    const base = getAllowedEdges();
    const counts = {};
    for (const e of base) counts[e.type] = (counts[e.type] || 0) + 1;
    $('legend').innerHTML = TYPE_ORDER.map(t =>
      '<button type="button" data-mtype="' + t + '" class="' + (state.mapTypes.has(t) ? '' : 'off') + '">' +
      '<i class="swatch" style="background:' + COLORS[t] + '"></i>' + LABELS[t] + ' (' + (counts[t] || 0) + ')</button>'
    ).join('');
    $('legend').querySelectorAll('[data-mtype]').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.mtype;
        if (state.mapTypes.has(t)) state.mapTypes.delete(t);
        else state.mapTypes.add(t);
        renderMapLegend();
        drawMap(false);
      };
    });
  }

  function setZoom(next) {
    state.zoom = Math.min(2.3, Math.max(0.24, next));
    svg.setAttribute('width', Math.round(state.baseW * state.zoom));
    svg.setAttribute('height', Math.round(state.baseH * state.zoom));
    $('zoomPct').textContent = Math.round(state.zoom * 100) + '%';
  }
  function fitMap() {
    const aw = Math.max(300, pane.clientWidth - 18);
    const ah = Math.max(300, pane.clientHeight - 18);
    const target = state.mapMode === 'universe'
      ? Math.min(0.95, Math.max(0.42, aw / state.baseW))
      : Math.min(1.05, Math.max(0.36, Math.min(aw / state.baseW, ah / state.baseH)));
    setZoom(target);
    pane.scrollLeft = Math.max(0, (state.baseW * state.zoom - pane.clientWidth) / 2);
    pane.scrollTop = 0;
  }

  function layoutMap() {
    if (state.mapMode === 'core') {
      const list = getAllowedNodes().filter(n => CORE_IDS.has(n.id) && (n.main || (BOOK_ORDER[LEAD_BOOK_OF[n.id]] || 99) <= state.spoilerCap));
      const pos = {}, extra = [];
      for (const n of list) { if (CORE_POS[n.id]) pos[n.id] = CORE_POS[n.id]; else extra.push(n); }
      extra.forEach((n, i) => { pos[n.id] = [160 + 260 * (i % 6), 1482 + 110 * Math.floor(i / 6)]; });
      return {
        list, pos, style: 'card', w: 1600, h: extra.length ? 1572 + 110 * Math.floor((extra.length - 1) / 6) : 1410,
        zones: [
          { x: 30, y: 54, w: 1540, h: 370, label: 'IDOL, ENGINEER & CREATIVE CONSTELLATION · BOOKS I–IV, VI & VIII' },
          { x: 30, y: 492, w: 520, h: 314, label: 'BOOK VII · THE SERYUN PREQUEL', prequel: true },
          { x: 572, y: 492, w: 478, h: 190, label: 'BOOK V · HAEDAM LANE' },
          { x: 1068, y: 492, w: 502, h: 190, label: 'BOOK IX · THE NAME I CHOSE' },
          { x: 30, y: 842, w: 748, h: 166, label: 'BOOK X · THE STEPS NOBODY COUNTED' },
          { x: 802, y: 842, w: 768, h: 166, label: 'BOOK XI · A LIFE IN BOTH OUR NAMES' },
          { x: 30, y: 1032, w: 1540, h: 166, label: 'BOOK XII · THE SEAT HE NEVER TOOK' },
          { x: 30, y: 1212, w: 1540, h: 166, label: 'BOOK XIII · THE WOMAN WHO WAS NEVER THERE' }
        ]
      };
    }

    // 3x3 Full Universe Book Archipelago — Main Couple highlighted on top, supporting cast middle,
    // and clickable "Also in this Volume" crossover cameo medallions along the bottom of every island!
    let list = getAllowedNodes();
    if (state.mapCrossOnly) {
      const crossSet = new Set();
      for (const e of getAllowedEdges(state.mapTypes, true)) { crossSet.add(e.a); crossSet.add(e.b); }
      list = list.filter(n => crossSet.has(n.id));
    }
    const deg = getDegreeMap();
    const rows = [['VII', 'I', 'II'], ['V', 'IV', 'III'], ['VI', 'VIII', 'IX']];
    const placed = new Set(rows.flat());
    const extraBooks = B.map(b => b.id).filter(id => !placed.has(id));
    for (let i = 0; i < extraBooks.length; i += 3) rows.push(extraBooks.slice(i, i + 3));

    const islandW = 476, gapX = 34, gapY = 44, pos = {}, radii = {}, panels = [], cameosList = [];
    let curY = 28, maxW = 1560;
    for (const rIds of rows) {
      const rBooks = rIds.map(id => BM[id]).filter(b => b && b.order <= state.spoilerCap).map(b => {
        const leadSet = new Set(b.leads || []);
        const ns = list.filter(n => homeBookId(n) === b.id);
        const leads = (b.leads || []).map(id => ns.find(n => n.id === id)).filter(Boolean);
        const rest = ns.filter(n => !leadSet.has(n.id)).sort((a, c) =>
          (!!c.main - !!a.main) || ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')) || ((deg[c.id] || 0) - (deg[a.id] || 0))
        );
        // Crossover cameos: characters who appear in b.cast (or are linked in this book) whose own home volume is another book!
        const cameoIds = new Set((b.cast || []).filter(id => M[id] && allowedNode(M[id]) && homeBookId(M[id]) !== b.id));
        const cameos = [...cameoIds].map(id => M[id]).sort((a, c) =>
          (!!LEAD_BOOK_OF[c.id] - !!LEAD_BOOK_OF[a.id]) || (BOOK_ORDER[homeBookId(a)] - BOOK_ORDER[homeBookId(c)]) || ((deg[c.id] || 0) - (deg[a.id] || 0))
        );
        return { b, leads, rest, cameos, total: leads.length + rest.length };
      }).filter(g => g.total > 0);
      if (!rBooks.length) continue;

      const heights = rBooks.map(g => {
        const coupleH = g.leads.length ? 128 : 0;
        const restRows = Math.ceil(g.rest.length / 4);
        const cameoRows = g.cameos.length ? Math.ceil(g.cameos.length / 7) : 0;
        const cameoH = cameoRows ? 34 + cameoRows * 48 : 0;
        return 52 + coupleH + restRows * 84 + cameoH + 16;
      });
      const rowH = Math.max(...heights, 220);
      maxW = Math.max(maxW, rBooks.length * islandW + (rBooks.length - 1) * gapX + 64);

      rBooks.forEach((g, idx) => {
        const px = 32 + idx * (islandW + gapX), py = curY;
        const coupleBox = g.leads.length ? { x: px + 18, y: py + 48, w: islandW - 36, h: 112 } : null;
        let yc = py + 52;
        if (g.leads.length) {
          const sp = g.leads.length === 2 ? 174 : Math.min(144, (islandW - 90) / Math.max(1, g.leads.length));
          const sx = px + islandW / 2 - ((g.leads.length - 1) * sp) / 2;
          g.leads.forEach((n, i) => { pos[n.id] = [sx + i * sp, py + 102]; radii[n.id] = 30; });
          yc = py + 196;
        } else {
          yc = py + 84;
        }
        g.rest.forEach((n, i) => {
          const c = i % 4, r = Math.floor(i / 4), inRow = Math.min(4, g.rest.length - r * 4);
          const sx = px + islandW / 2 - ((inRow - 1) * 106) / 2;
          pos[n.id] = [sx + c * 106, yc + r * 84];
          radii[n.id] = n.main ? 22 : n.portraitType === 'portrait' ? 20 : 17;
        });

        let cameoStrip = null;
        if (g.cameos.length) {
          const cameoRows = Math.ceil(g.cameos.length / 7);
          const stripH = 26 + cameoRows * 46;
          const stripY = py + rowH - stripH - 10;
          cameoStrip = { x: px + 16, y: stripY, w: islandW - 32, count: g.cameos.length, bookId: g.b.id };
          g.cameos.forEach((n, i) => {
            const c = i % 7, r = Math.floor(i / 7), inRow = Math.min(7, g.cameos.length - r * 7);
            const sx = px + islandW / 2 - ((inRow - 1) * 62) / 2;
            cameosList.push({ node: n, home: homeBookId(n), inBook: g.b.id, x: sx + c * 62, y: stripY + 34 + r * 46 });
          });
        }

        panels.push({ x: px, y: py, w: islandW, h: rowH, b: g.b, count: g.total, cameoCount: g.cameos.length, coupleBox, cameoStrip });
      });
      curY += rowH + gapY;
    }
    return { list, pos, radii, panels, cameosList, style: 'medallion', w: maxW, h: Math.max(540, curY + 12) };
  }

  function renderMapPreview() {
    const box = $('mapPreview');
    const id = state.mapSelected;
    if (!id || !M[id]) { box.classList.remove('open'); box.innerHTML = ''; return; }
    const n = M[id], b = BM[n.book], rip = computeRipple(id, 2);
    box.style.setProperty('--book', b.color);
    box.innerHTML =
      '<div class="mp-head">' +
      '<img src="' + esc(n.portrait) + '" alt="">' +
      '<div style="min-width:0"><div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:' + b.color + '">Volume ' + n.book + '</div>' +
      '<strong style="font:600 17px/1.2 var(--serif);display:block">' + esc(n.name) + '</strong>' +
      '<div style="font-size:12.5px;color:var(--muted)">' + esc(nodeRole(n)) + '</div></div>' +
      '<button type="button" class="mp-close" id="mpClose" aria-label="Close preview">✕</button>' +
      '</div>' +
      '<p class="mp-bio">' + esc(nodeDesc(n)) + '</p>' +
      '<div style="font-size:12px;font-weight:600;color:var(--emerald);margin-bottom:10px">' + rip.rings[1].length + ' direct · ' + rip.rings[2].length + ' two steps away · ' + rip.bookMinDist.size + ' volumes touched</div>' +
      '<div class="mp-actions">' +
      '<button type="button" class="primary" id="mpDossier">Open Full Entry →</button>' +
      '<button type="button" id="mpTrace">⇢ Trace Path</button>' +
      '</div>';
    box.classList.add('open');
    $('mpClose').onclick = () => { state.mapSelected = ''; renderMapPreview(); drawMap(false); };
    $('mpDossier').onclick = () => openDossier(id);
    $('mpTrace').onclick = () => openTrace(id, id === 'tachibanaren' ? 'somin' : 'tachibanaren');
  }

  function drawMap(fitAfter = false) {
    const L = layoutMap();
    const visible = new Set(L.list.map(n => n.id));
    state.baseW = L.w;
    state.baseH = L.h;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', '0 0 ' + L.w + ' ' + L.h);

    const defs = S('defs');
    if (L.style === 'card') {
      const cp = S('clipPath', { id: 'm-card-clip' }); cp.append(S('circle', { cx: -72, cy: 0, r: 23 })); defs.append(cp);
    } else {
      for (const r of [13, 17, 20, 22, 30]) {
        const cp = S('clipPath', { id: 'm-med-' + r }); cp.append(S('circle', { cx: 0, cy: 0, r: r - 2 })); defs.append(cp);
      }
    }
    svg.append(defs);
    const scene = S('g'); svg.append(scene);

    if (L.zones) {
      for (const z of L.zones) {
        scene.append(S('rect', {
          x: z.x, y: z.y, width: z.w, height: z.h, rx: 22,
          fill: z.prequel ? 'var(--prequel-fill)' : 'var(--zone-fill)',
          stroke: z.prequel ? 'var(--prequel-stroke)' : 'var(--zone-stroke)',
          'stroke-dasharray': z.prequel ? '6 5' : 'none'
        }));
        scene.append(S('text', { x: z.x + 20, y: z.y + 26, fill: 'var(--muted)', 'font-size': 11.5, 'font-weight': 700, 'letter-spacing': 1.4 }, z.label));
      }
    }
    if (L.panels) {
      for (const p of L.panels) {
        scene.append(S('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 20, fill: p.b.color + '0e', stroke: p.b.color + '58', 'stroke-width': 1.4 }));
        scene.append(S('rect', { x: p.x, y: p.y, width: p.w, height: 36, rx: 20, fill: p.b.color + '20' }));
        const t = S('text', { x: p.x + 16, y: p.y + 23, fill: 'var(--ink)', 'font-size': 12.5, 'font-weight': 700, style: 'cursor:pointer' }, 'VOLUME ' + p.b.id + ' · ' + clip(p.b.title, 33));
        t.onclick = () => openVolume(p.b.id);
        scene.append(t);
        scene.append(S('text', { x: p.x + p.w - 16, y: p.y + 23, fill: p.b.color, 'font-size': 10.8, 'font-weight': 700, 'text-anchor': 'end' }, p.count + ' own' + (p.cameoCount ? ' · +' + p.cameoCount + ' crossovers' : '')));

        // Dedicated Main Couple Spotlight frame!
        if (p.coupleBox) {
          const cb = p.coupleBox;
          scene.append(S('rect', {
            x: cb.x, y: cb.y, width: cb.w, height: cb.h, rx: 16,
            fill: p.b.color + '16', stroke: p.b.color + '68', 'stroke-width': 1.3
          }));
          scene.append(S('text', {
            x: cb.x + cb.w / 2, y: cb.y + 15, fill: p.b.color,
            'font-size': 9.4, 'font-weight': 750, 'letter-spacing': 1.2, 'text-anchor': 'middle'
          }, '★ MAIN COUPLE'));
        }
        // Dedicated "Also Appears / Mentioned From Other Volumes" strip!
        if (p.cameoStrip) {
          const cs = p.cameoStrip;
          scene.append(S('line', {
            x1: cs.x, y1: cs.y, x2: cs.x + cs.w, y2: cs.y,
            stroke: p.b.color + '48', 'stroke-dasharray': '4 4'
          }));
          scene.append(S('text', {
            x: cs.x + 2, y: cs.y + 14, fill: 'var(--muted)',
            'font-size': 9.4, 'font-weight': 700, 'letter-spacing': 1
          }, 'ALSO IN VOL. ' + cs.bookId + ' · FROM OTHER VOLUMES (' + cs.count + ')'));
        }
      }
    }

    const focus = state.mapSelected;
    let h1 = new Set(), h2 = new Set();
    if (focus && M[focus]) {
      const r = computeRipple(focus, 2);
      h1 = new Set([focus, ...r.rings[1]]);
      h2 = new Set(r.rings[2]);
    }

    const edges = getAllowedEdges(state.mapTypes, state.mapCrossOnly).filter(e => visible.has(e.a) && visible.has(e.b));
    const seen = {};
    for (const e of edges) {
      const p1 = L.pos[e.a], p2 = L.pos[e.b]; if (!p1 || !p2) continue;
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
      let x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1];
      if (L.style === 'card') {
        const cut = Math.min(106 / Math.max(0.01, Math.abs(ux)), 33 / Math.max(0.01, Math.abs(uy)));
        x1 += ux * cut; y1 += uy * cut; x2 -= ux * cut; y2 -= uy * cut;
      } else {
        const rA = (L.radii?.[e.a] || 20) + 2, rB = (L.radii?.[e.b] || 20) + 2;
        x1 += ux * rA; y1 += uy * rA; x2 -= ux * rB; y2 -= uy * rB;
      }
      const pk = [e.a, e.b].sort().join('|'), mult = seen[pk] || 0; seen[pk] = mult + 1;
      let bend = mult ? 26 * mult * (mult % 2 ? 1 : -1) : 0;
      if (state.mapMode === 'core' && e.type !== 'romance' && e.type !== 'past') bend += Math.min(44, dist * 0.11);
      else if (state.mapMode === 'universe' && M[e.a].book !== M[e.b].book) bend += Math.min(64, dist * 0.12);
      const mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;

      const touches = focus && (e.a === focus || e.b === focus);
      const dim = Boolean(focus && !touches);
      const isCross = M[e.a].book !== M[e.b].book;
      let op = e.type === 'romance' ? 0.92 : 0.56, sw = e.type === 'romance' ? 3.4 : 1.7;
      if (state.mapMode === 'universe') {
        op = touches ? 0.95 : isCross ? 0.44 : e.type === 'romance' ? 0.72 : 0.15;
        sw = touches ? 2.8 : e.type === 'romance' ? 2.8 : isCross ? 1.7 : 1.1;
      }
      const path = S('path', {
        d: 'M' + x1 + ' ' + y1 + ' Q ' + mx + ' ' + my + ' ' + x2 + ' ' + y2,
        stroke: COLORS[e.type], 'stroke-width': sw, 'stroke-dasharray': e.type === 'past' ? '5 5' : 'none',
        opacity: op, class: 'edge' + (dim ? ' dim' : touches ? ' lit' : '')
      });
      path.append(S('title', {}, M[e.a].name + ' — ' + e.label + ' — ' + M[e.b].name));
      scene.append(path);
    }

    for (const n of L.list) {
      const p = L.pos[n.id]; if (!p) continue;
      const b = BM[n.book];
      const isSel = focus === n.id, isDim = Boolean(focus && !h1.has(n.id) && !h2.has(n.id)), isH2 = Boolean(focus && !h1.has(n.id) && h2.has(n.id));
      const g = S('g', {
        class: 'node' + (isDim ? ' dim' : isH2 ? ' hop2' : ''),
        transform: 'translate(' + p[0] + ' ' + p[1] + ')', tabindex: '0', role: 'button', 'aria-label': n.name
      });
      if (L.style === 'card') {
        g.append(S('rect', { x: -106, y: -33, width: 212, height: 66, rx: 14, fill: isSel ? 'var(--node-bg-active)' : 'var(--node-bg)', stroke: isSel ? 'var(--emerald)' : b.color, 'stroke-width': isSel ? 2.8 : 1.6 }));
        g.append(S('circle', { cx: -72, cy: 0, r: 25, fill: 'var(--node-ring)', stroke: b.color, 'stroke-width': 2.2 }));
        g.append(S('image', { href: n.portrait, x: -95, y: -23, width: 46, height: 46, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#m-card-clip)' }));
        g.append(S('text', { x: -39, y: -6, fill: 'var(--ink)', 'font-size': 12.4, 'font-weight': 700 }, clip(n.name, 20)));
        g.append(S('text', { x: -39, y: 12, fill: 'var(--muted)', 'font-size': 10.4 }, clip(nodeRole(n), 23)));
      } else {
        const r = L.radii?.[n.id] || 20;
        g.append(S('circle', { cx: 0, cy: 0, r: r + 2.5, fill: 'var(--node-ring)', stroke: isSel ? 'var(--emerald)' : b.color, 'stroke-width': isSel ? 3.2 : n.main ? 2.5 : 1.8, 'stroke-dasharray': n.portraitType === 'placeholder' ? '3 2' : 'none' }));
        g.append(S('image', { href: n.portrait, x: -(r - 2), y: -(r - 2), width: (r - 2) * 2, height: (r - 2) * 2, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#m-med-' + r + ')' }));
        const short = clip(n.name.includes('·') ? n.name.split('·')[1].trim() : n.name, r >= 26 ? 18 : 14);
        const pw = Math.min(118, Math.max(46, short.length * 5.9 + 12));
        g.append(S('rect', { x: -pw / 2, y: r + 5, width: pw, height: 16, rx: 6, fill: 'var(--pill-bg)', opacity: 0.94 }));
        g.append(S('text', { x: 0, y: r + 16, fill: isSel ? 'var(--emerald)' : 'var(--ink)', 'font-size': r >= 26 ? 10.6 : 9.6, 'font-weight': n.main || isSel ? 700 : 550, 'text-anchor': 'middle' }, short));
      }
      g.onclick = () => {
        state.mapSelected = state.mapSelected === n.id ? '' : n.id;
        renderMapPreview();
        drawMap(false);
      };
      g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.click(); } };
      scene.append(g);
    }

    // Render Crossover Cameo Chips in the bottom strip of each Volume Island!
    if (L.cameosList) {
      for (const cm of L.cameosList) {
        const n = cm.node, hb = BM[cm.home];
        const isSel = focus === n.id;
        const isDim = Boolean(focus && !h1.has(n.id) && !h2.has(n.id));
        const g = S('g', {
          class: 'node' + (isDim ? ' dim' : ''),
          transform: 'translate(' + cm.x + ' ' + cm.y + ')',
          tabindex: '0', role: 'button',
          'aria-label': n.name + ' (from Volume ' + cm.home + ', appears in Volume ' + cm.inBook + ')'
        });
        g.append(S('circle', {
          cx: 0, cy: 0, r: 14.5, fill: 'var(--node-ring)',
          stroke: isSel ? 'var(--emerald)' : hb.color,
          'stroke-width': isSel ? 2.6 : 2,
          'stroke-dasharray': LEAD_BOOK_OF[n.id] ? 'none' : '2.5 2'
        }));
        g.append(S('image', {
          href: n.portrait, x: -11, y: -11, width: 22, height: 22,
          preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#m-med-13)'
        }));
        // Recognizable short given/stage name + home volume numeral
        function cameoLabel(node) {
          if (node.id === 'ren') return 'K. Ren';
          if (node.id === 'tachibanaren') return 'T. Ren';
          if (node.id === 'ryu') return 'Ryuseong';
          if (node.id === 'jun') return 'Jun Wei';
          if (node.name.includes('·')) return clip(node.name.split('·')[1].trim(), 8);
          const parts = node.name.split(/\s+/);
          if (parts.length === 2 && !/^(Mr|Mrs|Ms|Director|Manager|Uncle|Retired)$/i.test(parts[0]) && !parts[0].includes('’')) {
            return clip(parts[1], 8);
          }
          return clip(parts[0], 8);
        }
        const short = cameoLabel(n);
        g.append(S('text', {
          x: 0, y: 23.5, fill: isSel ? 'var(--emerald)' : 'var(--muted)',
          'font-size': 8.3, 'font-weight': 650, 'text-anchor': 'middle'
        }, short + ' · ' + cm.home));
        g.append(S('title', {}, n.name + ' — home Volume ' + cm.home + ' (appears/referenced in Volume ' + cm.inBook + '). Click to trace connections!'));
        g.onclick = () => {
          state.mapSelected = state.mapSelected === n.id ? '' : n.id;
          renderMapPreview();
          drawMap(false);
        };
        g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.click(); } };
        scene.append(g);
      }
    }

    if (fitAfter) fitMap();
    else setZoom(state.zoom);
  }

  // ==================== NAVIGATION & HASH ROUTING ====================
  function updateActiveNav(activeKey) {
    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === activeKey);
    });
  }

  function showPane(paneId) {
    for (const id of ['viewBrowse', 'viewDossier', 'viewTrace', 'viewMap']) {
      $(id).classList.toggle('active', id === paneId);
    }
  }

  function switchTab(next, pushHash = true) {
    if (next === 'volumes') {
      state.tab = 'browse';
      showPane('viewBrowse');
      updateActiveNav('volumes');
      renderBrowse();
      if (pushHash) history.replaceState(null, '', '#volumes');
      $('volumesSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    state.tab = next;
    if (next === 'browse') {
      showPane('viewBrowse');
      updateActiveNav('browse');
      renderBrowse();
      if (pushHash) history.replaceState(null, '', '#explore');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (next === 'trace') {
      showPane('viewTrace');
      updateActiveNav('trace');
      renderTrace();
      if (pushHash) history.replaceState(null, '', '#trace/' + state.pathFrom + '/' + state.pathTo);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (next === 'map') {
      showPane('viewMap');
      updateActiveNav('map');
      $('mapCore').classList.toggle('active', state.mapMode === 'core');
      $('mapUniverse').classList.toggle('active', state.mapMode === 'universe');
      $('mapCross').classList.toggle('active', state.mapCrossOnly);
      renderMapLegend();
      drawMap(true);
      renderMapPreview();
      if (pushHash) history.replaceState(null, '', '#map');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function openDossier(id, pushHash = true) {
    if (!M[id]) return;
    if (!allowedNode(M[id])) {
      state.spoilerCap = BOOK_ORDER[M[id].book];
      populateSelects();
      updateStats();
    }
    if (state.tab !== 'dossier') state.prevTab = state.tab;
    state.tab = 'dossier';
    state.dossierId = id;
    state.dossierRelTab = 'direct';
    showPane('viewDossier');
    updateActiveNav('browse');
    renderDossier(id);
    if (pushHash) history.pushState(null, '', '#person/' + id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openVolume(bookId, pushHash = true) {
    if (!BM[bookId]) return;
    if (state.tab !== 'volume') state.prevTab = state.tab;
    state.tab = 'volume';
    state.volumeId = bookId;
    showPane('viewDossier');
    updateActiveNav('volumes');
    renderVolume(bookId);
    if (pushHash) history.pushState(null, '', '#book/' + bookId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openTrace(fromId, toId) {
    state.traceSub = 'path';
    state.pathFrom = fromId;
    state.pathTo = toId;
    $('pathFrom').value = fromId;
    $('pathTo').value = toId;
    switchTab('trace');
  }

  function openRippleList(centerId, depth = 2) {
    state.traceSub = 'ripple';
    state.rippleCenter = centerId;
    state.rippleDepth = depth;
    $('rippleSelect').value = centerId;
    document.querySelectorAll('[data-rdepth]').forEach(b => b.classList.toggle('active', Number(b.dataset.rdepth) === depth));
    switchTab('trace', false);
    history.pushState(null, '', '#ripple/' + centerId + '/' + depth);
  }

  function handleHash() {
    const h = location.hash.replace(/^#/, '');
    if (h.startsWith('person/')) {
      const id = h.slice(7);
      if (M[id]) return openDossier(id, false);
    } else if (h.startsWith('book/')) {
      const id = h.slice(5);
      if (BM[id]) return openVolume(id, false);
    } else if (h.startsWith('trace/')) {
      const [a, b] = h.slice(6).split('/');
      if (M[a] && M[b]) { state.traceSub = 'path'; state.pathFrom = a; state.pathTo = b; $('pathFrom').value = a; $('pathTo').value = b; }
      return switchTab('trace', false);
    } else if (h.startsWith('ripple/')) {
      const [id, d] = h.slice(7).split('/');
      if (M[id]) { state.traceSub = 'ripple'; state.rippleCenter = id; state.rippleDepth = Math.min(3, Math.max(1, Number(d) || 2)); $('rippleSelect').value = id; }
      return switchTab('trace', false);
    } else if (h === 'map') {
      return switchTab('map', false);
    }
    switchTab('browse', false);
  }

  // ==================== SPOTLIGHT SEARCH ====================
  const searchInput = $('search');
  const searchResults = $('searchResults');
  function updateSearch() {
    const q = searchInput.value.trim().toLowerCase();
    state.search = q;
    if (state.tab === 'browse') renderIndex();
    if (!q) { searchResults.classList.remove('open'); searchResults.innerHTML = ''; return; }
    const hits = getAllowedNodes()
      .filter(n => [n.name, nodeRole(n), nodeDesc(n), nodeRefs(n), 'book ' + n.book, BM[n.book].title].join(' ').toLowerCase().includes(q))
      .sort((a, c) => (!!c.main - !!a.main) || ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')))
      .slice(0, 12);
    searchResults.innerHTML = hits.length
      ? hits.map(n =>
        '<button type="button" class="sr-item" role="option" data-pick="' + n.id + '" style="--book:' + BM[n.book].color + '">' +
        '<img src="' + esc(n.portrait) + '" alt="">' +
        '<div><strong>' + esc(n.name) + '</strong><small>Volume ' + n.book + ' · ' + esc(nodeRole(n)) + '</small></div></button>'
      ).join('')
      : '<div style="padding:12px;font-size:13.5px;color:var(--muted)">No matching characters found.</div>';
    searchResults.querySelectorAll('[data-pick]').forEach(btn => {
      btn.onclick = () => {
        searchResults.classList.remove('open');
        searchInput.blur();
        openDossier(btn.dataset.pick);
      };
    });
    searchResults.classList.add('open');
  }

  // ==================== WIRE EVENTS ====================
  $('brandHome').onclick = () => switchTab('browse');
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  $('heroTraceBtn').onclick = () => switchTab('trace');
  $('heroMapBtn').onclick = () => { state.mapMode = 'universe'; switchTab('map'); };

  document.querySelectorAll('[data-idxfilter]').forEach(btn => {
    btn.onclick = () => {
      state.idxFilter = btn.dataset.idxfilter;
      document.querySelectorAll('[data-idxfilter]').forEach(b => b.classList.toggle('active', b === btn));
      renderIndex();
    };
  });
  $('indexBookFilter').onchange = e => { state.idxBook = e.target.value; renderIndex(); };

  $('subTracePath').onclick = () => { state.traceSub = 'path'; renderTrace(); };
  $('subTraceRipple').onclick = () => { state.traceSub = 'ripple'; renderTrace(); };
  $('pathFrom').onchange = e => { state.pathFrom = e.target.value; renderTrace(); };
  $('pathTo').onchange = e => { state.pathTo = e.target.value; renderTrace(); };
  $('pathSwap').onclick = () => {
    const tmp = state.pathFrom; state.pathFrom = state.pathTo; state.pathTo = tmp;
    $('pathFrom').value = state.pathFrom; $('pathTo').value = state.pathTo;
    renderTrace();
  };
  document.querySelectorAll('.preset-pill[data-path]').forEach(btn => {
    btn.onclick = () => {
      const [a, b] = btn.dataset.path.split(',');
      if (!allowedNode(M[a]) || !allowedNode(M[b])) {
        state.spoilerCap = 99; populateSelects(); updateStats();
      }
      openTrace(a, b);
    };
  });
  $('rippleSelect').onchange = e => { state.rippleCenter = e.target.value; renderTrace(); };
  document.querySelectorAll('[data-rdepth]').forEach(btn => {
    btn.onclick = () => {
      state.rippleDepth = Number(btn.dataset.rdepth);
      document.querySelectorAll('[data-rdepth]').forEach(b => b.classList.toggle('active', b === btn));
      renderTrace();
    };
  });

  $('mapCore').onclick = () => {
    state.mapMode = 'core'; state.mapCrossOnly = false;
    $('mapCore').classList.add('active'); $('mapUniverse').classList.remove('active'); $('mapCross').classList.remove('active');
    drawMap(true);
  };
  $('mapUniverse').onclick = () => {
    state.mapMode = 'universe';
    $('mapUniverse').classList.add('active'); $('mapCore').classList.remove('active');
    drawMap(true);
  };
  $('mapCross').onclick = () => {
    state.mapCrossOnly = !state.mapCrossOnly;
    $('mapCross').classList.toggle('active', state.mapCrossOnly);
    drawMap(true);
  };
  $('zoomIn').onclick = () => setZoom(state.zoom * 1.24);
  $('zoomOut').onclick = () => setZoom(state.zoom / 1.24);
  $('zoomFit').onclick = fitMap;

  let isDrag = false, sx = 0, sy = 0, dl = 0, dt = 0;
  pane.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.target.closest('.node')) return;
    isDrag = true; sx = e.clientX; sy = e.clientY; dl = pane.scrollLeft; dt = pane.scrollTop;
    pane.setPointerCapture(e.pointerId);
  });
  pane.addEventListener('pointermove', e => {
    if (!isDrag) return;
    pane.scrollLeft = dl - (e.clientX - sx);
    pane.scrollTop = dt - (e.clientY - sy);
  });
  pane.addEventListener('pointerup', () => { isDrag = false; });
  pane.addEventListener('pointercancel', () => { isDrag = false; });

  $('spoilerCap').onchange = e => {
    state.spoilerCap = Number(e.target.value);
    populateSelects();
    updateStats();
    if (state.tab === 'browse') renderBrowse();
    else if (state.tab === 'dossier') renderDossier(state.dossierId);
    else if (state.tab === 'volume') renderVolume(state.volumeId);
    else if (state.tab === 'trace') renderTrace();
    else if (state.tab === 'map') { renderMapLegend(); drawMap(true); renderMapPreview(); }
  };

  searchInput.oninput = updateSearch;
  searchInput.onfocus = () => { if (searchInput.value.trim()) searchResults.classList.add('open'); };
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-box')) searchResults.classList.remove('open');
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') {
      e.preventDefault(); searchInput.focus();
    } else if (e.key === 'Escape') {
      searchResults.classList.remove('open');
      if (document.activeElement === searchInput) searchInput.blur();
    }
  });
  window.addEventListener('popstate', handleHash);

  // ---- BOOT ----
  document.body.classList.add('atlas-ready');
  populateSelects();
  updateStats();
  handleHash();
})();
