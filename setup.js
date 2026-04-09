const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Pablo11@'
});

db.connect((err) => {
  if (err) {
    console.error('Connection failed:', err);
  } else {
    db.query('CREATE DATABASE IF NOT EXISTS karbot', (err) => {
      if (err) {
        console.error('Error creating database:', err);
      } else {
        console.log('Database karbot created or already exists');
      }
      db.end();
    });
  }
});
