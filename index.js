require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');

const db = require('./database'); // MySQL connection
const sqlite3 = require('sqlite3').verbose();
const sqliteDb = new sqlite3.Database('./karbot.db');
const logger = require('./logger');
const { t, getUserLanguage, setUserLanguage } = require('./translations');

console.log("🤖 KarBot is running and waiting for messages...");

// Initialize bot with your token from .env file
const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

// MySQL tables are initialized in mysql.js

// Store user states for conversation flow
const userStates = {};

// Load user states from database on startup
db.query('SELECT * FROM user_states', (err, results) => {
  if (err) {
    console.error('Error loading user states:', err);
  } else {
    results.forEach(row => {
      userStates[row.telegram_id] = {
        step: row.step,
        data: JSON.parse(row.data || '{}')
      };
    });
    console.log('User states loaded from database');
  }
});

const ADMIN_IDS = [397903656];

// Helper function to reset user state
function resetUserState(chatId) {
  userStates[chatId] = {
    step: null,
    data: {}
  };
}

// Helper function to save user state to database
function saveUserState(chatId, state) {
  userStates[chatId] = state;
  db.query(
    `INSERT INTO user_states (telegram_id, step, data) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE step=?, data=?`,
    [chatId, state.step, JSON.stringify(state.data), state.step, JSON.stringify(state.data)],
    (err) => {
      if (err) console.error('Error saving user state:', err);
    }
  );
}

// Check if user is admin
function isAdmin(chatId) {
  return new Promise((resolve, reject) => {
    db.query('SELECT * FROM company_admins WHERE telegram_id = ?', [chatId], (err, results) => {
      if (err) reject(err);
      else resolve(results.length > 0);
    });
  });
}

// Help command
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, `👉 *Help Menu*\n\nUse the buttons for navigation!`, { parse_mode: 'Markdown' });
});

// Admin statistics command
bot.onText(/\/stats/, async (msg) => {
  const chatId = msg.chat.id;

  try {
    const admin = await isAdmin(chatId);
    if (!admin) {
      bot.sendMessage(chatId, '❌ You are not authorized to view statistics.');
      return;
    }

    db.query('SELECT COUNT(*) as total FROM employees', (err, result) => {
      const totalEmployees = result[0].total;

      db.query('SELECT COUNT(*) as total FROM companies', (err, result) => {
        const totalCompanies = result[0].total;

        db.query('SELECT COUNT(*) as total FROM employees WHERE available = 1', (err, result) => {
          const availableWorkers = result[0].total;

          db.query('SELECT city, COUNT(*) as count FROM employees GROUP BY city ORDER BY count DESC LIMIT 10', (err, cities) => {
            let cityStats = '';
            if (cities && cities.length > 0) {
              cities.forEach(city => {
                cityStats += `🏙️ ${city.city}: ${city.count}\n`;
              });
            }

            db.query('SELECT language, COUNT(*) as count FROM users GROUP BY language', (err, langs) => {
              let langStats = '';
              if (langs && langs.length > 0) {
                langs.forEach(lang => {
                  const langName = lang.language === 'ku' ? 'کوردی' : 'English';
                  langStats += `${langName}: ${lang.count}\n`;
                });
              }

              const message = `📊 *KarBot Statistics*\n\n` +
                `👷 *Workers:*\nTotal: ${totalEmployees}\nAvailable: ${availableWorkers}\n\n` +
                `🏢 *Companies:*\nTotal: ${totalCompanies}\n\n` +
                `📍 *By City:*\n${cityStats || 'No data'}\n` +
                `🌐 *By Language:*\n${langStats || 'No data'}`;

              bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
            });
          });
        });
      });
    });
  } catch (error) {
    bot.sendMessage(chatId, 'Error retrieving statistics.');
  }
});

// Worker command
bot.onText(/\/worker/, (msg) => {
  const chatId = msg.chat.id;
  // Save user role to MySQL
  db.query(
    "INSERT INTO users (telegram_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role=?",
    [msg.from.id, 'worker', 'worker']
  );

  bot.sendMessage(chatId, "👷 *Worker Menu*\n\nChoose your profession or action:", {
    reply_markup: {
      keyboard: [
        ["👨‍💼 Office Worker", "👨‍🔧 Mechanic"],
        ["👨‍🍳 Chef", "👨‍🏫 Teacher"],
        ["🚗 Driver", "👥 Staff"],
        ["🟢 Available", "🔴 Not Available"],
        ["📝 Register", "🔍 Find Jobs"],
        ["📄 Add CV"],
        ["⬅️ Back to Start"]
      ],
      resize_keyboard: true
    },
    parse_mode: 'Markdown'
  });
});

// Company command
bot.onText(/\/company/, (msg) => {
  const chatId = msg.chat.id;
  // Save user role to MySQL
  db.query(
    "INSERT INTO users (telegram_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role=?",
    [msg.from.id, 'company', 'company']
  );

  bot.sendMessage(chatId, "🏢 *Company Menu*\n\nChoose an option:", {
    reply_markup: {
      keyboard: [
        ["📝 Register Company", "🔍 Find Workers"],
        ["🏢 My Company Info", "📋 My Jobs"],
        ["⬅️ Back to Start"]
      ],
      resize_keyboard: true
    },
    parse_mode: 'Markdown'
  });
});

// Profile command
bot.onText(/\/profile/, (msg) => {
  const chatId = msg.chat.id;

  db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
    const row = results[0];
    if (err) {
      bot.sendMessage(chatId, 'Error retrieving your information.');
    } else if (!row) {
      bot.sendMessage(chatId, 'You are not registered yet. Use /register to sign up!');
    } else {
      let message = `👤 *Your Information:*\n\n` +
        `📛 Name: ${row.full_name}\n` +
        `🎂 Age: ${row.age}\n` +
        `🏙️ City: ${row.city}\n` +
        `⏰ Hours/Week: ${row.hours_per_week}\n` +
        `📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`;

      bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

      if (row.cv_file_id) {
        bot.sendDocument(chatId, row.cv_file_id, {
          caption: `📄 Your CV: ${row.cv_file_name}`
        });
      }
    }
  });
});

// Jobs command
bot.onText(/\/jobs/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, "💼 *Job Menu*\n\nChoose an option:", {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "📝 Post a Job", callback_data: "post_job" },
          { text: "📋 My Jobs", callback_data: "my_jobs" }
        ],
        [
          { text: "👥 View Candidates", callback_data: "view_candidates" },
          { text: "⚙️ Settings", callback_data: "settings" }
        ],
        [
          { text: "⬅️ Back to Main", callback_data: "back_to_main" }
        ]
      ]
    },
    parse_mode: 'Markdown'
  });
});

