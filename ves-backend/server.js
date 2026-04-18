/**
 * VES Backend — Entry Point
 * Vendor Evaluation System API Server
 */
const express = require('express');
require('express-async-errors');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
require('dotenv').config();

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
});
app.set('io', io);

// ─── Middleware ────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));
app.use('/workspace-files', express.static(path.join(process.cwd(), 'workspace')));

// ─── Routes ───────────────────────────────────────────────────────
app.use('/api/auth',          require('./routes/auth'));
app.use('/api/users',         require('./routes/users'));
app.use('/api/vendors',       require('./routes/vendors'));
app.use('/api/requirements',  require('./routes/requirements'));
app.use('/api/proposals',     require('./routes/proposals'));
app.use('/api/agreements',    require('./routes/agreements'));
app.use('/api/payments',      require('./routes/payments'));
app.use('/api/evaluations',   require('./routes/evaluations'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/logs',         require('./routes/logs'));
app.use('/api', require('./routes/workspace'));

// ─── Health Check ─────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'VES API is running', timestamp: new Date() });
});

io.on('connection', (socket) => {
  socket.on('register_user', ({ userId }) => {
    if (userId) socket.join(`user:${userId}`);
  });

  socket.on('join_workspace', ({ workspaceId }) => {
    if (workspaceId) socket.join(`workspace:${workspaceId}`);
  });

  socket.on('leave_workspace', ({ workspaceId }) => {
    if (workspaceId) socket.leave(`workspace:${workspaceId}`);
  });

  socket.on('send_message', ({ workspaceId, payload }) => {
    if (!workspaceId || !payload) return;
    io.to(`workspace:${workspaceId}`).emit('receive_message', { workspaceId, message: payload });
  });
});

// ─── 404 Handler ──────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ─── Global Error Handler ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ─── Database + Server Start ───────────────────────────────────────
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ves_db';

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    const server = httpServer.listen(PORT, () => {
      console.log(`🚀 VES API running on http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use. Use a different PORT or stop the process using it.`);
      } else {
        console.error('❌ Server error:', err);
      }
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });

module.exports = app;
