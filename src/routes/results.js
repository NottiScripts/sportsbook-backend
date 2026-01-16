// src/routes/results.js
const express = require('express');
const router = express.Router();
const cache = require('../services/cache');
const { fetchResults } = require('../services/apiSports');
const { authenticateFiveM } = require('../middleware/auth');

// ============================================
// GET RESULT FOR EVENT
// ============================================
router.get('/:eventId', authenticateFiveM, async (req, res) => {
    try {
        const { eventId } = req.params;
        
        let result = cache.get(`result_${eventId}`);
        
        if (!result) {
            result = await fetchResults(eventId);
        }

        if (!result) {
            return res.status(404).json({
                success: false,
                error: 'Result not found'
            });
        }

        res.json({
            success: true,
            event_id: eventId,
            result: result
        });
    } catch (error) {
        console.error('Error in GET /results/:eventId:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;