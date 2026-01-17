// src/services/apiSports.js - OPTIMIZED VERSION
const axios = require('axios');
const cache = require('./cache');
const {
    normalizeOddsApiEvent,
    normalizeOddsApiOdds
} = require('./normalizer');

const API_KEY = process.env.ODDS_API_KEY;
const BASE_URL = 'https://api.the-odds-api.com/v4';

let pollingInterval = null;
let apiCallCount = 0; // Track API calls
let lastResetDate = new Date().getDate();

// Sport keys mapping - ONLY NBA AND NFL
const SPORT_KEYS = {
    basketball: ['basketball_nba'],
    football: ['americanfootball_nfl']
};

// ============================================
// SEASON DETECTION
// ============================================
const isNBASeason = () => {
    const now = new Date();
    const month = now.getMonth(); // 0-11
    
    // NBA Season: October (9) through June (5)
    // Off-season: July (6) through September (8)
    return month >= 9 || month <= 5;
};

const isNFLSeason = () => {
    const now = new Date();
    const month = now.getMonth(); // 0-11
    
    // NFL Season: September (8) through February (1)
    // Off-season: March (2) through August (7)
    return month >= 8 || month <= 1;
};

const isAnySportInSeason = () => {
    return isNBASeason() || isNFLSeason();
};