// Settings command
bot.onText(/\/settings/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, "⚙️ *Settings*\n\nConfigure your preferences.\n\n*Feature coming soon!*", {
    parse_mode: 'Markdown'
  });
});

// Get ID command
bot.onText(/\/getid/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, `Your Telegram ID is: ${chatId}`);
});

// Setup first admin (only if no admins exist)
bot.onText(/\/setupadmin/, async (msg) => {
  const chatId = msg.chat.id;

  try {
    // Check if any admins exist
    db.query('SELECT COUNT(*) as count FROM company_admins', (err, results) => {
      if (err) {
        bot.sendMessage(chatId, 'Error checking admin status.');
        return;
      }

      const row = results[0];
      if (row.count > 0) {
        bot.sendMessage(chatId, '❌ Admins already exist. Use /addadmin to add more.');
        return;
      }

      // Add the user as the first admin
      db.query('INSERT INTO company_admins (telegram_id) VALUES (?)', [chatId], function (err) {
        if (err) {
          bot.sendMessage(chatId, 'Error setting up admin.');
        } else {
          bot.sendMessage(chatId, `✅ You are now the first admin! ID: ${chatId}\n\nYou can now use /viewall, /search, and /addadmin.`);
        }
      });
    });
  } catch (error) {
    bot.sendMessage(chatId, 'Error setting up admin.');
  }
});

// Start command with language selection
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;

  bot.sendMessage(
    chatId,
    "🤖 KarBot - بۆ کاربۆت\n\nWelcome! / بەخێربێت!\n\nChoose your language / زمانەکەت هەڵبژێرە:",
    {
      reply_markup: {
        keyboard: [
          ["🇬🇧 English", "🇹🇯 کوردی"]
        ],

        resize_keyboard: true,
        one_time_keyboard: false
      }
    }
  );
});

// Register command
bot.onText(/\/register/, (msg) => {
  const chatId = msg.chat.id;
  logger.info('User initiated registration', { chatId, command: '/register' });

  // Check if already registered
  db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
    if (err) {
      logger.error('Registration check failed', { chatId, error: err.message });
      bot.sendMessage(chatId, '❌ Database error. Please try again later.');
      return;
    }
    const row = results[0];
    logger.info('Registration check complete', { chatId, isRegistered: !!row });
    if (row) {
      logger.info('User already registered', { chatId });
      bot.sendMessage(chatId,
        `You are already registered! ✅\n\n` +
        `Use /myinfo to view your information or /update to change it.`
      );
    } else {
      resetUserState(chatId);
      userStates[chatId].step = 'name';
      bot.sendMessage(chatId, `Let's get you registered! 📝\n\nPlease enter your *full name*:`,
        { parse_mode: 'Markdown' });
    }
  });
});

// Update command
bot.onText(/\/update/, (msg) => {
  const chatId = msg.chat.id;

  db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
    const row = results[0];
    if (!row) {
      bot.sendMessage(chatId, `You need to register first! Use /register`);
    } else {
      // Delete old record
      db.query('DELETE FROM employees WHERE telegram_id = ?', [chatId], (err) => {
        if (!err) {
          resetUserState(chatId);
          userStates[chatId].step = 'name';
          bot.sendMessage(chatId, `Let's update your information! 📝\n\nPlease enter your *full name*:`,
            { parse_mode: 'Markdown' });
        }
      });
    }
  });
});

// My info command
bot.onText(/\/myinfo/, async (msg) => {
  const chatId = msg.chat.id;

  // Get user's language preference
  const lang = await getUserLanguage(chatId);

  db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
    const row = results[0];
    if (err) {
      bot.sendMessage(chatId, t('errorOccurred', lang));
    } else if (!row) {
      bot.sendMessage(chatId, t('notRegistered', lang));
    } else {
      // Use translation based on user's language
      const message = t('yourInformation', lang, {
        name: row.full_name,
        age: row.age,
        city: row.city,
        hours: row.hours_per_week,
        date: new Date(row.created_at).toLocaleDateString()
      });

      bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

      if (row.cv_file_id) {
        bot.sendDocument(chatId, row.cv_file_id, {
          caption: t('yourCV', lang, { filename: row.cv_file_name })
        });
      }
    }
  });
});

// Company info command
bot.onText(/\/companyinfo/, (msg) => {
  const chatId = msg.chat.id;

  db.query('SELECT * FROM companies WHERE telegram_id = ?', [chatId], (err, results) => {
    const row = results[0];
    if (err) {
      bot.sendMessage(chatId, 'Error retrieving your company information.');
    } else if (!row) {
      bot.sendMessage(chatId, 'Your company is not registered yet. Use the Company button to register!');
    } else {
      let message = `🏢 *Your Company Information:*\n\n` +
        `🏭 Company: ${row.company_name}\n` +
        `🏭 Industry: ${row.industry}\n` +
        `🏙️ City: ${row.city}\n` +
        `👤 Contact Person: ${row.contact_person}\n` +
        `📞 Phone: ${row.phone || 'Not provided'}\n` +
        `📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`;

      bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    }
  });
});

// View all employees (admin only)
bot.onText(/\/viewall/, async (msg) => {
  const chatId = msg.chat.id;

  try {
    const admin = await isAdmin(chatId);
    if (!admin) {
      bot.sendMessage(chatId, '❌ You are not authorized to view employee data.');
      return;
    }

    db.query('SELECT * FROM employees ORDER BY created_at DESC', (err, results) => {
      if (err) {
        bot.sendMessage(chatId, 'Error retrieving employee data.');
      } else if (results.length === 0) {
        bot.sendMessage(chatId, 'No employees registered yet.');
      } else {
        bot.sendMessage(chatId, `📊 *Total Employees: ${results.length}*\n\nSending individual profiles...`,
          { parse_mode: 'Markdown' });

        results.forEach((row, index) => {
          setTimeout(() => {
            let message = `👤 *Employee #${index + 1}*\n\n` +
              `📛 Name: ${row.full_name}\n` +
              `🎂 Age: ${row.age}\n` +
              `🏙️ City: ${row.city}\n` +
              `⏰ Hours/Week: ${row.hours_per_week}\n` +
              `📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`;

            bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

            if (row.cv_file_id) {
              bot.sendDocument(chatId, row.cv_file_id, {
                caption: `📄 CV of ${row.full_name}`
              });
            }
          }, index * 500); // Delay to avoid hitting rate limits
        });
      }
    });
  } catch (error) {
    bot.sendMessage(chatId, 'Error checking authorization.');
  }
});

