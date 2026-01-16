// src/services/apiSports.js
const axios = require('axios');
const cache = require('./cache');
const {
    normalizeSoccerEvent,
    normalizeBasketballEvent,
    normalizeBaseballEvent,
    normalizeFootballEvent,
    normalizeOdds
} = require('./normalizer');

// ============================================
// API CONFIGURATION FOR EACH SPORT
// ============================================
const API_CONFIGS = {
    soccer: {
        key: process.env.API_FOOTBALL_KEY,
        baseUrl: 'https://v3.football.api-sports.io',
        enabled: process.env.ENABLE_SOCCER === 'true',
        leagues: [
            { id: 39, name: 'Premier League' },
            { id: 140, name: 'La Liga' },
            { id: 78, name: 'Bundesliga' },
            { id: 135, name: 'Serie A' },
            { id: 61, name: 'Ligue 1' },
            { id: 2, name: 'Champions League' }
        ]
    },
    basketball: {
        key: process.env.API_BASKETBALL_KEY,
        baseUrl: 'https://v1.basketball.api-sports.io',
        enabled: process.env.ENABLE_NBA === 'true',
        leagues: [
            { id: 12, name: 'NBA' }
        ]
    },
    baseball: {
        key: process.env.API_BASEBALL_KEY,
        baseUrl: 'https://v1.baseball.api-sports.io',
        enabled: process.env.ENABLE_MLB === 'true',
        leagues: [
            { id: 1, name: 'MLB' }
        ]
    },
    americanFootball: {
        key: process.env.API_AMERICAN_FOOTBALL_KEY,
        baseUrl: 'https://v1.american-football.api-sports.io',
        enabled: process.env.ENABLE_NFL === 'true',
        leagues: [
            { id: 1, name: 'NFL' }
        ]
    }
};

const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL) || 60000;
let pollingInterval = null;

// ============================================
// API REQUEST WRAPPER
// ============================================
const apiRequest = async (sport, endpoint, params = {}) => {
    const config = API_CONFIGS[sport];
    
    if (!config || !config.enabled) {
        throw new Error(`Sport ${sport} is not enabled`);
    }

    if (!config.key) {
        console.error(`❌ No API key configured for ${sport}`);
        throw new Error(`No API key configured for ${sport}`);
    }

    try {
        const headers = {
            'x-apisports-key': config.key
        };

        const response = await axios.get(`${config.baseUrl}${endpoint}`, {
            params,
            headers,
            timeout: 10000
        });

        // Check for API errors
        if (response.data.errors && Object.keys(response.data.errors).length > 0) {
            console.error(`API Errors for ${sport}:`, response.data.errors);
        }

        return response.data;
    } catch (error) {
        console.error(`❌ API Error for ${sport} (${endpoint}):`, error.message);
        if (error.response) {
            console.error(`Status: ${error.response.status}`);
            console.error(`Data:`, error.response.data);
        }
        throw error;
    }
};

// ============================================
// FETCH SOCCER EVENTS
// ============================================
const fetchSoccerEvents = async () => {
    if (!API_CONFIGS.soccer.enabled) return [];

    try {
        const allEvents = [];
        const season = new Date().getFullYear();

        for (const league of API_CONFIGS.soccer.leagues) {
            try {
                const data = await apiRequest('soccer', '/fixtures', {
                    league: league.id,
                    season: season,
                    next: 10
                });

                if (data.response && data.response.length > 0) {
                    data.response.forEach(fixture => {
                        allEvents.push(normalizeSoccerEvent(fixture));
                    });
                }
            } catch (error) {
                console.error(`Error fetching ${league.name}:`, error.message);
            }
        }

        return allEvents;
    } catch (error) {
        console.error('❌ Error fetching soccer events:', error.message);
        return [];
    }
};

// ============================================
// FETCH NBA EVENTS
// ============================================
const fetchNBAEvents = async () => {
    if (!API_CONFIGS.basketball.enabled) return [];

    try {
        const allEvents = [];
        const season = '2024-2025';

        const data = await apiRequest('basketball', '/games', {
            league: 12,
            season: season,
            timezone: 'America/New_York'
        });

        if (data.response && data.response.length > 0) {
            data.response.forEach(game => {
                allEvents.push(normalizeBasketballEvent(game));
            });
        }

        return allEvents;
    } catch (error) {
        console.error('❌ Error fetching NBA events:', error.message);
        return [];
    }
};

