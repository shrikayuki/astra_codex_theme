'use strict';

// One bag per player. Keep this function self-contained for the offline pages.
// The action already on screen counts toward the first round. Later rounds
// include every action, even the one that closed the previous round.
function createShuffle(count, random = Math.random) {
  if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('Invalid action count');
  if (typeof random !== 'function') throw new TypeError('Expected a random number generator');
  let bag = null, previous = -1;
  return function draw(current) {
    if (count === 1) return 0;
    const shown = Number.isInteger(current) && current >= 0 && current < count ? current : previous;
    if (!bag || !bag.length || (bag.length === 1 && bag[0] === shown)) {
      const first = !bag;
      bag = Array.from({length: count}, (_, i) => i);
      if (first && shown >= 0) bag.splice(shown, 1);
    }
    // Draw uniformly without replacement. A manual interlude might have
    // shown a pending action. Leave it in the bag, but avoid replaying it now.
    const skip = bag.indexOf(shown);
    let at = Math.floor(random() * (bag.length - (skip >= 0 ? 1 : 0)));
    if (skip >= 0 && at >= skip) at++;
    previous = bag[at];
    bag[at] = bag[bag.length - 1];
    bag.pop();
    return previous;
  };
}
module.exports = {createShuffle};
