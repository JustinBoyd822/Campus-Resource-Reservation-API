// I load dotenv first because db.js reads process.env as soon as it is required.
require('dotenv').config({ quiet: true });

const app = require('./app');
const db = require('./db');

const PORT = process.env.PORT || 3000;

async function start() {
  // Without the secret I cannot sign tokens, so I stop right away.
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not set. Add it to your .env file.');
    process.exit(1);
  }

  // I would rather the server fail at startup than on the first request,
  // so I test the database connection before I listen.
  try {
    await db.query('SELECT 1');
  } catch (err) {
    console.error(`Could not connect to MySQL: ${err.message}`);
    console.error('Check that MySQL is running and that the DB_* values in .env are correct.');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Database connected. Server running on port ${PORT}`);
  });
}

start();
