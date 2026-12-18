const test = require('node:test');
const assert = require('node:assert/strict');
const { verify } = require('../api/plan');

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
