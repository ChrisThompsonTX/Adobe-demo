/**
 * @fileoverview Express server setup for Smart Redaction API.
 * @module index
 */

import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { analyzeDocument, redactDocument, healthCheck } from './api/redactionController';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

// Routes
app.get('/api/health', healthCheck);
app.post('/api/analyze', upload.single('file'), analyzeDocument);
app.post('/api/redact', upload.single('file'), redactDocument);

// Error handling middleware
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Smart Redaction API server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
}).on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Please stop the other process or use a different port.`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});
