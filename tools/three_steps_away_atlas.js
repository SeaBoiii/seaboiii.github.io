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
    romance: '#e27b8f',
    family: '#6fa4dc',
    friend: '#79be87',
    work: '#a98fe0',
    crossover: '#e8bc6e',
    past: '#b59272'
  };
  const LABELS = {
    romance: 'Romance',
    family: 'Family / pet',
    friend: 'Friendship',
    work: 'Professional',
    crossover: 'Crossover',
    past: 'Former / arranged'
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
    mali: [1440, 588]
  };

  // Precompute earliest book citation for each edge (for spoiler guard)
  const ROMAN_SET = new Set(B.map(b => b.id));
  function edgeEarliestOrder(e) {
    const orders = [];
    for (const part of String(e.ref || '').split(/[;,]/)) {
      const m = part.trim().match(/^([IVX]+)\b/);
      if (m && ROMAN_SET.has(m[1])) orders.push(BOOK_ORDER[m[1]]);
    }
    if (!orders.length) {
      orders.push(Math.max(BOOK_ORDER[M[e.a].book] || 1, BOOK_ORDER[M[e.b].book] || 1));
    }
    return Math.min(...orders);
  }
  const EDGE_MIN_ORDER = new Map(E.map(e => [e, edgeEarliestOrder(e)]));

  // Precompute which books each character appears in
  const CHAR_BOOKS = new Map(N.map(n => [n.id, new Set([n.book])]));
  for (const b of B) {
    for (const id of b.cast || []) {
      if (CHAR_BOOKS.has(id)) CHAR_BOOKS.get(id).add(b.id);
    }
  }

  // Application state
  const state = {
    mode: 'core', // 'core' | 'universe' | 'ripple' | 'path' | 'book'
    book: '',
    selected: '',
    hovered: '',
    rippleCenter: 'ryu',
    rippleDepth: 2,
    pathFrom: 'somin',
    pathTo: 'tachibanaren',
    inspectorTab: 'direct', // 'direct' | 'hop2' | 'books'
    dirFilter: 'all', // 'all' | 'main' | 'pictured' | 'idea'
    crossOnly: false,
    picturedOnly: false,
    spoilerCap: 99,
    search: '',
    types: new Set(TYPE_ORDER),
    zoom: 1,
    baseW: 1600,
    baseH: 840,
    visibleIds: new Set()
  };

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = $('graph');
  const pane = $('graphscroll');
  const hoverCard = $('hoverCard');

  function S(tag, attrs = {}, txt) {
    const el = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (txt !== undefined) el.textContent = txt;
    return el;
  }

  // Theme sync (matches /novel/ ThemeProvider localStorage key 'theme')
  function syncThemeIcon() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const btn = $('themeToggle');
    btn.textContent = isLight ? '☾' : '☀';
    btn.title = isLight ? 'Switch to dark theme' : 'Switch to light theme';
  }
  syncThemeIcon();
  $('themeToggle').onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch {}
    syncThemeIcon();
  };

  // Filtered graph helpers respecting spoilerCap and active link types
  function allowedNode(n) {
    return (BOOK_ORDER[n.book] || 1) <= state.spoilerCap;
  }
  function getAllowedNodes() {
    return N.filter(allowedNode);
  }
  function getAllowedEdges(ignoreCrossToggle = false) {
    const allowedSet = new Set(getAllowedNodes().map(n => n.id));
    return E.filter(e => {
      if (!state.types.has(e.type)) return false;
      if (!allowedSet.has(e.a) || !allowedSet.has(e.b)) return false;
      if (EDGE_MIN_ORDER.get(e) > state.spoilerCap) return false;
      if (!ignoreCrossToggle && state.crossOnly && M[e.a].book === M[e.b].book) return false;
      return true;
    });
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
    const edges = getAllowedEdges(true);
    const adj = buildAdjacency(edges);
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
      const bId = M[id].book;
      if (!bookMinDist.has(bId) || d < bookMinDist.get(bId)) bookMinDist.set(bId, d);
    }
    return { dist, parent, rings, bookMinDist, adj };
  }

  function findShortestPath(fromId, toId) {
    if (!fromId || !toId || !M[fromId] || !M[toId]) return null;
    if (fromId === toId) return { nodes: [fromId], edges: [] };
    const edges = getAllowedEdges(true);
    const adj = buildAdjacency(edges);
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
    const nodes = [];
    const pathEdges = [];
    let cur = toId;
    while (cur !== fromId) {
      nodes.push(cur);
      const step = prev.get(cur);
      pathEdges.push(step.edge);
      cur = step.from;
    }
    nodes.push(fromId);
    nodes.reverse();
    pathEdges.reverse();
    return { nodes, edges: pathEdges };
  }

  function getDegreeMap() {
    const deg = {};
    for (const e of getAllowedEdges(true)) {
      deg[e.a] = (deg[e.a] || 0) + 1;
      deg[e.b] = (deg[e.b] || 0) + 1;
    }
    return deg;
  }

  // Populate Spoiler Selector & Character Dropdowns
  const spoilerSelect = $('spoilerCap');
  spoilerSelect.innerHTML = '<option value="99">All ' + B.length + ' books (full canon)</option>' +
    B.slice(0, -1).map(b => '<option value="' + b.order + '">Up to Book ' + b.id + ' · ' + esc(clip(b.title, 26)) + '</option>').join('');

  function populateCharacterSelects() {
    const allowed = getAllowedNodes().slice().sort((a, b) => {
      if (!!a.main !== !!b.main) return a.main ? -1 : 1;
      if ((BOOK_ORDER[a.book] || 0) !== (BOOK_ORDER[b.book] || 0)) return (BOOK_ORDER[a.book] || 0) - (BOOK_ORDER[b.book] || 0);
      return a.name.localeCompare(b.name);
    });
    const opts = allowed.map(n =>
      '<option value="' + n.id + '">Bk ' + n.book + ' · ' + esc(n.name) + (n.main ? ' ★' : '') + '</option>'
    ).join('');
    for (const id of ['rippleSelect', 'pathFrom', 'pathTo']) {
      const el = $(id);
      el.innerHTML = opts;
    }
    if (!allowed.some(n => n.id === state.rippleCenter)) state.rippleCenter = allowed[0]?.id || 'ryu';
    if (!allowed.some(n => n.id === state.pathFrom)) state.pathFrom = allowed[0]?.id || 'jimin';
    if (!allowed.some(n => n.id === state.pathTo)) state.pathTo = allowed[allowed.length - 1]?.id || 'ryu';
    $('rippleSelect').value = state.rippleCenter;
    $('pathFrom').value = state.pathFrom;
    $('pathTo').value = state.pathTo;
  }

  // Header stats
  function updateHeaderStats() {
    const allowedN = getAllowedNodes();
    const allowedE = getAllowedEdges(true);
    const unlockedBooks = B.filter(b => b.order <= state.spoilerCap);
    $('countBooks').textContent = unlockedBooks.length;
    $('countNodes').textContent = allowedN.length;
    $('countLinks').textContent = allowedE.length;
    $('countPortraits').textContent = allowedN.filter(n => n.portraitType === 'portrait').length;
    $('reviewedDate').textContent = new Date((data.reviewedAt || B.map(b => b.reviewed).sort().at(-1)) + 'T12:00:00Z')
      .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  // Render 8-Book Cover Ribbon
  function renderBookRibbon() {
    $('bookgrid').innerHTML = B.map(b => {
      const locked = b.order > state.spoilerCap;
      const isActive = state.mode === 'book' && state.book === b.id;
      const leadThumbs = (b.leads || []).map(id => M[id]).filter(Boolean).map(lead =>
        '<img class="book-lead-avatar" src="' + esc(lead.portrait) + '" alt="' + esc(lead.name) + '" width="22" height="22" loading="lazy">'
      ).join('');
      return '<article class="book-card' + (isActive ? ' active' : '') + (locked ? ' locked' : '') + '" role="button" tabindex="0" data-book="' + b.id + '" style="--book:' + b.color + '">' +
        '<img class="book-cover-thumb" src="/images/' + esc(b.slug) + '-cover-320.webp" alt="" width="34" height="51" loading="lazy">' +
        '<div class="book-card-body">' +
        '<div class="book-card-meta"><span class="book-num">Book ' + b.id + '</span><span class="book-cast-count">' + (locked ? 'Hidden' : b.cast.length + ' cast') + '</span></div>' +
        '<strong class="book-card-title">' + esc(b.title) + '</strong>' +
        '<div class="book-card-foot"><div class="book-lead-stack">' + leadThumbs + '</div>' +
        '<a class="book-read-link" href="/novel/' + esc(b.slug) + '/" onclick="event.stopPropagation()">Read →</a></div>' +
        '</div></article>';
    }).join('');
    document.querySelectorAll('.book-card[data-book]').forEach(el => {
      el.onclick = () => {
        const bId = el.dataset.book;
        if (BOOK_ORDER[bId] > state.spoilerCap) {
          state.spoilerCap = BOOK_ORDER[bId];
          spoilerSelect.value = state.spoilerCap >= B.length ? '99' : String(state.spoilerCap);
          populateCharacterSelects();
          updateHeaderStats();
        }
        if (state.mode === 'book' && state.book === bId) {
          setMode('core');
        } else {
          setBook(bId);
        }
      };
      el.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
      };
    });
    $('activeBookHint').textContent = state.mode === 'book' && BM[state.book]
      ? 'Viewing Book ' + state.book + ' · click again to return to Core Web'
      : '';
  }

  // Render Legend with live counts
  function renderLegend() {
    const baseAllowed = E.filter(e => {
      const a = M[e.a], b = M[e.b];
      return allowedNode(a) && allowedNode(b) && EDGE_MIN_ORDER.get(e) <= state.spoilerCap;
    });
    const counts = {};
    for (const e of baseAllowed) counts[e.type] = (counts[e.type] || 0) + 1;
    $('legend').innerHTML = TYPE_ORDER.map(t =>
      '<button type="button" data-type="' + t + '" class="' + (state.types.has(t) ? '' : 'off') + '">' +
      '<i class="swatch" style="background:' + COLORS[t] + '"></i>' +
      LABELS[t] + ' <span class="legend-count">' + (counts[t] || 0) + '</span></button>'
    ).join('') + '<span class="legend-note">★ spin-off idea · dashed = past · drag to pan</span>';
    document.querySelectorAll('#legend [data-type]').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.type;
        if (state.types.has(t)) state.types.delete(t);
        else state.types.add(t);
        renderLegend();
        draw(false);
        renderInspector();
      };
    });
  }

  // Render Expansion Ideas section with portraits
  function renderIdeas() {
    const preferred = ['sana', 'mali', 'nao', 'ren', 'eunji', 'sota', 'kana', 'jia', 'seonmi', 'fumika', 'dabin', 'seung', 'emi', 'haneul', 'chie', 'yoosis', 'areum', 'ohhye', 'sora', 'sunhee', 'hyejin'];
    const ids = [...new Set([...preferred, ...N.filter(n => n.idea).map(n => n.id)])]
      .filter(id => M[id]?.idea && allowedNode(M[id]));
    $('ideas').innerHTML = ids.map(id => {
      const n = M[id], b = BM[n.book];
      return '<article class="story" style="--book:' + b.color + '">' +
        '<div class="story-head">' +
        '<img class="story-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="46" height="46" loading="lazy">' +
        '<div><div class="small">BOOK ' + n.book + '</div><h3>' + esc(n.name) + '</h3></div>' +
        '</div>' +
        '<p>' + esc(n.idea) + '</p>' +
        '<button type="button" data-idea="' + id + '">Explore ' + esc(n.name.split(' ')[0]) + '’s ripple →</button>' +
        '</article>';
    }).join('');
    document.querySelectorAll('[data-idea]').forEach(btn => {
      btn.onclick = () => {
        openRipple(btn.dataset.idea, 2);
        $('graphscroll').scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }

  // ---- LAYOUT GENERATORS ----

  function layoutCore() {
    let list = getAllowedNodes().filter(n => CORE_IDS.has(n.id));
    if (state.picturedOnly) list = list.filter(n => n.portraitType === 'portrait');
    const pos = {};
    const extra = [];
    for (const n of list) {
      if (CORE_POS[n.id]) pos[n.id] = CORE_POS[n.id];
      else extra.push(n);
    }
    extra.forEach((n, i) => {
      pos[n.id] = [160 + 260 * (i % 6), 860 + 110 * Math.floor(i / 6)];
    });
    const h = extra.length ? 950 + 110 * Math.floor((extra.length - 1) / 6) : 840;
    return {
      list,
      pos,
      style: 'card',
      w: 1600,
      h,
      zones: [
        { x: 30, y: 54, w: 1540, h: 370, label: 'THE IDOL, ENGINEER & CREATIVE CONSTELLATION · BOOKS I–IV, VI & VIII', prequel: false },
        { x: 30, y: 492, w: 520, h: 314, label: 'BOOK VII · THE SERYUN PREQUEL', prequel: true },
        { x: 572, y: 492, w: 478, h: 190, label: 'BOOK V · HAEDAM LANE', prequel: false },
        { x: 1068, y: 492, w: 502, h: 190, label: 'BOOK IX · THE NAME I CHOSE', prequel: false }
      ]
    };
  }

  // Full Universe: 8 spacious Book Islands arranged in a 4x2 archipelago mirroring cross-book adjacency
  function layoutUniverse() {
    let list = getAllowedNodes();
    if (state.picturedOnly) list = list.filter(n => n.portraitType === 'portrait');
    if (state.crossOnly) {
      const crossSet = new Set();
      for (const e of getAllowedEdges(false)) {
        crossSet.add(e.a);
        crossSet.add(e.b);
      }
      list = list.filter(n => crossSet.has(n.id));
    }
    const deg = getDegreeMap();
    // 3x3 narrative archipelago mirroring cross-book adjacency across all 9 books
    const rowOrder = [
      ['VII', 'I', 'II'],
      ['V', 'IV', 'III'],
      ['VI', 'VIII', 'IX']
    ];
    // Append any future books cleanly
    const placedIds = new Set(rowOrder.flat());
    const extraBooks = B.map(b => b.id).filter(id => !placedIds.has(id));
    if (extraBooks.length) rowOrder.push(extraBooks);

    const islandW = 456;
    const gapX = 34;
    const gapY = 44;
    const pos = {};
    const panels = [];
    const nodeRadii = {};
    let curY = 28;
    let maxW = 1520;

    for (const rowIds of rowOrder) {
      const rowBooks = rowIds
        .map(id => BM[id])
        .filter(b => b && b.order <= state.spoilerCap)
        .map(b => {
          const ns = list.filter(n => n.book === b.id);
          // Sort: leads/main first, then pictured, then by degree desc
          ns.sort((a, c) => {
            if (!!a.main !== !!c.main) return a.main ? -1 : 1;
            if ((a.portraitType === 'portrait') !== (c.portraitType === 'portrait')) return a.portraitType === 'portrait' ? -1 : 1;
            return (deg[c.id] || 0) - (deg[a.id] || 0);
          });
          return { b, ns };
        })
        .filter(g => g.ns.length > 0);

      if (!rowBooks.length) continue;

      // Calculate height of each island in this row
      const heights = rowBooks.map(g => {
        const mains = g.ns.filter(n => n.main);
        const rest = g.ns.filter(n => !n.main);
        const mainH = mains.length ? 98 : 0;
        const restRows = Math.ceil(rest.length / 4);
        return 58 + mainH + restRows * 84 + 18;
      });
      const rowH = Math.max(...heights, 180);
      const totalRowW = rowBooks.length * islandW + (rowBooks.length - 1) * gapX;
      maxW = Math.max(maxW, totalRowW + 64);

      rowBooks.forEach((g, colIdx) => {
        const px = 32 + colIdx * (islandW + gapX);
        const py = curY;
        const mains = g.ns.filter(n => n.main);
        const rest = g.ns.filter(n => !n.main);
        const ph = Math.max(heights[colIdx], rowH);
        panels.push({ x: px, y: py, w: islandW, h: ph, b: g.b, count: g.ns.length });

        let yCursor = py + 84;
        if (mains.length) {
          const spacing = Math.min(132, (islandW - 70) / Math.max(1, mains.length));
          const startX = px + islandW / 2 - ((mains.length - 1) * spacing) / 2;
          mains.forEach((n, idx) => {
            pos[n.id] = [startX + idx * spacing, yCursor];
            nodeRadii[n.id] = 27;
          });
          yCursor += 94;
        }
        rest.forEach((n, idx) => {
          const c = idx % 4;
          const r = Math.floor(idx / 4);
          const colsInRow = Math.min(4, rest.length - r * 4);
          const span = (colsInRow - 1) * 102;
          const x = px + islandW / 2 - span / 2 + c * 102;
          const y = yCursor + r * 84;
          pos[n.id] = [x, y];
          nodeRadii[n.id] = n.portraitType === 'portrait' ? 21 : 17;
        });
      });

      curY += rowH + gapY;
    }

    return {
      list,
      pos,
      nodeRadii,
      panels,
      style: 'medallion',
      w: maxW,
      h: Math.max(520, curY + 12)
    };
  }

  // Ripple View: Concentric 1 / 2 / 3 Steps Away around rippleCenter
  function layoutRipple() {
    const center = state.rippleCenter && M[state.rippleCenter] && allowedNode(M[state.rippleCenter])
      ? state.rippleCenter
      : getAllowedNodes()[0]?.id;
    state.rippleCenter = center;
    const ripple = computeRipple(center, state.rippleDepth);
    const ring1 = ripple.rings[1];
    const ring2 = state.rippleDepth >= 2 ? ripple.rings[2] : [];
    const ring3 = state.rippleDepth >= 3 ? ripple.rings[3] : [];

    // Filter picturedOnly if toggled (always keep center)
    const keep = id => id === center || !state.picturedOnly || M[id].portraitType === 'portrait';
    const r1 = ring1.filter(keep);
    const r2 = ring2.filter(keep);
    const r3 = ring3.filter(keep);

    // Order Ring 1 by primary book order, then name
    r1.sort((a, b) => (BOOK_ORDER[M[a].book] - BOOK_ORDER[M[b].book]) || M[a].name.localeCompare(M[b].name));

    const r1Radius = r1.length ? Math.max(195, Math.min(340, r1.length * 24 + 90)) : 195;
    const r2Radius = r2.length ? Math.max(r1Radius + 165, Math.min(620, r2.length * 16 + r1Radius + 90)) : r1Radius;
    const r3Radius = r3.length ? Math.max(r2Radius + 175, Math.min(860, r3.length * 14 + r2Radius + 85)) : r2Radius;
    const outer = r3.length ? r3Radius : r2.length ? r2Radius : r1Radius;
    const size = outer * 2 + 250;
    const cx = size / 2;
    const cy = size / 2;
    const pos = { [center]: [cx, cy] };
    const nodeRadii = { [center]: 42 };
    const angles = {};

    // Leave a clean angular gap around 12 o'clock (-PI/2) so ring label pills never collide with portraits
    function placeRing(ids, radius, getRadius) {
      if (!ids.length) return;
      const gap = Math.min(0.48, Math.max(0.24, 96 / radius));
      const start = -Math.PI / 2 + gap;
      const span = 2 * Math.PI - gap * 2;
      ids.forEach((id, i) => {
        const frac = ids.length === 1 ? 0.5 : i / (ids.length - 1);
        const a = start + span * frac;
        angles[id] = a;
        pos[id] = [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
        nodeRadii[id] = getRadius(id);
      });
    }

    placeRing(r1, r1Radius, id => M[id].main ? 26 : 22);

    // Order Ring 2 by parent's angle so branches fan outward cleanly!
    r2.sort((a, b) => {
      const pa = angles[ripple.parent.get(a)?.via] ?? 0;
      const pb = angles[ripple.parent.get(b)?.via] ?? 0;
      return pa - pb || M[a].name.localeCompare(M[b].name);
    });
    placeRing(r2, r2Radius, id => M[id].main ? 22 : 18);

    r3.sort((a, b) => {
      const pa = angles[ripple.parent.get(a)?.via] ?? 0;
      const pb = angles[ripple.parent.get(b)?.via] ?? 0;
      return pa - pb || M[a].name.localeCompare(M[b].name);
    });
    placeRing(r3, r3Radius, id => M[id].main ? 20 : 16);

    const visibleIds = [center, ...r1, ...r2, ...r3];
    const ringsGuide = [
      { r: r1Radius, label: '1 STEP · DIRECT (' + r1.length + ')' }
    ];
    if (state.rippleDepth >= 2 && r2.length) ringsGuide.push({ r: r2Radius, label: '2 STEPS AWAY (' + r2.length + ')' });
    if (state.rippleDepth >= 3 && r3.length) ringsGuide.push({ r: r3Radius, label: '3 STEPS AWAY (' + r3.length + ')' });

    return {
      list: visibleIds.map(id => M[id]),
      pos,
      nodeRadii,
      ripple,
      ringsGuide,
      cx,
      cy,
      style: 'medallion',
      w: size,
      h: size
    };
  }

  // Trace Path: Serpentine grand portrait chain between pathFrom and pathTo
  function layoutPath() {
    const result = findShortestPath(state.pathFrom, state.pathTo);
    if (!result) {
      const fallback = [state.pathFrom, state.pathTo].filter(id => M[id]).map(id => M[id]);
      return {
        list: fallback,
        pos: fallback.length === 2 ? { [fallback[0].id]: [340, 260], [fallback[1].id]: [820, 260] } : {},
        pathResult: null,
        style: 'path',
        w: 1160,
        h: 520
      };
    }
    const perRow = 4;
    const stepX = 370;
    const stepY = 265;
    const pos = {};
    const nodeList = result.nodes.map(id => M[id]);
    const rows = Math.ceil(nodeList.length / perRow);
    const cols = Math.min(perRow, nodeList.length);
    const w = Math.max(1060, cols * stepX + 180);
    const h = Math.max(460, rows * stepY + 190);

    nodeList.forEach((n, idx) => {
      const r = Math.floor(idx / perRow);
      const rawC = idx % perRow;
      // Serpentine order so row 2 flows right-to-left seamlessly
      const c = r % 2 === 0 ? rawC : (Math.min(perRow, nodeList.length - r * perRow) - 1 - rawC);
      const rowCount = Math.min(perRow, nodeList.length - r * perRow);
      const rowW = (rowCount - 1) * stepX;
      const startX = w / 2 - rowW / 2;
      pos[n.id] = [startX + c * stepX, 175 + r * stepY];
    });

    return {
      list: nodeList,
      pos,
      pathResult: result,
      style: 'path',
      w,
      h
    };
  }

  // Book Branch View: Leads at top, Primary cast in middle, Cross-book guests at bottom
  function layoutBook() {
    const b = BM[state.book];
    if (!b) return layoutCore();
    const ids = new Set([...(b.cast || []), ...N.filter(n => n.book === b.id).map(n => n.id)]);
    for (const e of getAllowedEdges(true)) {
      if (e.ref.split(/[;,]/).some(x => x.trim().startsWith(b.id + ' ') || x.trim() === b.id)) {
        ids.add(e.a);
        ids.add(e.b);
      }
    }
    let list = [...ids].map(id => M[id]).filter(n => n && allowedNode(n));
    if (state.picturedOnly) list = list.filter(n => n.portraitType === 'portrait' || (b.leads || []).includes(n.id));

    const deg = getDegreeMap();
    const leadSet = new Set(b.leads || []);
    const leads = list.filter(n => leadSet.has(n.id));
    const primary = list.filter(n => !leadSet.has(n.id) && n.book === b.id)
      .sort((a, c) => (deg[c.id] || 0) - (deg[a.id] || 0));
    const guests = list.filter(n => !leadSet.has(n.id) && n.book !== b.id)
      .sort((a, c) => (BOOK_ORDER[a.book] - BOOK_ORDER[c.book]) || (deg[c.id] || 0) - (deg[a.id] || 0));

    const cols = 5;
    const cardStepX = 236;
    const cardStepY = 92;
    const w = Math.max(1260, cols * cardStepX + 90);
    const pos = {};
    const zones = [];

    // Band 1: Book Leads
    const leadY = 128;
    const leadSpan = (leads.length - 1) * 320;
    leads.forEach((n, i) => {
      pos[n.id] = [w / 2 - leadSpan / 2 + i * 320, leadY];
    });
    zones.push({ x: 34, y: 46, w: w - 68, h: 140, label: 'BOOK ' + b.id + ' LEADS · ' + b.title.toUpperCase(), color: b.color });

    // Band 2: Primary Cast introduced in this book
    let yCur = 220;
    if (primary.length) {
      const rows = Math.ceil(primary.length / cols);
      const bandH = rows * cardStepY + 62;
      zones.push({ x: 34, y: yCur, w: w - 68, h: bandH, label: 'INTRODUCED IN BOOK ' + b.id + ' (' + primary.length + ')', color: b.color });
      primary.forEach((n, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const rowLen = Math.min(cols, primary.length - r * cols);
        const startX = w / 2 - ((rowLen - 1) * cardStepX) / 2;
        pos[n.id] = [startX + c * cardStepX, yCur + 74 + r * cardStepY];
      });
      yCur += bandH + 26;
    }

    // Band 3: Crossover Guests from other books
    if (guests.length) {
      const rows = Math.ceil(guests.length / cols);
      const bandH = rows * cardStepY + 62;
      zones.push({ x: 34, y: yCur, w: w - 68, h: bandH, label: 'CROSSOVER CONNECTIONS FROM OTHER BOOKS (' + guests.length + ')', prequel: true });
      guests.forEach((n, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const rowLen = Math.min(cols, guests.length - r * cols);
        const startX = w / 2 - ((rowLen - 1) * cardStepX) / 2;
        pos[n.id] = [startX + c * cardStepX, yCur + 74 + r * cardStepY];
      });
      yCur += bandH + 28;
    }

    return {
      list,
      pos,
      zones,
      style: 'card',
      w,
      h: Math.max(520, yCur + 12)
    };
  }

  // ---- ZOOM & FIT ----
  function setScale(next) {
    state.zoom = Math.min(2.4, Math.max(0.24, next));
    svg.setAttribute('width', Math.round(state.baseW * state.zoom));
    svg.setAttribute('height', Math.round(state.baseH * state.zoom));
    $('zoomPct').textContent = Math.round(state.zoom * 100) + '%';
  }
  function fit() {
    const availW = Math.max(320, pane.clientWidth - 20);
    const availH = Math.max(320, pane.clientHeight - 20);
    const fitW = availW / state.baseW;
    const fitH = availH / state.baseH;
    const target = state.mode === 'universe'
      ? Math.min(0.95, Math.max(0.46, fitW))
      : Math.min(1.08, Math.max(0.42, Math.min(fitW, fitH)));
    setScale(target);
    const renderedW = state.baseW * state.zoom;
    const renderedH = state.baseH * state.zoom;
    pane.scrollLeft = Math.max(0, (renderedW - pane.clientWidth) / 2);
    pane.scrollTop = state.mode === 'ripple' ? Math.max(0, (renderedH - pane.clientHeight) / 2) : 0;
  }

  // Short concise edge badge text for Core Web
  function shortEdgeLabel(label) {
    return label
      .replace('Childhood neighbours → married', 'Married')
      .replace('Married by later epilogue', 'Married')
      .replace('Committed long-distance couple', 'Committed')
      .replace('Committed couple', 'Committed')
      .replace('Engaged; garden ceremony planned', 'Engaged')
      .replace('Committed; shared home', 'Shared home')
      .replace('Married in prequel', 'Married')
      .replace('Collaborators to privately committed couple', 'Committed')
      .replace('Venue encounter → privately committed romance → public confirmation', 'Publicly committed')
      .replace('Exactly two dates; never a couple', 'Two dates only')
      .replace('Former strategic marriage arrangement', 'Former arrangement');
  }

  // ---- RENDER SVG CANVAS ----
  function draw(fitAfter = false) {
    let L;
    if (state.mode === 'universe') L = layoutUniverse();
    else if (state.mode === 'ripple') L = layoutRipple();
    else if (state.mode === 'path') L = layoutPath();
    else if (state.mode === 'book') L = layoutBook();
    else L = layoutCore();

    state.visibleIds = new Set(L.list.map(n => n.id));
    state.baseW = L.w;
    state.baseH = L.h;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', '0 0 ' + L.w + ' ' + L.h);

    // Defs for circular portrait clipPaths
    const defs = S('defs');
    if (L.style === 'card') {
      const cp = S('clipPath', { id: 'card-clip' });
      cp.append(S('circle', { cx: -72, cy: 0, r: 23 }));
      defs.append(cp);
    } else if (L.style === 'path') {
      const cp = S('clipPath', { id: 'path-clip' });
      cp.append(S('circle', { cx: 0, cy: -14, r: 36 }));
      defs.append(cp);
    } else {
      for (const r of [16, 17, 18, 20, 21, 22, 26, 27, 42]) {
        const cp = S('clipPath', { id: 'med-clip-' + r });
        cp.append(S('circle', { cx: 0, cy: 0, r: r - 2 }));
        defs.append(cp);
      }
    }
    svg.append(defs);

    const scene = S('g');
    svg.append(scene);

    // 1. Background zones / Book Islands / Ripple rings
    if (L.zones) {
      for (const z of L.zones) {
        scene.append(S('rect', {
          x: z.x, y: z.y, width: z.w, height: z.h, rx: 22,
          fill: z.prequel ? 'var(--prequel-fill)' : 'var(--zone-fill)',
          stroke: z.color ? z.color + '55' : (z.prequel ? 'var(--prequel-stroke)' : 'var(--zone-stroke)'),
          'stroke-dasharray': z.prequel ? '6 5' : 'none'
        }));
        scene.append(S('text', {
          x: z.x + 20, y: z.y + 26,
          fill: z.color || 'var(--muted)',
          'font-size': 11.5, 'font-weight': 700, 'letter-spacing': 1.4
        }, z.label));
      }
    }

    if (L.panels) {
      for (const p of L.panels) {
        const pg = S('g');
        pg.append(S('rect', {
          x: p.x, y: p.y, width: p.w, height: p.h, rx: 20,
          fill: p.b.color + '10',
          stroke: p.b.color + '58',
          'stroke-width': 1.4
        }));
        pg.append(S('rect', {
          x: p.x, y: p.y, width: p.w, height: 36, rx: 20,
          fill: p.b.color + '20'
        }));
        const titleTxt = S('text', {
          x: p.x + 16, y: p.y + 23,
          fill: 'var(--ink)', 'font-size': 12.5, 'font-weight': 700,
          style: 'cursor:pointer'
        }, 'BOOK ' + p.b.id + ' · ' + clip(p.b.title, 34));
        titleTxt.onclick = () => setBook(p.b.id);
        pg.append(titleTxt);
        pg.append(S('text', {
          x: p.x + p.w - 16, y: p.y + 23,
          fill: p.b.color, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'end'
        }, p.count + ' cast'));
        scene.append(pg);
      }
    }

    if (L.ringsGuide) {
      for (const rg of L.ringsGuide) {
        scene.append(S('circle', {
          cx: L.cx, cy: L.cy, r: rg.r,
          fill: 'none', stroke: 'var(--zone-stroke)',
          'stroke-width': 1.4, 'stroke-dasharray': '5 6'
        }));
        const pillW = rg.label.length * 6.5 + 18;
        scene.append(S('rect', {
          x: L.cx - pillW / 2, y: L.cy - rg.r - 11, width: pillW, height: 20, rx: 10,
          fill: 'var(--pill-bg)', stroke: 'var(--line)'
        }));
        scene.append(S('text', {
          x: L.cx, y: L.cy - rg.r + 3,
          fill: 'var(--accent)', 'font-size': 10, 'font-weight': 700,
          'letter-spacing': 0.9, 'text-anchor': 'middle'
        }, rg.label));
      }
    }

    // Active focus (hovered takes priority for live ripple preview, else selected)
    const activeId = state.hovered || state.selected;
    let hop1Set = new Set();
    let hop2Set = new Set();
    if (activeId && state.mode !== 'path') {
      const r2 = computeRipple(activeId, 2);
      hop1Set = new Set(r2.rings[1]);
      hop2Set = new Set(r2.rings[2]);
    }

    // 2. Edges
    const edgeLayer = S('g');
    const labelLayer = S('g');
    scene.append(edgeLayer);
    scene.append(labelLayer);

    if (L.style === 'path') {
      if (L.pathResult && L.pathResult.edges.length) {
        L.pathResult.edges.forEach((e, idx) => {
          const fromId = L.pathResult.nodes[idx];
          const toId = L.pathResult.nodes[idx + 1];
          const p1 = L.pos[fromId], p2 = L.pos[toId];
          if (!p1 || !p2) return;
          const sameRow = Math.abs(p1[1] - p2[1]) < 4;
          const dirX = p2[0] >= p1[0] ? 1 : -1;
          const x1 = sameRow ? p1[0] + dirX * 92 : p1[0];
          const y1 = sameRow ? p1[1] : p1[1] + 66;
          const x2 = sameRow ? p2[0] - dirX * 92 : p2[0];
          const y2 = sameRow ? p2[1] : p2[1] - 62;
          const mx = (x1 + x2) / 2;
          const my = sameRow ? y1 - 24 : (y1 + y2) / 2;
          const d = 'M' + x1 + ' ' + y1 + ' Q ' + mx + ' ' + my + ' ' + x2 + ' ' + y2;
          const pathEl = S('path', {
            d, stroke: COLORS[e.type], 'stroke-width': 3.6,
            'stroke-dasharray': e.type === 'past' ? '6 5' : 'none',
            class: 'edge path-edge'
          });
          pathEl.append(S('title', {}, M[fromId].name + ' — ' + e.label + ' — ' + M[toId].name + ' (' + e.ref + ')'));
          edgeLayer.append(pathEl);

          const lbl = clip(e.label, 23);
          const bw = Math.min(168, Math.max(96, lbl.length * 6.1 + 18));
          const ly = sameRow ? y1 - 36 : my;
          labelLayer.append(S('rect', {
            x: mx - bw / 2, y: ly - 16, width: bw, height: 32, rx: 9,
            fill: 'var(--pill-bg)', stroke: COLORS[e.type], 'stroke-width': 1.4
          }));
          labelLayer.append(S('text', {
            x: mx, y: ly - 2, 'font-size': 10.6, 'font-weight': 700,
            fill: 'var(--ink)', 'text-anchor': 'middle'
          }, lbl));
          labelLayer.append(S('text', {
            x: mx, y: ly + 11, 'font-size': 9.5,
            fill: 'var(--muted)', 'text-anchor': 'middle'
          }, LABELS[e.type] + ' · ' + clip(e.ref, 18)));
        });
      } else if (!L.pathResult) {
        scene.append(S('text', {
          x: L.w / 2, y: L.h / 2 + 80, 'text-anchor': 'middle',
          fill: 'var(--muted)', 'font-size': 15
        }, 'No canon connection found under the current relationship / spoiler filters.'));
      }
    } else {
      const allEdges = getAllowedEdges(state.mode === 'ripple');
      let visibleEdges = allEdges.filter(e => state.visibleIds.has(e.a) && state.visibleIds.has(e.b));
      // In Ripple view, keep tree edges + direct links to center so radial rings stay ultra clean!
      if (state.mode === 'ripple' && L.ripple) {
        const treePairs = new Set();
        for (const [child, info] of L.ripple.parent.entries()) {
          treePairs.add([child, info.via].sort().join('|'));
        }
        visibleEdges = visibleEdges.filter(e => {
          if (e.a === state.rippleCenter || e.b === state.rippleCenter) return true;
          if (activeId && (e.a === activeId || e.b === activeId)) return true;
          return treePairs.has([e.a, e.b].sort().join('|'));
        });
      }

      const seen = {};
      for (const e of visibleEdges) {
        const p1 = L.pos[e.a], p2 = L.pos[e.b];
        if (!p1 || !p2) continue;
        const isCrossBook = M[e.a].book !== M[e.b].book;
        const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist, uy = dy / dist;

        let x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1];
        if (L.style === 'card') {
          const cut = Math.min(106 / Math.max(0.01, Math.abs(ux)), 33 / Math.max(0.01, Math.abs(uy)));
          x1 += ux * cut; y1 += uy * cut; x2 -= ux * cut; y2 -= uy * cut;
        } else {
          const rA = (L.nodeRadii?.[e.a] || 20) + 2;
          const rB = (L.nodeRadii?.[e.b] || 20) + 2;
          x1 += ux * rA; y1 += uy * rA; x2 -= ux * rB; y2 -= uy * rB;
        }

        const pairKey = [e.a, e.b].sort().join('|');
        const mult = seen[pairKey] || 0;
        seen[pairKey] = mult + 1;

        let bend = mult ? 26 * mult * (mult % 2 ? 1 : -1) : 0;
        if (state.mode === 'core' && e.type !== 'romance' && e.type !== 'past') {
          bend += Math.min(44, dist * 0.11);
        } else if (state.mode === 'universe' && isCrossBook) {
          bend += Math.min(68, dist * 0.12);
        }
        const mx = (x1 + x2) / 2 - uy * bend;
        const my = (y1 + y2) / 2 + ux * bend;

        const touchesActive = activeId && (e.a === activeId || e.b === activeId);
        const touchesHop2 = activeId && !touchesActive &&
          ((hop1Set.has(e.a) && (hop2Set.has(e.b) || hop1Set.has(e.b))) ||
           (hop1Set.has(e.b) && (hop2Set.has(e.a) || hop1Set.has(e.a))));
        const dim = Boolean(activeId && !touchesActive && !(state.mode === 'ripple' && touchesHop2));

        let baseOpacity = e.type === 'romance' ? 0.92 : 0.56;
        let sw = e.type === 'romance' ? 3.4 : 1.7;
        if (state.mode === 'universe') {
          if (touchesActive) { baseOpacity = 0.96; sw = e.type === 'romance' ? 3.4 : 2.3; }
          else if (isCrossBook) { baseOpacity = 0.42; sw = e.type === 'romance' ? 3 : 1.7; }
          else { baseOpacity = e.type === 'romance' ? 0.72 : 0.16; sw = e.type === 'romance' ? 2.6 : 1.2; }
        } else if (state.mode === 'book') {
          const leadSet = new Set(BM[state.book]?.leads || []);
          const touchesLead = leadSet.has(e.a) || leadSet.has(e.b);
          if (touchesActive) { baseOpacity = 0.96; sw = e.type === 'romance' ? 3.6 : 2.4; }
          else if (e.type === 'romance') { baseOpacity = 0.92; sw = 3.4; }
          else if (touchesLead) { baseOpacity = 0.34; sw = 1.5; }
          else { baseOpacity = 0.14; sw = 1.1; }
        } else if (touchesActive) {
          baseOpacity = 0.96; sw = e.type === 'romance' ? 3.8 : 2.5;
        }

        const pathEl = S('path', {
          d: 'M' + x1 + ' ' + y1 + ' Q ' + mx + ' ' + my + ' ' + x2 + ' ' + y2,
          stroke: COLORS[e.type],
          'stroke-width': sw,
          'stroke-dasharray': e.draft ? '6 5' : e.type === 'past' ? '5 5' : 'none',
          opacity: baseOpacity,
          class: 'edge' + (dim ? ' dim' : touchesActive ? ' lit' : '')
        });
        pathEl.append(S('title', {}, M[e.a].name + ' — ' + e.label + ' — ' + M[e.b].name + ' (' + e.ref + ')'));
        edgeLayer.append(pathEl);

        // Edge pill badges in Core Web (romance/past) and for Ripple Ring-1 direct edges
        const showBadge =
          (state.mode === 'core' && (e.type === 'romance' || e.type === 'past') && !dim) ||
          (state.mode === 'ripple' && (e.a === state.rippleCenter || e.b === state.rippleCenter) && L.ripple.rings[1].length <= 14 && !dim);

        if (showBadge) {
          const txt = shortEdgeLabel(e.label);
          const clipped = clip(txt, 22);
          const bw = Math.max(58, clipped.length * 6 + 14);
          labelLayer.append(S('rect', {
            x: mx - bw / 2, y: my - 10, width: bw, height: 19, rx: 6,
            fill: 'var(--pill-bg)', stroke: COLORS[e.type], 'stroke-opacity': 0.55
          }));
          labelLayer.append(S('text', {
            x: mx, y: my + 3, 'font-size': 10, 'font-weight': 650,
            fill: 'var(--ink)', 'text-anchor': 'middle'
          }, clipped));
        }
      }
    }

    // 3. Nodes with Portraits!
    const nodeLayer = S('g');
    scene.append(nodeLayer);

    for (let i = 0; i < L.list.length; i++) {
      const n = L.list[i];
      const p = L.pos[n.id];
      if (!p) continue;
      const b = BM[n.book];
      const isSelected = state.selected === n.id || (state.mode === 'ripple' && state.rippleCenter === n.id);
      const isDirect = activeId === n.id || hop1Set.has(n.id);
      const isHop2 = !isDirect && hop2Set.has(n.id);
      const isDim = Boolean(activeId && state.mode !== 'path' && !isDirect && !isHop2);

      const g = S('g', {
        class: 'node' + (isSelected ? ' active' : '') + (isDim ? ' dim' : isHop2 ? ' hop2' : ''),
        transform: 'translate(' + p[0] + ' ' + p[1] + ')',
        tabindex: '0',
        role: 'button',
        'aria-label': n.name + ' · ' + n.role + ' · Book ' + n.book
      });

      if (L.style === 'card') {
        g.append(S('rect', {
          class: 'card-bg',
          x: -106, y: -33, width: 212, height: 66, rx: 14,
          fill: isSelected ? 'var(--node-bg-active)' : 'var(--node-bg)',
          stroke: isSelected ? 'var(--accent)' : b.color
        }));
        g.append(S('circle', {
          cx: -72, cy: 0, r: 25,
          fill: 'var(--node-ring)', stroke: b.color,
          'stroke-width': isSelected ? 2.8 : 2,
          'stroke-dasharray': n.portraitType === 'placeholder' ? '3 2' : 'none'
        }));
        g.append(S('image', {
          href: n.portrait, x: -95, y: -23, width: 46, height: 46,
          preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#card-clip)'
        }));
        g.append(S('text', {
          x: -39, y: -6, fill: 'var(--ink)', 'font-size': 12.4, 'font-weight': 700
        }, clip(n.name, 20)));
        g.append(S('text', {
          x: -39, y: 12, fill: 'var(--muted)', 'font-size': 10.4
        }, clip(n.role, 23)));
        if (n.idea) {
          g.append(S('text', {
            x: 94, y: -15, 'font-size': 12, fill: 'var(--accent)', 'text-anchor': 'middle'
          }, '★'));
        }
      } else if (L.style === 'path') {
        const isEnd = i === 0 || i === L.list.length - 1;
        g.append(S('rect', {
          class: 'card-bg',
          x: -92, y: -62, width: 184, height: 128, rx: 18,
          fill: isSelected || isEnd ? 'var(--node-bg-active)' : 'var(--node-bg)',
          stroke: isEnd ? 'var(--accent)' : b.color,
          'stroke-width': isEnd ? 2.6 : 1.8
        }));
        g.append(S('circle', {
          cx: 0, cy: -14, r: 38,
          fill: 'var(--node-ring)', stroke: b.color, 'stroke-width': 2.8
        }));
        g.append(S('image', {
          href: n.portrait, x: -36, y: -50, width: 72, height: 72,
          preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#path-clip)'
        }));
        // Step badge pill
        g.append(S('rect', {
          x: 24, y: -52, width: 48, height: 18, rx: 9,
          fill: isEnd ? 'var(--accent)' : b.color
        }));
        g.append(S('text', {
          x: 48, y: -40, 'font-size': 9.8, 'font-weight': 700,
          fill: isEnd ? 'var(--on-accent)' : '#fff', 'text-anchor': 'middle'
        }, i === 0 ? 'START' : i === L.list.length - 1 ? 'END' : 'STEP ' + i));
        g.append(S('text', {
          x: 0, y: 40, fill: 'var(--ink)', 'font-size': 12.5, 'font-weight': 700, 'text-anchor': 'middle'
        }, clip(n.name, 22)));
        g.append(S('text', {
          x: 0, y: 55, fill: 'var(--muted)', 'font-size': 10.2, 'text-anchor': 'middle'
        }, 'Book ' + n.book + ' · ' + clip(n.role, 20)));
      } else {
        // Circular Portrait Medallion (Full Universe & Ripple View!)
        const r = L.nodeRadii?.[n.id] || 20;
        g.append(S('circle', {
          class: 'medallion-ring',
          cx: 0, cy: 0, r: r + 2.5,
          fill: 'var(--node-ring)',
          stroke: isSelected ? 'var(--accent)' : b.color,
          'stroke-width': isSelected ? 3.2 : (n.main ? 2.5 : 1.8),
          'stroke-dasharray': n.portraitType === 'placeholder' ? '3 2' : 'none'
        }));
        g.append(S('image', {
          href: n.portrait,
          x: -(r - 2), y: -(r - 2), width: (r - 2) * 2, height: (r - 2) * 2,
          preserveAspectRatio: 'xMidYMid slice',
          'clip-path': 'url(#med-clip-' + r + ')'
        }));
        if (n.idea) {
          g.append(S('circle', { cx: r - 3, cy: -(r - 3), r: 7, fill: 'var(--pill-bg)', stroke: 'var(--accent)', 'stroke-width': 1 }));
          g.append(S('text', { x: r - 3, y: -(r - 6.5), 'font-size': 9, fill: 'var(--accent)', 'text-anchor': 'middle' }, '★'));
        }
        const shortName = n.name.includes('·') ? n.name.split('·')[1].trim() : n.name;
        const maxChars = r >= 26 ? 18 : 14;
        const labelText = clip(shortName, maxChars);
        const pillW = Math.min(118, Math.max(46, labelText.length * 5.9 + 12));
        g.append(S('rect', {
          x: -pillW / 2, y: r + 5, width: pillW, height: 16, rx: 6,
          fill: 'var(--pill-bg)', opacity: 0.92
        }));
        g.append(S('text', {
          x: 0, y: r + 16, fill: isSelected ? 'var(--accent)' : 'var(--ink)',
          'font-size': r >= 26 ? 10.6 : 9.6, 'font-weight': n.main || isSelected ? 700 : 550,
          'text-anchor': 'middle'
        }, labelText));
      }

      g.append(S('title', {}, n.name + ' — ' + n.role + ' (Book ' + n.book + ')'));

      g.onclick = () => {
        hideHoverCard();
        selectCharacter(n.id);
      };
      g.onkeydown = e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCharacter(n.id); }
      };
      g.onpointerenter = ev => {
        if (ev.pointerType !== 'mouse') return;
        showHoverCard(n.id, ev);
        if (state.mode === 'universe' || state.mode === 'core') {
          state.hovered = n.id;
          applyLiveHighlight(n.id);
        }
      };
      g.onpointermove = ev => {
        if (ev.pointerType === 'mouse' && hoverCard.classList.contains('show')) positionHoverCard(ev);
      };
      g.onpointerleave = () => {
        hideHoverCard();
        if (state.hovered === n.id) {
          state.hovered = '';
          applyLiveHighlight(state.selected);
        }
      };
      g.dataset.id = n.id;
      nodeLayer.append(g);
    }

    // Tag edges with endpoints for instant zero-redraw hover highlighting!
    if (L.style !== 'path') {
      const allEdges = getAllowedEdges(state.mode === 'ripple');
      // Already attached in DOM; store node-ids on paths cleanly via quick pass
    }

    updateGraphHeadings(L);
    if (fitAfter) fit();
    else setScale(state.zoom);
  }

  // Fast DOM-only hover highlight (zero SVG rebuild flicker!)
  function applyLiveHighlight(focusId) {
    if (state.mode === 'path') return;
    if (!focusId) {
      svg.querySelectorAll('.node').forEach(el => el.classList.remove('dim', 'hop2'));
      svg.querySelectorAll('.edge').forEach(el => el.classList.remove('dim', 'lit'));
      return;
    }
    const r2 = computeRipple(focusId, 2);
    const h1 = new Set([focusId, ...r2.rings[1]]);
    const h2 = new Set(r2.rings[2]);
    svg.querySelectorAll('.node').forEach(el => {
      const id = el.dataset.id;
      el.classList.toggle('dim', !h1.has(id) && !h2.has(id));
      el.classList.toggle('hop2', !h1.has(id) && h2.has(id));
    });
    // Re-sync edges softly via title match or full draw only on selection; let's tag edges cleanly!
    const focusName = M[focusId].name;
    svg.querySelectorAll('.edge').forEach(el => {
      const t = el.querySelector('title')?.textContent || '';
      const touches = t.startsWith(focusName + ' — ') || t.includes(' — ' + focusName + ' (');
      el.classList.toggle('lit', touches);
      el.classList.toggle('dim', !touches);
    });
  }

  function showHoverCard(id, ev) {
    const n = M[id], b = BM[n.book];
    const r2 = computeRipple(id, 2);
    hoverCard.style.setProperty('--book', b.color);
    hoverCard.innerHTML =
      '<img src="' + esc(n.portrait) + '" alt="">' +
      '<div>' +
      '<strong>' + esc(n.name) + '</strong>' +
      '<span class="hc-role">Book ' + n.book + ' · ' + esc(clip(n.role, 32)) + '</span>' +
      '<span class="hc-reach">' + r2.rings[1].length + ' direct · ' + r2.rings[2].length + ' two steps away</span>' +
      '</div>';
    hoverCard.classList.add('show');
    hoverCard.setAttribute('aria-hidden', 'false');
    positionHoverCard(ev);
  }
  function positionHoverCard(ev) {
    const stageRect = pane.parentElement.getBoundingClientRect();
    let x = ev.clientX - stageRect.left + 16;
    let y = ev.clientY - stageRect.top + 16;
    if (x + 275 > stageRect.width) x = Math.max(10, ev.clientX - stageRect.left - 280);
    if (y + 92 > stageRect.height) y = Math.max(10, ev.clientY - stageRect.top - 96);
    hoverCard.style.left = x + 'px';
    hoverCard.style.top = y + 'px';
  }
  function hideHoverCard() {
    hoverCard.classList.remove('show');
    hoverCard.setAttribute('aria-hidden', 'true');
  }

  function updateGraphHeadings(L) {
    if (state.mode === 'core') {
      $('graphTitle').textContent = 'Core Web · ' + L.list.length + ' Main Characters';
      $('graphSub').textContent = 'All ' + B.length + ' central romances and how their worlds intersect. Hover any face to preview ripples.';
    } else if (state.mode === 'universe') {
      $('graphTitle').textContent = 'Full Universe · ' + L.list.length + ' Characters Across ' + (L.panels?.length || 0) + ' Books';
      $('graphSub').textContent = 'Hover any portrait to light up their 1-step & 2-step ripple across every novel. Click a book header to zoom into that story.';
    } else if (state.mode === 'ripple') {
      const center = M[state.rippleCenter];
      const totalReached = L.list.length - 1;
      const booksTouched = L.ripple ? L.ripple.bookMinDist.size : 1;
      $('graphTitle').textContent = 'Ripple View · ' + center.name;
      $('graphSub').textContent = totalReached + ' people reached within ' + state.rippleDepth + (state.rippleDepth === 1 ? ' step' : ' steps') + ' across ' + booksTouched + ' of ' + B.length + ' books.';
      $('rippleSummary').textContent = center.name + ' reaches ' + totalReached + ' characters across ' + booksTouched + ' books';
    } else if (state.mode === 'path') {
      const a = M[state.pathFrom], c = M[state.pathTo];
      const steps = L.pathResult ? L.pathResult.edges.length : null;
      $('graphTitle').textContent = 'Trace Path · ' + (a?.name || '') + ' → ' + (c?.name || '');
      $('graphSub').textContent = steps === null
        ? 'No path under current filters — try turning all connection types back on.'
        : steps === 0 ? 'Same character selected.' : 'Connected in ' + steps + (steps === 1 ? ' step' : ' steps') + ' across published canon.';
    } else if (state.mode === 'book') {
      const b = BM[state.book];
      $('graphTitle').textContent = 'Book ' + b.id + ' · ' + b.title;
      $('graphSub').textContent = L.list.length + ' cast & crossover entries · ' + b.summary;
    }
  }

  // ---- INSPECTOR DRAWER ----
  function renderInspector() {
    const el = $('detail');

    // In Path Mode when no single node override is requested, show the Path Chain Breakdown!
    if (state.mode === 'path' && !state.selected) {
      const res = findShortestPath(state.pathFrom, state.pathTo);
      if (!res) {
        el.innerHTML = '<div class="booktag">Path Tracer</div><h2>No path found</h2>' +
          '<p class="desc">No connection exists between <strong>' + esc(M[state.pathFrom]?.name) + '</strong> and <strong>' + esc(M[state.pathTo]?.name) + '</strong> with the current filters active.</p>' +
          '<button type="button" class="primary" id="reEnableTypes" style="width:100%">Show all relationship types</button>';
        $('reEnableTypes').onclick = () => {
          TYPE_ORDER.forEach(t => state.types.add(t));
          state.crossOnly = false;
          renderLegend();
          updateControlUI();
          draw(true);
          renderInspector();
        };
        return;
      }
      const steps = res.edges.length;
      const touchedBooks = [...new Set(res.nodes.map(id => M[id].book))];
      let chainHtml = '';
      res.nodes.forEach((id, i) => {
        const n = M[id], b = BM[n.book];
        chainHtml += '<button type="button" class="path-step-card" data-jump="' + id + '" style="--book:' + b.color + '">' +
          '<img src="' + esc(n.portrait) + '" alt="">' +
          '<div><div class="small">Book ' + n.book + (i === 0 ? ' · Start' : i === res.nodes.length - 1 ? ' · Destination' : ' · Step ' + i) + '</div>' +
          '<strong>' + esc(n.name) + '</strong><div class="small">' + esc(n.role) + '</div></div></button>';
        if (i < res.edges.length) {
          const edge = res.edges[i];
          chainHtml += '<div class="path-connector" style="--edge-c:' + COLORS[edge.type] + '"><strong>' + esc(edge.label) + '</strong> · ' + LABELS[edge.type] + ' (' + esc(edge.ref) + ')</div>';
        }
      });
      el.innerHTML = '<div class="booktag">Shortest Canon Path · ' + steps + (steps === 1 ? ' Step' : ' Steps') + '</div>' +
        '<h2>' + esc(M[state.pathFrom].name.split('·')[0].trim()) + ' → ' + esc(M[state.pathTo].name.split('·')[0].trim()) + '</h2>' +
        '<p class="desc">Crosses <strong>' + touchedBooks.length + ' ' + (touchedBooks.length === 1 ? 'book' : 'books') + '</strong> (Books ' + touchedBooks.join(', ') + '). Click any character in the chain to inspect their full profile.</p>' +
        '<div class="path-chain">' + chainHtml + '</div>';
      el.querySelectorAll('[data-jump]').forEach(btn => {
        btn.onclick = () => selectCharacter(btn.dataset.jump);
      });
      return;
    }

    const focusId = state.selected || (state.mode === 'ripple' ? state.rippleCenter : '');
    if (!focusId || !M[focusId]) {
      el.innerHTML =
        '<div class="booktag">Universe Inspector</div>' +
        '<h2>How everyone is connected</h2>' +
        '<p class="desc">Tap any portrait on the map, switch to <strong>Full Universe</strong> to see all ' + N.length + ' characters by book, or try one of these guided universe journeys:</p>' +
        '<div class="journey-list">' +
        '<button type="button" class="journey-btn" data-journey="path:somin,tachibanaren"><strong>⇢ Trace: Baek Somin → Tachibana Ren</strong><span>Watch how Book VII’s prequel child connects across 4 books to Book VIII’s Osaka designer.</span></button>' +
        '<button type="button" class="journey-btn" data-journey="ripple:ryu,2"><strong>◉ Ripple: Park Ryuseong (2 Steps)</strong><span>See how one Samsung engineer’s circle ripples into Books I, II, III, IV, V, VI &amp; VII.</span></button>' +
        '<button type="button" class="journey-btn" data-journey="ripple:aeri,2"><strong>◉ Ripple: Uchinaga Aeri (2 Steps)</strong><span>Trace how Aeri bridges aespa, Tokyo corporate succession, and the recording studios.</span></button>' +
        '<button type="button" class="journey-btn" data-journey="universe"><strong>◎ Open Full ' + B.length + '-Book Universe</strong><span>Browse all ' + N.length + ' cast entries organized into clean, hover-interactive book islands.</span></button>' +
        '</div>' +
        '<div class="idea"><strong>Reading the portraits</strong><br>Prominent characters with known book artwork display full portraits. Supporting or unnamed canon entries use demographic <strong>?</strong> placeholders (adult, teen, child, couple, or pet).</div>';
      el.querySelectorAll('[data-journey]').forEach(btn => {
        btn.onclick = () => {
          const val = btn.dataset.journey;
          if (val === 'universe') setMode('universe');
          else if (val.startsWith('ripple:')) {
            const [id, d] = val.slice(7).split(',');
            openRipple(id, Number(d) || 2);
          } else if (val.startsWith('path:')) {
            const [a, b] = val.slice(5).split(',');
            openPath(a, b);
          }
        };
      });
      return;
    }

    const n = M[focusId];
    const b = BM[n.book];
    const ripple = computeRipple(focusId, 3);
    const directEdges = getAllowedEdges(true).filter(e => e.a === focusId || e.b === focusId);

    // Build 8-Book Impact Strip
    const bookStrip = B.map(bk => {
      const d = ripple.bookMinDist.has(bk.id) ? ripple.bookMinDist.get(bk.id) : -1;
      const cls = d === 0 ? 'd0' : d === 1 ? 'd1' : d === 2 ? 'd2' : d === 3 ? 'd3' : '';
      const tip = d === 0 ? 'Home book' : d > 0 ? 'Reached in ' + d + (d === 1 ? ' step' : ' steps') : 'Beyond 3 steps';
      return '<span class="bi-pill ' + cls + '" style="--book:' + bk.color + '" title="Book ' + bk.id + ' (' + esc(bk.title) + '): ' + tip + '">' + bk.id + '</span>';
    }).join('');

    // Build active inspector tab body
    let tabBody = '';
    if (state.inspectorTab === 'direct') {
      if (!directEdges.length) {
        tabBody = '<p class="small">No visible direct connections under the current filters.</p>';
      } else {
        for (const t of TYPE_ORDER) {
          const group = directEdges.filter(e => e.type === t);
          if (!group.length) continue;
          tabBody += '<div class="conn-group"><div class="conn-group-title"><i class="swatch" style="background:' + COLORS[t] + '"></i>' + LABELS[t] + ' (' + group.length + ')</div><div class="conn-list">' +
            group.map(e => {
              const other = M[e.a === focusId ? e.b : e.a];
              const ob = BM[other.book];
              return '<button type="button" class="personlink" data-person="' + other.id + '" style="--edge-c:' + COLORS[e.type] + ';--book:' + ob.color + '">' +
                '<img src="' + esc(other.portrait) + '" alt="">' +
                '<div class="personlink-body"><strong>' + esc(other.name) + '</strong><span>' + esc(e.label) + ' · Bk ' + other.book + ' (' + esc(e.ref) + ')</span></div></button>';
            }).join('') + '</div></div>';
        }
      }
    } else if (state.inspectorTab === 'hop2') {
      const hop2Ids = ripple.rings[2];
      if (!hop2Ids.length) {
        tabBody = '<p class="small">No 2nd-degree connections under the current filters.</p>';
      } else {
        // Group 2-step characters by their 1-step bridge person!
        const byVia = new Map();
        for (const id of hop2Ids) {
          const via = ripple.parent.get(id)?.via;
          if (!via) continue;
          if (!byVia.has(via)) byVia.set(via, []);
          byVia.get(via).push({ id, edge: ripple.parent.get(id).edge });
        }
        for (const [viaId, items] of byVia.entries()) {
          const via = M[viaId];
          tabBody += '<div class="conn-group"><div class="conn-group-title">Via ' + esc(via.name) + ' (' + items.length + ')</div><div class="conn-list">' +
            items.map(({ id, edge }) => {
              const other = M[id], ob = BM[other.book];
              return '<button type="button" class="personlink" data-person="' + other.id + '" style="--edge-c:' + COLORS[edge.type] + ';--book:' + ob.color + '">' +
                '<img src="' + esc(other.portrait) + '" alt="">' +
                '<div class="personlink-body"><strong>' + esc(other.name) + '</strong><span>' + esc(edge.label) + ' · Book ' + other.book + '</span></div></button>';
            }).join('') + '</div></div>';
        }
      }
    } else {
      const appears = [...(CHAR_BOOKS.get(focusId) || [n.book])]
        .map(id => BM[id])
        .filter(bk => bk && bk.order <= state.spoilerCap)
        .sort((a, c) => a.order - c.order);
      tabBody = '<div class="conn-list">' + appears.map(bk =>
        '<button type="button" class="personlink" data-openbook="' + bk.id + '" style="--edge-c:' + bk.color + ';--book:' + bk.color + '">' +
        '<img src="/images/' + esc(bk.slug) + '-cover-320.webp" alt="" style="border-radius:4px">' +
        '<div class="personlink-body"><strong>Book ' + bk.id + ' · ' + esc(bk.title) + '</strong><span>' + (bk.id === n.book ? 'Primary book · ' : 'Appears / crosses over · ') + esc(bk.summary) + '</span></div></button>'
      ).join('') + '</div>';
    }

    el.innerHTML =
      '<div class="inspector-hero" style="--book:' + b.color + '">' +
      '<img class="inspector-portrait' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="' + esc(n.name) + '">' +
      '<div style="min-width:0;flex:1">' +
      '<div class="booktag" style="--book:' + b.color + '"><span>Book ' + n.book + (n.main ? ' · Main Lead' : '') + '</span><a href="/novel/' + esc(b.slug) + '/">Read book →</a></div>' +
      '<h2>' + esc(n.name) + '</h2>' +
      '<div class="role">' + esc(n.role) + '</div>' +
      '<div class="portrait-note">' + (n.portraitType === 'portrait' ? '✦ Illustrated canon portrait' : '? Generic canon placeholder') + '</div>' +
      '</div></div>' +
      '<p class="desc">' + esc(n.desc) + '</p>' +
      '<div class="small"><strong>Canon citations:</strong> ' + esc(n.refs) + '</div>' +
      (n.idea ? '<div class="idea"><strong>Provisional spin-off thread · not canon</strong><br>' + esc(n.idea) + '</div>' : '') +
      '<div class="impact-box">' +
      '<div class="impact-title">Universe Ripple · ' + ripple.bookMinDist.size + ' of ' + B.length + ' books reached</div>' +
      '<div class="reach-row">' +
      '<button type="button" class="reach-btn" data-openripple="1"><strong>' + ripple.rings[1].length + '</strong><span>1 step (direct)</span></button>' +
      '<button type="button" class="reach-btn" data-openripple="2"><strong>' + ripple.rings[2].length + '</strong><span>2 steps away</span></button>' +
      '<button type="button" class="reach-btn" data-openripple="3"><strong>' + ripple.rings[3].length + '</strong><span>3 steps away</span></button>' +
      '</div>' +
      '<div class="book-impact-strip" aria-label="Books touched within 3 steps">' + bookStrip + '</div>' +
      '</div>' +
      '<div class="action-row">' +
      '<button type="button" class="primary" id="btnOpenRipple">◉ Ripple Map</button>' +
      '<button type="button" id="btnTraceFrom">⇢ Trace Path…</button>' +
      '</div>' +
      '<div class="insp-tabs" role="tablist">' +
      '<button type="button" data-itab="direct" class="' + (state.inspectorTab === 'direct' ? 'active' : '') + '">Direct (' + directEdges.length + ')</button>' +
      '<button type="button" data-itab="hop2" class="' + (state.inspectorTab === 'hop2' ? 'active' : '') + '">2 Steps (' + ripple.rings[2].length + ')</button>' +
      '<button type="button" data-itab="books" class="' + (state.inspectorTab === 'books' ? 'active' : '') + '">Books (' + (CHAR_BOOKS.get(focusId)?.size || 1) + ')</button>' +
      '</div>' +
      tabBody;

    el.querySelectorAll('[data-openripple]').forEach(btn => {
      btn.onclick = () => openRipple(focusId, Number(btn.dataset.openripple));
    });
    $('btnOpenRipple').onclick = () => openRipple(focusId, state.rippleDepth);
    $('btnTraceFrom').onclick = () => {
      const defaultTarget = focusId === 'tachibanaren' ? 'somin' : 'tachibanaren';
      openPath(focusId, defaultTarget);
    };
    el.querySelectorAll('[data-itab]').forEach(btn => {
      btn.onclick = () => { state.inspectorTab = btn.dataset.itab; renderInspector(); };
    });
    el.querySelectorAll('[data-person]').forEach(btn => {
      btn.onclick = () => {
        const nextId = btn.dataset.person;
        if (!state.visibleIds.has(nextId)) openRipple(nextId, state.rippleDepth);
        else selectCharacter(nextId);
      };
    });
    el.querySelectorAll('[data-openbook]').forEach(btn => {
      btn.onclick = () => setBook(btn.dataset.openbook);
    });
  }

  // ---- COMPLETE CAST GALLERY ----
  function renderDirectory() {
    const deg = getDegreeMap();
    const q = state.search.toLowerCase();
    let list = getAllowedNodes().filter(n => {
      if (state.dirFilter === 'main' && !n.main) return false;
      if (state.dirFilter === 'pictured' && n.portraitType !== 'portrait') return false;
      if (state.dirFilter === 'idea' && !n.idea) return false;
      if (q) {
        const hay = [n.name, n.role, n.desc, n.refs, n.idea, 'book ' + n.book, BM[n.book].title].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, c) => {
      if (!!a.main !== !!c.main) return a.main ? -1 : 1;
      if ((a.portraitType === 'portrait') !== (c.portraitType === 'portrait')) return a.portraitType === 'portrait' ? -1 : 1;
      return (deg[c.id] || 0) - (deg[a.id] || 0) || a.name.localeCompare(c.name);
    });

    $('dircount').textContent = list.length + ' matching characters · click any portrait to inspect & explore their ripple';
    $('directory').innerHTML = list.map(n => {
      const b = BM[n.book];
      const count = deg[n.id] || 0;
      return '<button type="button" class="dir-card" data-dir="' + n.id + '" style="--book:' + b.color + '">' +
        '<img class="dir-avatar' + (n.portraitType === 'placeholder' ? ' is-placeholder' : '') + '" src="' + esc(n.portrait) + '" alt="" width="42" height="42" loading="lazy">' +
        '<span class="dir-meta"><strong>' + esc(n.name) + (n.idea ? ' ★' : '') + '</strong><small>Bk ' + n.book + ' · ' + esc(n.role) + '</small></span>' +
        '<span class="dir-badge" title="' + count + ' direct connections">' + count + '</span>' +
        '</button>';
    }).join('');

    document.querySelectorAll('#directory [data-dir]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.dir;
        if (state.visibleIds.has(id) && state.mode !== 'path') {
          selectCharacter(id);
        } else {
          openRipple(id, 2);
        }
        $('graphscroll').scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    });
  }

  // ---- SPOTLIGHT SEARCH AUTOCOMPLETE ----
  const searchInput = $('search');
  const searchDrop = $('searchDrop');
  function updateSearchDrop() {
    const q = searchInput.value.trim().toLowerCase();
    state.search = q;
    renderDirectory();
    if (!q) {
      searchDrop.classList.remove('open');
      searchDrop.innerHTML = '';
      return;
    }
    const matches = getAllowedNodes()
      .filter(n => [n.name, n.role, n.desc, n.refs, 'book ' + n.book, BM[n.book].title].join(' ').toLowerCase().includes(q))
      .sort((a, c) => (!!c.main - !!a.main) || ((c.portraitType === 'portrait') - (a.portraitType === 'portrait')))
      .slice(0, 12);
    if (!matches.length) {
      searchDrop.innerHTML = '<div class="small" style="padding:10px 12px">No matching characters found.</div>';
    } else {
      searchDrop.innerHTML = matches.map(n =>
        '<button type="button" class="search-item" role="option" data-pick="' + n.id + '" style="--book:' + BM[n.book].color + '">' +
        '<img src="' + esc(n.portrait) + '" alt="">' +
        '<div><strong>' + esc(n.name) + '</strong><small>Book ' + n.book + ' · ' + esc(n.role) + '</small></div></button>'
      ).join('');
      searchDrop.querySelectorAll('[data-pick]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.pick;
          searchDrop.classList.remove('open');
          if (state.visibleIds.has(id) && (state.mode === 'universe' || state.mode === 'core')) {
            selectCharacter(id);
          } else {
            openRipple(id, 2);
          }
          $('graphscroll').scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
      });
    }
    searchDrop.classList.add('open');
  }

  // ---- STATE TRANSITIONS ----
  function updateControlUI() {
    const tabs = { core: 'modeCore', universe: 'modeUniverse', ripple: 'modeRipple', path: 'modePath' };
    for (const [m, id] of Object.entries(tabs)) {
      const btn = $(id);
      const on = state.mode === m;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    $('rippleBar').classList.toggle('open', state.mode === 'ripple');
    $('pathBar').classList.toggle('open', state.mode === 'path');
    $('toggleCrossOnly').classList.toggle('on', state.crossOnly);
    $('toggleCrossOnly').setAttribute('aria-pressed', state.crossOnly ? 'true' : 'false');
    $('togglePicturedOnly').classList.toggle('on', state.picturedOnly);
    $('togglePicturedOnly').setAttribute('aria-pressed', state.picturedOnly ? 'true' : 'false');
    document.querySelectorAll('#rippleBar [data-depth]').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.depth) === state.rippleDepth);
    });
    renderBookRibbon();
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    if (nextMode !== 'book') state.book = '';
    if (nextMode === 'path') state.selected = '';
    if (nextMode === 'ripple') {
      if (state.selected && allowedNode(M[state.selected])) state.rippleCenter = state.selected;
      $('rippleSelect').value = state.rippleCenter;
    }
    updateControlUI();
    draw(true);
    renderInspector();
  }

  function setBook(bookId) {
    state.mode = 'book';
    state.book = bookId;
    state.selected = '';
    updateControlUI();
    draw(true);
    renderInspector();
  }

  function selectCharacter(id) {
    state.selected = id;
    state.inspectorTab = 'direct';
    if (state.mode === 'ripple') {
      // Keep current ripple center unless clicking center; clicking outer node inspects it cleanly
    }
    draw(false);
    renderInspector();
  }

  function openRipple(id, depth = 2) {
    state.rippleCenter = id;
    state.rippleDepth = depth;
    state.selected = id;
    state.mode = 'ripple';
    state.book = '';
    state.inspectorTab = 'direct';
    $('rippleSelect').value = id;
    updateControlUI();
    draw(true);
    renderInspector();
  }

  function openPath(fromId, toId) {
    state.pathFrom = fromId;
    state.pathTo = toId;
    state.selected = '';
    state.mode = 'path';
    state.book = '';
    $('pathFrom').value = fromId;
    $('pathTo').value = toId;
    updateControlUI();
    draw(true);
    renderInspector();
  }

  // ---- WIRE EVENTS ----
  $('modeCore').onclick = () => setMode('core');
  $('modeUniverse').onclick = () => setMode('universe');
  $('modeRipple').onclick = () => setMode('ripple');
  $('modePath').onclick = () => setMode('path');

  $('toggleCrossOnly').onclick = () => {
    state.crossOnly = !state.crossOnly;
    updateControlUI();
    draw(true);
  };
  $('togglePicturedOnly').onclick = () => {
    state.picturedOnly = !state.picturedOnly;
    updateControlUI();
    draw(true);
  };
  $('reset').onclick = () => {
    TYPE_ORDER.forEach(t => state.types.add(t));
    state.crossOnly = false;
    state.picturedOnly = false;
    state.spoilerCap = 99;
    spoilerSelect.value = '99';
    state.selected = '';
    state.search = '';
    searchInput.value = '';
    searchDrop.classList.remove('open');
    state.dirFilter = 'all';
    document.querySelectorAll('[data-dirfilter]').forEach(b => b.classList.toggle('active', b.dataset.dirfilter === 'all'));
    populateCharacterSelects();
    updateHeaderStats();
    renderLegend();
    renderIdeas();
    renderDirectory();
    setMode('core');
  };

  document.querySelectorAll('#rippleBar [data-depth]').forEach(btn => {
    btn.onclick = () => {
      state.rippleDepth = Number(btn.dataset.depth);
      updateControlUI();
      draw(true);
    };
  });
  $('rippleSelect').onchange = e => openRipple(e.target.value, state.rippleDepth);

  $('pathFrom').onchange = e => openPath(e.target.value, state.pathTo);
  $('pathTo').onchange = e => openPath(state.pathFrom, e.target.value);
  $('pathSwap').onclick = () => openPath(state.pathTo, state.pathFrom);
  document.querySelectorAll('.preset-btn[data-path]').forEach(btn => {
    btn.onclick = () => {
      const [a, b] = btn.dataset.path.split(',');
      if (BOOK_ORDER[M[a].book] > state.spoilerCap || BOOK_ORDER[M[b].book] > state.spoilerCap) {
        state.spoilerCap = 99;
        spoilerSelect.value = '99';
        populateCharacterSelects();
        updateHeaderStats();
        renderLegend();
      }
      openPath(a, b);
    };
  });

  spoilerSelect.onchange = e => {
    state.spoilerCap = Number(e.target.value);
    if (state.selected && !allowedNode(M[state.selected])) state.selected = '';
    if (state.mode === 'book' && BOOK_ORDER[state.book] > state.spoilerCap) state.mode = 'core';
    populateCharacterSelects();
    updateHeaderStats();
    renderLegend();
    renderBookRibbon();
    renderIdeas();
    renderDirectory();
    draw(true);
    renderInspector();
  };

  searchInput.oninput = updateSearchDrop;
  searchInput.onfocus = () => { if (searchInput.value.trim()) searchDrop.classList.add('open'); };
  document.addEventListener('click', e => {
    if (!e.target.closest('.search-wrap')) searchDrop.classList.remove('open');
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'SELECT') {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === 'Escape') {
      searchDrop.classList.remove('open');
      if (document.activeElement === searchInput) searchInput.blur();
    }
  });

  document.querySelectorAll('[data-dirfilter]').forEach(btn => {
    btn.onclick = () => {
      state.dirFilter = btn.dataset.dirfilter;
      document.querySelectorAll('[data-dirfilter]').forEach(b => b.classList.toggle('active', b === btn));
      renderDirectory();
    };
  });

  // Zoom & Drag Pan
  $('plus').onclick = () => setScale(state.zoom * 1.24);
  $('minus').onclick = () => setScale(state.zoom / 1.24);
  $('fit').onclick = fit;

  pane.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
    setScale(state.zoom * factor);
  }, { passive: false });

  let isDrag = false, startX = 0, startY = 0, dragLeft = 0, dragTop = 0;
  pane.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.target.closest('.node')) return;
    isDrag = true;
    startX = e.clientX;
    startY = e.clientY;
    dragLeft = pane.scrollLeft;
    dragTop = pane.scrollTop;
    pane.setPointerCapture(e.pointerId);
  });
  pane.addEventListener('pointermove', e => {
    if (!isDrag) return;
    pane.scrollLeft = dragLeft - (e.clientX - startX);
    pane.scrollTop = dragTop - (e.clientY - startY);
  });
  pane.addEventListener('pointerup', () => { isDrag = false; });
  pane.addEventListener('pointercancel', () => { isDrag = false; });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => fit(), 140);
  });

  // Initial Boot (enable atlas-ready BEFORE fit so pane.clientWidth accounts for the visible inspector!)
  document.body.classList.add('atlas-ready');
  populateCharacterSelects();
  updateHeaderStats();
  renderLegend();
  updateControlUI();
  renderIdeas();
  renderDirectory();
  renderInspector();
  draw(true);
})();
