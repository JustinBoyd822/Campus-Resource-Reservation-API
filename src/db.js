const mysql = require('mysql2');

// Connection settings come from .env (loaded in server.js).
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'campus_reservation',
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = pool.promise();
