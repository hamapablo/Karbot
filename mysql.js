const mysql = require('mysql2');

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'karbot',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Get connection promise
const promisePool = pool.promise();

// Initialize MySQL tables
async function initMySQLTables() {
  try {
    // Test connection first
    await promisePool.execute('SELECT 1');

    // Users table
    await promisePool.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        telegram_id VARCHAR(255) UNIQUE,
        role VARCHAR(255),
        available TINYINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Companies table
    await promisePool.execute(`
      CREATE TABLE IF NOT EXISTS companies (
        id INT AUTO_INCREMENT PRIMARY KEY,
        telegram_id INT UNIQUE,
        company_name VARCHAR(255) NOT NULL,
        industry VARCHAR(255) NOT NULL,
        city VARCHAR(255) NOT NULL,
        contact_person VARCHAR(255) NOT NULL,
        phone VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Employees table
    await promisePool.execute(`
      CREATE TABLE IF NOT EXISTS employees (
        id INT AUTO_INCREMENT PRIMARY KEY,
        telegram_id INT UNIQUE,
        full_name VARCHAR(255) NOT NULL,
        age INT NOT NULL,
        city VARCHAR(255) NOT NULL,
        hours_per_week INT NOT NULL,
        cv_file_id VARCHAR(255),
        cv_file_name VARCHAR(255),
        available TINYINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Company admins table
    await promisePool.execute(`
      CREATE TABLE IF NOT EXISTS company_admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        telegram_id INT UNIQUE,
        name VARCHAR(255)
      )
    `);

    // Logs table
    await promisePool.execute(`
      CREATE TABLE IF NOT EXISTS logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        level VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        meta TEXT
      )
    `);

    console.log("🗄️ MySQL Database tables initialized");
  } catch (error) {
    console.error('MySQL connection failed. Bot will run with SQLite only:', error.message);
  }
}

// Initialize tables on module load
initMySQLTables();

module.exports = promisePool;
