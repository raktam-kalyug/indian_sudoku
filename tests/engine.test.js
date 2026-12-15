'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  D,
  UN,
  count,
  grade,
  gen,
  findMove,
  rowP,
  formatDigit,
  encodeCode,
  parseCode,
} = require('../engine.js');

function assertValidSolution(sol) {
  assert.equal(sol.length, 81);
  for (const unit of UN) {
    const seen = new Set(unit.map(i => sol[i]));
    assert.equal(seen.size, 9);
    for (let d = 1; d <= 9; d++) {
      assert.ok(seen.has(d), `missing digit ${d}`);
    }
  }
}

test('gen produces deterministic puzzles with unique valid solutions across all difficulties', () => {
  const seed = 20261215;
  for (const k of Object.keys(D)) {
    const [p1, s1] = gen(k, seed);
    const [p2, s2] = gen(k, seed);

    assert.deepEqual(p1, p2);
    assert.deepEqual(s1, s2);
    assertValidSolution(s1);
    assert.equal(count(p1.slice(), 2), 1, `${k} puzzle must have a unique solution`);

    for (let i = 0; i < 81; i++) {
      if (p1[i] !== 0) {
        assert.equal(p1[i], s1[i], `clue at ${i} must match solution`);
      }
    }
  }
});

test('grade honors logical difficulty cap for easy, medium, and hard', () => {
  for (const k of ['easy', 'medium', 'hard']) {
    const [p] = gen(k, 424242);
    const g = grade(p);
    assert.ok(g >= 1 && g <= D[k].l, `${k} graded ${g}, expected <= ${D[k].l}`);
  }
});

test('rowP accurately detects row, column, and box peers', () => {
  assert.equal(rowP(0, 8), true);    // same row
  assert.equal(rowP(0, 72), true);   // same col
  assert.equal(rowP(0, 20), true);   // same 3x3 box
  assert.equal(rowP(0, 12), false);  // row 0 vs row 1, col 3
  assert.equal(rowP(10, 20), true);  // both in box 0
  assert.equal(rowP(9, 18), true);   // same col & box
});

test('findMove returns valid single and formats Devanagari numerals when enabled', () => {
  const [p, s] = gen('easy', 12345);
  const moveEn = findMove(p, false);
  assert.ok(moveEn, 'expected a logical move on easy puzzle');
  assert.equal(p[moveEn.i], 0);
  assert.match(moveEn.t, /[1-9]/);

  const moveDv = findMove(p, true);
  assert.ok(moveDv);
  assert.equal(moveDv.i, moveEn.i);
  assert.match(moveDv.t, /[१-९]/);
  assert.doesNotMatch(moveDv.t, /[0-9]/);
  assert.ok(s[moveEn.i] >= 1 && s[moveEn.i] <= 9);
});

test('formatDigit converts numbers accurately', () => {
  assert.equal(formatDigit(5, false), '5');
  assert.equal(formatDigit(5, true), '५');
  assert.equal(formatDigit(19, true), '१९');
});

test('encodeCode and parseCode round-trip and reject invalid codes strictly', () => {
  for (const k of Object.keys(D)) {
    const code = encodeCode(k, 0xdeadbeef);
    const parsed = parseCode(code);
    assert.deepEqual(parsed, { k, seed: 0xdeadbeef });
    assert.deepEqual(parseCode(`  ${code.toUpperCase()}  `), { k, seed: 0xdeadbeef });
  }

  assert.equal(parseCode(''), null);
  assert.equal(parseCode('e'), null);
  assert.equal(parseCode('z123'), null);
  assert.equal(parseCode('e10xyz!'), null);
  assert.equal(parseCode('m10-bad'), null);
  assert.equal(parseCode('xzzzzzzzzzz'), null);
});