// Search employees
bot.onText(/\/search (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const searchTerm = match[1];

  try {
    const admin = await isAdmin(chatId);
    if (!admin) {
      bot.sendMessage(chatId, '❌ You are not authorized to search employee data.');
      return;
    }

    db.query(
      `SELECT * FROM employees WHERE
       full_name LIKE ? OR
       city LIKE ?
       ORDER BY created_at DESC`,
      [`%${searchTerm}%`, `%${searchTerm}%`],
      (err, results) => {
        if (err) {
          bot.sendMessage(chatId, 'Error searching employees.');
        } else if (results.length === 0) {
          bot.sendMessage(chatId, `No employees found matching "${searchTerm}"`);
        } else {
          bot.sendMessage(chatId, `🔍 Found ${results.length} employee(s):\n`,
            { parse_mode: 'Markdown' });

          results.forEach((row, index) => {
            setTimeout(() => {
              let message = `👤 *${row.full_name}*\n` +
                `🎂 Age: ${row.age}\n` +
                `🏙️ City: ${row.city}\n` +
                `⏰ Hours/Week: ${row.hours_per_week}`;

              bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

              if (row.cv_file_id) {
                bot.sendDocument(chatId, row.cv_file_id);
              }
            }, index * 500);
          });
        }
      }
    );
  } catch (error) {
    bot.sendMessage(chatId, 'Error checking authorization.');
  }
});

// Add admin (only the first admin can add)
bot.onText(/\/addadmin (\d+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const newAdminId = parseInt(match[1]);

  try {
    const admin = await isAdmin(chatId);
    if (!admin) {
      bot.sendMessage(chatId, '❌ You are not authorized to add admins.');
      return;
    }

    // Check if this is the first admin (smallest ID)
    db.query('SELECT telegram_id FROM company_admins ORDER BY id ASC LIMIT 1', (err, results) => {
      const row = results[0];
      if (err) {
        bot.sendMessage(chatId, 'Error checking admin status.');
        return;
      }

      if (row.telegram_id !== chatId) {
        bot.sendMessage(chatId, '❌ Only the first admin can add new admins.');
        return;
      }

      db.query('INSERT OR IGNORE INTO company_admins (telegram_id) VALUES (?)', [newAdminId], function (err) {
        if (err) {
          bot.sendMessage(chatId, 'Error adding admin.');
        } else if (this.changes === 0) {
          bot.sendMessage(chatId, 'This user is already an admin.');
        } else {
          bot.sendMessage(chatId, `✅ Admin added successfully! ID: ${newAdminId}`);
        }
      });
    });
  } catch (error) {
    bot.sendMessage(chatId, 'Error checking authorization.');
  }
});



// Admin command to view pending CVs
bot.onText(/\/admin/, (msg) => {
  if (!ADMIN_IDS.includes(msg.from.id)) {
    return bot.sendMessage(msg.chat.id, "❌ Access denied");
  }

  db.query(
    "SELECT * FROM worker_profiles WHERE verified = 0",
    (err, results) => {
      if (results.length === 0) {
        return bot.sendMessage(msg.chat.id, "✅ No pending CVs");
      }

      results.forEach(worker => {
        bot.sendMessage(
          msg.chat.id,
          `🆔 ${worker.telegram_id}\n📄 CV: ${worker.cv_file}`,
          {
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: "✅ Approve",
                    callback_data: `approve_${worker.telegram_id}`
                  },
                  {
                    text: "❌ Reject",
                    callback_data: `reject_${worker.telegram_id}`
                  }
                ]
              ]
            }
          }
        );
      });
    }
  );
});

