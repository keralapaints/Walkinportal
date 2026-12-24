require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();

const origins = (process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: '1mb' }));

// Express 4 does not catch async errors – wrap every route handler
const wrap = (router) => {
  router.stack.forEach((layer) => {
    if (layer.route) {
      layer.route.stack.forEach((h) => {
        const fn = h.handle;
        if (fn.length <= 3) h.handle = (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
      });
    }
  });
  return router;
};

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date() }));
app.use('/api/auth', wrap(require('./routes/auth')));
app.use('/api/outlets', wrap(require('./routes/outlets')));
app.use('/api/sources', wrap(require('./routes/sources')));
app.use('/api/users', wrap(require('./routes/users')));
app.use('/api/walkins', wrap(require('./routes/walkins')));
app.use('/api/analytics', wrap(require('./routes/analytics')));
app.use('/api/leads', wrap(require('./routes/leads')));
app.use('/api/reports', wrap(require('./routes/reports')));
app.use('/api/bdm', wrap(require('./routes/bdm')));

// Serve the built React app in production (client/dist)
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', (_req, res) => res.status(404).json({ message: 'Route not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id' });
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)))
  .catch((e) => {
    console.error('Failed to start:', e.message);
    process.exit(1);
  });
