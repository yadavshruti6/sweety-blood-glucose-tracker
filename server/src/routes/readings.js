const express = require('express');
const { getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { validateReading, summarise, reportRanges } = require('../validation');
const { SLOTS } = require('../constants');

const router = express.Router();
router.use(requireAuth);

const toJson = (r) => ({
  id: r.id,
  date: typeof r.reading_date === 'string' ? r.reading_date.slice(0, 10) : r.reading_date.toISOString().slice(0, 10),
  slot: r.slot,
  slotLabel: SLOTS[r.slot],
  value: Number(r.value),
});

// GET /readings?date=YYYY-MM-DD  or  ?page=1&limit=20 (all, newest first, paginated)
router.get('/', async (req, res, next) => {
  try {
    if (req.query.date) {
      const { rows } = await getPool().query(
        'SELECT * FROM readings WHERE user_id=$1 AND reading_date=$2 ORDER BY slot',
        [req.user.sub, req.query.date],
      );
      return res.json({ readings: rows.map(toJson) });
    }
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const total = await getPool().query('SELECT COUNT(*)::int AS c FROM readings WHERE user_id=$1', [req.user.sub]);
    const { rows } = await getPool().query(
      'SELECT * FROM readings WHERE user_id=$1 ORDER BY reading_date DESC, slot LIMIT $2 OFFSET $3',
      [req.user.sub, limit, (page - 1) * limit],
    );
    return res.json({ readings: rows.map(toJson), page, limit, total: total.rows[0].c });
  } catch (err) { return next(err); }
});

async function checkSlotAndLimit(userId, date, slot, excludeId) {
  const { rows } = await getPool().query(
    'SELECT id, slot FROM readings WHERE user_id=$1 AND reading_date=$2',
    [userId, date],
  );
  const others = rows.filter((r) => r.id !== excludeId);
  if (others.some((r) => r.slot === slot)) {
    return `You already have an ${SLOTS[slot]} reading for this date.`;
  }
  if (!excludeId && others.length >= 4) return 'You can add only 4 readings per day.';
  return null;
}

router.post('/', async (req, res, next) => {
  try {
    const { date, slot, value } = req.body || {};
    const error = validateReading({ date, slot, value });
    if (error) return res.status(400).json({ error });
    const conflict = await checkSlotAndLimit(req.user.sub, date, slot, null);
    if (conflict) return res.status(409).json({ error: conflict });
    const { rows } = await getPool().query(
      'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.user.sub, date, slot, Number(value)],
    );
    return res.status(201).json({ reading: toJson(rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'You already have a reading for this slot on this date.' });
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { date, slot, value } = req.body || {};
    const error = validateReading({ date, slot, value });
    if (error) return res.status(400).json({ error });
    const conflict = await checkSlotAndLimit(req.user.sub, date, slot, Number(req.params.id));
    if (conflict) return res.status(409).json({ error: conflict });
    const { rows } = await getPool().query(
      'UPDATE readings SET reading_date=$1, slot=$2, value=$3 WHERE id=$4 AND user_id=$5 RETURNING *',
      [date, slot, Number(value), req.params.id, req.user.sub],
    );
    if (!rows.length) return res.status(404).json({ error: 'Reading not found.' });
    return res.json({ reading: toJson(rows[0]) });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'You already have a reading for this slot on this date.' });
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { rowCount } = await getPool().query(
      'DELETE FROM readings WHERE id=$1 AND user_id=$2', [req.params.id, req.user.sub],
    );
    if (!rowCount) return res.status(404).json({ error: 'Reading not found.' });
    return res.status(204).send();
  } catch (err) { return next(err); }
});

// GET /reports?date=YYYY-MM-DD -> daily, month-to-date, previous-month summaries
router.get('/reports', async (req, res, next) => {
  try {
    const selected = req.query.date || new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(selected)) return res.status(400).json({ error: 'Please enter a valid date.' });
    const ranges = reportRanges(selected);
    const out = {};
    for (const [key, range] of Object.entries(ranges)) {
      const { rows } = await getPool().query(
        'SELECT * FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, slot',
        [req.user.sub, range.from, range.to],
      );
      out[key] = { ...range, ...summarise(rows), readings: rows.map(toJson) };
    }
    return res.json({ selectedDate: selected, reports: out });
  } catch (err) { return next(err); }
});
module.exports = router;
