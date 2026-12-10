const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const bugRoutes = require('./routes/bugRoutes');
const orgRoutes = require('./routes/orgRoutes');
const projectRoutes = require('./routes/projectRoutes');
const { ingestExternalBug } = require('./controllers/projectController');

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB(); // 2. Call the connection function

const app = express();
const PORT = process.env.PORT || 5000;

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const envAllowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([...defaultAllowedOrigins, ...envAllowedOrigins])
);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-project-key'],
};

const healthCors = cors({
  origin: '*',
  methods: ['GET'],
});

const ingestCors = cors({
  origin: '*',
  methods: ['POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-project-key'],
});

// Public keep-alive health check (pings MongoDB Atlas to prevent free-tier pause)
app.get('/api/health', healthCors, async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      return res.status(200).json({
        status: 'ok',
        db: 'connected',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    }

    return res.status(503).json({
      status: 'degraded',
      db: 'disconnected',
    });
  } catch {
    return res.status(503).json({
      status: 'degraded',
      db: 'disconnected',
    });
  }
});

// Public Live Crash Capture webhook (permissive CORS for external websites)
app.options('/api/ingest', ingestCors);
app.post('/api/ingest', ingestCors, express.json({ limit: '1mb' }), ingestExternalBug);

app.use(cors(corsOptions));
app.use(express.json({ limit: '50mb' }));

app.use('/api/auth', authRoutes); 
app.use('/api/bugs', bugRoutes);
app.use('/api/org', orgRoutes);
app.use('/api/projects', projectRoutes);

// A simple test route
app.get('/', (req, res) => {
    res.send('Hello from Squash Bugs API!');
});

app.use((err, req, res, next) => {
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Not allowed by CORS' });
  }
  return next(err);
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});