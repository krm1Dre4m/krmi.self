const test = require('node:test');
const assert = require('node:assert/strict');
const { syncTocSelection } = require('../navigation.js');

function link(href, current = false) {
  const attributes = new Map([['href', href]]);
  if (current) attributes.set('aria-current', 'page');
  return {
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: name => attributes.delete(name),
    hasAttribute: name => attributes.has(name)
  };
}
function group(collection, links = []) {
  const classes = new Set();
  return {
    dataset: { collection },
    querySelector: selector => selector === 'a[aria-current="page"]'
      ? links.find(item => item.hasAttribute('aria-current')) || null : null,
    classList: { toggle(name, force) { if (force) classes.add(name); else classes.delete(name); } },
    hasClass: name => classes.has(name)
  };
}
function root(links, groups) {
  return { querySelectorAll: selector => selector === 'a[href]' ? links : selector === '.year' ? groups : [] };
}

test('switching journal entries immediately transfers the selected link and year', () => {
  const oldEntry = link('#note/1', true), nextEntry = link('#note/2');
  const oldYear = group('2025', [oldEntry]), nextYear = group('2026', [nextEntry]);
  syncTocSelection(root([oldEntry, nextEntry], [oldYear, nextYear]), 'journal', '#note/2', 2);
  assert.equal(oldEntry.hasAttribute('aria-current'), false);
  assert.equal(nextEntry.getAttribute('aria-current'), 'page');
  assert.equal(oldYear.hasClass('is-current'), false);
  assert.equal(nextYear.hasClass('is-current'), true);
});

test('a nested collection route selects its genre and parent collection', () => {
  const genre = link('#collection/listening-shelf/ambient');
  const parent = group('listening-shelf', [genre]);
  syncTocSelection(root([genre], [parent]), 'collections', '#collection/listening-shelf/ambient', null);
  assert.equal(genre.getAttribute('aria-current'), 'page');
  assert.equal(parent.hasClass('is-current'), true);
});

test('leaving a collection clears its selected link and parent state', () => {
  const genre = link('#collection/listening-shelf/ambient', true);
  const parent = group('listening-shelf', [genre]);
  syncTocSelection(root([genre], [parent]), 'journal', '#note/8', 8);
  assert.equal(genre.hasAttribute('aria-current'), false);
  assert.equal(parent.hasClass('is-current'), false);
});
