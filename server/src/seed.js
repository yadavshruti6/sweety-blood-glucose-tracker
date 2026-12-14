require('dotenv').config();
const bcrypt = require('bcryptjs');
const { getPool, initDb } = require('./db');

// Demo user: demo@sweety.app / demo1234 with sample readings for the last 40 days.
async function seed() {
  await initDb();
  const db = getPool();
  const hash = await bcrypt.hash('demo1234', 10);
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3)
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
    ['Demo Patient', 'demo@sweety.app', hash],
  );
  const userId = rows[0].id;
  await db.query('DELETE FROM readings WHERE user_id=$1', [userId]);
  const slots = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'];
  const base = { morning: 105, after_breakfast: 150, after_lunch: 140, after_dinner: 135 };
  let count = 0;
  for (let d = 39; d >= 0; d -= 1) {
    const date = new Date(); date.setDate(date.getDate() - d);
    const dateStr = date.toISOString().slice(0, 10);
    for (const slot of slots) {
      if (d % 7 === 3 && slot === 'after_lunch') continue; // a few gaps, like real life
      const value = base[slot] + ((d * 7 + slot.length * 3) % 35) - 12;
      await db.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1,$2,$3,$4)',
        [userId, dateStr, slot, value],
      );
      count += 1;
    }
  }
  console.log(`Seeded demo@sweety.app / demo1234 with ${count} readings.`);
  await db.end();
}
seed().catch((err) => { console.error(err); process.exit(1); });
