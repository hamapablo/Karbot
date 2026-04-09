const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const zlib = require('zlib');
const db = require('./database');

// Create logs directory if it doesn't exist
const fs = require('fs');
const path = require('path');
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create daily rotate file transport
const dailyRotateTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'karbot-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  zippedArchive: true, // Compress old log files
  format: logFormat
});

// Custom transport to store logs in database with compression
class DatabaseTransport extends winston.Transport {
  constructor(opts) {
    super(opts);
  }

  log(info, callback) {
    setImmediate(() => {
      this.emit('logged', info);
    });

    // Compress the message
    const compressedMessage = zlib.gzipSync(Buffer.from(info.message)).toString('base64');

    // Store in database
    db.query(
      'INSERT INTO logs (level, message, timestamp, meta) VALUES (?, ?, ?, ?)',
      [
        info.level,
        compressedMessage,
        info.timestamp,
        JSON.stringify(info.meta || {})
      ],
      (err) => {
        if (err) {
          console.error('Error storing log in database:', err);
        }
      }
    );

    callback();
  }
}

// Create logger
const logger = winston.createLogger({
  level: 'info',
  format: logFormat,
  transports: [
    dailyRotateTransport,
    new DatabaseTransport(),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

module.exports = logger;
