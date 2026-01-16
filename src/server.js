// src/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const eventsRouter = require('./routes/events');
const oddsRouter = require('./routes/odds');
const resultsRouter = require('./routes/results');
const { startPolling } = require('./services/apiSports');

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================
// MIDDLEWARE
// ============================================
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('combined'));

// ============================================
// ROUTES
// ============================================
app.use('/api/events', eventsRouter);
app.use('/api/odds', oddsRouter);
app.use('/api/results', resultsRouter);

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        name: 'Sportsbook Backend API',
        version: '1.0.0',
        endpoints: {
            health: '/health',
            events: '/api/events',
            odds: '/api/odds/:eventId',
            results: '/api/results/:eventId'
        }
    });
});

// ============================================
// ERROR HANDLING
// ============================================
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
});

// ============================================
// START SERVER & POLLING
// ============================================
app.listen(PORT, () => {
    console.log(`🎰 Sportsbook Backend running on port ${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV}`);
    console.log(`📡 Starting API-Sports polling...`);
    startPolling();
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('⚠️ SIGTERM received, shutting down gracefully');
    process.exit(0);
});

process.on('SIGINT', () => {
    console.log('⚠️ SIGINT received, shutting down gracefully');
    process.exit(0);
});