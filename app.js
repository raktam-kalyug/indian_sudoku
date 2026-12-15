'use strict';

(function () {
  const {
    D,
    UN,
    used,
    rowP,
    units,
    mb,
    genTrial,
    gen,
    formatDigit,
    findMove,
    encodeCode,
    parseCode,
  } = window.SudokuEngine;

  const $ = id => document.getElementById(id);

  const O = {
    mu: 1,
    vol: 45,
    fx: 1,
    th: 0,
    tm: 1,
    ms: 1,
    bad: 1,
    hint: 1,
    cb: 0,
    an: 0,
    dv: 0,
  };
  try {
    Object.assign(O, JSON.parse(localStorage.getItem('sdk') || '{}'));
  } catch (_) {}

  const au = new Audio('assets/theme.mp3');
  au.preload = 'none';
  au.loop = true;

  let AC;
  const saveO = () => {
    try {
      localStorage.setItem('sdk', JSON.stringify(O));
    } catch (_) {}
  };

  function tone(f, t, d, v, ty) {
    if (!O.fx) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const o = AC.createOscillator();
      const g = AC.createGain();
      const n = AC.currentTime + t;
      o.type = ty || 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, n);
      g.gain.linearRampToValueAtTime(v, n + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, n + d);
      o.connect(g).connect(AC.destination);
      o.start(n);
      o.stop(n + d + 0.05);
    } catch (_) {}
  }

  const sfx = {
    sel: () => tone(520, 0, 0.08, 0.04),
    put: () => tone(440, 0, 0.3, 0.1),
    ok: () => {
      tone(660, 0, 0.5, 0.12);
      tone(990, 0.05, 0.6, 0.05);
    },
    bad: () => tone(130, 0, 0.35, 0.18, 'triangle'),
    unit: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.9, 0.1)),
    win: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.16, 1.8, 0.1)),
  };

  const IM = {
    vana: 'assets/vana.jpg',
    udyan: 'assets/udyan.jpg',
    ratri: 'assets/ratri.jpg',
    shakti: 'assets/shakti.jpg',
    tandava: 'assets/tandava.jpg',
    surya: 'assets/surya.jpg',
    dham: 'assets/dham.jpg',
  };

  const R = [
    {
      k: 'vana',
      d: 'वन',
      s: 'Vana, the forest hermitage',
      lore: 'A quiet grove beneath banyan boughs where twilight fireflies drift through ancient foliage.',
      a: '#f0794a',
      al: '#b84319',
      g: '16,26,18',
      p: '50% 35%',
    },
    {
      k: 'udyan',
      d: 'उद्यान',
      s: 'Udyan, the peacock garden',
      lore: 'Terraced palace gardens alive with monsoon blooms, indigo pavilions, and golden petals.',
      a: '#f3b24a',
      al: '#9c5c00',
      g: '8,20,50',
      p: '50% 60%',
    },
    {
      k: 'ratri',
      d: 'रात्रि',
      s: 'Ratri, the moonlit ground',
      lore: 'Silver starlight resting over quiet courtyards and still midnight waters.',
      a: '#b9b4ff',
      al: '#4c4399',
      g: '8,12,34',
      p: '50% 30%',
    },
    {
      k: 'shakti',
      d: 'शक्ति',
      s: 'Shakti, the lion and the light',
      lore: 'Fierce vermilion radiance and rising embers framing sacred strength and stillness.',
      a: '#ff6a45',
      al: '#b52f11',
      g: '30,8,40',
      p: '70% 25%',
    },
    {
      k: 'tandava',
      d: 'ताण्डव',
      s: 'Tandava, the storm of serpents',
      lore: 'Sweeping bronze winds and rhythmic motion carved in cosmic drama.',
      a: '#e3a25c',
      al: '#8e5114',
      g: '38,28,22',
      p: '50% 20%',
    },
    {
      k: 'surya',
      d: 'सूर्य',
      s: 'Surya, the burning cosmos',
      lore: 'Amber solar rays and orbiting golden dust across a crimson celestial mandala.',
      a: '#ffb04a',
      al: '#a85200',
      g: '42,10,6',
      p: '50% 40%',
    },
  ];

  const BOX_UNITS = Array.from({ length: 9 }, (_, b) => UN[b * 3 + 2]);

  const DIFF_DESC = {
    easy: 'Naked singles',
    medium: 'Hidden singles',
    hard: 'Pairs & pointing',
    expert: 'Deep logic',
  };

  let S = {};
  let T = null;
  let winTimer = null;
  let chkTimer = null;
  let genJobId = 0;
  let pendingDifficulty = null;
  let returnFocusEl = null;
  let currentRealm = 5;
  let lastPutIdx = -1;
  let lastBadIdx = -1;
  const cells = [];
  const veilCells = [];
  let curK = 'medium';
  let EC = '#f0794a';
  let BURST = 0;
  const burstQueue = [];

  const f = d => formatDigit(d, !!O.dv);
  const fmt = t => ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0');
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getSavedGame() {
    try {
      const g = JSON.parse(localStorage.getItem('sdk_g'));
      if (
        g &&
        D[g.k] &&
        Array.isArray(g.p) &&
        g.p.length === 81 &&
        Array.isArray(g.s) &&
        g.s.length === 81 &&
        Array.isArray(g.v) &&
        g.v.length === 81 &&
        Array.isArray(g.nt) &&
        g.nt.length === 81
      ) {
        return g;
      }
    } catch (_) {}
    return null;
  }

  function syncContinueButton() {
    $('cont').hidden = !getSavedGame();
  }

  const MODAL_IDS = ['intro', 'win', 'set', 'gal', 'confirm'];

  function anyModalOpen() {
    return MODAL_IDS.some(id => !$(id).hidden);
  }

  function syncModalState() {
    const open = anyModalOpen();
    $('hdr').inert = open;
    $('main').inert = open;
  }

  function hasProgress() {
    if (!S.k || S.done) return false;
    return S.v.some((v, i) => !S.p[i] && v !== 0) || S.nt.some(Boolean);
  }

  function applyRealmAccent() {
    const r = R[currentRealm];
    const rt = document.documentElement.style;
    rt.setProperty('--accent', r.a);
    rt.setProperty('--accent-ui', O.th ? r.al : r.a);
    rt.setProperty('--glass', `rgba(${r.g},.6)`);
    rt.setProperty('--solid', `rgb(${r.g})`);
    EC = O.th ? r.al : r.a;
  }

  function setRealm(n, useTransition = false) {
    currentRealm = n;
    const r = R[n];
    const commit = () => {
      applyRealmAccent();
      $('bg').style.backgroundImage = `url(${IM[r.k]})`;
      $('art').src = IM[r.k];
      $('art').style.objectPosition = r.p;
      $('board').style.backgroundImage = `url(${IM[r.k]})`;
      $('wart').src = IM[r.k];
      $('wbg').style.backgroundImage = `url(${IM[r.k]})`;
      $('cd').textContent = r.d;
      $('cs').textContent = r.s;
      $('gd').textContent = r.d;
      $('gs').textContent = r.s;
      $('glore').textContent = r.lore;
      [...$('realms').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    };

    if (useTransition && document.startViewTransition && !reducedMotion()) {
      document.startViewTransition(commit);
    } else {
      commit();
    }
  }

  function cellAriaLabel(i, v) {
    const r = ((i / 9) | 0) + 1;
    const c = (i % 9) + 1;
    const base = `Row ${r}, column ${c}`;
    if (v) {
      if (S.p && S.p[i]) return `${base}, given ${f(v)}`;
      if (S.s && v !== S.s[i] && (O.bad || S.chk)) return `${base}, ${f(v)}, wrong`;
      return `${base}, ${f(v)}`;
    }
    if (S.nt && S.nt[i]) {
      const notes = [];
      for (let d = 1; d < 10; d++) {
        if ((S.nt[i] >> d) & 1) notes.push(f(d));
      }
      if (notes.length) return `${base}, notes ${notes.join(', ')}`;
    }
    return `${base}, empty`;
  }

  function updateVeil() {
    const hasBoard = S.p && S.s && S.v;
    const activeBox = S.sel >= 0 ? ((S.sel / 27 | 0) * 3 + ((S.sel % 9) / 3 | 0)) : -1;
    veilCells.forEach((el, b) => {
      el.classList.toggle('active', hasBoard && S.k && b === activeBox);
      if (!hasBoard || !S.k) {
        el.classList.remove('done');
        el.style.opacity = '0.65';
        return;
      }
      const box = BOX_UNITS[b];
      let toSolve = 0;
      let solved = 0;
      let allCorrect = true;
      for (const j of box) {
        if (!S.p[j]) {
          toSolve++;
          if (S.v[j] === S.s[j]) solved++;
        }
        if (S.v[j] !== S.s[j]) allCorrect = false;
      }
      if (allCorrect) {
        el.classList.add('done');
        el.style.opacity = '0';
      } else {
        el.classList.remove('done');
        const boxProg = toSolve ? solved / toSolve : 1;
        el.style.opacity = String((0.68 - boxProg * 0.45).toFixed(2));
      }
    });
  }

  function render() {
    const sv = S.sel >= 0 ? S.v[S.sel] : 0;
    const bloomTarget = lastPutIdx;
    const shakeTarget = lastBadIdx;
    lastPutIdx = -1;
    lastBadIdx = -1;

    cells.forEach((el, i) => {
      const v = S.v[i];
      let c = 'cell ' + el.dataset.b;
      if (S.p[i]) {
        c += ' g';
      } else if (v) {
        c += v !== S.s[i] && (O.bad || S.chk) ? ' bad' : ' u';
      }
      if (i === bloomTarget && v) c += ' bloom';
      if (i === shakeTarget && v) c += ' shake';
      if (S.sel >= 0) {
        if (i === S.sel) {
          c += ' sel';
        } else {
          if (rowP(S.sel, i)) c += ' pr';
          if (sv && v === sv) c += ' same';
        }
      }
      el.className = c;
      el.setAttribute('aria-label', cellAriaLabel(i, v));
      if (v) {
        el.textContent = f(v);
      } else if (S.nt[i]) {
        el.innerHTML =
          '<div class="nt">' +
          [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<i>${(S.nt[i] >> d) & 1 ? f(d) : ''}</i>`).join('') +
          '</div>';
      } else {
        el.textContent = '';
      }
    });

    [...$('pad').children].forEach((b, k) => {
      const d = k + 1;
      const left = 9 - S.v.filter((x, i) => x === d && x === S.s[i]).length;
      const isDone = S.k && left <= 0;
      b.disabled = left <= 0;
      b.classList.toggle('done', !!isDone);
      b.innerHTML = f(d) + (left > 0 ? `<em>${f(left)}</em>` : isDone ? '<em>✦</em>' : '');
    });

    $('pad').classList.toggle('notes-on', !!S.nm);
    $('ms').textContent = 'Mistakes ' + S.mis;
    const tot = S.p.filter(x => !x).length || 1;
    const ok = S.v.filter((x, i) => !S.p[i] && x === S.s[i]).length;
    document.documentElement.style.setProperty('--prog', ok / tot);
    updateVeil();
    save();
    $('notes').setAttribute('aria-pressed', String(!!S.nm));
  }

  const snap = () => S.h.push({ v: S.v.slice(), nt: S.nt.slice(), mis: S.mis });

  function buildWinCard(nb) {
    const r = R[currentRealm];
    const code = encodeCode(S.k, S.seed);
    $('wr').textContent = `${r.d} · ${r.s}`;
    $('wt').textContent = nb ? 'A new personal best time!' : 'The realm is fully awakened.';
    const meta = $('wstats');
    meta.textContent = '';
    const items = [
      ['Difficulty', D[S.k].n],
      ['Time', fmt(S.t)],
      ['Mistakes', String(S.mis)],
      ['Code', code],
    ];
    items.forEach(([lbl, val]) => {
      const box = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = val;
      box.append(document.createTextNode(lbl), b);
      meta.appendChild(box);
    });
    $('wcopy').textContent = 'Copy code';
  }

  function win() {
    BURST = 220;
    setTimeout(() => sfx.win(), 300);
    S.done = true;
    clearInterval(T);
    try {
      localStorage.removeItem('sdk_g');
    } catch (_) {}
    syncContinueButton();
    const nb = recStat();
    renderSeals();
    buildWinCard(nb);
    clearTimeout(winTimer);
    winTimer = setTimeout(() => {
      $('win').hidden = false;
      syncModalState();
      $('again').focus();
    }, 2400);
  }

  function chk() {
    if (S.v.every((x, i) => x === S.s[i])) win();
  }

  function spawnBurstAt(x, y, count) {
    for (let k = 0; k < count; k++) {
      burstQueue.push({ x, y });
    }
  }

  function done(i) {
    units(i).forEach(u => {
      if (u.every(j => S.v[j] === S.s[j])) {
        u.forEach((j, n) => {
          cells[j].animate(
            [
              { boxShadow: 'inset 0 0 0 30px color-mix(in srgb,var(--accent-ui) 70%,transparent)' },
              { boxShadow: 'inset 0 0 0 0 transparent' },
            ],
            { duration: 800, delay: n * 55 }
          );
          const rect = cells[j].getBoundingClientRect();
          if (rect.width > 0) {
            spawnBurstAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 4);
          }
        });
      }
    });
  }

  function put(d) {
    if (S.done || S.paused || S.sel < 0 || S.p[S.sel]) return;
    const i = S.sel;
    if (S.nm) {
      if (S.v[i]) return;
      snap();
      S.nt[i] ^= 1 << d;
      render();
      return;
    }
    if (S.v[i] === d) return;
    snap();
    S.v[i] = d;
    S.nt[i] = 0;
    lastPutIdx = i;
    sfx.put();
    if (d !== S.s[i]) {
      S.mis++;
      lastBadIdx = i;
    } else {
      cells.forEach((_, j) => {
        if (rowP(i, j)) S.nt[j] &= ~(1 << d);
      });
      setTimeout(() => done(i), 0);
    }
    render();
    chk();
  }

  function erase() {
    if (S.done || S.paused || S.sel < 0 || S.p[S.sel]) return;
    if (S.v[S.sel] === 0 && S.nt[S.sel] === 0) return;
    snap();
    S.v[S.sel] = 0;
    S.nt[S.sel] = 0;
    render();
  }

  function fillCell(i) {
    snap();
    S.v[i] = S.s[i];
    S.nt[i] = 0;
    S.sel = i;
    S.hc = -1;
    lastPutIdx = i;
    render();
    chk();
  }

  function hint() {
    if (S.done || !O.hint || S.paused || !S.k) return;
    if (S.hc >= 0 && S.hc === S.sel && S.v[S.sel] !== S.s[S.sel]) {
      fillCell(S.hc);
      msg('Filled in for you.');
      return;
    }
    const w = S.v.findIndex((x, i) => x && x !== S.s[i]);
    if (w >= 0) {
      S.sel = w;
      S.hc = -1;
      render();
      msg('This number is wrong. Try erasing it.');
      return;
    }
    const m = findMove(S.v, !!O.dv);
    if (m) {
      S.sel = m.i;
      S.hc = m.i;
      render();
      msg(m.t + ' Press Hint again to fill it in.');
      return;
    }
    const empty = S.v.map((x, j) => (x ? -1 : j)).filter(j => j >= 0);
    if (empty.length) {
      fillCell(empty[(Math.random() * empty.length) | 0]);
      msg('No simple move was available, so one cell was filled in.');
    }
  }

  function undo() {
    if (S.done || S.paused) return;
    const h = S.h.pop();
    if (!h) return;
    S.v = h.v;
    S.nt = h.nt;
    S.mis = h.mis;
    render();
  }

  function save() {
    if (!S.k || S.done) return;
    try {
      localStorage.setItem('sdk_g', JSON.stringify({ ...S, h: [], sel: -1, chk: false }));
    } catch (_) {}
  }

  function runT() {
    clearInterval(T);
    T = setInterval(() => {
      if (!S.done && !S.paused && !document.hidden && !anyModalOpen()) {
        S.t++;
        $('tm').textContent = fmt(S.t);
        save();
      }
    }, 1000);
  }

  let worker = null;
  let workerBroken = false;

  function generateAsyncFallback(k, seed, jobId) {
    return new Promise((resolve, reject) => {
      const rnd = mb(seed);
      const T = D[k].l;
      let best = null;
      let bg = -9;
      let t = 0;

      function step() {
        if (jobId !== genJobId) {
          reject(new Error('cancelled'));
          return;
        }
        const trial = genTrial(k, rnd);
        if (trial.grade === T) {
          resolve([trial.p, trial.s]);
          return;
        }
        const sc = -Math.abs(trial.grade - T);
        if (sc > bg) {
          bg = sc;
          best = [trial.p, trial.s];
        }
        t++;
        if (t < 14) {
          setTimeout(step, 0);
        } else {
          resolve(best);
        }
      }

      setTimeout(step, 0);
    });
  }

  function generatePuzzle(k, seed, jobId) {
    if (workerBroken || typeof Worker === 'undefined') {
      return generateAsyncFallback(k, seed, jobId);
    }
    return new Promise((resolve, reject) => {
      try {
        if (!worker) worker = new Worker('worker.js');
      } catch (_) {
        workerBroken = true;
        generateAsyncFallback(k, seed, jobId).then(resolve, reject);
        return;
      }

      const onMsg = e => {
        if (e.data && e.data.id === jobId) {
          cleanup();
          if (e.data.ok) {
            resolve([e.data.p, e.data.s]);
          } else {
            resolve(gen(k, seed));
          }
        }
      };

      const onErr = () => {
        cleanup();
        workerBroken = true;
        try {
          worker.terminate();
        } catch (_) {}
        worker = null;
        generateAsyncFallback(k, seed, jobId).then(resolve, reject);
      };

      const cleanup = () => {
        worker.removeEventListener('message', onMsg);
        worker.removeEventListener('error', onErr);
      };

      worker.addEventListener('message', onMsg);
      worker.addEventListener('error', onErr);
      worker.postMessage({ id: jobId, k, seed });
    });
  }

  function start(k, seed, sv) {
    if (!D[k]) return;
    const jobId = ++genJobId;
    clearTimeout(winTimer);
    clearTimeout(chkTimer);
    clearInterval(T);
    curK = k;

    $('intro').hidden = true;
    $('win').hidden = true;
    $('confirm').hidden = true;
    $('cmsg').hidden = true;
    syncModalState();

    const board = $('board');
    board.style.opacity = '0.3';
    board.setAttribute('aria-busy', 'true');
    [...$('lv').children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));

    const finishStart = (p, s, resolvedSeed, restored) => {
      if (jobId !== genJobId) return;
      if (restored) {
        S = { ...restored, h: [], sel: -1, chk: false, paused: false, hc: -1 };
      } else {
        S = {
          k,
          seed: resolvedSeed,
          p,
          s,
          v: p.slice(),
          nt: Array(81).fill(0),
          sel: -1,
          h: [],
          nm: false,
          mis: 0,
          t: 0,
          done: false,
          paused: false,
          hc: -1,
        };
      }
      if (O.mu && au.paused) au.play().catch(() => {});
      $('pause').querySelector('span').textContent = 'Pause';
      $('pause').setAttribute('aria-pressed', 'false');
      board.classList.remove('paused');
      board.removeAttribute('aria-busy');
      setRealm(D[k].r);
      render();
      $('tm').textContent = fmt(S.t);
      board.style.opacity = '1';
      runT();
    };

    if (sv) {
      setTimeout(() => finishStart(sv.p, sv.s, sv.seed, sv), 20);
      return;
    }

    const resolvedSeed = seed == null ? ((Math.random() * 4294967296) >>> 0) : (seed >>> 0);
    generatePuzzle(k, resolvedSeed, jobId)
      .then(([p, s]) => finishStart(p, s, resolvedSeed, null))
      .catch(() => {});
  }

  function msg(t) {
    const e = $('toast');
    e.textContent = t;
    e.hidden = false;
    clearTimeout(msg.t);
    msg.t = setTimeout(() => {
      e.hidden = true;
    }, 8000);
  }

  function showCodeError(t) {
    const e = $('cmsg');
    e.textContent = t;
    e.hidden = false;
  }

  function stats() {
    try {
      return JSON.parse(localStorage.getItem('sdk_s')) || {};
    } catch (_) {
      return {};
    }
  }

  function recStat() {
    const a = stats();
    const r = a[S.k] || { w: 0, b: 0 };
    r.w++;
    const nb = !r.b || S.t < r.b;
    if (nb) r.b = S.t;
    a[S.k] = r;
    a.realms = a.realms || {};
    const rk = R[currentRealm].k;
    a.realms[rk] = (a.realms[rk] || 0) + 1;
    try {
      localStorage.setItem('sdk_s', JSON.stringify(a));
    } catch (_) {}
    return nb && r.w > 1;
  }

  function showStats() {
    const a = stats();
    const stl = $('stl');
    stl.textContent = '';
    Object.keys(D).forEach((k, idx) => {
      if (idx > 0) stl.appendChild(document.createElement('br'));
      const r = a[k];
      const line = D[k].n + ': ' + (r ? `${r.w} won, best ${fmt(r.b)}` : 'not played yet');
      stl.appendChild(document.createTextNode(line));
    });
    renderSeals();
  }

  function renderSeals() {
    const a = stats();
    const wonRealms = a.realms || {};
    [$('intro_seals'), $('set_seals')].forEach(container => {
      if (!container) return;
      const isIntro = container.id === 'intro_seals';
      container.textContent = '';
      R.forEach(r => {
        const count = wonRealms[r.k] || 0;
        const seal = document.createElement(isIntro ? 'button' : 'span');
        if (isIntro) seal.type = 'button';
        seal.className = 'seal' + (count > 0 ? ' won' : '');
        seal.style.backgroundImage = `url(${IM[r.k]})`;
        seal.style.backgroundPosition = r.p;
        const label = count > 0 ? `${r.s} — awakened (${count} solved)` : `${r.s} — not yet awakened`;
        seal.title = label;
        seal.setAttribute('aria-label', label);
        if (isIntro) {
          seal.onclick = () => {
            [...container.children].forEach(c => c.classList.remove('previewing'));
            seal.classList.add('previewing');
            $('ibg').style.backgroundImage = `url(${IM[r.k]})`;
            $('iart').src = IM[r.k];
            $('iart').style.objectPosition = r.p;
            $('intro_seals_lbl').textContent = `${r.d} · ${r.s}`;
          };
        }
        container.appendChild(seal);
      });
    });
  }

  function openIntro() {
    clearTimeout(winTimer);
    clearInterval(T);
    syncContinueButton();
    $('intro_seals_lbl').textContent = 'Awakened realms · tap to preview';
    renderSeals();
    $('cmsg').hidden = true;
    $('intro').hidden = false;
    syncModalState();
  }

  function openConfirm(k) {
    pendingDifficulty = k;
    returnFocusEl = document.activeElement;
    $('cfm_t').textContent = `Start a new ${D[k].n} puzzle? Your current progress will be lost.`;
    $('confirm').hidden = false;
    syncModalState();
    $('cfm_no').focus();
  }

  function closeConfirm() {
    pendingDifficulty = null;
    $('confirm').hidden = true;
    syncModalState();
    if (returnFocusEl && returnFocusEl.focus) returnFocusEl.focus();
  }

  function closeSettings() {
    $('set').hidden = true;
    syncModalState();
    if (returnFocusEl && returnFocusEl.focus) returnFocusEl.focus();
  }

  function closeGallery() {
    $('gal').hidden = true;
    syncModalState();
    if (returnFocusEl && returnFocusEl.focus) returnFocusEl.focus();
  }

  // Build 9 progressive veil tiles over the painting arch
  for (let b = 0; b < 9; b++) {
    const v = document.createElement('span');
    v.className = 'veil-cell';
    $('veil').appendChild(v);
    veilCells.push(v);
  }

  // Build board with valid ARIA grid > row > gridcell structure
  for (let r = 0; r < 9; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'row-wrap';
    rowEl.setAttribute('role', 'row');
    for (let c = 0; c < 9; c++) {
      const i = r * 9 + c;
      const e = document.createElement('button');
      e.type = 'button';
      e.className = 'cell';
      e.setAttribute('role', 'gridcell');
      e.dataset.b = (c % 3 === 2 && c < 8 ? 'cr ' : '') + (r % 3 === 2 && r < 8 ? 'cb' : '');
      e.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}, empty`);
      e.onclick = () => {
        if (S.done || S.paused) return;
        S.sel = i;
        sfx.sel();
        render();
      };
      rowEl.appendChild(e);
      cells.push(e);
    }
    $('board').appendChild(rowEl);
  }

  for (let d = 1; d < 10; d++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'num';
    b.onclick = () => put(d);
    $('pad').append(b);
  }

  R.forEach((r, n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.backgroundImage = `url(${IM[r.k]})`;
    b.style.backgroundPosition = r.p;
    b.title = r.s;
    b.setAttribute('aria-label', r.s);
    b.onclick = () => setRealm(n, true);
    $('realms').append(b);
  });

  Object.keys(D).forEach(k => {
    const lvBtn = document.createElement('button');
    lvBtn.type = 'button';
    lvBtn.textContent = D[k].n;
    lvBtn.dataset.k = k;
    lvBtn.onclick = () => {
      if (hasProgress()) {
        openConfirm(k);
      } else {
        start(k);
      }
    };
    $('lv').append(lvBtn);

    const pickBtn = document.createElement('button');
    pickBtn.type = 'button';
    const pickTitle = document.createElement('span');
    pickTitle.textContent = D[k].n;
    const pickSub = document.createElement('small');
    pickSub.textContent = DIFF_DESC[k] || '';
    pickBtn.append(pickTitle, pickSub);
    pickBtn.dataset.k = k;
    pickBtn.onclick = () => start(k);
    $('pick').append(pickBtn);
  });

  $('undo').onclick = undo;
  $('erase').onclick = erase;
  $('hint').onclick = hint;
  $('notes').onclick = () => {
    if (S.done || S.paused) return;
    S.nm = !S.nm;
    render();
  };

  $('new').onclick = openIntro;
  $('cont').onclick = () => {
    const g = getSavedGame();
    if (g) start(g.k, 0, g);
    else syncContinueButton();
  };
  $('chg').onclick = () => {
    $('win').hidden = true;
    openIntro();
  };
  $('again').onclick = () => start(curK);
  $('wcopy').onclick = () => {
    if (!S.k) return;
    const c = encodeCode(S.k, S.seed);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(c)
        .then(() => {
          $('wcopy').textContent = 'Copied!';
          setTimeout(() => {
            $('wcopy').textContent = 'Copy code';
          }, 2000);
        })
        .catch(() => {
          $('wcopy').textContent = c;
        });
    } else {
      $('wcopy').textContent = c;
    }
  };

  $('cfm_no').onclick = closeConfirm;
  $('cfm_yes').onclick = () => {
    const k = pendingDifficulty;
    pendingDifficulty = null;
    $('confirm').hidden = true;
    syncModalState();
    if (k) start(k);
  };
  $('confirm').onclick = e => {
    if (e.target === $('confirm')) closeConfirm();
  };

  $('ibg').style.backgroundImage = `url(${IM.dham})`;
  $('iart').src = IM.dham;
  $('wbg').style.backgroundImage = `url(${IM.surya})`;

  function togglePause() {
    if (S.done || !S.k) return;
    S.paused = !S.paused;
    $('board').classList.toggle('paused', S.paused);
    $('pause').querySelector('span').textContent = S.paused ? 'Resume' : 'Pause';
    $('pause').setAttribute('aria-pressed', String(S.paused));
  }

  addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('confirm').hidden) {
        closeConfirm();
        return;
      }
      if (!$('gal').hidden) {
        closeGallery();
        return;
      }
      if (!$('set').hidden) {
        closeSettings();
        return;
      }
      if (!$('intro').hidden && S.k && !S.done) {
        $('intro').hidden = true;
        syncModalState();
        runT();
        return;
      }
      return;
    }

    if (anyModalOpen()) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (S.done || !S.k) return;

    const k = e.key;
    const lower = k.toLowerCase();
    if (lower === 'p') {
      togglePause();
      return;
    }
    if (S.paused) return;

    if (k >= '1' && k <= '9') {
      put(+k);
    } else if (k === '0' || k === 'Backspace' || k === 'Delete') {
      erase();
    } else if (lower === 'n') {
      $('notes').click();
    } else if (lower === 'z') {
      undo();
    } else if (lower === 'h') {
      hint();
    } else if (k.startsWith('Arrow')) {
      e.preventDefault();
      if (S.sel < 0) {
        S.sel = 0;
        render();
        cells[0].focus();
        return;
      }
      const dr = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[k];
      const n = S.sel + dr;
      if (n >= 0 && n < 81 && !(dr === 1 && n % 9 === 0) && !(dr === -1 && S.sel % 9 === 0)) {
        S.sel = n;
        render();
        cells[n].focus();
      }
    }
  });

  // Realm-tailored atmospheric particle canvas
  (() => {
    const c = $('fx');
    const x = c.getContext('2d');
    const P = [];
    let W;
    let H;
    const rs = () => {
      W = c.width = innerWidth;
      H = c.height = innerHeight;
    };
    rs();
    addEventListener('resize', rs);

    const mk = (burst, bx, by) => {
      if (bx != null && by != null) {
        const ang = Math.random() * Math.PI * 2;
        const spd = Math.random() * 2.4 + 0.6;
        return {
          x: bx,
          y: by,
          r: Math.random() * 2.2 + 0.9,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          a: 0.95,
          w: Math.random() * 6,
          temp: true,
          life: 1,
        };
      }
      return {
        x: Math.random() * W,
        y: burst ? H * 0.7 : H + 10,
        r: Math.random() * 2 + 0.6,
        v: Math.random() * 0.5 + 0.25,
        a: Math.random() * 0.55 + 0.2,
        w: Math.random() * 6,
        s: burst ? (Math.random() - 0.5) * 3 : 0,
        rot: Math.random() * Math.PI,
        temp: false,
      };
    };

    for (let i = 0; i < 46; i++) {
      const p = mk(false);
      p.y = Math.random() * H;
      P.push(p);
    }

    if (reducedMotion()) return;

    (function tick() {
      x.clearRect(0, 0, W, H);
      while (BURST > 0) {
        P.push(mk(true));
        BURST--;
      }
      while (burstQueue.length > 0) {
        const pt = burstQueue.shift();
        P.push(mk(true, pt.x, pt.y));
      }

      const rk = R[currentRealm].k;
      x.fillStyle = EC;
      x.strokeStyle = EC;

      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        if (p.temp) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.04;
          p.life -= 0.025;
          if (p.life <= 0) {
            P.splice(i, 1);
            continue;
          }
          x.globalAlpha = p.life * 0.9;
          x.beginPath();
          x.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          x.fill();
          continue;
        }

        p.w += 0.02;
        if (rk === 'udyan') {
          // Falling flower petals & golden pollen
          p.y += p.v * 0.85;
          p.x += Math.sin(p.w * 1.3) * 0.65 + 0.15;
          p.rot += 0.02;
          if (p.y > H + 12) {
            p.y = -10;
            p.x = Math.random() * W;
          }
        } else if (rk === 'ratri') {
          // Slowly drifting starlight
          p.y -= p.v * 0.18;
          p.x += Math.sin(p.w * 0.6) * 0.15;
          if (p.y < -10) {
            p.y = H + 10;
            p.x = Math.random() * W;
          }
        } else if (rk === 'tandava') {
          // Wind-swept storm motes
          p.y -= p.v * 0.9;
          p.x += 1.4 + Math.sin(p.w) * 0.5;
          if (p.x > W + 12 || p.y < -12) {
            p.x = Math.random() < 0.5 ? -10 : Math.random() * W;
            p.y = H + 10;
          }
        } else if (rk === 'surya') {
          // Orbiting solar dust
          const cx = W * 0.5;
          const cy = H * 0.5;
          const dx = p.x - cx;
          const dy = p.y - cy;
          const ang = 0.0012 * (p.v + 0.3);
          p.x = cx + dx * Math.cos(ang) - dy * Math.sin(ang);
          p.y = cy + dx * Math.sin(ang) + dy * Math.cos(ang) - 0.15;
          if (p.y < -12 || p.x < -12 || p.x > W + 12) {
            p.x = Math.random() * W;
            p.y = Math.random() * H;
          }
        } else if (rk === 'vana') {
          // Organic wandering fireflies
          p.y -= p.v * 0.45 + Math.cos(p.w * 0.9) * 0.25;
          p.x += Math.sin(p.w * 1.1) * 0.55;
          if (p.y < -10) {
            p.y = H + 10;
            p.x = Math.random() * W;
          }
        } else {
          // Shakti: rising embers
          p.y -= p.v * (p.s ? 3 : 1.15);
          p.x += Math.sin(p.w) * 0.45 + p.s;
          p.s *= 0.98;
          if (p.y < -10) {
            if (P.length > 46) {
              P.splice(i, 1);
              continue;
            }
            p.y = H + 10;
            p.x = Math.random() * W;
          }
        }

        const pulse = 0.5 + 0.5 * Math.sin(p.w * (rk === 'ratri' ? 4.5 : 3));
        x.globalAlpha = p.a * pulse * (O.th ? 0.55 : 1);

        if (rk === 'udyan') {
          x.save();
          x.translate(p.x, p.y);
          x.rotate(p.rot);
          x.beginPath();
          x.ellipse(0, 0, p.r * 1.7, p.r * 0.85, 0, 0, Math.PI * 2);
          x.fill();
          x.restore();
        } else if (rk === 'ratri' && p.r > 1.7) {
          const s = p.r * 2.1;
          x.lineWidth = 0.8;
          x.beginPath();
          x.moveTo(p.x - s, p.y);
          x.lineTo(p.x + s, p.y);
          x.moveTo(p.x, p.y - s);
          x.lineTo(p.x, p.y + s);
          x.stroke();
        } else {
          x.beginPath();
          x.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          x.fill();
        }
      }
      requestAnimationFrame(tick);
    })();
  })();

  function apply() {
    au.volume = O.vol / 100;
    $('o_mu').checked = !!O.mu;
    $('o_vol').value = O.vol;
    $('o_fx').checked = !!O.fx;
    $('o_th').checked = !!O.th;
    $('o_tm').checked = !!O.tm;
    $('o_ms').checked = !!O.ms;
    $('o_bad').checked = !!O.bad;
    $('o_hint').checked = !!O.hint;
    $('o_cb').checked = !!O.cb;
    $('o_an').checked = !!O.an;
    $('o_dv').checked = !!O.dv;
    $('auton').classList.toggle('hide', !O.an);
    document.body.classList.toggle('cb', !!O.cb);
    document.body.classList.toggle('parchment', !!O.th);
    applyRealmAccent();
    $('mu').setAttribute('aria-pressed', String(!!O.mu));
    $('thbtn').setAttribute('aria-pressed', String(!!O.th));
    $('thbtn').title = O.th ? 'Switch to dark gallery theme' : 'Switch to parchment theme';
    $('thbtn').innerHTML = O.th
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    $('tm').classList.toggle('hide', !O.tm);
    $('ms').classList.toggle('hide', !O.ms);
    $('hint').classList.toggle('hide', !O.hint);
    O.mu ? au.play().catch(() => {}) : au.pause();
    render();
  }

  $('thbtn').onclick = () => {
    O.th = O.th ? 0 : 1;
    saveO();
    apply();
  };

  $('gear').onclick = () => {
    returnFocusEl = document.activeElement;
    showStats();
    $('set').hidden = false;
    syncModalState();
    $('o_close').focus();
  };
  $('o_close').onclick = closeSettings;
  $('set').onclick = e => {
    if (e.target === $('set')) closeSettings();
  };

  $('mu').onclick = () => {
    O.mu = O.mu ? 0 : 1;
    saveO();
    apply();
  };

  [
    ['o_cb', 'cb'],
    ['o_an', 'an'],
    ['o_dv', 'dv'],
    ['o_th', 'th'],
    ['o_mu', 'mu'],
    ['o_fx', 'fx'],
    ['o_tm', 'tm'],
    ['o_ms', 'ms'],
    ['o_bad', 'bad'],
    ['o_hint', 'hint'],
  ].forEach(([id, k]) => {
    $(id).onchange = e => {
      O[k] = e.target.checked ? 1 : 0;
      saveO();
      apply();
    };
  });

  $('o_vol').oninput = e => {
    O.vol = +e.target.value;
    saveO();
    apply();
  };

  const unlock = e => {
    if (e.target && e.target.closest && e.target.closest('#mu')) return;
    if (O.mu && au.paused) {
      ['click', 'touchend', 'keydown'].forEach(ev => removeEventListener(ev, unlock, true));
      au.play().catch(() => {});
    }
  };
  ['click', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, unlock, true));

  document.addEventListener('visibilitychange', () => {
    document.hidden ? au.pause() : (O.mu && au.play().catch(() => {}));
  });

  $('auton').onclick = () => {
    if (S.done || S.paused || !O.an || !S.k) return;
    snap();
    S.v.forEach((x, i) => {
      if (!x) S.nt[i] = ~used(S.v, i) & 0x3fe;
    });
    render();
  };

  $('ckb').onclick = () => {
    if (S.done || S.paused || !S.k) return;
    const n = S.v.filter((x, i) => x && x !== S.s[i]).length;
    S.chk = true;
    render();
    clearTimeout(chkTimer);
    chkTimer = setTimeout(() => {
      S.chk = false;
      render();
    }, 3000);
    msg(n ? `${n} number${n > 1 ? 's are' : ' is'} wrong, shown in red for a moment.` : 'Everything placed so far is correct.');
  };

  $('pause').onclick = togglePause;

  $('code').onclick = () => {
    if (!S.k) return;
    const c = encodeCode(S.k, S.seed);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(c)
        .then(() => msg(`Puzzle code ${c} (copied). Anyone can enter it on the start screen to play this exact puzzle.`))
        .catch(() => msg(`Puzzle code: ${c}. Share it so anyone can enter it on the start screen.`));
    } else {
      msg(`Puzzle code: ${c}. Share it so anyone can enter it on the start screen.`);
    }
  };

  $('daily').onclick = () => {
    const d = new Date();
    start('medium', d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
  };

  $('cform').onsubmit = e => {
    e.preventDefault();
    const parsed = parseCode($('cin').value);
    if (parsed) {
      $('cmsg').hidden = true;
      start(parsed.k, parsed.seed);
    } else {
      showCodeError('Invalid puzzle code. Enter e, m, h, or x followed by letters or numbers (for example, m1a2b3).');
      $('cin').select();
    }
  };

  $('view').onclick = () => {
    returnFocusEl = document.activeElement;
    $('gimg').src = $('art').src;
    $('gal').hidden = false;
    syncModalState();
    $('gal').focus();
  };
  $('gal').onclick = closeGallery;

  // Initial state setup
  setRealm(5);
  S = {
    p: Array(81).fill(0),
    s: Array(81).fill(0),
    v: Array(81).fill(0),
    nt: Array(81).fill(0),
    sel: -1,
    h: [],
    nm: false,
    mis: 0,
    t: 0,
    done: true,
    paused: false,
    hc: -1,
  };
  apply();
  syncContinueButton();
  renderSeals();
  syncModalState();
})();