// ============================================
// BLACKOUT HOURS CHECK
// ============================================
const isBlackoutHours = () => {
    const hour = new Date().getHours();
    // Blackout: 2am-5am
    return hour >= 2 && hour < 5;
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
                regions: 'us',                      // ✅ US only - saves credits!
                markets: 'h2h,spreads,totals',      // ✅ All 3 markets (moneyline, spread, totals)
                oddsFormat: 'american',             // American odds format
                ...params
            },
            timeout: 10000
        });

        // Track API usage
        apiCallCount++;
        
        // Reset counter daily
        const currentDate = new Date().getDate();
        if (currentDate !== lastResetDate) {
            console.log(`📊 Yesterday's API calls: ${apiCallCount}`);
            apiCallCount = 1;
            lastResetDate = currentDate;
        }

        // Check remaining requests
        const remaining = response.headers['x-requests-remaining'];
        if (remaining) {
            const used = response.headers['x-requests-used'] || 'unknown';
            console.log(`💳 API Credits - Used: ${used} | Remaining: ${remaining} | Today: ${apiCallCount}`);
            
            if (parseInt(remaining) < 1000) {
                console.warn(`⚠️ LOW CREDITS WARNING: Only ${remaining} requests remaining this month!`);
            }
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

        const sportsToFetch = [];

        // Only fetch sports that are in season
        if (isNBASeason()) {
            sportsToFetch.push(fetchSportEvents('basketball', SPORT_KEYS.basketball));
            console.log('🏀 NBA is IN SEASON - fetching games');
        } else {
            console.log('🏀 NBA is OFF-SEASON - skipping');
        }

        if (isNFLSeason()) {
            sportsToFetch.push(fetchSportEvents('football', SPORT_KEYS.football));
            console.log('🏈 NFL is IN SEASON - fetching games');
        } else {
            console.log('🏈 NFL is OFF-SEASON - skipping');
        }

        // If no sports in season, return cached events
        if (sportsToFetch.length === 0) {
            console.log('💤 ALL SPORTS OFF-SEASON - Using cached data');
            return cache.get('all_events') || [];
        }

        const results = await Promise.allSettled(sportsToFetch);

        const allEvents = [];
        results.forEach(result => {
            if (result.status === 'fulfilled' && result.value) {
                allEvents.push(...result.value);
            }
        });

        // Cache the events for 15 minutes (longer than 10-min polling interval)
        cache.set('all_events', allEvents, 900);
        console.log(`✅ Cached ${allEvents.length} events from The Odds API`);

        return allEvents;
    } catch (error) {
        console.error('❌ Error in fetchEvents:', error.message);
        return cache.get('all_events') || [];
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
                    home_score: null,
                    away_score: null,
                    winner: null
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
// SMART POLLING STRATEGY
// ============================================
const getOptimalInterval = () => {
    // RULE 1: Blackout hours (2am-5am) - NO POLLING
    if (isBlackoutHours()) {
        const now = new Date();
        const hour = now.getHours();
        const minute = now.getMinutes();
        
        // Calculate time until 5am
        let hoursUntil5am = 5 - hour;
        if (hoursUntil5am < 0) hoursUntil5am += 24;
        
        const minutesUntil5am = (hoursUntil5am * 60) - minute;
        const msUntil5am = minutesUntil5am * 60 * 1000;
        
        console.log(`🌙 BLACKOUT HOURS - Next poll at 5:00 AM (in ${Math.round(minutesUntil5am)} minutes)`);
        return msUntil5am;
    }
    
    // RULE 2: Off-season - Check once every 24 hours
    if (!isAnySportInSeason()) {
        console.log('❄️ OFF-SEASON - Next poll in 24 hours');
        return 24 * 60 * 60 * 1000; // 24 hours
    }
    
    // RULE 3: Check for upcoming games
    const cachedEvents = cache.get('all_events') || [];
    
    const upcomingGames = cachedEvents.filter(event => {
        const eventTime = new Date(event.event_date).getTime();
        const timeDiff = eventTime - Date.now();
        const hoursUntil = timeDiff / (1000 * 60 * 60);
        return hoursUntil > 0 && hoursUntil <= 12;
    });
    
    // RULE 4: Games starting soon (within 12 hours) - Every 10 minutes
    if (upcomingGames.length > 0) {
        console.log(`🔥 ${upcomingGames.length} games within 12 hours - polling every 10 minutes`);
        return 10 * 60 * 1000; // 10 minutes
    }
    
    // RULE 5: In-season but no upcoming games - Every 1 hour
    console.log('⏳ In-season, no upcoming games - polling every 1 hour');
    return 60 * 60 * 1000; // 1 hour
};

// ============================================
// POLLING FUNCTION
// ============================================
const pollEvents = async () => {
    try {
        // Skip polling during blackout hours
        if (isBlackoutHours()) {
            console.log('🌙 Blackout hours - skipping fetch');
            scheduleNextPoll();
            return;
        }
        
        // Skip polling during off-season
        if (!isAnySportInSeason()) {
            console.log('❄️ Off-season - skipping fetch');
            scheduleNextPoll();
            return;
        }
        
        // Fetch events
        await fetchEvents();
        
        // Schedule next poll with optimal interval
        scheduleNextPoll();
    } catch (error) {
        console.error('❌ Error in polling:', error.message);
        // Retry in 10 minutes on error
        setTimeout(pollEvents, 10 * 60 * 1000);
    }
};

const scheduleNextPoll = () => {
    if (pollingInterval) {
        clearTimeout(pollingInterval);
    }
    
    const interval = getOptimalInterval();
    pollingInterval = setTimeout(pollEvents, interval);
    
    const minutes = Math.round(interval / 60000);
    const hours = Math.round(minutes / 60);
    
    if (hours > 1) {
        console.log(`⏰ Next poll in ${hours} hours`);
    } else {
        console.log(`⏰ Next poll in ${minutes} minutes`);
    }
};

const startPolling = () => {
    console.log('🚀 Starting optimized smart polling...');
    console.log(`🏀 NBA Season Active: ${isNBASeason()}`);
    console.log(`🏈 NFL Season Active: ${isNFLSeason()}`);
    
    // Initial fetch
    pollEvents();
};

const stopPolling = () => {
    if (pollingInterval) {
        clearTimeout(pollingInterval);
        pollingInterval = null;
        console.log('⏸️ Polling stopped');
    }
};

module.exports = {
    fetchEvents,
    fetchOdds,
    fetchResults,
    startPolling,
    stopPolling,
    isNBASeason,
    isNFLSeason
};
