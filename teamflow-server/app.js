import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import connectDB from './config/db.js';
import requestLogger from './middleware/requestLogger.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// CORS configuration: allow local dev, configured CLIENT_URL(s), and Vercel frontend deployments
const normalizeOrigin = (url) => url.trim().replace(/\/+$/, '');

const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)
  .map(normalizeOrigin);

const allowedOrigins = Array.from(
  new Set([
    ...envOrigins,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])
);

const isVercelOrigin = (origin) =>
  /^https:\/\/[^/]+\.vercel\.app$/i.test(origin);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = normalizeOrigin(origin);
    if (allowedOrigins.includes(normalized) || isVercelOrigin(normalized)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Custom request logger
app.use(requestLogger);

// Static assets
const publicDir = path.join(__dirname, 'public');
app.use('/public', express.static(publicDir));
app.use(express.static(publicDir));

// Root & health check endpoints
app.get('/', (req, res) => {
  res.status(200).json({ success: true, message: 'TeamFlow API is running' });
});

app.get('/api/health', async (req, res) => {
  try {
    await connectDB();
    res.status(200).json({ success: true, message: 'OK', db: 'connected' });
  } catch (error) {
    res.status(503).json({
      success: false,
      message: 'API running, but database connection failed',
      error: error.message,
    });
  }
});

// Ensure MongoDB connection in serverless environments before handling API routes
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/projects', analyticsRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Central error handling
app.use(notFound);
app.use(errorHandler);

export default app;
