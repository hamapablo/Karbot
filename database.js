const mysql = require('mysql2');

const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Pablo11@',
  database: 'karbot'
});

db.connect((err) => {
  if (err) {
    console.error('❌ MySQL connection failed:', err);
  } else {
    console.log('🗄️ MySQL connected');
    // Create database if not exists
    db.query('CREATE DATABASE IF NOT EXISTS karbot', (err) => {
      if (err) {
        console.error('Error creating database:', err);
      } else {
        // Use the database
        db.query('USE karbot', (err) => {
          if (err) {
            console.error('Error using database:', err);
          } else {
            console.log('🗄️ Database karbot selected');
            // Create tables if they don't exist
            db.query(`
              CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                telegram_id BIGINT UNIQUE,
                role VARCHAR(255),
                language VARCHAR(10) DEFAULT 'en',
                available TINYINT DEFAULT 0,
                latitude DECIMAL(10, 8),
                longitude DECIMAL(11, 8)
              )
            `, (err) => {
              if (err) console.error('Error creating users table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS employees (
                id INT AUTO_INCREMENT PRIMARY KEY,
                telegram_id BIGINT UNIQUE,
                full_name VARCHAR(255) NOT NULL,
                age INT NOT NULL,
                city VARCHAR(255) NOT NULL,
                hours_per_week INT NOT NULL,
                cv_file_id VARCHAR(255),
                cv_file_name VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
              )
            `, (err) => {
              if (err) console.error('Error creating employees table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS companies (
                id INT AUTO_INCREMENT PRIMARY KEY,
                telegram_id BIGINT UNIQUE,
                company_name VARCHAR(255) NOT NULL,
                industry VARCHAR(255) NOT NULL,
                city VARCHAR(255) NOT NULL,
                contact_person VARCHAR(255) NOT NULL,
                phone VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
              )
            `, (err) => {
              if (err) console.error('Error creating companies table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS company_admins (
                id INT AUTO_INCREMENT PRIMARY KEY,
                telegram_id BIGINT UNIQUE,
                name VARCHAR(255)
              )
            `, (err) => {
              if (err) console.error('Error creating company_admins table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS worker_profiles (
                id INT AUTO_INCREMENT PRIMARY KEY,
                telegram_id BIGINT UNIQUE,
                cv_file TEXT,
                verified TINYINT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
              )
            `, (err) => {
              if (err) console.error('Error creating worker_profiles table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS user_states (
                telegram_id BIGINT PRIMARY KEY,
                step VARCHAR(255),
                data TEXT
              )
            `, (err) => {
              if (err) console.error('Error creating user_states table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS ratings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                worker_id INT,
                company_id INT,
                rating INT,
                comment TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (worker_id) REFERENCES employees(id),
                FOREIGN KEY (company_id) REFERENCES companies(id)
              )
            `, (err) => {
              if (err) console.error('Error creating ratings table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS jobs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                company_id INT NOT NULL,
                title VARCHAR(255) NOT NULL,
                category VARCHAR(100) NOT NULL,
                description TEXT,
                city VARCHAR(255),
                salary VARCHAR(100),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (company_id) REFERENCES companies(id)
              )
            `, (err) => {
              if (err) console.error('Error creating jobs table:', err);
            });

            db.query(`
              CREATE TABLE IF NOT EXISTS job_applications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                job_id INT NOT NULL,
                worker_id INT NOT NULL,
                status VARCHAR(50) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (job_id) REFERENCES jobs(id),
                FOREIGN KEY (worker_id) REFERENCES employees(id)
              )
            `, (err) => {
              if (err) console.error('Error creating job_applications table:', err);
            });

            // Alter telegram_id to BIGINT for existing tables
            const tablesToAlter = ['users', 'employees', 'companies', 'company_admins', 'worker_profiles'];
            tablesToAlter.forEach(table => {
              db.query(`ALTER TABLE ${table} MODIFY COLUMN telegram_id BIGINT`, (err) => {
                if (err) console.log(`Error altering ${table}:`, err);
              });
            });

            // Add language column to users table if it doesn't exist
            db.query(`ALTER TABLE users ADD COLUMN language VARCHAR(10) DEFAULT 'en'`, (err) => {
              if (err) console.log('Error adding language column (may already exist):', err);
              else console.log('Language column added to users table');
            });
          }
        });
      }
    });
  }
});

module.exports = db;
