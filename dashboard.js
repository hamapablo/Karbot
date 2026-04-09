require('dotenv').config();
const express = require('express');
const compression = require('compression');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const NodeCache = require('node-cache');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable gzip compression for responses
app.use(compression());

// Serve static files
app.use(express.static('public'));

// Logs directory
const logsDir = path.join(__dirname, 'logs');

// Cache for decompressed logs (TTL: 10 minutes)
const logCache = new NodeCache({ stdTTL: 600, checkperiod: 60 });

// Get list of log files
app.get('/api/logs', (req, res) => {
  fs.readdir(logsDir, (err, files) => {
    if (err) {
      return res.status(500).json({ error: 'Unable to read logs directory' });
    }

    const logFiles = files.filter(file => file.endsWith('.log') || file.endsWith('.log.gz'));
    res.json(logFiles);
  });
});

// Get logs from database
app.get('/api/db-logs', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 100;
  const offset = (page - 1) * limit;

  db.query(
    'SELECT * FROM logs ORDER BY timestamp DESC LIMIT ? OFFSET ?',
    [limit, offset],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Unable to fetch logs from database' });
      }

      db.query('SELECT COUNT(*) as total FROM logs', [], (err, countRows) => {
        if (err) {
          return res.status(500).json({ error: 'Unable to count logs' });
        }

        const totalLogs = countRows[0].total;
        const totalPages = Math.ceil(totalLogs / limit);

        res.json({
          logs: rows,
          page,
          limit,
          totalLogs,
          totalPages
        });
      });
    }
  );
});

// Get log content from database with decompression
app.get('/api/db-logs-decompressed', (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 100;
  const offset = (page - 1) * limit;

  db.query(
    'SELECT * FROM logs ORDER BY timestamp DESC LIMIT ? OFFSET ?',
    [limit, offset],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Unable to fetch logs from database' });
      }

      // Decompress messages
      const decompressedLogs = rows.map(row => {
        try {
          const decompressedMessage = zlib.gunzipSync(Buffer.from(row.message, 'base64')).toString('utf8');
          return {
            id: row.id,
            level: row.level,
            message: decompressedMessage,
            timestamp: row.timestamp,
            meta: JSON.parse(row.meta || '{}')
          };
        } catch (decompressErr) {
          console.error('Error decompressing log message:', decompressErr);
          return {
            id: row.id,
            level: row.level,
            message: '[Error decompressing message]',
            timestamp: row.timestamp,
            meta: JSON.parse(row.meta || '{}')
          };
        }
      });

      db.query('SELECT COUNT(*) as total FROM logs', [], (err, countRows) => {
        if (err) {
          return res.status(500).json({ error: 'Unable to count logs' });
        }

        const totalLogs = countRows[0].total;
        const totalPages = Math.ceil(totalLogs / limit);

        res.json({
          logs: decompressedLogs,
          page,
          limit,
          totalLogs,
          totalPages
        });
      });
    }
  );
});

// Search logs
app.get('/api/search', (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Search query required' });
  }

  fs.readdir(logsDir, (err, files) => {
    if (err) {
      return res.status(500).json({ error: 'Unable to read logs directory' });
    }

    const logFiles = files.filter(file => file.endsWith('.log') || file.endsWith('.log.gz'));
    const results = [];

    let filesProcessed = 0;

    logFiles.forEach(filename => {
      const filePath = path.join(logsDir, filename);

      const processFile = (content) => {
        const lines = content.split('\n');
        const matchingLines = lines.filter(line =>
          line.toLowerCase().includes(query.toLowerCase())
        );

        if (matchingLines.length > 0) {
          results.push({
            filename,
            matches: matchingLines.length,
            lines: matchingLines.slice(0, 10) // Limit to first 10 matches
          });
        }

        filesProcessed++;
        if (filesProcessed === logFiles.length) {
          res.json(results);
        }
      };

      if (filename.endsWith('.gz')) {
        const gunzip = zlib.createGunzip();
        let content = '';

        fs.createReadStream(filePath)
          .pipe(gunzip)
          .on('data', chunk => content += chunk)
          .on('end', () => processFile(content));
      } else {
        fs.readFile(filePath, 'utf8', (err, content) => {
          if (!err) processFile(content);
          filesProcessed++;
        });
      }
    });
  });
});

