// src/routes/odds.js
const express = require('express');
const router = express.Router();
const cache = require('../services/cache');
const { fetchOdds } = require('../services/apiSports');
const { authenticateFiveM } = require('../middleware/auth');

// ============================================
// GET ODDS FOR EVENT
// ============================================
router.get('/:eventId', authenticateFiveM, async (req, res) => {
    try {
        const { eventId } = req.params;
        
        let odds = cache.get(`odds_${eventId}`);
        
        if (!odds) {
            odds = await fetchOdds(eventId);
        }

        if (!odds) {
            return res.status(404).json({
                success: false,
                error: 'Odds not found for this event'
            });
        }

        res.json({
            success: true,
            event_id: eventId,
            odds: odds
        });
    } catch (error) {
        console.error('Error in GET /odds/:eventId:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;