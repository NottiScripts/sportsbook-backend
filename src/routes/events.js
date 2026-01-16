// src/routes/events.js
const express = require('express');
const router = express.Router();
const cache = require('../services/cache');
const { fetchEvents } = require('../services/apiSports');
const { authenticateFiveM } = require('../middleware/auth');

// ============================================
// GET ALL EVENTS
// ============================================
router.get('/', authenticateFiveM, async (req, res) => {
    try {
        let events = cache.get('all_events');
        
        if (!events) {
            events = await fetchEvents();
        }

        const { sport, status, limit } = req.query;

        // Filter by sport
        if (sport) {
            events = events.filter(e => e.sport.toLowerCase() === sport.toLowerCase());
        }

        // Filter by status
        if (status) {
            events = events.filter(e => e.status === status);
        }

        // Limit results
        if (limit) {
            const limitNum = parseInt(limit);
            events = events.slice(0, limitNum);
        }

        res.json({
            success: true,
            count: events.length,
            events: events
        });
    } catch (error) {
        console.error('Error in GET /events:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// GET SINGLE EVENT
// ============================================
router.get('/:eventId', authenticateFiveM, async (req, res) => {
    try {
        const events = cache.get('all_events') || [];
        const event = events.find(e => e.api_event_id === req.params.eventId);

        if (!event) {
            return res.status(404).json({
                success: false,
                error: 'Event not found'
            });
        }

        res.json({
            success: true,
            event: event
        });
    } catch (error) {
        console.error('Error in GET /events/:eventId:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;