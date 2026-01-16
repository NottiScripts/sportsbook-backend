// src/services/apiSports.js - THE ODDS API VERSION
const axios = require('axios');
const cache = require('./cache');
const {
    normalizeOddsApiEvent,
    normalizeOddsApiOdds
} = require('./normalizer');

const API_KEY = process.env.ODDS_API_KEY;
const BASE_URL = 'https://api.the-odds-api.com/v4';
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL) || 60000;

let pollingInterval = null;

// Sport keys mapping
const SPORT_KEYS = {
    soccer: ['soccer_epl', 'soccer_spain_la_liga', 'soccer_germany_bundesliga', 'soccer_italy_serie_a', 'soccer_france_ligue_one'],
    basketball: ['basketball_nba'],
    baseball: ['baseball_mlb'],
    football: ['americanfootball_nfl']
};

// ============================================
// API REQUEST WRAPPER
// ============================================
const apiRequest = async (endpoint, params = {}) => {
    if (!API_KEY) {
        console.error('❌ No Odds API key configured');
        throw new Error('No Odds API key configured');
    }

    try {
        const response = await axios.get(`${BASE_URL}${endpoint}`, {
            params: {
                apiKey: API_KEY,
                regions: 'us,us2,uk,eu',
                markets: 'h2h,spreads,totals',
                oddsFormat: 'decimal',
                ...params
            },
            timeout: 10000
        });

        // Check remaining requests
        const remaining = response.headers['x-requests-remaining'];
        if (remaining && parseInt(remaining) < 50) {
            console.warn(`⚠️ Only ${remaining} API requests remaining this month!`);
        }

        return response.data;
    } catch (error) {
        console.error(`❌ Odds API Error (${endpoint}):`, error.message);
        if (error.response) {
            console.error(`Status: ${error.response.status}`);
            console.error(`Data:`, error.response.data);
        }
        throw error;
    }
};

// ============================================
// FETCH EVENTS BY SPORT
// ============================================
const fetchSportEvents = async (sportType, sportKeys) => {
    const allEvents = [];

    for (const sportKey of sportKeys) {
        try {
            const data = await apiRequest('/sports/' + sportKey + '/odds');

            if (data && Array.isArray(data)) {
                data.forEach(game => {
                    allEvents.push(normalizeOddsApiEvent(game, sportType));
                });
            }
        } catch (error) {
            console.error(`Error fetching ${sportKey}:`, error.message);
        }
    }

    return allEvents;
};

// ============================================
// FETCH ALL EVENTS
// ============================================
const fetchEvents = async () => {
    try {
        console.log('📡 Fetching events from The Odds API...');

        const enabledSports = [];

        if (process.env.ENABLE_SOCCER === 'true') {
            enabledSports.push(fetchSportEvents('soccer', SPORT_KEYS.soccer));
        }
        if (process.env.ENABLE_NBA === 'true') {
            enabledSports.push(fetchSportEvents('basketball', SPORT_KEYS.basketball));
        }
        if (process.env.ENABLE_MLB === 'true') {
            enabledSports.push(fetchSportEvents('baseball', SPORT_KEYS.baseball));
        }
        if (process.env.ENABLE_NFL === 'true') {
            enabledSports.push(fetchSportEvents('football', SPORT_KEYS.football));
        }

        const results = await Promise.allSettled(enabledSports);

        const allEvents = [];
        results.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                allEvents.push(...result.value);
            }
        });

        // Cache the events
        cache.set('all_events', allEvents, 120);
        console.log(`✅ Cached ${allEvents.length} events from The Odds API`);

        return allEvents;
    } catch (error) {
        console.error('❌ Error in fetchEvents:', error.message);
        return [];
    }
};

// ============================================
// FETCH ODDS FOR EVENT
// ============================================
const fetchOdds = async (eventId) => {
    try {
        // Get from cache first
        const events = cache.get('all_events') || [];
        const event = events.find(e => e.api_event_id === eventId);

        if (event && event.odds) {
            return event.odds;
        }

        return null;
    } catch (error) {
        console.error(`❌ Error fetching odds for ${eventId}:`, error.message);
        return null;
    }
};

// ============================================
// FETCH EVENT RESULTS
// ============================================
const fetchResults = async (eventId) => {
    try {
        // The Odds API doesn't provide scores, but we can check event status
        const events = cache.get('all_events') || [];
        const event = events.find(e => e.api_event_id === eventId);

        if (event) {
            // Check if event time has passed
            const eventTime = new Date(event.event_date).getTime();
            const now = Date.now();
            
            if (now > eventTime + (3 * 60 * 60 * 1000)) { // 3 hours after start
                return {
                    api_event_id: eventId,
                    status: 'finished',
                    home_score: null, // Odds API doesn't provide scores
                    away_score: null,
                    winner: null // Would need to be manually set or use another API
                };
            }
        }

        return null;
    } catch (error) {
        console.error(`❌ Error fetching result for ${eventId}:`, error.message);
        return null;
    }
};

// ============================================
// POLLING FUNCTION
// ============================================
const pollEvents = async () => {
    try {
        await fetchEvents();
    } catch (error) {
        console.error('❌ Error in polling:', error.message);
    }
};

const startPolling = () => {
    if (pollingInterval) {
        clearInterval(pollingInterval);
    }

    // Initial fetch
    pollEvents();

    // Set up interval
    pollingInterval = setInterval(pollEvents, POLL_INTERVAL);
    console.log(`⏰ Polling started (interval: ${POLL_INTERVAL}ms)`);
};

const stopPolling = () => {
    if (pollingInterval) {
        clearInterval(pollingInterval);
        pollingInterval = null;
        console.log('⏸️ Polling stopped');
    }
};

module.exports = {
    fetchEvents,
    fetchOdds,
    fetchResults,
    startPolling,
    stopPolling
};