// Basic Authentication Middleware
const basicAuth = require('express-basic-auth');

// Apply auth only to cpanel related routes
const cpanelAuth = basicAuth({
  users: { 'admin': 'admin' }, // Define Username and Password here
  challenge: true,
  unauthorizedResponse: 'Unauthorized access to CPanel'
});

// --- CPanel API Endpoints ---
app.get('/api/users', cpanelAuth, (req, res) => {
  db.query('SELECT * FROM users ORDER BY id DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/employees', cpanelAuth, (req, res) => {
  db.query('SELECT * FROM employees ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/companies', cpanelAuth, (req, res) => {
  db.query('SELECT * FROM companies ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/jobs', cpanelAuth, (req, res) => {
  db.query('SELECT * FROM jobs ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Dashboard Stats API
app.get('/api/stats', cpanelAuth, (req, res) => {
  const stats = {};
  db.query('SELECT COUNT(*) as total FROM users', (err, r) => {
    stats.totalUsers = r ? r[0].total : 0;
    db.query('SELECT COUNT(*) as total FROM employees', (err, r) => {
      stats.totalEmployees = r ? r[0].total : 0;
      db.query('SELECT COUNT(*) as total FROM companies', (err, r) => {
        stats.totalCompanies = r ? r[0].total : 0;
        db.query('SELECT COUNT(*) as total FROM jobs', (err, r) => {
          stats.totalJobs = r ? r[0].total : 0;
          db.query('SELECT COUNT(*) as total FROM employees WHERE available = 1', (err, r) => {
            stats.availableWorkers = r ? r[0].total : 0;
            db.query('SELECT city, COUNT(*) as count FROM employees GROUP BY city ORDER BY count DESC LIMIT 5', (err, r) => {
              stats.topCities = r || [];
              db.query('SELECT * FROM employees ORDER BY created_at DESC LIMIT 5', (err, r) => {
                stats.recentWorkers = r || [];
                db.query('SELECT * FROM companies ORDER BY created_at DESC LIMIT 5', (err, r) => {
                  stats.recentCompanies = r || [];
                  db.query('SELECT language, COUNT(*) as count FROM users GROUP BY language', (err, r) => {
                    stats.languages = r || [];
                    res.json(stats);
                  });
                });
              });
            });
          });
        });
      });
    });
  });
});

// CPanel Admin Dashboard
app.get('/cpanel', cpanelAuth, (req, res) => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>KarBot Admin CPanel</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { font-family: 'Inter', sans-serif; }
        body { background: #0f0f23; color: #e2e8f0; min-height: 100vh; }
        
        .sidebar { 
            height: 100vh; 
            background: linear-gradient(180deg, #1a1a3e 0%, #0f0f23 100%);
            border-right: 1px solid rgba(255,255,255,0.06);
            padding-top: 20px;
            position: fixed;
            width: 16.666%;
            overflow-y: auto;
        }
        .sidebar .logo { 
            font-size: 1.3rem; font-weight: 700; 
            background: linear-gradient(135deg, #667eea, #764ba2);
            -webkit-background-clip: text; -webkit-text-fill-color: transparent;
            text-align: center; margin-bottom: 30px;
        }
        .sidebar .nav-link { 
            color: #94a3b8; padding: 12px 20px; margin: 4px 12px; 
            border-radius: 10px; transition: all 0.3s ease; font-size: 0.9rem;
        }
        .sidebar .nav-link:hover { color: #fff; background: rgba(102,126,234,0.15); }
        .sidebar .nav-link.active { 
            color: #fff; 
            background: linear-gradient(135deg, rgba(102,126,234,0.3), rgba(118,75,162,0.3));
            box-shadow: 0 0 20px rgba(102,126,234,0.1);
        }
        
        .main-content { margin-left: 16.666%; padding: 30px 40px; }
        
        .page-header { 
            margin-bottom: 30px; padding-bottom: 20px;
            border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .page-header h2 { font-weight: 700; color: #fff; }
        .page-header .subtitle { color: #64748b; font-size: 0.9rem; }
        
        .stat-card { 
            background: rgba(255,255,255,0.03);
            border: 1px solid rgba(255,255,255,0.06);
            border-radius: 16px; padding: 24px; 
            transition: all 0.3s ease; position: relative; overflow: hidden;
        }
        .stat-card:hover { 
            transform: translateY(-4px);
            box-shadow: 0 12px 40px rgba(0,0,0,0.3);
            border-color: rgba(102,126,234,0.3);
        }
        .stat-card .icon { 
            width: 48px; height: 48px; border-radius: 12px;
            display: flex; align-items: center; justify-content: center;
            font-size: 1.4rem; margin-bottom: 16px;
        }
        .stat-card .number { font-size: 2rem; font-weight: 700; color: #fff; }
        .stat-card .label { color: #64748b; font-size: 0.85rem; margin-top: 4px; }
        .stat-card .glow {
            position: absolute; top: -50%; right: -50%;
            width: 100%; height: 100%;
            border-radius: 50%; opacity: 0.05;
        }
        
        .icon-blue { background: rgba(59,130,246,0.15); }
        .icon-green { background: rgba(16,185,129,0.15); }
        .icon-orange { background: rgba(245,158,11,0.15); }
        .icon-pink { background: rgba(236,72,153,0.15); }
        .icon-purple { background: rgba(139,92,246,0.15); }
        .glow-blue { background: radial-gradient(circle, #3b82f6, transparent); }
        .glow-green { background: radial-gradient(circle, #10b981, transparent); }
        .glow-orange { background: radial-gradient(circle, #f59e0b, transparent); }
        .glow-pink { background: radial-gradient(circle, #ec4899, transparent); }
        
        .card-section {
            background: rgba(255,255,255,0.03);
            border: 1px solid rgba(255,255,255,0.06);
            border-radius: 16px; padding: 24px; margin-top: 24px;
        }
        .card-section h5 { font-weight: 600; color: #fff; margin-bottom: 20px; }
        
        .activity-item {
            display: flex; align-items: center; padding: 12px 0;
            border-bottom: 1px solid rgba(255,255,255,0.04);
        }
        .activity-item:last-child { border-bottom: none; }
        .activity-avatar {
            width: 40px; height: 40px; border-radius: 10px;
            display: flex; align-items: center; justify-content: center;
            font-size: 1rem; margin-right: 14px; flex-shrink: 0;
        }
        .activity-info .name { font-weight: 500; color: #e2e8f0; font-size: 0.9rem; }
        .activity-info .detail { color: #64748b; font-size: 0.8rem; }
        
        .city-bar {
            display: flex; align-items: center; margin-bottom: 12px;
        }
        .city-bar .city-name { width: 100px; font-size: 0.85rem; color: #94a3b8; }
        .city-bar .bar-container { flex: 1; height: 8px; background: rgba(255,255,255,0.06); border-radius: 4px; margin: 0 12px; }
        .city-bar .bar-fill { height: 100%; border-radius: 4px; transition: width 1s ease; }
        .city-bar .bar-count { font-size: 0.85rem; color: #64748b; width: 30px; }
        
        .lang-badge {
            display: inline-flex; align-items: center; padding: 8px 16px;
            border-radius: 20px; margin: 4px; font-size: 0.85rem;
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.08);
        }
        .lang-badge .dot { width: 8px; height: 8px; border-radius: 50%; margin-right: 8px; }
        
        .table { color: #e2e8f0; }
        .table th { background: rgba(255,255,255,0.04); color: #94a3b8; font-weight: 500; border-color: rgba(255,255,255,0.06); }
        .table td { border-color: rgba(255,255,255,0.04); vertical-align: middle; }
        .table-hover tbody tr:hover { background: rgba(102,126,234,0.05); }
        .table-container { max-height: 600px; overflow-y: auto; }
        
        .btn-refresh {
            background: linear-gradient(135deg, #667eea, #764ba2);
            border: none; color: #fff; padding: 8px 20px;
            border-radius: 10px; font-size: 0.85rem; font-weight: 500;
            transition: all 0.3s ease;
        }
        .btn-refresh:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(102,126,234,0.3); color: #fff; }
        
        .empty-state { text-align: center; padding: 40px; color: #64748b; }
        .empty-state .emoji { font-size: 3rem; margin-bottom: 12px; }
        
        @keyframes countUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: countUp 0.6s ease forwards; }
    </style>
</head>
<body>
    <div class="row g-0">
        <div class="col-md-2 sidebar">
            <div class="logo">🤖 KarBot CPanel</div>
            <ul class="nav nav-pills flex-column" id="pills-tab">
                <li class="nav-item">
                    <a class="nav-link active" href="#" onclick="showOverview()">📊 Overview</a>
                </li>
                <li class="nav-item">
                    <a class="nav-link" href="#" onclick="loadData('users', ['id', 'telegram_id', 'role', 'language', 'available'])">👥 Users</a>
                </li>
                <li class="nav-item">
                    <a class="nav-link" href="#" onclick="loadData('employees', ['id', 'full_name', 'age', 'city', 'hours_per_week', 'created_at'])">👷 Workers</a>
                </li>
                <li class="nav-item">
                    <a class="nav-link" href="#" onclick="loadData('companies', ['id', 'company_name', 'industry', 'city', 'contact_person', 'phone'])">🏢 Companies</a>
                </li>
                <li class="nav-item">
                    <a class="nav-link" href="#" onclick="loadData('jobs', ['id', 'title', 'category', 'city', 'salary'])">💼 Jobs</a>
                </li>
                <li class="nav-item" style="margin-top:20px; border-top: 1px solid rgba(255,255,255,0.06); padding-top:12px;">
                    <a class="nav-link" href="/" style="color:#f59e0b;">🖨️ View Logs</a>
                </li>
            </ul>
        </div>

        <div class="col-md-10 main-content">
            <!-- Overview Section -->
            <div id="overview-section">
                <div class="page-header">
                    <h2>Dashboard Overview</h2>
                    <span class="subtitle">Real-time platform analytics • Last updated: <span id="last-updated">-</span></span>
                </div>

                <div class="row g-3 mb-3">
                    <div class="col-md-3">
                        <div class="stat-card">
                            <div class="glow glow-blue"></div>
                            <div class="icon icon-blue">👥</div>
                            <div class="number animate-in" id="stat-users">0</div>
                            <div class="label">Total Users</div>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="stat-card">
                            <div class="glow glow-green"></div>
                            <div class="icon icon-green">👷</div>
                            <div class="number animate-in" id="stat-workers">0</div>
                            <div class="label">Registered Workers</div>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="stat-card">
                            <div class="glow glow-orange"></div>
                            <div class="icon icon-orange">🏢</div>
                            <div class="number animate-in" id="stat-companies">0</div>
                            <div class="label">Companies</div>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="stat-card">
                            <div class="glow glow-pink"></div>
                            <div class="icon icon-pink">💼</div>
                            <div class="number animate-in" id="stat-jobs">0</div>
                            <div class="label">Posted Jobs</div>
                        </div>
                    </div>
                </div>

                <div class="row g-3 mb-3">
                    <div class="col-md-3">
                        <div class="stat-card">
                            <div class="icon icon-purple">🟢</div>
                            <div class="number animate-in" id="stat-available">0</div>
                            <div class="label">Available Workers</div>
                        </div>
                    </div>
                </div>

                <div class="row g-3">
                    <div class="col-md-6">
                        <div class="card-section">
                            <h5>👷 Recent Workers</h5>
                            <div id="recent-workers">
                                <div class="empty-state"><div class="emoji">⏳</div>Loading...</div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="card-section">
                            <h5>🏢 Recent Companies</h5>
                            <div id="recent-companies">
                                <div class="empty-state"><div class="emoji">⏳</div>Loading...</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row g-3 mt-0">
                    <div class="col-md-6">
                        <div class="card-section">
                            <h5>📍 Top Cities</h5>
                            <div id="top-cities">
                                <div class="empty-state"><div class="emoji">⏳</div>Loading...</div>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="card-section">
                            <h5>🌐 Languages</h5>
                            <div id="languages">
                                <div class="empty-state"><div class="emoji">⏳</div>Loading...</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Data Table Section (hidden by default) -->
            <div id="data-section" style="display:none;">
                <div class="page-header d-flex justify-content-between align-items-center">
                    <div>
                        <h2 id="table-title">Data Table</h2>
                        <span class="subtitle" id="table-count">0 records</span>
                    </div>
                    <button class="btn-refresh" onclick="refreshCurrentData()">🔄 Refresh</button>
                </div>
                <div class="card-section" style="margin-top:0;">
                    <div class="table-container">
                        <table class="table table-hover" id="dataTable">
                            <thead id="table-head"></thead>
                            <tbody id="table-body">
                                <tr><td colspan="100%" class="text-center py-4">Loading...</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
    <script>
        const headers = { 'Authorization': 'Basic ' + btoa('admin:admin') };
        let currentDataset = '';
        let currentColumns = [];

        function animateNumber(el, target) {
            let current = 0;
            const step = Math.max(1, Math.ceil(target / 30));
            const timer = setInterval(() => {
                current += step;
                if (current >= target) { current = target; clearInterval(timer); }
                el.textContent = current;
            }, 30);
        }

        async function loadOverview() {
            try {
                const res = await fetch('/api/stats', { headers });
                const s = await res.json();

                animateNumber(document.getElementById('stat-users'), s.totalUsers);
                animateNumber(document.getElementById('stat-workers'), s.totalEmployees);
                animateNumber(document.getElementById('stat-companies'), s.totalCompanies);
                animateNumber(document.getElementById('stat-jobs'), s.totalJobs);
                animateNumber(document.getElementById('stat-available'), s.availableWorkers);

                document.getElementById('last-updated', new Date().toLocaleTimeString());

                // Recent Workers
                const workersEl = document.getElementById('recent-workers');
                if (s.recentWorkers.length === 0) {
                    workersEl.innerHTML = '<div class="empty-state"><div class="emoji">📭</div>No workers registered yet</div>';
                } else {
                    workersEl.innerHTML = s.recentWorkers.map(w => 
                        '<div class="activity-item">' +
                        '<div class="activity-avatar icon-green">👷</div>' +
                        '<div class="activity-info"><div class="name">' + w.full_name + '</div>' +
                        '<div class="detail">📍 ' + w.city + ' • ⏰ ' + w.hours_per_week + 'h/week</div></div></div>'
                    ).join('');
                }

                // Recent Companies
                const companiesEl = document.getElementById('recent-companies');
                if (s.recentCompanies.length === 0) {
                    companiesEl.innerHTML = '<div class="empty-state"><div class="emoji">📭</div>No companies registered yet</div>';
                } else {
                    companiesEl.innerHTML = s.recentCompanies.map(c => 
                        '<div class="activity-item">' +
                        '<div class="activity-avatar icon-orange">🏢</div>' +
                        '<div class="activity-info"><div class="name">' + c.company_name + '</div>' +
                        '<div class="detail">🏭 ' + c.industry + ' • 📍 ' + c.city + '</div></div></div>'
                    ).join('');
                }

                // Top Cities
                const citiesEl = document.getElementById('top-cities');
                if (s.topCities.length === 0) {
                    citiesEl.innerHTML = '<div class="empty-state"><div class="emoji">🗺️</div>No city data yet</div>';
                } else {
                    const maxCount = Math.max(...s.topCities.map(c => c.count));
                    const colors = ['#3b82f6','#10b981','#f59e0b','#ec4899','#8b5cf6'];
                    citiesEl.innerHTML = s.topCities.map((c, i) => 
                        '<div class="city-bar">' +
                        '<span class="city-name">' + c.city + '</span>' +
                        '<div class="bar-container"><div class="bar-fill" style="width:' + (c.count/maxCount*100) + '%;background:' + colors[i%5] + '"></div></div>' +
                        '<span class="bar-count">' + c.count + '</span></div>'
                    ).join('');
                }

                // Languages
                const langsEl = document.getElementById('languages');
                if (s.languages.length === 0) {
                    langsEl.innerHTML = '<div class="empty-state"><div class="emoji">🌐</div>No language data yet</div>';
                } else {
                    const langColors = { 'ku': '#f59e0b', 'en': '#3b82f6' };
                    const langNames = { 'ku': '🇹🇯 Kurdish', 'en': '🇬🇧 English', null: '❓ Unknown' };
                    langsEl.innerHTML = s.languages.map(l => 
                        '<div class="lang-badge">' +
                        '<span class="dot" style="background:' + (langColors[l.language] || '#64748b') + '"></span>' +
                        (langNames[l.language] || l.language || 'Unknown') + ': <strong style="margin-left:6px">' + l.count + '</strong></div>'
                    ).join('');
                }

            } catch (e) { console.error('Stats load error:', e); }
        }

        function showOverview() {
            document.getElementById('overview-section').style.display = 'block';
            document.getElementById('data-section').style.display = 'none';
            document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
            document.querySelectorAll('.nav-link')[0].classList.add('active');
            loadOverview();
        }

        async function loadData(dataset, columns) {
            document.getElementById('overview-section').style.display = 'none';
            document.getElementById('data-section').style.display = 'block';
            
            document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
            const tabs = {'users':1,'employees':2,'companies':3,'jobs':4};
            document.querySelectorAll('.nav-link')[tabs[dataset]||0].classList.add('active');
            
            document.getElementById('table-title').innerText = dataset.charAt(0).toUpperCase() + dataset.slice(1);
            document.getElementById('table-head').innerHTML = '<tr>' + columns.map(c => '<th>' + c.replace(/_/g, ' ').toUpperCase() + '</th>').join('') + '</tr>';
            document.getElementById('table-body').innerHTML = '<tr><td colspan="100%" class="text-center py-4">Loading...</td></tr>';
            
            currentDataset = dataset;
            currentColumns = columns;

            try {
                const response = await fetch('/api/' + dataset, { headers });
                const data = await response.json();
                
                document.getElementById('table-count').textContent = (data.length || 0) + ' records';
                
                if(data.error) throw new Error(data.error);
                if(data.length === 0) {
                    document.getElementById('table-body').innerHTML = '<tr><td colspan="100%" class="empty-state"><div class="emoji">📭</div>No records found</td></tr>';
                    return;
                }

                let html = '';
                data.forEach(row => {
                    html += '<tr>';
                    columns.forEach(col => {
                        let val = row[col];
                        if(val === null || val === undefined) val = '-';
                        if(col === 'created_at') val = new Date(val).toLocaleString();
                        html += '<td>' + val + '</td>';
                    });
                    html += '</tr>';
                });
                document.getElementById('table-body').innerHTML = html;
            } catch (error) {
                document.getElementById('table-body').innerHTML = '<tr><td colspan="100%" class="text-center text-danger py-4">Error: ' + error.message + '</td></tr>';
            }
        }

        function refreshCurrentData() {
            if(currentDataset && currentColumns.length > 0) loadData(currentDataset, currentColumns);
        }

        loadOverview();
    </script>
</body>
</html>`;
  res.send(html);
});

// Main dashboard page
app.get('/', (req, res) => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>KarBot Logs Dashboard</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #333; }
        .search { margin-bottom: 20px; }
        input[type="text"] { padding: 10px; width: 300px; border: 1px solid #ddd; border-radius: 4px; }
        button { padding: 10px 20px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer; }
        button:hover { background: #0056b3; }
        .log-list { margin-top: 20px; }
        .log-item { padding: 10px; border: 1px solid #ddd; margin-bottom: 10px; border-radius: 4px; cursor: pointer; }
        .log-item:hover { background: #f8f9fa; }
        .log-content { margin-top: 20px; white-space: pre-wrap; background: #f8f9fa; padding: 15px; border-radius: 4px; max-height: 600px; overflow-y: auto; }
        .loading { display: none; color: #666; }
        .pagination { margin-top: 20px; text-align: center; }
        .pagination button { margin: 0 5px; }
        .load-more { text-align: center; margin-top: 20px; }
        .log-line { margin-bottom: 5px; padding: 2px 0; border-bottom: 1px solid #eee; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🤖 KarBot Logs Dashboard</h1>

        <div class="search">
            <input type="text" id="searchInput" placeholder="Search logs...">
            <button onclick="searchLogs()">Search</button>
        </div>

        <div class="log-list" id="logList">
            <div class="loading">Loading logs...</div>
        </div>

        <div class="log-content" id="logContent" style="display: none;">
            <div id="logLines"></div>
            <div class="pagination" id="pagination" style="display: none;">
                <button onclick="prevPage()">Previous</button>
                <span id="pageInfo"></span>
                <button onclick="nextPage()">Next</button>
            </div>
            <div class="load-more" id="loadMore" style="display: none;">
                <button onclick="loadMoreLines()">Load More</button>
            </div>
        </div>
    </div>

    <script>
        let currentLogData = null;
        let currentPage = 1;
        let currentLimit = 100;

        async function loadLogs(page = 1) {
            try {
                const response = await fetch('/api/db-logs?page=' + page + '&limit=' + currentLimit);
                const data = await response.json();
                currentLogData = data;
                currentPage = data.page;

                const logContent = document.getElementById('logContent');
                const logLines = document.getElementById('logLines');
                const pagination = document.getElementById('pagination');
                const loadMore = document.getElementById('loadMore');
                const pageInfo = document.getElementById('pageInfo');

                logLines.innerHTML = data.logs.map(log => '<div class="log-line"><strong>' + log.timestamp + ' [' + log.level.toUpperCase() + ']</strong> ' + log.message + '</div>').join('');
                pageInfo.textContent = 'Page ' + data.page + ' of ' + data.totalPages + ' (' + data.totalLogs + ' total logs)';

                pagination.style.display = data.totalPages > 1 ? 'block' : 'none';
                loadMore.style.display = data.page < data.totalPages ? 'block' : 'none';
                logContent.style.display = 'block';
            } catch (error) {
                console.error('Error loading logs:', error);
            }
        }

        function prevPage() {
            if (currentLogData && currentPage > 1) {
                loadLogs(currentPage - 1);
            }
        }

        function nextPage() {
            if (currentLogData && currentPage < currentLogData.totalPages) {
                loadLogs(currentPage + 1);
            }
        }

        function loadMoreLines() {
            if (currentLogData && currentPage < currentLogData.totalPages) {
                loadLogs(currentPage + 1);
            }
        }

        async function searchLogs() {
            const query = document.getElementById('searchInput').value;
            if (!query) return;

            try {
                const response = await fetch('/api/db-logs?page=1&limit=1000'); // Load more for search
                const data = await response.json();

                const matchingLogs = data.logs.filter(log =>
                    log.message.toLowerCase().includes(query.toLowerCase())
                );

                const logContent = document.getElementById('logContent');
                const logLines = document.getElementById('logLines');
                const pagination = document.getElementById('pagination');
                const loadMore = document.getElementById('loadMore');

                logLines.innerHTML = matchingLogs.map(log => '<div class="log-line"><strong>' + log.timestamp + ' [' + log.level.toUpperCase() + ']</strong> ' + log.message + '</div>').join('');
                pagination.style.display = 'none';
                loadMore.style.display = 'none';
                logContent.style.display = 'block';
            } catch (error) {
                console.error('Error searching logs:', error);
            }
        }

        // Load logs on page load
        loadLogs();
    </script>
</body>
</html>`;
  res.send(html);
});

app.listen(PORT, () => {
  console.log(`📊 Dashboard running at http://localhost:${PORT}`);
});
