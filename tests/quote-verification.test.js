const test = require('node:test');
const assert = require('node:assert/strict');
const { verify, pv, cmp, validRange } = require('../api/plan');

const stack = [{ lib: 'react', from: '18.0.0', to: '19.0.0' }];
const blocks = {
  react: [
    { v: '18.0.0', text: 'React 18 release notes with an unrelated change.' },
    { v: '19.0.0', text: 'Removed legacy rendering support in this release.' }
  ]
};

test('keeps an exact quote attributed to its actual release version', () => {
  const result = verify({
    steps: [{ library: 'React', version: '19.0.0', quote: 'Removed legacy rendering support in this release.', action: 'Update rendering.' }]
  }, stack, blocks);
  assert.equal(result.steps.length, 1);
  assert.equal(result.steps[0].version_ok, true);
  assert.equal(result.steps[0].found_in, '19.0.0');
});

test('drops a quote that exists only under a different release version', () => {
  const result = verify({
    steps: [{ library: 'React', version: '18.0.0', quote: 'Removed legacy rendering support in this release.', action: 'Update rendering.' }]
  }, stack, blocks);
  assert.equal(result.steps.length, 0);
  assert.equal(result.dropped[0].reason, 'quote_found_under_different_version');
});

test('rejects malformed version strings instead of partially parsing them', () => {
  assert.equal(pv('19.0.0-not-a-version'), null);
  assert.equal(pv('19.0.0garbage'), null);
  assert.equal(pv(''), null);
});

test('orders alpha, beta, release candidates, and stable releases correctly', () => {
  assert.ok(cmp('2.0.0a1', '2.0.0b1') < 0);
  assert.ok(cmp('2.0.0b1', '2.0.0rc1') < 0);
  assert.ok(cmp('2.0.0rc1', '2.0.0') < 0);
});

test('only accepts ranges whose endpoint versions have official notes in the corpus', () => {
  assert.equal(validRange({ lib: 'react', from: '18.0.0', to: '19.0.0' }), true);
  assert.equal(validRange({ lib: 'react', from: '18.0.0', to: '99.0.0' }), false);
  assert.equal(validRange({ lib: 'react', from: '18.0.0', to: '19.0.0garbage' }), false);
});

test('drops an exact-looking quote when the claimed version is malformed', () => {
  const result = verify({
    steps: [{ library: 'React', version: '19.0.0garbage', quote: 'Removed legacy rendering support in this release.', action: 'Update rendering.' }]
  }, stack, blocks);
  assert.equal(result.steps.length, 0);
  assert.equal(result.dropped.length, 1);
});