// ============================================
// FETCH MLB EVENTS
// ============================================
const fetchMLBEvents = async () => {
    if (!API_CONFIGS.baseball.enabled) return [];

    try {
        const allEvents = [];
        const season = new Date().getFullYear();

        const data = await apiRequest('baseball', '/games', {
            league: 1,
            season: season,
            timezone: 'America/New_York'
        });

        if (data.response && data.response.length > 0) {
            data.response.forEach(game => {
                allEvents.push(normalizeBaseballEvent(game));
            });
        }

        return allEvents;
    } catch (error) {
        console.error('❌ Error fetching MLB events:', error.message);
        return [];
    }
};

// ============================================
// FETCH NFL EVENTS
// ============================================
const fetchNFLEvents = async () => {
    if (!API_CONFIGS.americanFootball.enabled) return [];

    try {
        const allEvents = [];
        const season = new Date().getFullYear();

        const data = await apiRequest('americanFootball', '/games', {
            league: 1,
            season: season,
            timezone: 'America/New_York'
        });

        if (data.response && data.response.length > 0) {
            data.response.forEach(game => {
                allEvents.push(normalizeFootballEvent(game));
            });
        }

        return allEvents;
    } catch (error) {
        console.error('❌ Error fetching NFL events:', error.message);
        return [];
    }
};

// ============================================
// FETCH ALL EVENTS
// ============================================
const fetchEvents = async () => {
    try {
        console.log('📡 Fetching events from API-Sports...');

        const allEvents = [];

        // Fetch from each enabled sport in parallel
        const [soccer, nba, mlb, nfl] = await Promise.allSettled([
            fetchSoccerEvents(),
            fetchNBAEvents(),
            fetchMLBEvents(),
            fetchNFLEvents()
        ]);

        // Combine results
        if (soccer.status === 'fulfilled' && soccer.value) {
            allEvents.push(...soccer.value);
        }
        if (nba.status === 'fulfilled' && nba.value) {
            allEvents.push(...nba.value);
        }
        if (mlb.status === 'fulfilled' && mlb.value) {
            allEvents.push(...mlb.value);
        }
        if (nfl.status === 'fulfilled' && nfl.value) {
            allEvents.push(...nfl.value);
        }

        // Cache the events
        cache.set('all_events', allEvents, 120);
        console.log(`✅ Cached ${allEvents.length} events across all sports`);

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
        // Determine sport from event ID prefix
        let sport = 'soccer';
        let actualId = eventId;

        if (eventId.startsWith('nba_')) {
            sport = 'basketball';
            actualId = eventId.replace('nba_', '');
        } else if (eventId.startsWith('mlb_')) {
            sport = 'baseball';
            actualId = eventId.replace('mlb_', '');
        } else if (eventId.startsWith('nfl_')) {
            sport = 'americanFootball';
            actualId = eventId.replace('nfl_', '');
        } else if (eventId.startsWith('soccer_')) {
            actualId = eventId.replace('soccer_', '');
        }

        const oddsData = await apiRequest(sport, '/odds', {
            fixture: actualId
        });

        if (oddsData.response && oddsData.response.length > 0) {
            const normalized = normalizeOdds(oddsData.response[0]);
            cache.set(`odds_${eventId}`, normalized, 60);
            return normalized;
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
        // Determine sport and actual ID
        let sport = 'soccer';
        let actualId = eventId;
        let endpoint = '/fixtures';

        if (eventId.startsWith('nba_')) {
            sport = 'basketball';
            actualId = eventId.replace('nba_', '');
            endpoint = '/games';
        } else if (eventId.startsWith('mlb_')) {
            sport = 'baseball';
            actualId = eventId.replace('mlb_', '');
            endpoint = '/games';
        } else if (eventId.startsWith('nfl_')) {
            sport = 'americanFootball';
            actualId = eventId.replace('nfl_', '');
            endpoint = '/games';
        } else if (eventId.startsWith('soccer_')) {
            actualId = eventId.replace('soccer_', '');
        }

        const resultData = await apiRequest(sport, endpoint, {
            id: actualId
        });

        if (resultData.response && resultData.response.length > 0) {
            const game = resultData.response[0];
            
            // Normalize based on sport
            let normalized;
            if (sport === 'soccer') {
                normalized = normalizeSoccerEvent(game);
            } else if (sport === 'basketball') {
                normalized = normalizeBasketballEvent(game);
            } else if (sport === 'baseball') {
                normalized = normalizeBaseballEvent(game);
            } else if (sport === 'americanFootball') {
                normalized = normalizeFootballEvent(game);
            }

            const result = {
                api_event_id: eventId,
                status: normalized.status,
                home_score: normalized.home_score,
                away_score: normalized.away_score,
                winner: normalized.winner
            };

            cache.set(`result_${eventId}`, result, 300);
            return result;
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