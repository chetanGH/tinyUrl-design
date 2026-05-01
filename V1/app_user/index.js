const express = require('express');
const pg = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const apiRateLimit = 100; // Max requests per minute
const rateLimitWindowMs = 60 * 1000; // 1 minute
const ipRequestCounts = new Map();

const rateLimit = (req,res,next) =>{
    let ip = req.ip;
    const now = Date.now();
    const requests = ipRequestCounts.get(ip) || [];
    const recentRequests = requests.filter((t) => now - t < rateLimitWindowMs);
    console.log(`IP: ${ip}, Recent requests: ${recentRequests.length}, Limit: ${apiRateLimit}`);
    if (recentRequests.length >= apiRateLimit) {
        return res.status(429).json({ error: 'Too many requests' });
    }
    ipRequestCounts.set(ip, [...recentRequests, now]);
    console.log(`Request from IP: ${ip}`);
    next();
};

const responseTimeLogger = (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`${req.method} ${req.originalUrl} - ${duration}ms`);
    });
    next();
}

const cleanupInterval = setInterval(() => {
    const now = Date.now();
    ipRequestCounts.forEach((timestamps, ip) => {
        const recentRequests = timestamps.filter((t) => now - t < rateLimitWindowMs);   
        if (recentRequests.length > 0) {
            ipRequestCounts.set(ip, recentRequests);
        } else {
            ipRequestCounts.delete(ip);
        }
    });
}, rateLimitWindowMs);

// app.use(rateLimit);
app.use(responseTimeLogger);

const schema = 'tiny_u';
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRY = '24h';
const pool = new pg.Pool({
  user: process.env.DB_USER || 'myuser',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'mydatabase',
  password: process.env.DB_PASSWORD || 'mypassword',
  port: process.env.DB_PORT || 5432,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  max: 10,
  application_name: 'app_user_instance'
});

async function connectToDatabase() {
  try {
    const res = await pool.query('SELECT NOW()');
    console.log('Connected to database:', res.rows[0]);
  } catch (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }
}

// Helper function to execute queries
async function executeQuery(query, params = []) {
  try {
    const res = await pool.query(query, params);
    return res.rows;
  } catch (err) {
    console.error('Query error:', err);
    throw err;
  }
}

app.init = () =>{
    console.log('App initialized');
}

app.get('/health', (req, res) => {
  res.send('Hello, World!');
});

app.post('/api/register', async (req, res) => {
  try {
    const { username, email, password } = req.body; 
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await executeQuery(
      `INSERT INTO ${schema}.Users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id`,
      [username, email, hashedPassword]
    );
    res.json({ id: result[0].id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register user' });
  }
});


app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Get user with hashed password
    const result = await executeQuery(
      `SELECT id, password_hash FROM ${schema}.users WHERE email = $1`,
      [email]
    );
    
    if (result.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Compare passwords using bcrypt
    const passwordMatch = await bcrypt.compare(password, result[0].password_hash);
    
    if (!passwordMatch) {
      console.log(`Failed login attempt for email: ${email}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: result[0].id, 
        email: email
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRY }
    );

    res.json({ 
      id: result[0].id,
      email: email,
      token: token,
      expiresIn: JWT_EXPIRY,
      id: result[0].id
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
  
  if (!token) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

app.get('/api/profile/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await executeQuery(
      `SELECT id, username, email, created_at FROM ${schema}.users WHERE id = $1`,
      [id]
    );
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});


process.on('SIGTERM', async () => {
  console.log('Shutting down gracefully...');
  clearInterval(cleanupInterval);
  await pool.end();
  process.exit(0);
});


app.listen(3000, async () => {
  await connectToDatabase();
  console.log('Server is running on port 3000');
});

// export default app;