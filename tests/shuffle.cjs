'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {createShuffle} = require('../pet/shuffle.cjs');
const {packs} = require('../pet/catalog.cjs');
const {petArt} = require('../pet/painted.cjs');

function exercise(create, size, first, random, passCurrent) {
  const draw = create(size, random);
  let previous = first;
  for (let round = 0; round < 20; round++) {
    const seen = new Set();
    if (round === 0 && first !== undefined) seen.add(first);
    for (let i = seen.size; i < size; i++) {
      const next = draw(passCurrent ? previous : undefined);
      assert(Number.isInteger(next) && next >= 0 && next < size);
      assert(!seen.has(next));
      if (size > 1) assert.notEqual(next, previous);
      seen.add(next);
      previous = next;
    }
    assert.equal(seen.size, size);
  }
}

const moves = packs.flatMap(pack => pack.actions);
assert.equal(moves.length, 54);
assert.equal(petArt.actions.length, 9);
for (const [name, period] of [...moves, ...petArt.actions]) {
  const run = Math.ceil(6000 / period) * period;
  assert(run >= 6000 && run <= 10000, 'Unexpected automatic duration for ' + name);
}
for (const bad of [-1, 0, 1.5, NaN, Infinity]) assert.throws(() => createShuffle(bad), RangeError);
assert.throws(() => createShuffle(4, null), TypeError);
assert.equal(createShuffle(1)(0), 0);
const isolated = vm.runInNewContext('(' + createShuffle.toString() + ')');
let seed = 23;
const seeded = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
for (const factory of [createShuffle, isolated]) {
  for (const random of [() => 0, () => 1 - Number.EPSILON, seeded]) {
    for (const size of [1, 2, petArt.actions.length, moves.length]) {
      exercise(factory, size, undefined, random, false);
      exercise(factory, size, 0, random, true);
      exercise(factory, size, size === moves.length ? 36 : size - 1, random, true);
    }
  }
}
// An external preview may have displayed the only pending action.
const pair = createShuffle(2, () => 0);
assert.equal(pair(0), 1);
assert.equal(pair(1), 0);
assert.equal(pair(1), 0);
console.log('Shuffle covers every action and illustration exactly once per round, including boundaries');
