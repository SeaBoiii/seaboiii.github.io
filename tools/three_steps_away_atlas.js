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
    family: '#4b82c8',
    friend: '#449865',
    work: '#8c72c7',
    crossover: '#d49a42',
    past: '#9c7c5e'
  };
  const LABELS = {
    romance: 'Romance',
    family: 'Family & pets',
    friend: 'Friendship',
    work: 'Professional',
    crossover: 'Crossover',
    past: 'Former / arranged'
  };
  const TYPE_ORDER = ['romance', 'crossover', 'family', 'friend', 'work', 'past'];

  // Full leads stay in canon; overview intentionally limits portraits per volume.
  const overviewLeads = b => (b.leads || []).slice(0, 2);
  const CORE_IDS = new Set(B.flatMap(overviewLeads));
  const CURATED_POS = {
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

  // Precompute all books each character appears in + lead volume + earliest appearance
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

  const state = {
    tab: 'browse', // 'browse' | 'characters' | 'dossier' | 'volume' | 'trace' | 'map'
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
    baseH: 1130
  };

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
    const unlocked = [...(CHAR_BOOKS.get(n.id) || [n.book])]
      .filter(bid => (BOOK_ORDER[bid] || 99) <= state.spoilerCap)
      .sort((a, c) => BOOK_ORDER[a] - BOOK_ORDER[c]);
    return unlocked[0] || target;
  }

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

  // ---- THEME TOGGLE (Synced with /novel/ and / via localStorage "theme", Dark default) ----
  const SUN_SVG = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>';
  const MOON_SVG = '<path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/>';
  function currentTheme() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  function syncThemeButton() {
    const isLight = currentTheme() === 'light';
    const btn = $('themeToggle');
    btn.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' + (isLight ? MOON_SVG : SUN_SVG) + '</svg>';
  }
  syncThemeButton();
  $('themeToggle').onclick = () => {
    const next = currentTheme() === 'light' ? 'dark' : 'light';
    const root = document.documentElement;
    root.setAttribute('data-theme-switching', '');
    root.dataset.theme = next;
    requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-theme-switching')));
    try { localStorage.setItem('theme', next); } catch {}
    syncThemeButton();
  };

  // ---- MY LIST BADGE SYNC (Same localStorage key as /novel/ HeaderMyListLink) ----
  function syncMyListBadge() {
    const badge = $('myListBadge');
    if (!badge) return;
    let count = 0;
    try {
      const raw = JSON.parse(localStorage.getItem('library-my-list') || '[]');
      if (Array.isArray(raw)) count = raw.length;
    } catch {}
    if (count > 0) {
      badge.textContent = String(count);
      badge.setAttribute('aria-label', count + ' saved');
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }
  syncMyListBadge();
  window.addEventListener('storage', syncMyListBadge);
  window.addEventListener('pageshow', syncMyListBadge);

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
      if (crossOnly && homeBookId(M[e.a]) === homeBookId(M[e.b])) return false;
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
      const bk = homeBookId(M[id]);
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
    const capEl = $('spoilerCap');
    capEl.innerHTML = '<option value="99">All ' + B.length + ' volumes</option>' +
      B.slice(0, -1).map(b => '<option value="' + b.order + '">Volume ' + b.id + '</option>').join('');
    capEl.value = state.spoilerCap >= B.length ? '99' : String(state.spoilerCap);
    capEl.classList.toggle('is-capped', state.spoilerCap < B.length);

    $('indexBookFilter').innerHTML = '<option value="">All volumes</option>' +
      B.filter(b => b.order <= state.spoilerCap).map(b =>
        '<option value="' + b.id + '">Vol. ' + b.id + ' · ' + esc(clip(b.title, 28)) + '</option>'
      ).join('');
    if (state.idxBook && (BOOK_ORDER[state.idxBook] || 99) > state.spoilerCap) state.idxBook = '';
    $('indexBookFilter').value = state.idxBook;

    const sorted = getAllowedNodes().slice().sort((a, c) =>
      (!!c.main - !!a.main) || (BOOK_ORDER[homeBookId(a)] - BOOK_ORDER[homeBookId(c)]) || a.name.localeCompare(c.name)
    );
    const opts = sorted.map(n =>
      '<option value="' + n.id + '">Vol. ' + homeBookId(n) + ' · ' + esc(n.name) + (n.main ? ' ★' : '') + '</option>'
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
    $('tabCharCount').textContent = allowedN.length;
    $('reviewedDate').textContent = new Date((data.reviewedAt || B.map(b => b.reviewed).sort().at(-1)) + 'T12:00:00Z')
      .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  // ==================== VIEW 1: OVERVIEW ====================
  function renderBrowse() {
    const unlockedBooks = B.filter(b => b.order <= state.spoilerCap);
    $('leadsRail').innerHTML = unlockedBooks.map(b => {
      const featuredIds = overviewLeads(b);
      const couple = featuredIds.map(id => M[id]).filter(allowedNode);
      const extraMains = [...new Set([...(b.leads || []), ...N.filter(n => homeBookId(n) === b.id && n.main).map(n => n.id)])].filter(id => !featuredIds.includes(id) && allowedNode(M[id]));
      return '<article class="couple-card" style="--book:' + b.color + '">' +
        '<div class="couple-head">' +
        '<span class="couple-vol"><i class="couple-dot" aria-hidden="true"></i>Vol. ' + b.id + '</span>' +
        '<button type="button" class="couple-vol-btn" data-open-book="' + b.id + '">Volume →</button>' +
        '</div>' +
        '<div class="couple-pair">' +
        couple.map(n =>
          '<button type="button" class="couple-person" data-open-person="' + n.id + '">' +
          '<img src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '" width="74" height="74" loading="lazy">' +
          '<strong>' + esc(n.name) + '</strong>' +
          '<span>' + esc(clip(nodeRole(n), 24)) + '</span>' +
          '</button>'
        ).join('') +
        '</div>' +
        '<div class="couple-foot">' +
        '<span class="couple-foot-title">' + esc(b.title) + '</span>' +
        (extraMains.length ? '<button type="button" class="couple-also-chip couple-more-btn" data-open-book="' + b.id + '" aria-label="See full cast of ' + esc(b.title) + '">+' + extraMains.length + ' more</button>' : '') +
        '</div></article>';
    }).join('');

    $('volumesGrid').innerHTML = B.map(b => {
      const locked = b.order > state.spoilerCap;
      const leadThumbs = overviewLeads(b).map(id => M[id]).filter(Boolean).map(l =>
        '<img src="' + esc(l.portrait) + '" alt="' + esc(l.name) + '" width="26" height="26" loading="lazy">'
      ).join('');
      const cameos = (b.cast || [])
        .map(id => M[id])
        .filter(n => n && allowedNode(n) && homeBookId(n) !== b.id);
      return '<button type="button" class="volume-card' + (locked ? ' locked' : '') + '" data-open-book="' + b.id + '" style="--book:' + b.color + '">' +
        '<div class="cover-thumb volume-cover-wrap"><img src="/images/' + esc(b.slug) + '-cover-320.webp" alt="" width="72" height="108" loading="lazy"></div>' +
        '<div class="volume-copy">' +
        '<div class="volume-meta"><span class="volume-num"><i aria-hidden="true"></i>Vol. ' + b.id + '</span><span class="volume-count">' + (locked ? 'Spoiler-hidden' : b.cast.length + ' cast') + '</span></div>' +
        '<strong class="volume-title">' + esc(b.title) + '</strong>' +
        '<span class="volume-summary">' + esc(b.summary) + '</span>' +
        '<div class="volume-foot"><div style="display:flex;align-items:center"><div class="avatar-stack">' + leadThumbs + '</div>' +
        (!locked && cameos.length ? '<span class="volume-cameo-tag">+' + cameos.length + ' crossovers</span>' : '') +
        '</div><span class="volume-open-label">Explore →</span></div>' +
        '</div></button>';
    }).join('');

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

  // ==================== VIEW 2: CHARACTERS DIRECTORY ====================
  function renderCharacters() {
    const deg = getDegreeMap();
    const q = state.search.toLowerCase();
    let list = getAllowedNodes().filter(n => {
      if (state.idxFilter === 'main' && !n.main && !B.some(b => b.order <= state.spoilerCap && (b.leads || []).includes(n.id))) return false;
      if (state.idxFilter === 'pictured' && n.portraitType !== 'portrait') return false;
      if (state.idxFilter === 'idea' && !n.idea) return false;
      if (state.idxBook && homeBookId(n) !== state.idxBook && !(BM[state.idxBook]?.cast || []).includes(n.id)) return false;
      if (q) {
        const hb = BM[homeBookId(n)];
        const hay = [n.name, nodeRole(n), nodeDesc(n), nodeRefs(n), n.idea, 'vol ' + hb.id, 'book ' + hb.id, hb.title].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list.sort((a, c) =>
      (!!(c.main || LEAD_BOOK_OF[c.id]) - !!(a.main || LEAD_BOOK_OF[a.id])) ||
      ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')) ||
      ((deg[c.id] || 0) - (deg[a.id] || 0)) ||
      a.name.localeCompare(c.name)
    );
    const hasFilters = Boolean(q || state.idxBook || state.idxFilter !== 'all');
    $('resetDirFilters').hidden = !hasFilters;
    $('indexCount').textContent = 'Showing ' + list.length + ' of ' + getAllowedNodes().length + ' characters';

    $('directory').innerHTML = list.length
      ? list.map(n => {
        const hb = BM[homeBookId(n)];
        const count = deg[n.id] || 0;
        return '<button type="button" class="entry-card" data-open-person="' + n.id + '" style="--book:' + hb.color + '">' +
          '<img class="entry-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="50" height="50" loading="lazy">' +
          '<span class="entry-body">' +
          '<strong>' + esc(n.name) + (n.idea ? ' ★' : '') + '</strong>' +
          '<span class="entry-role">' + esc(nodeRole(n)) + '</span>' +
          '<span class="entry-tags"><span class="entry-vol"><i aria-hidden="true"></i>Vol. ' + hb.id + '</span><span>· ' + count + ' ' + (count === 1 ? 'link' : 'links') + '</span></span>' +
          '</span></button>';
      }).join('')
      : '<div style="grid-column:1/-1;padding:2.5rem 1rem;text-align:center;color:rgb(var(--muted));border:1px dashed rgb(var(--border));border-radius:16px">No characters match that filter.</div>';

    $('directory').querySelectorAll('[data-open-person]').forEach(el => {
      el.onclick = () => openDossier(el.dataset.openPerson);
    });
  }

  // ==================== VIEW 3A: CHARACTER DOSSIER ====================
  function renderLocalWebSvg(centerId, directEdges) {
    const center = M[centerId];
    const neighbors = [...new Set(directEdges.map(e => e.a === centerId ? e.b : e.a))].slice(0, 14);
    const W = 440, H = 350, cx = W / 2, cy = H / 2;
    const R = neighbors.length <= 6 ? 116 : 130;

    const edgeByNeighbor = new Map();
    for (const e of directEdges) {
      const other = e.a === centerId ? e.b : e.a;
      if (!edgeByNeighbor.has(other) || e.type === 'romance') edgeByNeighbor.set(other, e);
    }

    const defs = '<defs><clipPath id="lw-c"><circle cx="0" cy="0" r="29"/></clipPath><clipPath id="lw-n"><circle cx="0" cy="0" r="18"/></clipPath></defs>';
    let lines = '';
    let nodes = '';

    neighbors.forEach((id, i) => {
      const n = M[id], b = BM[homeBookId(n)], e = edgeByNeighbor.get(id);
      const a = (2 * Math.PI * i) / Math.max(1, neighbors.length) - Math.PI / 2;
      const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      lines += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + COLORS[e.type] + '" stroke-width="' + (e.type === 'romance' ? 3 : 1.7) + '" stroke-dasharray="' + (e.type === 'past' ? '4 4' : 'none') + '" opacity=".85"/>';
      const short = clip(n.name.includes('·') ? n.name.split('·')[1].trim() : n.name, 13);
      nodes += '<g class="node" data-local-jump="' + id + '" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')" tabindex="0" role="button" aria-label="Open ' + esc(n.name) + '">' +
        '<circle cx="0" cy="0" r="20" fill="var(--node-ring)" stroke="' + b.color + '" stroke-width="2"/>' +
        '<image href="' + esc(n.portrait) + '" x="-18" y="-18" width="36" height="36" preserveAspectRatio="xMidYMid slice" clip-path="url(#lw-n)"/>' +
        '<rect x="-42" y="22" width="84" height="16" rx="6" fill="var(--pill-bg)" opacity=".92"/>' +
        '<text x="0" y="33" font-size="9.4" font-weight="600" fill="var(--ink-svg)" text-anchor="middle">' + esc(short) + '</text>' +
        '</g>';
    });

    const cb = BM[homeBookId(center)];
    const centerNode = '<g transform="translate(' + cx + ' ' + cy + ')">' +
      '<circle cx="0" cy="0" r="32" fill="var(--node-ring)" stroke="' + cb.color + '" stroke-width="2.8"/>' +
      '<image href="' + esc(center.portrait) + '" x="-29" y="-29" width="58" height="58" preserveAspectRatio="xMidYMid slice" clip-path="url(#lw-c)"/>' +
      '</g>';

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Direct relationship ring for ' + esc(center.name) + '">' + defs + lines + nodes + centerNode + '</svg>';
  }

  function renderDossier(id) {
    const n = M[id];
    if (!n) return switchTab('browse');
    const hbId = homeBookId(n);
    const b = BM[hbId];
    const ripple = computeRipple(id, 3);
    const directEdges = getAllowedEdges().filter(e => e.a === id || e.b === id);
    const isLeadHere = LEAD_BOOK_OF[id] === hbId;

    const reachGrid = B.filter(bk => bk.order <= state.spoilerCap).map(bk => {
      const d = ripple.bookMinDist.has(bk.id) ? ripple.bookMinDist.get(bk.id) : -1;
      const cls = d === 0 ? 'd0' : d === 1 ? 'd1' : d === 2 ? 'd2' : d === 3 ? 'd3' : '';
      const sub = d === 0 ? 'Home' : d > 0 ? d + (d === 1 ? ' step' : ' steps') : '—';
      return '<button type="button" class="br-pill ' + cls + '" data-open-book="' + bk.id + '" style="--book:' + bk.color + '" title="Open Volume ' + bk.id + ': ' + esc(bk.title) + '"><b>Vol. ' + bk.id + '</b><span>' + sub + '</span></button>';
    }).join('');

    let relBody = '';
    if (state.dossierRelTab === 'direct') {
      if (!directEdges.length) {
        relBody = '<p style="color:rgb(var(--muted));font-size:.9rem">No direct connections visible under the current reading-progress filter.</p>';
      } else {
        for (const t of TYPE_ORDER) {
          const group = directEdges.filter(e => e.type === t);
          if (!group.length) continue;
          relBody += '<div class="rel-group"><div class="rel-group-head"><i class="swatch" style="background:' + COLORS[t] + '"></i>' + LABELS[t] + ' · ' + group.length + '</div><div class="rel-cards">' +
            group.map(e => {
              const other = M[e.a === id ? e.b : e.a], ob = BM[homeBookId(other)];
              return '<button type="button" class="rel-card" data-open-person="' + other.id + '" style="--edge-c:' + COLORS[e.type] + ';--book:' + ob.color + '">' +
                '<img src="' + esc(other.portrait) + '" alt="" width="44" height="44">' +
                '<span class="rel-card-text">' +
                '<span class="rel-card-name"><strong>' + esc(other.name) + '</strong><span class="rel-card-book">Vol. ' + ob.id + '</span></span>' +
                '<span class="rel-card-desc">' + esc(e.label) + '</span>' +
                '<span class="rel-card-cite">' + esc(nodeRole(other)) + ' · ' + esc(e.ref) + '</span>' +
                '</span></button>';
            }).join('') + '</div></div>';
        }
      }
    } else if (state.dossierRelTab === 'hop2') {
      const hop2 = ripple.rings[2];
      if (!hop2.length) {
        relBody = '<p style="color:rgb(var(--muted));font-size:.9rem">No 2nd-degree connections visible under the current filter.</p>';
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
          relBody += '<div class="rel-group"><div class="rel-group-head">Through ' + esc(via.name) + ' (Vol. ' + homeBookId(via) + ') · ' + items.length + '</div><div class="rel-cards">' +
            items.map(({ id: tid, edge }) => {
              const other = M[tid], ob = BM[homeBookId(other)];
              return '<button type="button" class="rel-card" data-open-person="' + other.id + '" style="--edge-c:' + COLORS[edge.type] + ';--book:' + ob.color + '">' +
                '<img src="' + esc(other.portrait) + '" alt="" width="44" height="44">' +
                '<span class="rel-card-text">' +
                '<span class="rel-card-name"><strong>' + esc(other.name) + '</strong><span class="rel-card-book">Vol. ' + ob.id + '</span></span>' +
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
        '<img src="/images/' + esc(bk.slug) + '-cover-320.webp" alt="" style="border-radius:5px;width:40px;height:60px;border:0">' +
        '<span class="rel-card-text">' +
        '<span class="rel-card-name"><strong>Volume ' + bk.id + ' · ' + esc(bk.title) + '</strong></span>' +
        '<span class="rel-card-desc">' + esc(bk.summary) + '</span>' +
        '<span class="rel-card-cite">' + ((bk.leads || []).includes(id) ? 'Protagonist' : bk.id === n.book ? 'First introduced here' : 'Appears / crosses over') + '</span>' +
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
          const roleTag = isLead ? 'Leads' : idx === 0 ? 'Debut' : 'Appears';
          return (idx > 0 ? '<span class="journey-arrow" aria-hidden="true">→</span>' : '') +
            '<button type="button" class="journey-pill' + (isLead ? ' is-lead' : '') + '" data-open-book="' + bk.id + '" style="--book:' + bk.color + '">' +
            '<i aria-hidden="true"></i>Vol. ' + bk.id + ' <small>' + roleTag + '</small></button>';
        }).join('') + '</div>'
      : '';

    const view = $('viewDossier');
    view.innerHTML =
      '<div class="dossier-nav">' +
      '<button type="button" class="chip" id="dossierBack">← Back</button>' +
      '<button type="button" class="text-link" data-open-book="' + b.id + '">Volume ' + b.id + ' · ' + esc(clip(b.title, 34)) + ' →</button>' +
      '</div>' +

      '<article class="dossier-hero" style="--book:' + b.color + '">' +
      '<div class="dossier-hero-bg" aria-hidden="true"><img src="' + esc(n.portrait) + '" alt=""></div>' +
      '<img class="dossier-portrait' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '">' +
      '<div>' +
      '<div class="dossier-badges">' +
      '<span class="pill-badge pill-badge-vol" style="--book:' + b.color + '"><i aria-hidden="true"></i>Volume ' + b.id + (isLeadHere ? ' · Protagonist' : '') + '</span>' +
      (n.main && !isLeadHere ? '<span class="pill-badge pill-badge-accent">Main cast</span>' : '') +
      (n.portraitType === 'placeholder' ? '<span class="pill-badge">Unpictured entry</span>' : '') +
      '</div>' +
      '<h2 class="dossier-title">' + esc(n.name) + '</h2>' +
      '<div class="dossier-role">' + esc(nodeRole(n)) + '</div>' +
      '<p class="dossier-bio">' + esc(nodeDesc(n)) + '</p>' +
      journeyHtml +
      '<div class="dossier-refs"><strong>Canon citations:</strong> ' + esc(nodeRefs(n)) + '</div>' +
      (n.idea ? '<div class="idea-callout"><strong>Provisional spin-off note · not canon</strong>' + esc(n.idea) + '</div>' : '') +
      '<div class="button-row" style="margin-top:1.25rem">' +
      '<button type="button" class="btn btn-primary" id="dossierTraceBtn">Trace connection</button>' +
      '<button type="button" class="btn btn-secondary" id="dossierRippleBtn">3-step ripple</button>' +
      '<a class="text-link" href="/novel/' + esc(b.slug) + '/" style="margin-left:.25rem">Read Volume ' + b.id + ' ↗</a>' +
      '</div></div></article>' +

      '<div class="dossier-grid">' +
      '<div class="folio-card">' +
      '<h3>Relationships</h3>' +
      '<p class="folio-sub">Select any character to continue following their thread.</p>' +
      '<div class="rel-tabs" role="tablist">' +
      '<button type="button" class="chip' + (state.dossierRelTab === 'direct' ? ' active' : '') + '" data-rtab="direct">Direct <span class="chip-count">' + directEdges.length + '</span></button>' +
      '<button type="button" class="chip' + (state.dossierRelTab === 'hop2' ? ' active' : '') + '" data-rtab="hop2">2 steps away <span class="chip-count">' + ripple.rings[2].length + '</span></button>' +
      '<button type="button" class="chip' + (state.dossierRelTab === 'books' ? ' active' : '') + '" data-rtab="books">Volumes <span class="chip-count">' + appearsBooks.length + '</span></button>' +
      '</div>' +
      relBody +
      '</div>' +

      '<div>' +
      '<div class="folio-card">' +
      '<h3>Universe Reach</h3>' +
      '<p class="folio-sub">Touches <strong>' + ripple.bookMinDist.size + ' of ' + B.filter(bk => bk.order <= state.spoilerCap).length + ' volumes</strong> within three steps.</p>' +
      '<dl class="book-facts">' +
      '<div><dt>Direct</dt><dd>' + ripple.rings[1].length + '</dd></div>' +
      '<div><dt>2 steps</dt><dd>' + ripple.rings[2].length + '</dd></div>' +
      '<div><dt>3 steps</dt><dd>' + ripple.rings[3].length + '</dd></div>' +
      '</dl>' +
      '<div class="book-reach-grid">' + reachGrid + '</div>' +
      '</div>' +

      '<div class="folio-card">' +
      '<h3>Direct Web</h3>' +
      '<p class="folio-sub">Select any portrait in the ring to jump to their dossier.</p>' +
      '<div class="local-web-wrap">' + renderLocalWebSvg(id, directEdges) + '</div>' +
      '<button type="button" class="btn btn-secondary" id="openInMapBtn" style="width:100%;margin-top:.85rem">Locate on Visual Map</button>' +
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

  // ==================== VIEW 3B: VOLUME PAGE ====================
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
    const allBookIds = new Set([...(b.cast || []), ...N.filter(n => homeBookId(n) === b.id).map(n => n.id)]);
    const allBookNodes = [...allBookIds].map(id => M[id]).filter(allowedNode);
    const leads = (b.leads || []).map(id => M[id]).filter(allowedNode);
    const introduced = allBookNodes.filter(n => !leadSet.has(n.id) && homeBookId(n) === b.id)
      .sort((a, c) => ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')) || ((deg[c.id] || 0) - (deg[a.id] || 0)));
    const guests = allBookNodes.filter(n => !leadSet.has(n.id) && homeBookId(n) !== b.id)
      .sort((a, c) => (BOOK_ORDER[homeBookId(a)] - BOOK_ORDER[homeBookId(c)]) || ((deg[c.id] || 0) - (deg[a.id] || 0)));

    const renderCards = list => list.map(n => {
      const nb = BM[homeBookId(n)];
      return '<button type="button" class="entry-card" data-open-person="' + n.id + '" style="--book:' + nb.color + '">' +
        '<img class="entry-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="50" height="50" loading="lazy">' +
        '<span class="entry-body"><strong>' + esc(n.name) + (n.idea ? ' ★' : '') + '</strong>' +
        '<span class="entry-role">' + esc(nodeRole(n)) + '</span>' +
        '<span class="entry-tags"><span class="entry-vol"><i aria-hidden="true"></i>Vol. ' + nb.id + '</span><span>· ' + (deg[n.id] || 0) + ' links</span></span>' +
        '</span></button>';
    }).join('');

    const view = $('viewDossier');
    view.innerHTML =
      '<div class="dossier-nav">' +
      '<button type="button" class="chip" id="volBack">← All volumes</button>' +
      '<div class="chip-row">' +
      (b.order > 1 ? '<button type="button" class="chip" data-open-book="' + B[b.order - 2].id + '">← Vol. ' + B[b.order - 2].id + '</button>' : '') +
      (b.order < B.length ? '<button type="button" class="chip" data-open-book="' + B[b.order].id + '">Vol. ' + B[b.order].id + ' →</button>' : '') +
      '</div></div>' +

      '<article class="dossier-hero" style="--book:' + b.color + '">' +
      '<div class="dossier-hero-bg" aria-hidden="true"><img src="/images/' + esc(b.slug) + '-cover-320.webp" alt=""></div>' +
      '<div class="cover-thumb dossier-cover"><img src="/images/' + esc(b.slug) + '-cover-320.webp" alt="' + esc(b.title) + ' cover"></div>' +
      '<div>' +
      '<div class="dossier-badges">' +
      '<span class="pill-badge pill-badge-vol" style="--book:' + b.color + '"><i aria-hidden="true"></i>Volume ' + b.id + ' of ' + B.length + '</span>' +
      '<span class="pill-badge">' + allBookNodes.length + ' cast entries</span>' +
      (guests.length ? '<span class="pill-badge">' + guests.length + ' crossovers</span>' : '') +
      '</div>' +
      '<h2 class="dossier-title">' + esc(b.title) + '</h2>' +
      '<p class="dossier-bio">' + esc(b.summary) + '</p>' +
      '<div class="button-row" style="margin-top:1.25rem">' +
      '<a class="btn btn-primary" href="/novel/' + esc(b.slug) + '/">Start reading Volume ' + b.id + ' ↗</a>' +
      '</div></div></article>' +

      '<div class="atlas-section"><div class="section-head"><div><p class="eyebrow">' + (leads.length > 2 ? 'Ensemble' : 'Central Cast') + '</p><h3 class="section-title">Volume ' + b.id + ' Protagonists (' + leads.length + ')</h3></div></div>' +
      '<div class="vol-leads-grid">' + leads.map(n =>
        '<button type="button" class="vol-lead-card" data-open-person="' + n.id + '" style="--book:' + b.color + '">' +
        '<img src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '">' +
        '<div><strong>' + esc(n.name) + '</strong><span>' + esc(nodeRole(n)) + '</span><small>Open dossier →</small></div></button>'
      ).join('') + '</div></div>' +

      (introduced.length ? '<div class="atlas-section"><div class="section-head"><div><p class="eyebrow">Supporting Cast</p><h3 class="section-title">Volume ' + b.id + ' Cast (' + introduced.length + ')</h3></div></div><div class="index-grid">' + renderCards(introduced) + '</div></div>' : '') +

      (guests.length ? '<div class="atlas-section"><div class="section-head"><div><p class="eyebrow">Shared Universe</p><h3 class="section-title">Crossovers &amp; Returning Characters (' + guests.length + ')</h3></div><p class="section-note">Characters from other volumes who intersect with this story.</p></div><div class="index-grid">' + renderCards(guests) + '</div></div>' : '');

    $('volBack').onclick = () => { switchTab('browse'); $('volumesSection').scrollIntoView({ behavior: 'smooth' }); };
    view.querySelectorAll('[data-open-person]').forEach(el => { el.onclick = () => openDossier(el.dataset.openPerson); });
    view.querySelectorAll('[data-open-book]').forEach(el => { el.onclick = () => openVolume(el.dataset.openBook); });
  }

  // ==================== VIEW 4: CONNECTIONS & RIPPLE TRACER ====================
  function renderTrace() {
    $('subTracePath').classList.toggle('active', state.traceSub === 'path');
    $('subTraceRipple').classList.toggle('active', state.traceSub === 'ripple');
    $('tracePathControls').style.display = state.traceSub === 'path' ? 'block' : 'none';
    $('traceRippleControls').style.display = state.traceSub === 'ripple' ? 'block' : 'none';

    const out = $('traceOutput');
    if (state.traceSub === 'path') {
      const res = findShortestPath(state.pathFrom, state.pathTo);
      if (!res) {
        out.innerHTML = '<div class="story-chain"><div class="chain-summary"><strong>No canon connection visible</strong><span>Try switching Reading up to All ' + B.length + ' volumes.</span></div></div>';
        return;
      }
      const steps = res.edges.length;
      const books = [...new Set(res.nodes.map(id => homeBookId(M[id])))];
      let html = '<div class="story-chain"><div class="chain-summary">' +
        '<strong>' + (steps === 0 ? 'Same character selected' : 'Connected in ' + steps + (steps === 1 ? ' step' : ' steps')) + '</strong>' +
        '<span>Spans ' + books.length + ' ' + (books.length === 1 ? 'volume' : 'volumes') + ' (Vol. ' + books.join(', ') + ')</span>' +
        '</div>';

      res.nodes.forEach((id, i) => {
        const n = M[id], hb = BM[homeBookId(n)];
        const isEnd = i === 0 || i === res.nodes.length - 1;
        html += '<button type="button" class="chain-node' + (isEnd ? ' is-end' : '') + '" data-open-person="' + id + '" style="--book:' + hb.color + '">' +
          '<img src="' + esc(n.portrait) + '" alt="" width="56" height="56">' +
          '<div><span class="chain-step-badge">' + (i === 0 ? 'Start · Vol. ' + hb.id : i === res.nodes.length - 1 ? 'Destination · Vol. ' + hb.id : 'Step ' + i + ' · Vol. ' + hb.id) + '</span>' +
          '<strong>' + esc(n.name) + '</strong><small>' + esc(nodeRole(n)) + '</small></div></button>';
        if (i < res.edges.length) {
          const e = res.edges[i];
          html += '<div class="chain-link" style="--edge-c:' + COLORS[e.type] + '">' +
            '<div class="chain-link-pill"><strong>' + esc(e.label) + '</strong><span>' + LABELS[e.type] + ' · ' + esc(e.ref) + '</span></div></div>';
        }
      });
      html += '</div>';
      out.innerHTML = html;
    } else {
      const center = M[state.rippleCenter];
      const ripple = computeRipple(state.rippleCenter, state.rippleDepth);
      const total = ripple.rings[1].length + (state.rippleDepth >= 2 ? ripple.rings[2].length : 0) + (state.rippleDepth >= 3 ? ripple.rings[3].length : 0);
      let html = '<div style="margin-top:1.35rem" class="chain-summary"><strong>' + esc(center.name) + ' reaches ' + total + ' people across ' + ripple.bookMinDist.size + ' volumes</strong><span>Everyone within ' + state.rippleDepth + (state.rippleDepth === 1 ? ' step' : ' steps') + '</span></div>';

      for (let d = 1; d <= state.rippleDepth; d++) {
        const ids = ripple.rings[d].slice().sort((a, c) => (BOOK_ORDER[homeBookId(M[a])] - BOOK_ORDER[homeBookId(M[c])]) || M[a].name.localeCompare(M[c].name));
        if (!ids.length) continue;
        html += '<div class="ripple-step-section"><div class="ripple-step-head"><strong>' + (d === 1 ? '1 Step Away · Direct' : d + ' Steps Away') + '</strong><span>' + ids.length + ' characters</span></div><div class="index-grid">' +
          ids.map(tid => {
            const n = M[tid], hb = BM[homeBookId(n)], viaInfo = ripple.parent.get(tid);
            const viaText = d === 1 ? viaInfo?.edge?.label : 'Via ' + (M[viaInfo?.via]?.name.split('·')[0].trim() || '') + ' · ' + (viaInfo?.edge?.label || '');
            return '<button type="button" class="entry-card" data-open-person="' + tid + '" style="--book:' + hb.color + '">' +
              '<img class="entry-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="50" height="50" loading="lazy">' +
              '<span class="entry-body"><strong>' + esc(n.name) + '</strong>' +
              '<span class="entry-role">' + esc(viaText) + '</span>' +
              '<span class="entry-tags"><span class="entry-vol"><i aria-hidden="true"></i>Vol. ' + hb.id + '</span><span>· ' + esc(clip(nodeRole(n), 22)) + '</span></span>' +
              '</span></button>';
          }).join('') + '</div></div>';
      }
      out.innerHTML = html;
    }

    out.querySelectorAll('[data-open-person]').forEach(el => {
      el.onclick = () => openDossier(el.dataset.openPerson);
    });
  }

  // ==================== VIEW 5: VISUAL MAP ====================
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
      ? Math.min(0.92, Math.max(0.4, aw / state.baseW))
      : Math.min(1.02, Math.max(0.36, Math.min(aw / state.baseW, ah / state.baseH)));
    setZoom(target);
    pane.scrollLeft = Math.max(0, (state.baseW * state.zoom - pane.clientWidth) / 2);
    pane.scrollTop = 0;
  }

  function layoutMap() {
    if (state.mapMode === 'core') {
      const visibleCoreIds = new Set(B.filter(b => b.order <= state.spoilerCap).flatMap(overviewLeads));
      const list = getAllowedNodes().filter(n => CORE_IDS.has(n.id) && visibleCoreIds.has(n.id));
      const pos = {};
      const zones = [
        { x: 30, y: 44, w: 1540, h: 360, label: 'IDOL, ENGINEER & CREATIVE CONSTELLATION · BOOKS I–IV, VI & VIII' },
        { x: 30, y: 440, w: 520, h: 280, label: 'BOOK VII · THE SERYUN PREQUEL', prequel: true },
        { x: 574, y: 440, w: 484, h: 172, label: 'BOOK V · HAEDAM LANE' },
        { x: 1082, y: 440, w: 488, h: 172, label: 'BOOK IX · THE NAME I CHOSE' }
      ];
      for (const n of list) {
        if (CURATED_POS[n.id]) pos[n.id] = CURATED_POS[n.id];
      }

      const laterBooks = B.filter(b => b.order >= 10 && b.order <= state.spoilerCap).sort((a, c) => a.order - c.order);
      let bottomY = 756;
      laterBooks.forEach((b, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const zx = col === 0 ? 30 : 812;
        const zy = 756 + row * 182;
        const zw = 758;
        const zh = 158;
        zones.push({ x: zx, y: zy, w: zw, h: zh, label: 'BOOK ' + b.id + ' · ' + b.title.toUpperCase() });
        const leads = overviewLeads(b).filter(id => M[id] && allowedNode(M[id]));
        const span = leads.length === 2 ? 288 : Math.min(240, (zw - 120) / Math.max(1, leads.length));
        const startX = zx + zw / 2 - ((leads.length - 1) * span) / 2;
        leads.forEach((id, i) => {
          if (!pos[id]) pos[id] = [Math.round(startX + i * span), zy + 90];
        });
        bottomY = Math.max(bottomY, zy + zh + 34);
      });

      const extra = list.filter(n => !pos[n.id]);
      extra.forEach((n, i) => {
        pos[n.id] = [160 + 260 * (i % 6), bottomY + 54 + 110 * Math.floor(i / 6)];
      });
      return {
        list, pos, style: 'card', w: 1600,
        h: extra.length ? bottomY + 120 + 110 * Math.floor((extra.length - 1) / 6) : Math.max(760, bottomY),
        zones
      };
    }

    // Full Universe Book Archipelago — scalable 3-column rows for all 13+ volumes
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

    const islandW = 476, gapX = 34, gapY = 40, pos = {}, radii = {}, panels = [], cameosList = [];
    let curY = 28, maxW = 1560;
    for (const rIds of rows) {
      const rBooks = rIds.map(id => BM[id]).filter(b => b && b.order <= state.spoilerCap).map(b => {
        const leadSet = new Set(overviewLeads(b));
        const ns = list.filter(n => homeBookId(n) === b.id);
        const leads = overviewLeads(b).map(id => ns.find(n => n.id === id)).filter(Boolean);
        const rest = ns.filter(n => !leadSet.has(n.id)).sort((a, c) =>
          (!!c.main - !!a.main) || ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')) || ((deg[c.id] || 0) - (deg[a.id] || 0))
        );
        const cameoIds = new Set((b.cast || []).filter(id => M[id] && allowedNode(M[id]) && homeBookId(M[id]) !== b.id));
        const cameos = [...cameoIds].map(id => M[id]).sort((a, c) =>
          (!!LEAD_BOOK_OF[c.id] - !!LEAD_BOOK_OF[a.id]) || (BOOK_ORDER[homeBookId(a)] - BOOK_ORDER[homeBookId(c)]) || ((deg[c.id] || 0) - (deg[a.id] || 0))
        );
        return { b, leads, rest, cameos, total: leads.length + rest.length };
      }).filter(g => g.total > 0);
      if (!rBooks.length) continue;

      const heights = rBooks.map(g => {
        const coupleH = g.leads.length ? 124 : 0;
        const restRows = Math.ceil(g.rest.length / 4);
        const cameoRows = g.cameos.length ? Math.ceil(g.cameos.length / 7) : 0;
        const cameoH = cameoRows ? 34 + cameoRows * 46 : 0;
        return 52 + coupleH + restRows * 84 + cameoH + 16;
      });
      const rowH = Math.max(...heights, 220);
      maxW = Math.max(maxW, rBooks.length * islandW + (rBooks.length - 1) * gapX + 64);

      rBooks.forEach((g, idx) => {
        const px = 32 + idx * (islandW + gapX), py = curY;
        const coupleBox = g.leads.length ? { x: px + 18, y: py + 48, w: islandW - 36, h: 108 } : null;
        let yc = py + 52;
        if (g.leads.length) {
          const sp = g.leads.length === 2 ? 174 : Math.min(144, (islandW - 90) / Math.max(1, g.leads.length));
          const sx = px + islandW / 2 - ((g.leads.length - 1) * sp) / 2;
          g.leads.forEach((n, i) => { pos[n.id] = [sx + i * sp, py + 100]; radii[n.id] = 29; });
          yc = py + 194;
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
    const n = M[id], hb = BM[homeBookId(n)], rip = computeRipple(id, 2);
    box.style.setProperty('--book', hb.color);
    box.innerHTML =
      '<div class="mp-head">' +
      '<img src="' + esc(n.portrait) + '" alt="">' +
      '<div style="min-width:0"><div style="font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:' + hb.color + '">Volume ' + hb.id + '</div>' +
      '<strong style="font-family:var(--serif);font-size:1.05rem;font-weight:500;line-height:1.2;display:block">' + esc(n.name) + '</strong>' +
      '<div style="font-size:.78rem;color:rgb(var(--muted))">' + esc(nodeRole(n)) + '</div></div>' +
      '<button type="button" class="mp-close" id="mpClose" aria-label="Close preview">✕</button>' +
      '</div>' +
      '<p class="mp-bio">' + esc(nodeDesc(n)) + '</p>' +
      '<div class="mp-stat">' + rip.rings[1].length + ' direct · ' + rip.rings[2].length + ' two steps away · ' + rip.bookMinDist.size + ' volumes touched</div>' +
      '<div class="mp-actions">' +
      '<button type="button" class="btn btn-primary" id="mpDossier">Open profile</button>' +
      '<button type="button" class="btn btn-secondary" id="mpTrace">Trace path</button>' +
      '</div>';
    box.classList.add('open');
    $('mpClose').onclick = () => { state.mapSelected = ''; renderMapPreview(); drawMap(false); };
    $('mpDossier').onclick = () => openDossier(id);
    $('mpTrace').onclick = () => openTrace(id, id === 'tachibanaren' ? 'somin' : 'tachibanaren');
  }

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
      for (const r of [13, 17, 20, 22, 29]) {
        const cp = S('clipPath', { id: 'm-med-' + r }); cp.append(S('circle', { cx: 0, cy: 0, r: r - 2 })); defs.append(cp);
      }
    }
    svg.append(defs);
    const scene = S('g'); svg.append(scene);

    if (L.zones) {
      for (const z of L.zones) {
        scene.append(S('rect', {
          x: z.x, y: z.y, width: z.w, height: z.h, rx: 20,
          fill: z.prequel ? 'var(--prequel-fill)' : 'var(--zone-fill)',
          stroke: z.prequel ? 'var(--prequel-stroke)' : 'var(--zone-stroke)',
          'stroke-dasharray': z.prequel ? '6 5' : 'none'
        }));
        scene.append(S('text', { x: z.x + 20, y: z.y + 26, fill: 'var(--muted-svg)', 'font-size': 11, 'font-weight': 600, 'letter-spacing': 1.3 }, z.label));
      }
    }
    if (L.panels) {
      for (const p of L.panels) {
        scene.append(S('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: 18, fill: 'var(--zone-fill)', stroke: p.b.color + '55', 'stroke-width': 1.2 }));
        scene.append(S('rect', { x: p.x, y: p.y, width: p.w, height: 36, rx: 18, fill: p.b.color + '1c' }));
        scene.append(S('circle', { cx: p.x + 18, cy: p.y + 18, r: 4, fill: p.b.color }));
        const t = S('text', { x: p.x + 30, y: p.y + 22, fill: 'var(--ink-svg)', 'font-size': 12.2, 'font-weight': 600, style: 'cursor:pointer' }, 'VOL. ' + p.b.id + ' · ' + clip(p.b.title, 31));
        t.onclick = () => openVolume(p.b.id);
        scene.append(t);
        scene.append(S('text', { x: p.x + p.w - 14, y: p.y + 22, fill: 'var(--muted-svg)', 'font-size': 10.4, 'font-weight': 600, 'text-anchor': 'end' }, p.count + ' own' + (p.cameoCount ? ' · +' + p.cameoCount + ' crossovers' : '')));

        if (p.coupleBox) {
          const cb = p.coupleBox;
          scene.append(S('rect', {
            x: cb.x, y: cb.y, width: cb.w, height: cb.h, rx: 14,
            fill: p.b.color + '12', stroke: p.b.color + '52', 'stroke-width': 1.1
          }));
          scene.append(S('text', {
            x: cb.x + cb.w / 2, y: cb.y + 14, fill: p.b.color,
            'font-size': 9.2, 'font-weight': 700, 'letter-spacing': 1.2, 'text-anchor': 'middle'
          }, 'MAIN COUPLE'));
        }
        if (p.cameoStrip) {
          const cs = p.cameoStrip;
          scene.append(S('line', {
            x1: cs.x, y1: cs.y, x2: cs.x + cs.w, y2: cs.y,
            stroke: p.b.color + '40', 'stroke-dasharray': '4 4'
          }));
          scene.append(S('text', {
            x: cs.x + 2, y: cs.y + 14, fill: 'var(--muted-svg)',
            'font-size': 9.2, 'font-weight': 600, 'letter-spacing': 1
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
      else if (state.mapMode === 'universe' && homeBookId(M[e.a]) !== homeBookId(M[e.b])) bend += Math.min(60, dist * 0.11);
      const mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;

      const touches = focus && (e.a === focus || e.b === focus);
      const dim = Boolean(focus && !touches);
      const isCross = homeBookId(M[e.a]) !== homeBookId(M[e.b]);
      let op = e.type === 'romance' ? 0.9 : 0.5, sw = e.type === 'romance' ? 3.2 : 1.6;
      if (state.mapMode === 'universe') {
        op = touches ? 0.95 : isCross ? 0.42 : e.type === 'romance' ? 0.72 : 0.14;
        sw = touches ? 2.8 : e.type === 'romance' ? 2.6 : isCross ? 1.6 : 1.1;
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
      const b = BM[homeBookId(n)];
      const isSel = focus === n.id, isDim = Boolean(focus && !h1.has(n.id) && !h2.has(n.id)), isH2 = Boolean(focus && !h1.has(n.id) && h2.has(n.id));
      const g = S('g', {
        class: 'node' + (isDim ? ' dim' : isH2 ? ' hop2' : ''),
        transform: 'translate(' + p[0] + ' ' + p[1] + ')', tabindex: '0', role: 'button', 'aria-label': n.name
      });
      if (L.style === 'card') {
        g.append(S('rect', { x: -106, y: -33, width: 212, height: 66, rx: 14, fill: isSel ? 'var(--node-bg-active)' : 'var(--node-bg)', stroke: isSel ? 'rgb(var(--accent))' : b.color, 'stroke-width': isSel ? 2.6 : 1.5 }));
        g.append(S('circle', { cx: -72, cy: 0, r: 25, fill: 'var(--node-ring)', stroke: b.color, 'stroke-width': 2.2 }));
        g.append(S('image', { href: n.portrait, x: -95, y: -23, width: 46, height: 46, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#m-card-clip)' }));
        g.append(S('text', { x: -39, y: -5, fill: 'var(--ink-svg)', 'font-size': 12.2, 'font-weight': 600 }, clip(n.name, 20)));
        g.append(S('text', { x: -39, y: 12, fill: 'var(--muted-svg)', 'font-size': 10.3 }, clip(nodeRole(n), 23)));
      } else {
        const r = L.radii?.[n.id] || 20;
        g.append(S('circle', { cx: 0, cy: 0, r: r + 2.5, fill: 'var(--node-ring)', stroke: isSel ? 'rgb(var(--accent))' : b.color, 'stroke-width': isSel ? 3 : n.main ? 2.4 : 1.7, 'stroke-dasharray': n.portraitType === 'placeholder' ? '3 2' : 'none' }));
        g.append(S('image', { href: n.portrait, x: -(r - 2), y: -(r - 2), width: (r - 2) * 2, height: (r - 2) * 2, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#m-med-' + r + ')' }));
        const short = clip(n.name.includes('·') ? n.name.split('·')[1].trim() : n.name, r >= 26 ? 18 : 14);
        const pw = Math.min(118, Math.max(46, short.length * 5.9 + 12));
        g.append(S('rect', { x: -pw / 2, y: r + 5, width: pw, height: 16, rx: 6, fill: 'var(--pill-bg)', opacity: 0.94 }));
        g.append(S('text', { x: 0, y: r + 16, fill: isSel ? 'rgb(var(--accent))' : 'var(--ink-svg)', 'font-size': r >= 26 ? 10.5 : 9.5, 'font-weight': n.main || isSel ? 600 : 500, 'text-anchor': 'middle' }, short));
      }
      g.onclick = () => {
        state.mapSelected = state.mapSelected === n.id ? '' : n.id;
        renderMapPreview();
        drawMap(false);
      };
      g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.click(); } };
      scene.append(g);
    }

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
          stroke: isSel ? 'rgb(var(--accent))' : hb.color,
          'stroke-width': isSel ? 2.6 : 1.9,
          'stroke-dasharray': LEAD_BOOK_OF[n.id] ? 'none' : '2.5 2'
        }));
        g.append(S('image', {
          href: n.portrait, x: -11, y: -11, width: 22, height: 22,
          preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#m-med-13)'
        }));
        g.append(S('text', {
          x: 0, y: 23.5, fill: isSel ? 'rgb(var(--accent))' : 'var(--muted-svg)',
          'font-size': 8.3, 'font-weight': 600, 'text-anchor': 'middle'
        }, cameoLabel(n) + ' · ' + cm.home));
        g.append(S('title', {}, n.name + ' — home Volume ' + cm.home + ' (appears in Volume ' + cm.inBook + ').'));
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
    for (const id of ['viewBrowse', 'viewCharacters', 'viewDossier', 'viewTrace', 'viewMap']) {
      $(id).classList.toggle('active', id === paneId);
    }
    document.body.classList.toggle('is-subview', paneId !== 'viewBrowse');
  }

  function switchTab(next, pushHash = true) {
    state.tab = next;
    if (next === 'browse') {
      showPane('viewBrowse');
      updateActiveNav('browse');
      renderBrowse();
      if (pushHash) history.replaceState(null, '', '#overview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (next === 'characters') {
      showPane('viewCharacters');
      updateActiveNav('characters');
      renderCharacters();
      if (pushHash) history.replaceState(null, '', '#characters');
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
    updateActiveNav('characters');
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
    updateActiveNav('browse');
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
    } else if (h === 'characters') {
      return switchTab('characters', false);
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

  // ==================== HEADER & DIRECTORY SEARCH ====================
  const searchInput = $('search');
  const dirSearchInput = $('dirSearch');
  const searchResults = $('searchResults');

  function updateHeaderSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { searchResults.classList.remove('open'); searchResults.innerHTML = ''; return; }
    const hits = getAllowedNodes()
      .filter(n => {
        const hb = BM[homeBookId(n)];
        return [n.name, nodeRole(n), nodeDesc(n), nodeRefs(n), 'vol ' + hb.id, 'book ' + hb.id, hb.title].join(' ').toLowerCase().includes(q);
      })
      .sort((a, c) => (!!(c.main || LEAD_BOOK_OF[c.id]) - !!(a.main || LEAD_BOOK_OF[a.id])) || ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')))
      .slice(0, 10);
    searchResults.innerHTML = hits.length
      ? hits.map(n => {
        const hb = BM[homeBookId(n)];
        return '<button type="button" class="sr-item" role="option" data-pick="' + n.id + '" style="--book:' + hb.color + '">' +
          '<img src="' + esc(n.portrait) + '" alt="">' +
          '<div><strong>' + esc(n.name) + '</strong><small>Vol. ' + hb.id + ' · ' + esc(nodeRole(n)) + '</small></div></button>';
      }).join('')
      : '<div style="padding:.85rem;font-size:.86rem;color:rgb(var(--muted))">No matching characters found.</div>';
    searchResults.querySelectorAll('[data-pick]').forEach(btn => {
      btn.onclick = () => {
        searchResults.classList.remove('open');
        searchInput.value = '';
        searchInput.blur();
        openDossier(btn.dataset.pick);
      };
    });
    searchResults.classList.add('open');
  }

  // ==================== WIRE EVENTS ====================
  document.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });
  $('mobileSearchBtn').onclick = () => {
    switchTab('characters');
    requestAnimationFrame(() => dirSearchInput.focus());
  };

  document.querySelectorAll('[data-idxfilter]').forEach(btn => {
    btn.onclick = () => {
      state.idxFilter = btn.dataset.idxfilter;
      document.querySelectorAll('[data-idxfilter]').forEach(b => b.classList.toggle('active', b === btn));
      renderCharacters();
    };
  });
  $('indexBookFilter').onchange = e => { state.idxBook = e.target.value; renderCharacters(); };
  dirSearchInput.oninput = () => {
    state.search = dirSearchInput.value.trim();
    renderCharacters();
  };
  $('resetDirFilters').onclick = () => {
    state.search = '';
    state.idxBook = '';
    state.idxFilter = 'all';
    dirSearchInput.value = '';
    $('indexBookFilter').value = '';
    document.querySelectorAll('[data-idxfilter]').forEach(b => b.classList.toggle('active', b.dataset.idxfilter === 'all'));
    renderCharacters();
  };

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
    else if (state.tab === 'characters') renderCharacters();
    else if (state.tab === 'dossier') renderDossier(state.dossierId);
    else if (state.tab === 'volume') renderVolume(state.volumeId);
    else if (state.tab === 'trace') renderTrace();
    else if (state.tab === 'map') { renderMapLegend(); drawMap(true); renderMapPreview(); }
  };

  searchInput.oninput = updateHeaderSearch;
  searchInput.onfocus = () => { if (searchInput.value.trim()) searchResults.classList.add('open'); };
  document.addEventListener('click', e => {
    if (!e.target.closest('.header-search-wrap')) searchResults.classList.remove('open');
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') {
      e.preventDefault();
      if (window.innerWidth > 1100) searchInput.focus();
      else { switchTab('characters'); requestAnimationFrame(() => dirSearchInput.focus()); }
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
