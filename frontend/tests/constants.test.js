import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANALYSIS_CATEGORIES,
  INTEGRATION_LABELS,
  REVIEW_PIPELINE_STAGES,
  REVIEW_STATUS_META,
  SEVERITY_META,
} from '../src/utils/constants.js';

test('frontend defines all 7 review pipeline stages in order', () => {
  assert.equal(REVIEW_PIPELINE_STAGES.length, 7);
  assert.deepEqual(
    REVIEW_PIPELINE_STAGES.map((s) => s.step),
    ['01', '02', '03', '04', '05', '06', '07']
  );
});

test('frontend defines 6 analysis categories and 4 severity levels', () => {
  assert.equal(ANALYSIS_CATEGORIES.length, 6);
  assert.deepEqual(Object.keys(SEVERITY_META).sort(), [
    'critical',
    'high',
    'low',
    'medium',
  ]);
});

test('frontend defines all required review statuses and integration readiness labels', () => {
  for (const required of ['Issues Found', 'Needs Attention', 'Looks Good', 'Pending', 'Running', 'Failed']) {
    assert.ok(REVIEW_STATUS_META[required], `Missing status meta for ${required}`);
  }
  assert.equal(INTEGRATION_LABELS.length, 4);
});
