const { SLOTS } = require('./constants');

// Returns an error message string, or null when valid. `today` is injectable for tests.
function validateReading({ date, slot, value }, today = new Date()) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return 'Please enter a valid date.';
  }
  const todayStr = today.toISOString().slice(0, 10);
  if (date > todayStr) return 'Date cannot be in the future.';
  if (!slot || !SLOTS[slot]) return 'Please choose a time slot.';
  if (value === undefined || value === null || value === '') return 'Please enter a glucose value.';
  if (!Number.isInteger(Number(value)) || Number(value) < 40 || Number(value) > 600) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
  return null;
}

function summarise(rows) {
  if (!rows.length) return { count: 0, highest: null, lowest: null, average: null };
  const values = rows.map((r) => Number(r.value));
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    count: values.length,
    highest: Math.max(...values),
    lowest: Math.min(...values),
    average: Math.round(avg * 10) / 10,
  };
}

// Date ranges for the three reports, given a selected date (YYYY-MM-DD).
function reportRanges(selected) {
  const [y, m] = selected.split('-').map(Number);
  const pad = (n) => String(n).padStart(2, '0');
  const monthStart = `${y}-${pad(m)}-01`;
  const prev = new Date(Date.UTC(y, m - 2, 1));
  const prevStart = `${prev.getUTCFullYear()}-${pad(prev.getUTCMonth() + 1)}-01`;
  const prevEndDate = new Date(Date.UTC(y, m - 1, 0));
  const prevEnd = `${prevEndDate.getUTCFullYear()}-${pad(prevEndDate.getUTCMonth() + 1)}-${pad(prevEndDate.getUTCDate())}`;
  return {
    daily: { from: selected, to: selected },
    monthToDate: { from: monthStart, to: selected },
    monthly: { from: prevStart, to: prevEnd },
  };
}
module.exports = { validateReading, summarise, reportRanges };
