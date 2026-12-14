require('dotenv').config();
const createApp = require('./app');
const { initDb } = require('./db');

const port = process.env.PORT || 5000;
initDb()
  .then(() => createApp().listen(port, () => console.log(`Sweety API listening on http://localhost:${port}`)))
  .catch((err) => { console.error('Failed to start:', err.message); process.exit(1); });
