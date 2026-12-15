(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SudokuEngine = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Devanagari digits 0-9 for optional numeral display. */
  const DV = '०१२३४५६७८९';

  /** Difficulty presets: label, target minimum clues, target logic level, default realm index. */
  const D = {
    easy: { n: 'Easy', c: 30, l: 1, r: 0 },
    medium: { n: 'Medium', c: 26, l: 2, r: 1 },
    hard: { n: 'Hard', c: 24, l: 3, r: 2 },
    expert: { n: 'Expert', c: 22, l: 4, r: 3 },
  };

  const LET = { easy: 'e', medium: 'm', hard: 'h', expert: 'x' };
  const CODE_TO_DIFF = { e: 'easy', m: 'medium', h: 'hard', x: 'expert' };

  /** Precomputed 27 Sudoku units: row k, col k, box k interleaved (k = 0..8). */
  const UN = [];
  for (let k = 0; k < 9; k++) {
    const K = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    UN.push(
      K.map(j => k * 9 + j),
      K.map(j => j * 9 + k),
      K.map(j => ((k / 3 | 0) * 3 + (j / 3 | 0)) * 9 + (k % 3) * 3 + (j % 3))
    );
  }

  /** Mulberry32 deterministic PRNG. */
  function mb(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Fisher-Yates shuffle in place using the provided PRNG. */
  function shuf(a, rnd = Math.random) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Return bitmask of digits 1..9 present in row, column, or box of cell i. */
  function used(g, i) {
    const r = i / 9 | 0;
    const c = i % 9;
    const b = (r - r % 3) * 9 + (c - c % 3);
    let m = 0;
    for (let k = 0; k < 9; k++) {
      m |= (1 << g[r * 9 + k]) | (1 << g[k * 9 + c]) | (1 << g[b + (k / 3 | 0) * 9 + (k % 3)]);
    }
    return m;
  }

  /** Return true if cells a and b share a row, column, or 3x3 box. */
  function rowP(a, b) {
    return (
      (a / 9 | 0) === (b / 9 | 0) ||
      a % 9 === b % 9 ||
      (((a / 9 | 0) / 3 | 0) === ((b / 9 | 0) / 3 | 0) && ((a % 9) / 3 | 0) === ((b % 9) / 3 | 0))
    );
  }

  /** Return [row, col, box] index arrays for cell i. */
  function units(i) {
    const r = i / 9 | 0;
    const c = i % 9;
    const br = r - r % 3;
    const bc = c - c % 3;
    const K = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    return [
      K.map(k => r * 9 + k),
      K.map(k => k * 9 + c),
      K.map(k => (br + (k / 3 | 0)) * 9 + bc + (k % 3)),
    ];
  }

  /** Pick the unfilled cell with the fewest remaining candidates (MRV). */
  function pick(g) {
    let bi = -1;
    let bn = 10;
    let bm = 0;
    for (let i = 0; i < 81; i++) {
      if (!g[i]) {
        const m = used(g, i);
        let n = 0;
        for (let d = 1; d < 10; d++) {
          if (!(m >> d & 1)) n++;
        }
        if (n < bn) {
          bn = n;
          bi = i;
          bm = m;
          if (n < 2) break;
        }
      }
    }
    return [bi, bm];
  }

  /** Count solutions for grid g up to lim. */
  function count(g, lim) {
    const [i, m] = pick(g);
    if (i < 0) return 1;
    let t = 0;
    for (let d = 1; d < 10 && t < lim; d++) {
      if (!(m >> d & 1)) {
        g[i] = d;
        t += count(g, lim - t);
      }
    }
    g[i] = 0;
    return t;
  }

  /** Fill an empty or partial grid with a valid completed Sudoku solution. */
  function fill(g, rnd = Math.random) {
    const [i, m] = pick(g);
    if (i < 0) return true;
    for (const d of shuf([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd)) {
      if (!(m >> d & 1)) {
        g[i] = d;
        if (fill(g, rnd)) return true;
      }
    }
    g[i] = 0;
    return false;
  }

  function pc(m) {
    let n = 0;
    while (m) {
      m &= m - 1;
      n++;
    }
    return n;
  }

  /**
   * Grade puzzle difficulty (1: naked singles, 2: hidden singles,
   * 3: pointing/claiming/naked pairs, 4: requires harder techniques or guessing).
   */
  function grade(p) {
    const g = p.slice();
    const C = Array(81).fill(0);
    let lvl = 1;
    for (let i = 0; i < 81; i++) C[i] = g[i] ? 0 : (~used(g, i) & 0x3fe);

    const set = (i, d) => {
      g[i] = d;
      C[i] = 0;
      for (let j = 0; j < 81; j++) {
        if (j !== i && rowP(i, j)) C[j] &= ~(1 << d);
      }
    };

    const bx = j => (j / 27 | 0) * 3 + ((j % 9) / 3 | 0);

    for (;;) {
      if (g.every(x => x)) return lvl;
      if (C.some((m, j) => !g[j] && !m)) return 4;

      const i = C.findIndex((m, j) => !g[j] && !(m & (m - 1)));
      if (i >= 0) {
        set(i, 31 - Math.clz32(C[i]));
        continue;
      }

      let f = 0;
      for (const u of UN) {
        for (let d = 1; d < 10; d++) {
          const c = u.filter(j => C[j] >> d & 1);
          if (c.length === 1) {
            set(c[0], d);
            f = 1;
            break;
          }
        }
        if (f) break;
      }
      if (f) {
        lvl = Math.max(lvl, 2);
        continue;
      }

      let ch = 0;
      const rm = (j, d) => {
        if (C[j] >> d & 1) {
          C[j] &= ~(1 << d);
          ch = 1;
        }
      };

      for (let b = 0; b < 9; b++) {
        for (let d = 1; d < 10; d++) {
          const bu = UN[b * 3 + 2];
          const c = bu.filter(j => C[j] >> d & 1);
          if (c.length > 1) {
            if (c.every(j => (j / 9 | 0) === (c[0] / 9 | 0))) {
              for (let x = 0; x < 9; x++) {
                const j = (c[0] / 9 | 0) * 9 + x;
                if (!bu.includes(j)) rm(j, d);
              }
            }
            if (c.every(j => j % 9 === c[0] % 9)) {
              for (let x = 0; x < 9; x++) {
                const j = x * 9 + (c[0] % 9);
                if (!bu.includes(j)) rm(j, d);
              }
            }
          }
        }
      }

      for (let k = 0; k < 9; k++) {
        for (const t of [0, 1]) {
          for (let d = 1; d < 10; d++) {
            const u = UN[k * 3 + t];
            const c = u.filter(j => C[j] >> d & 1);
            if (c.length > 1 && c.every(j => bx(j) === bx(c[0]))) {
              UN[bx(c[0]) * 3 + 2].forEach(j => {
                if (!u.includes(j)) rm(j, d);
              });
            }
          }
        }
      }

      for (const u of UN) {
        const q = u.filter(j => pc(C[j]) === 2);
        for (let a = 0; a < q.length; a++) {
          for (let b = a + 1; b < q.length; b++) {
            if (C[q[a]] === C[q[b]]) {
              const m = C[q[a]];
              u.forEach(j => {
                if (j !== q[a] && j !== q[b] && (C[j] & m)) {
                  C[j] &= ~m;
                  ch = 1;
                }
              });
            }
          }
        }
      }

      if (ch) {
        lvl = Math.max(lvl, 3);
        continue;
      }
      return 4;
    }
  }

  /** Run a single puzzle-generation attempt using rnd, returning { p, s, grade }. */
  function genTrial(k, rnd) {
    const T = D[k].l;
    const s = Array(81).fill(0);
    fill(s, rnd);
    const p = s.slice();
    let cl = 81;
    const indices = shuf(Array.from({ length: 81 }, (_, idx) => idx), rnd);
    for (const i of indices) {
      if (cl <= D[k].c) break;
      const v = p[i];
      p[i] = 0;
      if (count(p.slice(), 2) !== 1 || (T < 4 && grade(p) > T)) {
        p[i] = v;
      } else {
        cl--;
      }
    }
    return { p, s, grade: grade(p) };
  }

  /** Generate a deterministic puzzle [puzzle, solution] for difficulty k and 32-bit seed. */
  function gen(k, seed) {
    if (!D[k]) throw new Error('Unknown difficulty: ' + k);
    const rnd = seed == null ? Math.random : mb(seed);
    const T = D[k].l;
    let best = null;
    let bg = -9;
    for (let t = 0; t < 14; t++) {
      const trial = genTrial(k, rnd);
      if (trial.grade === T) return [trial.p, trial.s];
      const sc = -Math.abs(trial.grade - T);
      if (sc > bg) {
        bg = sc;
        best = [trial.p, trial.s];
      }
    }
    return best;
  }

  /** Format a digit (1-9) or number into Western or Devanagari numerals. */
  function formatDigit(d, useDevanagari) {
    if (!useDevanagari) return String(d);
    return String(d).replace(/[0-9]/g, ch => DV[Number(ch)]);
  }

  /** Find a logical next move (naked or hidden single) with a human-readable explanation. */
  function findMove(g, useDevanagari = false) {
    const fd = n => formatDigit(n, useDevanagari);
    for (let i = 0; i < 81; i++) {
      if (!g[i]) {
        const m = ~used(g, i) & 0x3fe;
        if (m && !(m & (m - 1))) {
          const digit = 31 - Math.clz32(m);
          return {
            i,
            t: `Row ${fd((i / 9 | 0) + 1)}, column ${fd(i % 9 + 1)} can only be ${fd(digit)}: every other number already appears in its row, column or box.`,
          };
        }
      }
    }
    const nm = ['row', 'column', 'box'];
    for (let u = 0; u < UN.length; u++) {
      for (let d = 1; d < 10; d++) {
        if (UN[u].some(j => g[j] === d)) continue;
        const c = UN[u].filter(j => !g[j] && !(used(g, j) >> d & 1));
        if (c.length === 1) {
          return {
            i: c[0],
            t: `In ${nm[u % 3]} ${fd((u / 3 | 0) + 1)}, the number ${fd(d)} has only one place left: row ${fd((c[0] / 9 | 0) + 1)}, column ${fd(c[0] % 9 + 1)}.`,
          };
        }
      }
    }
    return null;
  }

  /** Encode a difficulty + 32-bit unsigned seed into a shareable puzzle code. */
  function encodeCode(k, seed) {
    if (!LET[k]) return '';
    return LET[k] + (seed >>> 0).toString(36);
  }

  /** Parse and strictly validate a puzzle code (returns { k, seed } or null). */
  function parseCode(raw) {
    if (typeof raw !== 'string') return null;
    const v = raw.trim().toLowerCase();
    const m = /^([emhx])([0-9a-z]+)$/.exec(v);
    if (!m) return null;
    const seed = parseInt(m[2], 36);
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
    return { k: CODE_TO_DIFF[m[1]], seed };
  }

  return {
    DV,
    D,
    LET,
    UN,
    mb,
    shuf,
    used,
    rowP,
    units,
    pick,
    count,
    fill,
    grade,
    genTrial,
    gen,
    formatDigit,
    findMove,
    encodeCode,
    parseCode,
  };
}));
