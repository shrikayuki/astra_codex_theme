'use strict';
// Share titles and ordering with the launcher. The portable builds receive
// this small data object as menu.json, without loading any build tooling.
const {packs} = require('../pet/catalog.cjs');
const {petArt} = require('../pet/painted.cjs');
module.exports = {
  packs: packs.map(p => ({name:p.name,actions:p.actions.map(a=>a[0])})),
  paintings: petArt.actions.map(a=>a[0])
};
