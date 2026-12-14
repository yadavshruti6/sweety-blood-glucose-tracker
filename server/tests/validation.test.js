const { test } = require('node:test');
const assert = require('node:assert');
const { validateReading, summarise, reportRanges } = require('../src/validation');

const today = new Date('2026-10-15T10:00:00Z');
test('accepts a valid reading', () => {
  assert.equal(validateReading({ date: '2026-10-15', slot: 'morning', value: 110 }, today), null);
});
test('rejects missing, out-of-range and fractional values', () => {
  assert.match(validateReading({ date: '2026-10-15', slot: 'morning', value: '' }, today), /enter a glucose value/);
  assert.match(validateReading({ date: '2026-10-15', slot: 'morning', value: 39 }, today), /between 40 and 600/);
  assert.match(validateReading({ date: '2026-10-15', slot: 'morning', value: 601 }, today), /between 40 and 600/);
  assert.match(validateReading({ date: '2026-10-15', slot: 'morning', value: 110.5 }, today), /between 40 and 600/);
});
test('rejects future dates and bad slots', () => {
  assert.match(validateReading({ date: '2026-10-16', slot: 'morning', value: 110 }, today), /future/);
  assert.match(validateReading({ date: '2026-10-15', slot: 'midnight', value: 110 }, today), /time slot/);
});
test('summarise rounds average to 1 decimal and handles empty', () => {
  assert.deepEqual(summarise([{ value: 100 }, { value: 121 }, { value: 140 }]),
    { count: 3, highest: 140, lowest: 100, average: 120.3 });
  assert.deepEqual(summarise([]), { count: 0, highest: null, lowest: null, average: null });
});
test('report ranges match the assignment example (15 Oct 2026)', () => {
  const r = reportRanges('2026-10-15');
  assert.deepEqual(r.daily, { from: '2026-10-15', to: '2026-10-15' });
  assert.deepEqual(r.monthToDate, { from: '2026-10-01', to: '2026-10-15' });
  assert.deepEqual(r.monthly, { from: '2026-09-01', to: '2026-09-30' });
});
test('report ranges handle January (previous month is December)', () => {
  const r = reportRanges('2027-01-10');
  assert.deepEqual(r.monthly, { from: '2026-12-01', to: '2026-12-31' });
});
