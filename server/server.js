const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const supabase = require('./config/supabase');
const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const claimRoutes = require('./routes/claimRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : false
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

async function checkDatabaseConnection() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('[WARNING] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set.');
    console.warn('          Copy .env.example to .env and paste your Supabase keys.');
    return;
  }

  const { error } = await supabase.from('users').select('id', { count: 'exact', head: true });

  if (error) {
    console.error('[DATABASE] Could not reach the users table:', error.message);
    console.error('           Run database/schema.sql then database/seed.sql in the Supabase SQL Editor.');
    return;
  }

  console.log('[DATABASE] Supabase connection verified.');
}

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'Sai University Campus Lost and Found Portal API',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);

const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API route ${req.originalUrl} not found.`
  });
});

app.get('*', (req, res) => {
  if (path.extname(req.path)) {
    return res.status(404).send('Not found');
  }
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('[Server Error]:', err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'Uploaded image exceeds the 5MB size limit.'
    });
  }

  if (err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: `Upload rejected: ${err.message}`
    });
  }

  if (err.code === '22P02') {
    return res.status(400).json({ success: false, message: 'Invalid identifier supplied.' });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error occurred.'
  });
});

app.listen(PORT, async () => {
  await checkDatabaseConnection();
  console.log(`========================================================`);
  console.log(` Sai University Campus Lost & Found Portal`);
  console.log(` Server running on http://localhost:${PORT}`);
  console.log(`========================================================`);
});