// Handle messages for registration flow
bot.on('message', (msg) => {
  const chatId = msg.chat.id;

  // Skip if it's a command
  if (msg.text && msg.text.startsWith('/')) return;

  const text = msg.text;

  if (text === "📝 Register") {
    db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (row) {
        bot.sendMessage(chatId,
          `You are already registered! ✅\n\n` +
          `Use /myinfo to view your information or /update to change it.`
        );
      } else {
        resetUserState(chatId);
        userStates[chatId].step = 'name';
        bot.sendMessage(chatId, `Let's get you registered! 📝\n\nPlease enter your *full name*:`,
          { parse_mode: 'Markdown' });
      }
    });
  }

  if (text === "👤 My Info") {
    db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (err) {
        bot.sendMessage(chatId, 'Error retrieving your information.');
      } else if (!row) {
        bot.sendMessage(chatId, 'You are not registered yet. Use /register to sign up!');
      } else {
        let message = `👤 *Your Information:*\n\n` +
          `📛 Name: ${row.full_name}\n` +
          `🎂 Age: ${row.age}\n` +
          `🏙️ City: ${row.city}\n` +
          `⏰ Hours/Week: ${row.hours_per_week}\n` +
          `📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`;

        bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

        if (row.cv_file_id) {
          bot.sendDocument(chatId, row.cv_file_id, {
            caption: `📄 Your CV: ${row.cv_file_name}`
          });
        }
      }
    });
  }

  if (text === "👷 Worker") {
    // Save user role to MySQL
    db.query(
      "INSERT INTO users (telegram_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role=?",
      [msg.from.id, 'worker', 'worker']
    );

    bot.sendMessage(chatId, "👷 *Worker Menu*\n\nChoose your profession or action:", {
      reply_markup: {
        keyboard: [
          ["👨‍💼 Office Worker", "👨‍🔧 Mechanic"],
          ["👨‍🍳 Chef", "👨‍🏫 Teacher"],
          ["🚗 Driver", "👥 Staff"],
          ["🟢 Available", "🔴 Not Available"],
          ["📝 Register as Worker", "🔍 Find Jobs"],
          ["📄 Add CV"],
          ["⬅️ Back to Start"]
        ],
        resize_keyboard: true
      },
      parse_mode: 'Markdown'
    });
  }

  if (text === "📄 Add CV") {
    userStates[msg.from.id] = "add_cv";
    bot.sendMessage(chatId, "📄 Please upload your CV (PDF or DOC). Or type 'skip' if you don't have one right now.");
  }

  // Handle skip for add_cv state
  if (userStates[chatId] === "add_cv" && msg.text && msg.text.toLowerCase() === 'skip') {
    userStates[chatId] = null;
    bot.sendMessage(chatId, "CV upload skipped.");
    return;
  }

  if (text === "📝 Register as Worker") {
    db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (row) {
        bot.sendMessage(chatId,
          `You are already registered! ✅\n\n` +
          `Use /myinfo to view your information or /update to change it.`
        );
      } else {
        resetUserState(chatId);
        userStates[chatId].step = 'name';
        bot.sendMessage(chatId, `Let's get you registered! 📝\n\nPlease enter your *full name*:`,
          { parse_mode: 'Markdown' });
      }
    });
  }

  // Language selection handlers
  if (text === "🇬🇧 English" || text === "English") {
    setUserLanguage(chatId, 'en');
    bot.sendMessage(chatId, "✅ Language set to English!\n\nWelcome to KarBot! 🤖\n\nChoose your role:",
      {
        reply_markup: {
        keyboard: [
          [t('worker', 'en'), t('company', 'en')],
          [t('futureWork', 'en')]
        ],



          resize_keyboard: true
        }
      }
    );
    return;
  }

  if (text === "🇹🇯 کوردی" || text === "کوردی" || text === "Kurdish") {
    setUserLanguage(chatId, 'ku');
    bot.sendMessage(chatId, "✅ زمانەکەت کوردییە!\n\nبەخێربێت بۆ کاربۆت! 🤖\n\nڕۆڵەکەت هەڵبژێرە:",
      {
        reply_markup: {
        keyboard: [
          [t('worker', 'ku'), t('company', 'ku')],
          [t('futureWork', 'ku')]
        ],



          resize_keyboard: true
        }
      }
    );
    return;
  }

  // Kurdish Worker button
  if (text === "👷 کارکەر") {
    db.query(
      "INSERT INTO users (telegram_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role=?",
      [msg.from.id, 'worker', 'worker']
    );
    bot.sendMessage(chatId, "👷 *مینیوی کارکەر*\n\nپیشە یان کارێک هەڵبژێرە:", {
      reply_markup: {
        keyboard: [
          ["👨‍💼 کارمەندی ئۆفیس", "👨‍🔧 میکانیک"],
          ["👨‍🍳 شێف", "👨‍🏫 مامۆستا"],
          ["🚗 شوفێر", "👥 ستاف"],
          ["🟢 بەردەست", "🔴 بەردەست نییە"],
          ["📝 تۆمارکردن", "🔍 کار بدۆزەرەوە"],
          ["📄 CV زیادبکە", "⬅️ بگەڕێرەوە"]
        ],
        resize_keyboard: true
      },
      parse_mode: 'Markdown'
    });
    return;
  }

  // Kurdish Company button
  if (text === "🧪 Future Work") {
    bot.sendMessage(chatId, "🧪 *Future Features*\n\nChoose a service:", {
      parse_mode: 'Markdown',
      reply_markup: {
        keyboard: [
          ["🍕 Deliver Food", "🚨 Emergency"],
          ["⬅️ Back"]
        ],
        resize_keyboard: true
      }
    });
    return;
  }

  if (text === "🏢 کۆمپانیا") {
    db.query(
      "INSERT INTO users (telegram_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role=?",
      [msg.from.id, 'company', 'company']
    );
    bot.sendMessage(chatId, "🏢 *مینیوی کۆمپانیا*\n\nهەڵبژاردەیەک هەڵبژێرە:", {
      reply_markup: {
        keyboard: [
          ["📝 تۆمارکردنی کۆمپانیا", "🔍 کارکەر بدۆزەرەوە"],
          ["🏢 زانیاری کۆمپانیاکەم", "📋 کارەکانم"],
          ["⬅️ بگەڕێرەوە"]
        ],
        resize_keyboard: true
      },
      parse_mode: 'Markdown'
    });
    return;
  }

  // Kurdish profession buttons
  if (text === "👨‍💼 کارمەندی ئۆفیس") {
    bot.sendMessage(chatId, "👨‍💼 *کارمەندی ئۆفیس*\n\nکارە بەردەستەکان:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 هیچ کارکەرێک نەدۆزرایەوە.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️شار: ${row.city}\n⏰ کات: ${row.hours_per_week} کاتژمێر لە هەفتە`);
        });
      }
    });
  }

  if (text === "👨‍🔧 میکانیک") {
    bot.sendMessage(chatId, "👨‍🔧 *میکانیک*\n\nکارە بەردەستەکان:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 هیچ کارکەرێک نەدۆزرایەوە.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️شار: ${row.city}\n⏰ کات: ${row.hours_per_week} کاتژمێر لە هەفتە`);
        });
      }
    });
  }

  if (text === "👨‍🍳 شێف") {
    bot.sendMessage(chatId, "👨‍🍳 *شێف*\n\nکارە بەردەستەکان:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 هیچ کارکەرێک نەدۆزرایەوە.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️شار: ${row.city}\n⏰ کات: ${row.hours_per_week} کاتژمێر لە هەفتە`);
        });
      }
    });
  }

  if (text === "👨‍🏫 مامۆستا") {
    bot.sendMessage(chatId, "👨‍🏫 *مامۆستا*\n\nکارە بەردەستەکان:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 هیچ کارکەرێک نەدۆزرایەوە.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️شار: ${row.city}\n⏰ کات: ${row.hours_per_week} کاتژمێر لە هەفتە`);
        });
      }
    });
  }

  if (text === "🟢 بەردەست") {
    db.query("UPDATE employees SET available = 1 WHERE telegram_id = ?", [msg.from.id]);
    bot.sendMessage(chatId, "🟢 ئێستا بەردەستیت بۆ کار");
  }

  if (text === "🔴 بەردەست نییە") {
    db.query("UPDATE employees SET available = 0 WHERE telegram_id = ?", [msg.from.id]);
    bot.sendMessage(chatId, "🔴 ئێستا بەردەست نیت");
  }

  if (text === "🔍 کار بدۆزەرەوە") {
    bot.sendMessage(chatId, "🔍 *گەڕان بەدوای کاردا...*", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM jobs ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 هیچ کارێک نەدۆزرایەوە.");
      } else {
        results.forEach((job) => {
          bot.sendMessage(chatId, `💼 ${job.title}\n📝 ${job.description || ''}\n🏙️شار: ${job.city || ''}\n💰 مووچە: ${job.salary || ''}`);
        });
      }
    });
  }

  if (text === "📝 تۆمارکردن") {
    db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (row) {
        bot.sendMessage(chatId, "تۆ پێشتر تۆمارکراویت! ✅\n\n/Myinfo بۆ بینین.");
      } else {
        resetUserState(chatId);
        userStates[chatId].step = 'name';
        bot.sendMessage(chatId, "تۆمارکردنەکەت دەست پێبکەین! 📝\n\nتکایە ناوی تەواوت بنووسە:", { parse_mode: 'Markdown' });
      }
    });
  }

  if (text === "📄 CV زیادبکە") {
    userStates[msg.from.id] = "add_cv";
    bot.sendMessage(chatId, "📄 تکایە CVـی خۆت بنووسە (PDF یان DOC). یان 'skip' بنووسە.");
  }

  if (text === "⬅️ بگەڕێرەوە") {
    bot.sendMessage(chatId, "🤖 کاربۆت\n\nبگەڕێرەوە بۆ سەرەتا:", {
      reply_markup: {
        keyboard: [
          ["👷 کارکەر", "🏢 کۆمپانیا"]
        ],
        resize_keyboard: true
      }
    });
    return;
  }

  // Sub-menu handlers - Step 4
  if (text === "🚨 Emergency" || text === "🚨 ئەمەرجەنسی") {
    getUserLanguage(chatId).then((lang) => {
      bot.sendMessage(chatId, `*🚨 EMERGENCY NUMBERS 🚨*\n\n` +
        `📞 Police: ${t('police', lang) || '122'}\n` +
        `🚑 Ambulance: ${t('ambulance', lang) || '104'}\n` +
        `🔥 Fire: ${t('fire', lang) || '115'}\n` +
        `🏥 Hospital: ${t('hospital', lang) || '119'}\n\n` +
        `*Admin Support:*\n👨‍💼 @Hama_Pablo`, {
        reply_markup: {
            inline_keyboard: [
            [{ text: t('police', lang), url: 'tel:+122' }],
            [{ text: t('ambulance', lang), url: 'tel:+104' }],
            [{ text: t('fire', lang), url: 'tel:+115' }],
            [{ text: t('hospital', lang), url: 'tel:+119' }],
            [{ text: '👨‍💼 Admin Support @Hama_Pablo', url: 'https://t.me/Hama_Pablo' }]
          ]
        },
        parse_mode: 'Markdown'
      });
    });
    return;
  }

  if (text === "⬅️ Back" || text === "⬅️ بگەڕێرەوە") {
    getUserLanguage(chatId).then((lang) => {
      bot.sendMessage(chatId, t('welcome', lang), {
        reply_markup: {
          keyboard: [
            [t('worker', lang), t('company', lang)],
            [t('futureWork', lang)]
          ],
          resize_keyboard: true
        },
        parse_mode: 'Markdown'
      });
    });
    return;
  }

  // Kurdish company buttons
  if (text === "📝 تۆمارکردنی کۆمپانیا") {
    db.query('SELECT * FROM companies WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (row) {
        bot.sendMessage(chatId, "کۆمپانیاکەت پێشتر تۆمارکراوە! ✅");
      } else {
        resetUserState(chatId);
        userStates[chatId].step = 'company_name';
        bot.sendMessage(chatId, "کۆمپانیاکەت تۆماربکەین! 🏢\n\nتکایە ناوی کۆمپانیاکەت بنووسە:", { parse_mode: 'Markdown' });
      }
    });
  }

  if (text === "🔍 کارکەر بدۆزەرەوە") {
    bot.sendMessage(chatId, "🔍 *گەڕان بەدوای کارکەراندا...*", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 20', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 هیچ کارکەرێک نەدۆزرایەوە.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️شار: ${row.city}\n⏰ کات: ${row.hours_per_week} کاتژمێر لە هەفتە`);
        });
      }
    });
  }

  if (text === "🏢 زانیاری کۆمپانیاکەم") {
    db.query('SELECT * FROM companies WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (err || !row) {
        bot.sendMessage(chatId, "کۆمپانیاکەت تۆمارنەکراوە.");
      } else {
        bot.sendMessage(chatId, `🏢 *زانیاری کۆمپانیاکەت:*\n\n🏭 ناو: ${row.company_name}\n🏭 بوار: ${row.industry}\n🏙️شار: ${row.city}\n👤 کەسی پەیوەندیکەر: ${row.contact_person}\n📞 فۆن: ${row.phone || 'نەدراوە'}`);
      }
    });
  }

  if (text === "📋 کارەکانم") {
    db.query('SELECT * FROM companies WHERE telegram_id = ?', [chatId], (err, results) => {
      const company = results[0];
      if (!company) {
        bot.sendMessage(chatId, "تۆ کۆمپانیایەکت تۆمارنەکردووە.");
      } else {
        db.query('SELECT * FROM jobs WHERE company_id = ? ORDER BY created_at DESC', [company.id], (err, jobs) => {
          if (err || jobs.length === 0) {
            bot.sendMessage(chatId, "هیچ کارێکت بڵاوانەکردووە.");
          } else {
            jobs.forEach((job) => {
              bot.sendMessage(chatId, `💼 ${job.title}\n📝 ${job.description || ''}\n🏙️شار: ${job.city || ''}`);
            });
          }
        });
      }
    });
  }

  // English profession buttons - now working!
  if (text === "👨‍💼 Office Worker") {
    bot.sendMessage(chatId, "👨‍💼 *Office Worker*\n\nAvailable office worker positions:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 No workers found.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️ City: ${row.city}\n⏰ Hours: ${row.hours_per_week}/week`);
        });
      }
    });
  }

  if (text === "👨‍🔧 Mechanic") {
    bot.sendMessage(chatId, "👨‍🔧 *Mechanic*\n\nAvailable mechanic positions:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 No workers found.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️ City: ${row.city}\n⏰ Hours: ${row.hours_per_week}/week`);
        });
      }
    });
  }

  if (text === "👨‍🍳 Chef") {
    bot.sendMessage(chatId, "👨‍🍳 *Chef*\n\nAvailable chef positions:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 No workers found.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️ City: ${row.city}\n⏰ Hours: ${row.hours_per_week}/week`);
        });
      }
    });
  }

  if (text === "👨‍🏫 Teacher") {
    bot.sendMessage(chatId, "👨‍🏫 *Teacher*\n\nAvailable teacher positions:", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 10', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 No workers found.");
      } else {
        results.forEach((row) => {
          bot.sendMessage(chatId, `👤 ${row.full_name}\n🏙️ City: ${row.city}\n⏰ Hours: ${row.hours_per_week}/week`);
        });
      }
    });
  }

  if (text === "🟢 Available") {
    db.query(
      "UPDATE employees SET available = 1 WHERE telegram_id = ?",
      [msg.from.id]
    );

    bot.sendMessage(chatId, "🟢 You are now AVAILABLE for work");
  }

  if (text === "🔴 Not Available") {
    db.query(
      "UPDATE employees SET available = 0 WHERE telegram_id = ?",
      [msg.from.id]
    );

    bot.sendMessage(chatId, "🔴 You are now NOT available");
  }

  if (text === "🍕 Deliver Food") {
    bot.sendMessage(chatId, "🍕 *Food Delivery*\n\nOpen dashboard:", {
      reply_markup: {
        inline_keyboard: [[
          { text: "📱 Dashboard", url: "https://incomparable-cuchufli-58602f.netlify.app/" }
        ]]
      }
    });
    return;
  }

  if (text === "🚗 Driver") {
    bot.sendMessage(chatId, "🚗 *Driver Menu*\n\nChoose an option:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "🚛 Find Transport Jobs", callback_data: "find_transport_jobs" },
            { text: "📋 My Trips", callback_data: "my_trips" }
          ],
          [
            { text: "👤 My Profile", callback_data: "my_profile" },
            { text: "⚙️ Settings", callback_data: "settings" }
          ],
          [
            { text: "⬅️ Back to Main", callback_data: "back_to_main" }
          ]
        ]
      },
      parse_mode: 'Markdown'
    });
  }

  if (text === "👥 Staff") {
    bot.sendMessage(chatId, "👥 *Staff Menu*\n\nChoose an option:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "🏢 Find Staff Positions", callback_data: "find_staff_positions" },
            { text: "📋 My Applications", callback_data: "my_applications" }
          ],
          [
            { text: "👤 My Profile", callback_data: "my_profile" },
            { text: "⚙️ Settings", callback_data: "settings" }
          ],
          [
            { text: "⬅️ Back to Main", callback_data: "back_to_main" }
          ]
        ]
      },
      parse_mode: 'Markdown'
    });
  }

  if (text === "💼 Job") {
    bot.sendMessage(chatId, "💼 *Job Menu*\n\nChoose an option:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📝 Post a Job", callback_data: "post_job" },
            { text: "📋 My Jobs", callback_data: "my_jobs" }
          ],
          [
            { text: "👥 View Candidates", callback_data: "view_candidates" },
            { text: "⚙️ Settings", callback_data: "settings" }
          ],
          [
            { text: "⬅️ Back to Main", callback_data: "back_to_main" }
          ]
        ]
      },
      parse_mode: 'Markdown'
    });
  }

  if (text === "💰 Budget") {
    bot.sendMessage(chatId, "💰 *Budget Menu*\n\nChoose an option:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📊 View Budget", callback_data: "view_budget" },
            { text: "💸 Manage Expenses", callback_data: "manage_expenses" }
          ],
          [
            { text: "📈 Reports", callback_data: "reports" },
            { text: "⚙️ Settings", callback_data: "settings" }
          ],
          [
            { text: "⬅️ Back to Main", callback_data: "back_to_main" }
          ]
        ]
      },
      parse_mode: 'Markdown'
    });
  }

  if (text === "📊 Accountant") {
    bot.sendMessage(chatId, "📊 *Accountant Menu*\n\nChoose an option:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📊 Financial Reports", callback_data: "financial_reports" },
            { text: "💰 Budget Analysis", callback_data: "budget_analysis" }
          ],
          [
            { text: "📈 Trends", callback_data: "trends" },
            { text: "⚙️ Settings", callback_data: "settings" }
          ],
          [
            { text: "⬅️ Back to Main", callback_data: "back_to_main" }
          ]
        ]
      },
      parse_mode: 'Markdown'
    });
  }

  // Handle sub-menu options
  if (text === "🔍 Find Jobs") {
    bot.sendMessage(chatId, "🔍 *Find Jobs*\n\nHere you can browse available job opportunities.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📋 My Applications") {
    bot.sendMessage(chatId, "📋 *My Applications*\n\nView your job applications.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "🚛 Find Transport Jobs") {
    bot.sendMessage(chatId, "🚛 *Find Transport Jobs*\n\nBrowse available transport jobs.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📋 My Trips") {
    bot.sendMessage(chatId, "📋 *My Trips*\n\nView your completed trips.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "🏢 Find Staff Positions") {
    bot.sendMessage(chatId, "🏢 *Find Staff Positions*\n\nBrowse staff positions.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📝 Post a Job") {
    bot.sendMessage(chatId, "📝 *Post a Job*\n\nCreate a new job posting.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📋 My Jobs") {
    bot.sendMessage(chatId, "📋 *My Jobs*\n\nView your posted jobs.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "👥 View Candidates") {
    bot.sendMessage(chatId, "👥 *View Candidates*\n\nBrowse job applicants.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📊 View Budget") {
    bot.sendMessage(chatId, "📊 *View Budget*\n\nCheck your budget overview.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "💸 Manage Expenses") {
    bot.sendMessage(chatId, "💸 *Manage Expenses*\n\nTrack and manage expenses.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📈 Reports") {
    bot.sendMessage(chatId, "📈 *Reports*\n\nView financial reports.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📊 Financial Reports") {
    bot.sendMessage(chatId, "📊 *Financial Reports*\n\nDetailed financial analysis.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "💰 Budget Analysis") {
    bot.sendMessage(chatId, "💰 *Budget Analysis*\n\nAnalyze budget performance.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "📈 Trends") {
    bot.sendMessage(chatId, "📈 *Trends*\n\nView financial trends.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "⚙️ Settings") {
    bot.sendMessage(chatId, "⚙️ *Settings*\n\nConfigure your preferences.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "⬅️ Back to Main") {
    bot.sendMessage(chatId, "Main menu", {
      reply_markup: {
        keyboard: [
          ["📝 Register", "👤 My Info"],
          ["🏢 Company", "👷 Worker"],
          ["🚗 Driver", "👥 Staff"],
          ["💼 Job", "💰 Budget", "📊 Accountant"],
          ["⬅️ Back"]
        ],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    });
  }

  if (text === '🏢 Company') {
    // Save user role to MySQL
    db.query(
      "INSERT INTO users (telegram_id, role) VALUES (?, ?) ON DUPLICATE KEY UPDATE role=?",
      [msg.from.id, 'company', 'company']
    );

    bot.sendMessage(chatId, "🏢 *Company Menu*\n\nChoose an option:", {
      reply_markup: {
        keyboard: [
          ["📝 Register Company", "🔍 Find Workers"],
          ["🏢 My Company Info", "📋 My Jobs"],
          ["⬅️ Back to Start"]
        ],
        resize_keyboard: true
      },
      parse_mode: 'Markdown'
    });
  }

  if (text === '📝 Register Company') {
    // Check if already registered as company
    db.query('SELECT * FROM companies WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results[0];
      if (row) {
        bot.sendMessage(chatId,
          `Your company is already registered! ✅\n\n` +
          `Use /companyinfo to view your company information.`
        );
      } else {
        resetUserState(chatId);
        userStates[chatId].step = 'company_name';
        bot.sendMessage(chatId, `Let's register your company! 🏢\n\nPlease enter your *company name*:`,
          { parse_mode: 'Markdown' });
      }
    });
  }

  if (text === '🔍 Find Workers') {
    bot.sendMessage(chatId, "🔍 *Find Workers*\n\nSearching for available workers...", { parse_mode: 'Markdown' });
    db.query('SELECT * FROM employees WHERE available = 1 ORDER BY created_at DESC LIMIT 20', (err, results) => {
      if (err || results.length === 0) {
        bot.sendMessage(chatId, "😔 No available workers found.");
      } else {
        let count = 0;
        results.forEach((row) => {
          count++;
          bot.sendMessage(chatId, `👤 *Worker #${count}*\n\n📛 Name: ${row.full_name}\n🏙️ City: ${row.city}\n⏰ Hours/Week: ${row.hours_per_week}\n📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`,
            { parse_mode: 'Markdown' });
        });
        bot.sendMessage(chatId, `✅ Found ${count} available worker(s)!`);
      }
    });
  }

  if (text === '🏢 My Company Info') {
    db.query('SELECT * FROM companies WHERE telegram_id = ?', [chatId], (err, results) => {
      const row = results && results[0];
      if (err) {
        bot.sendMessage(chatId, 'Error retrieving your company information.');
      } else if (!row) {
        bot.sendMessage(chatId, 'Your company is not registered yet. Use "📝 Register Company" to register!');
      } else {
        let message = `🏢 *Your Company Information:*\n\n` +
          `🏭 Company: ${row.company_name}\n` +
          `🏭 Industry: ${row.industry}\n` +
          `🏙️ City: ${row.city}\n` +
          `👤 Contact Person: ${row.contact_person}\n` +
          `📞 Phone: ${row.phone || 'Not provided'}\n` +
          `📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`;

        bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
      }
    });
  }

  if (text === '📋 My Jobs') {
    bot.sendMessage(chatId, "📋 *My Jobs*\n\nView your posted jobs.\n\n*Feature coming soon!*", {
      parse_mode: 'Markdown'
    });
  }

  if (text === "⬅️ Back to Start") {
    bot.sendMessage(
      chatId,
      "Welcome to KarBot! 🤖\n\nChoose your role:",
      {
        reply_markup: {
          keyboard: [
            ["👷 Worker", "🏢 Company"]
          ],
          resize_keyboard: true,
          one_time_keyboard: false
        }
      }
    );
  }

  if (text === '⬅️ Back') {
    bot.sendMessage(chatId, "Welcome back to the main menu! 🤖\n\nChoose an option:", {
      reply_markup: {
        keyboard: [
          ["📝 Register", "👤 My Info"],
          ["🏢 Company", "👷 Worker"],
          ["🚗 Driver", "👥 Staff"],
          ["💼 Job", "💰 Budget", "📊 Accountant"],
          ["⬅️ Back"]
        ],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    });
    return;
  }

    if (!userStates[chatId] || !userStates[chatId].step) return;

    const state = userStates[chatId];

    logger.info('Processing state step', { chatId, step: state.step });

    switch (state.step) {

    case 'name':
      state.data.full_name = msg.text;
      state.step = 'age';
      saveUserState(chatId, state);
      bot.sendMessage(chatId, `Great! Now please enter your *age*:`, { parse_mode: 'Markdown' });
      break;

    case 'age':
      const age = parseInt(msg.text);
      if (isNaN(age) || age < 16 || age > 65) {
        bot.sendMessage(chatId, 'Please enter a valid age (16-65):');
        return;
      }
      logger.info('Age validated', { chatId, age });

      state.data.age = age;
      state.step = 'city';
      saveUserState(chatId, state);
      bot.sendMessage(chatId, `Perfect! What *city* do you live in?`, { parse_mode: 'Markdown' });
      break;

    case 'city':
      state.data.city = msg.text;
      state.step = 'hours';
      saveUserState(chatId, state);
      bot.sendMessage(chatId, `Nice! How many *hours per week* can you work?`, { parse_mode: 'Markdown' });
      break;

    case 'hours':
      const hours = parseInt(msg.text);
      if (isNaN(hours) || hours < 1 || hours > 60) {
        bot.sendMessage(chatId, 'Please enter valid hours per week (1-60):');
        return;
      }
      logger.info('Hours validated', { chatId, hours });

      state.data.hours_per_week = hours;
      state.step = 'cv';
      saveUserState(chatId, state);
      bot.sendMessage(chatId,
        `Almost done! 📄\n\n` +
        `Please upload your *CV* (as a document/file).\n\n` +
        `Or type "skip" if you don't have one right now.`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'cv':
      if (msg.text && msg.text.toLowerCase() === 'skip') {
        saveEmployee(chatId, state.data);
      } else {
        bot.sendMessage(chatId, 'Please upload your CV as a *document/file*, or type "skip".',
          { parse_mode: 'Markdown' });
      }
      break;

    case 'company_name':
      state.data.company_name = msg.text;
      state.step = 'industry';
      saveUserState(chatId, state);
      bot.sendMessage(chatId, `Great! What *industry* is your company in?`, { parse_mode: 'Markdown' });
      break;

    case 'industry':
      state.data.industry = msg.text;
      state.step = 'company_city';
      saveUserState(chatId, state);
      bot.sendMessage(chatId, `Perfect! What *city* is your company located in?`, { parse_mode: 'Markdown' });
      break;

    case 'company_city':
      state.data.city = msg.text;
      state.step = 'contact_person';
      saveUserState(chatId, state);
      bot.sendMessage(chatId, `Nice! Who is the *contact person* for your company?`, { parse_mode: 'Markdown' });
      break;

    case 'contact_person':
      state.data.contact_person = msg.text;
      state.step = 'phone';
      saveUserState(chatId, state);
      bot.sendMessage(chatId,
        `Almost done! 📞\n\n` +
        `Please enter your *phone number* (optional, type "skip" to skip):`,
        { parse_mode: 'Markdown' }
      );
      break;

    case 'phone':
      if (msg.text && msg.text.toLowerCase() === 'skip') {
        saveCompany(chatId, state.data);
      } else {
        state.data.phone = msg.text;
        saveCompany(chatId, state.data);
      }
      break;
  }
});

// Handle document uploads (CV)
bot.on('document', (msg) => {
  const chatId = msg.chat.id;
  const step = userStates[chatId] && userStates[chatId].step ? userStates[chatId].step : userStates[chatId];

  if (step === 'cv') {
    const state = userStates[chatId];
    state.data.cv_file_id = msg.document.file_id;
    state.data.cv_file_name = msg.document.file_name;

    saveEmployee(chatId, state.data);
  } else if (step === 'add_cv') {
    const fileId = msg.document.file_id;

    bot.getFile(fileId).then(file => {
      const filePath = file.file_path;

      db.query(
        `INSERT INTO worker_profiles (telegram_id, cv_file)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE cv_file=?`,
        [msg.from.id, filePath, filePath]
      );

      userStates[chatId] = null;

      bot.sendMessage(
        chatId,
        "✅ CV uploaded successfully.\n⏳ Waiting for admin verification."
      );
    });
  }
});

// Save employee to database
function saveEmployee(chatId, data) {
  db.query(
    `INSERT INTO employees (telegram_id, full_name, age, city, hours_per_week, cv_file_id, cv_file_name)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [chatId, data.full_name, data.age, data.city, data.hours_per_week, data.cv_file_id || null, data.cv_file_name || null],
    function (err, result) {
      if (err) {
        bot.sendMessage(chatId, '❌ Error saving your information. Please try again.');
        console.error(err);
      } else {
        bot.sendMessage(chatId,
          `✅ *Registration Complete!*\n\n` +
          `Your information has been saved successfully.\n\n` +
          `📛 Name: ${data.full_name}\n` +
          `🎂 Age: ${data.age}\n` +
          `🏙️ City: ${data.city}\n` +
          `⏰ Hours/Week: ${data.hours_per_week}\n` +
          `📄 CV: ${data.cv_file_id ? 'Uploaded ✓' : 'Not uploaded'}\n\n` +
          `Use /myinfo to view your profile anytime!`,
          { parse_mode: 'Markdown' }
        );
        resetUserState(chatId);
      }
    }
  );
}

// Save company to database
function saveCompany(chatId, data) {
  db.query(
    `INSERT INTO companies (telegram_id, company_name, industry, city, contact_person, phone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [chatId, data.company_name, data.industry, data.city, data.contact_person, data.phone || null],
    function (err, result) {
      if (err) {
        bot.sendMessage(chatId, '❌ Error saving your company information. Please try again.');
        console.error(err);
      } else {
        bot.sendMessage(chatId,
          `✅ *Company Registration Complete!*\n\n` +
          `Your company information has been saved successfully.\n\n` +
          `🏭 Company: ${data.company_name}\n` +
          `🏭 Industry: ${data.industry}\n` +
          `🏙️ City: ${data.city}\n` +
          `👤 Contact Person: ${data.contact_person}\n` +
          `📞 Phone: ${data.phone || 'Not provided'}\n\n` +
          `Use /companyinfo to view your company profile anytime!`,
          { parse_mode: 'Markdown' }
        );
        resetUserState(chatId);
      }
    }
  );
}

// Handle callback queries from inline keyboards
bot.on('callback_query', (query) => {
  const chatId = query.message.chat.id;
  const data = query.data;

  // Answer the callback query to remove loading state
  bot.answerCallbackQuery(query.id);

  if (data.startsWith("approve_")) {
    const workerId = data.split("_")[1];

    db.query(
      "UPDATE worker_profiles SET verified = 1 WHERE telegram_id = ?",
      [workerId]
    );

    bot.answerCallbackQuery(query.id);
    bot.sendMessage(query.message.chat.id, "✅ Worker approved");
  }

  if (data.startsWith("reject_")) {
    const workerId = data.split("_")[1];

    db.query(
      "DELETE FROM worker_profiles WHERE telegram_id = ?",
      [workerId]
    );

    bot.answerCallbackQuery(query.id);
    bot.sendMessage(query.message.chat.id, "❌ Worker rejected");
  }

  switch (data) {
    case 'find_jobs':
      bot.sendMessage(chatId, "🔍 *Find Jobs*\n\nHere you can browse available job opportunities.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'my_applications':
      bot.sendMessage(chatId, "📋 *My Applications*\n\nView your job applications.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'find_transport_jobs':
      bot.sendMessage(chatId, "🚛 *Find Transport Jobs*\n\nBrowse available transport jobs.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'my_trips':
      bot.sendMessage(chatId, "📋 *My Trips*\n\nView your completed trips.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'find_staff_positions':
      bot.sendMessage(chatId, "🏢 *Find Staff Positions*\n\nBrowse staff positions.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'post_job':
      bot.sendMessage(chatId, "📝 *Post a Job*\n\nCreate a new job posting.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'my_jobs':
      bot.sendMessage(chatId, "📋 *My Jobs*\n\nView your posted jobs.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'view_candidates':
      bot.sendMessage(chatId, "👥 *View Candidates*\n\nBrowse job applicants.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'view_budget':
      bot.sendMessage(chatId, "📊 *View Budget*\n\nCheck your budget overview.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'manage_expenses':
      bot.sendMessage(chatId, "💸 *Manage Expenses*\n\nTrack and manage expenses.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'reports':
      bot.sendMessage(chatId, "📈 *Reports*\n\nView financial reports.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'financial_reports':
      bot.sendMessage(chatId, "📊 *Financial Reports*\n\nDetailed financial analysis.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'budget_analysis':
      bot.sendMessage(chatId, "💰 *Budget Analysis*\n\nAnalyze budget performance.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'trends':
      bot.sendMessage(chatId, "📈 *Trends*\n\nView financial trends.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'my_profile':
      db.query('SELECT * FROM employees WHERE telegram_id = ?', [chatId], (err, results) => {
        const row = results[0];
        if (err) {
          bot.sendMessage(chatId, 'Error retrieving your information.');
        } else if (!row) {
          bot.sendMessage(chatId, 'You are not registered yet. Use /register to sign up!');
        } else {
          let message = `👤 *Your Profile:*\n\n` +
            `📛 Name: ${row.full_name}\n` +
            `🎂 Age: ${row.age}\n` +
            `🏙️ City: ${row.city}\n` +
            `⏰ Hours/Week: ${row.hours_per_week}\n` +
            `📅 Registered: ${new Date(row.created_at).toLocaleDateString()}`;

          bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });

          if (row.cv_file_id) {
            bot.sendDocument(chatId, row.cv_file_id, {
              caption: `📄 Your CV: ${row.cv_file_name}`
            });
          }
        }
      });
      break;

    case 'settings':
      bot.sendMessage(chatId, "⚙️ *Settings*\n\nConfigure your preferences.\n\n*Feature coming soon!*", {
        parse_mode: 'Markdown'
      });
      break;

    case 'back_to_main':
      bot.sendMessage(
        chatId,
        "Welcome to KarBot! 🤖\n\nChoose your role:",
        {
          reply_markup: {
            keyboard: [
              ["👷 Worker", "🏢 Company"]
            ],
            resize_keyboard: true,
            one_time_keyboard: false
          }
        }
      );
      break;
  }
});

// Error handling
bot.on('polling_error', (error) => {
  console.error('Polling error:', error);
});

console.log('Bot is running...');
