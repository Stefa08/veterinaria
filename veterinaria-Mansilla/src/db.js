require('dotenv').config();
const mysql = require('mysql2/promise');

// Pool de conexiones reutilizable. Las credenciales vienen del .env (no se suben a GitHub).
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'veterinaria',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true, // las fechas DATE llegan como 'YYYY-MM-DD'
});

module.exports = pool;
