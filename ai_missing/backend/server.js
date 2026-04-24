require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const connectDB = require('./config/db');
const { startExpiryJob, startScanJob, setIO } = require('./services/searchAgent');
const { checkAIHealth } = require('./services/aiService');
const { setIO: setWebcamIO } = require('./services/webcamMonitor');

const app = express();
const server = http.createServer(app);
const defaultAllowedOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];
const envOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultAllowedOrigins, ...envOrigins])];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser tools (curl, Postman) with no Origin header.
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

const io = new Server(server, {
  cors: corsOptions
});

// Connect DB
connectDB();

// Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/persons', require('./routes/persons'));
app.use('/api/cameras', require('./routes/cameras'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/contributors', require('./routes/contributors'));
app.use('/api/search', require('./routes/search'));
app.use('/api/webcam', require('./routes/webcam'));

// Health check
app.get('/api/health', async (req, res) => {
  const aiUp = await checkAIHealth();
  res.json({ status: 'ok', aiService: aiUp ? 'online' : 'offline (mock mode)' });
});

// Socket.io
io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);
  socket.on('disconnect', () => console.log(`🔌 Client disconnected: ${socket.id}`));
});

// Pass io to search agent and webcam monitor
setIO(io);
setWebcamIO(io);
app.set('io', io);   // allow routes to emit events via req.app.get('io')

// Start cron jobs
startExpiryJob();
startScanJob();

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
  checkAIHealth().then(up => console.log(`🤖 AI Service: ${up ? 'ONLINE' : 'OFFLINE (mock mode active)'}`));
});
