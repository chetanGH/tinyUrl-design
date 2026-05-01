const express = require('express');
const pg = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const writePool = new pg.Pool({
  user: process.env.DB_USER || 'myuser',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'mydatabase',
  password: process.env.DB_PASSWORD || 'mypassword',
  port: process.env.DB_PORT || 5432,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  max: 10
});

const readPool = new pg.Pool({
  user: process.env.DB_USER || 'myuser',
  host: process.env.DB_HOST || 'pg-replica', // Connect to replica for read operations
  database: process.env.DB_NAME || 'mydatabase',
  password: process.env.DB_PASSWORD || 'mypassword',
  port: process.env.DB_PORT || 5432,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  max: 10
});

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

function generateTinyCode(length = 6) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

async function duplicateCheck(params) {
   const client = await readPool.connect();
   try {
      const result = await client.query('SELECT 1 FROM tiny_u.URLs WHERE short_code = $1', [params.short_code]);
      return result.rowCount > 0;
   } catch (error) {
      throw error;
   } finally {
      client.release();
   }
}

async function saveMapping(userId, originalUrl) {
  const client = await pool.connect();
  try {
    let shortCode;
    let exists = true;
    while (exists) {
      shortCode = generateTinyCode();
      const result = await client.query('SELECT 1 FROM tiny_u.URLs WHERE short_code = $1', [shortCode]);
      exists = result.rowCount > 0;
    }

    const insert = await client.query(
      'INSERT INTO tiny_u.URLs (user_id, original_url, short_code, created_at) VALUES ($1, $2, $3, now()) RETURNING short_code',
      [userId, originalUrl, shortCode]
    );
    return insert.rows[0].short_code;
  } finally {
    client.release();
  }
}

app.post('/url/generate_url', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
  if (!token) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const originalUrl = req.body.url || req.body.originalUrl;
  if (!originalUrl) {
    return res.status(400).json({ error: 'URL is required in request body' });
  }

  try {
    const userId = payload.userId || payload.id || payload.sub;
    const shortCode = await saveMapping(userId, originalUrl);
    const tinyUrl = `${req.protocol}://${req.get('host')}/${shortCode}`;
    return res.json({ tiny_url: tinyUrl, short_code: shortCode });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to generate tiny url' });
  }
});

app.get('/url/:shortCode', async (req, res) => {
  const { shortCode } = req.params;
  try {
    const result = await pool.query('SELECT original_url FROM tiny_u.URLs WHERE short_code = $1 LIMIT 1', [shortCode]);
    if (!result.rowCount) {
      return res.status(404).send('Not found');
    }
    return res.redirect(result.rows[0].original_url);
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

