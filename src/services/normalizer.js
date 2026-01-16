// src/services/normalizer.js

// ============================================
// NORMALIZE SOCCER/FOOTBALL EVENT
// ============================================
const normalizeSoccerEvent = (apiEvent) => {
    return {
        api_event_id: `soccer_${apiEvent.fixture.id}`,
        sport: 'soccer',
        league: apiEvent.league.name,
        home_team: apiEvent.teams.home.name,
        away_team: apiEvent.teams.away.name,
        event_date: new Date(apiEvent.fixture.date).toISOString(),
        status: mapSoccerStatus(apiEvent.fixture.status.short),
        home_score: apiEvent.goals.home,
        away_score: apiEvent.goals.away,
        winner: determineWinner(apiEvent.goals.home, apiEvent.goals.away),
        metadata: {
            venue: apiEvent.fixture.venue?.name || 'Unknown',
            referee: apiEvent.fixture.referee || 'TBD',
            logo_home: apiEvent.teams.home.logo,
            logo_away: apiEvent.teams.away.logo,
            round: apiEvent.league.round
        }
    };
};

// ============================================
// NORMALIZE BASKETBALL EVENT
// ============================================
const normalizeBasketballEvent = (game) => {
    return {
        api_event_id: `nba_${game.id}`,
        sport: 'basketball',
        league: 'NBA',
        home_team: game.teams.home.name,
        away_team: game.teams.away.name,
        event_date: new Date(game.date).toISOString(),
        status: mapBasketballStatus(game.status.short),
        home_score: game.scores?.home?.total || null,
        away_score: game.scores?.away?.total || null,
        winner: determineWinner(game.scores?.home?.total, game.scores?.away?.total),
        metadata: {
            venue: game.venue || 'TBA',
            season: game.season,
            quarter: game.status.short
        }
    };
};

// ============================================
// NORMALIZE BASEBALL EVENT
// ============================================
const normalizeBaseballEvent = (game) => {
    return {
        api_event_id: `mlb_${game.id}`,
        sport: 'baseball',
        league: 'MLB',
        home_team: game.teams.home.name,
        away_team: game.teams.away.name,
        event_date: new Date(game.date).toISOString(),
        status: mapBaseballStatus(game.status.short),
        home_score: game.scores?.home?.total || null,
        away_score: game.scores?.away?.total || null,
        winner: determineWinner(game.scores?.home?.total, game.scores?.away?.total),
        metadata: {
            venue: game.venue || 'TBA',
            season: game.season,
            inning: game.status.short
        }
    };
};

// ============================================
// NORMALIZE AMERICAN FOOTBALL EVENT
// ============================================
const normalizeFootballEvent = (game) => {
    return {
        api_event_id: `nfl_${game.id}`,
        sport: 'football',
        league: 'NFL',
        home_team: game.teams.home.name,
        away_team: game.teams.away.name,
        event_date: new Date(game.date).toISOString(),
        status: mapFootballStatus(game.status.short),
        home_score: game.scores?.home?.total || null,
        away_score: game.scores?.away?.total || null,
        winner: determineWinner(game.scores?.home?.total, game.scores?.away?.total),
        metadata: {
            venue: game.venue || 'TBA',
            week: game.week,
            season: game.season,
            quarter: game.status.short
        }
    };
};

// ============================================
// STATUS MAPPERS
// ============================================
const mapSoccerStatus = (status) => {
    const map = {
        'TBD': 'upcoming',
        'NS': 'upcoming',
        '1H': 'live',
        'HT': 'live',
        '2H': 'live',
        'ET': 'live',
        'P': 'live',
        'FT': 'finished',
        'AET': 'finished',
        'PEN': 'finished',
        'CANC': 'cancelled',
        'ABD': 'cancelled',
        'PST': 'cancelled',
        'AWD': 'finished'
    };
    return map[status] || 'upcoming';
};

const mapBasketballStatus = (status) => {
    const map = {
        'NS': 'upcoming',
        'Q1': 'live',
        'Q2': 'live',
        'Q3': 'live',
        'Q4': 'live',
        'OT': 'live',
        'HT': 'live',
        'FT': 'finished',
        'AOT': 'finished',
        'CANC': 'cancelled',
        'PST': 'cancelled'
    };
    return map[status] || 'upcoming';
};

const mapBaseballStatus = (status) => {
    const map = {
        'NS': 'upcoming',
        'LIVE': 'live',
        'FT': 'finished',
        'CANC': 'cancelled',
        'PST': 'cancelled',
        'SUSP': 'cancelled'
    };
    return map[status] || 'upcoming';
};

const mapFootballStatus = (status) => {
    const map = {
        'NS': 'upcoming',
        'Q1': 'live',
        'Q2': 'live',
        'Q3': 'live',
        'Q4': 'live',
        'HT': 'live',
        'OT': 'live',
        'FT': 'finished',
        'AOT': 'finished',
        'CANC': 'cancelled',
        'PST': 'cancelled'
    };
    return map[status] || 'upcoming';
};

// ============================================
// DETERMINE WINNER
// ============================================
const determineWinner = (homeScore, awayScore) => {
    if (homeScore === null || awayScore === null) return null;
    if (homeScore > awayScore) return 'home';
    if (awayScore > homeScore) return 'away';
    return 'draw';
};

// ============================================
// NORMALIZE ODDS
// ============================================
const normalizeOdds = (apiOdds) => {
    const normalized = {
        moneyline: null,
        spread: null,
        total: null
    };

    if (!apiOdds.bookmakers || apiOdds.bookmakers.length === 0) {
        return normalized;
    }

    const bookmaker = apiOdds.bookmakers[0];

    // Find moneyline odds (Match Winner / Home/Away)
    const moneyline = bookmaker.bets.find(bet => 
        bet.name === 'Match Winner' || 
        bet.name === 'Home/Away' ||
        bet.name === 'Money Line'
    );
    
    if (moneyline && moneyline.values) {
        normalized.moneyline = {
            home_odds: parseFloat(moneyline.values.find(v => v.value === 'Home')?.odd || 0),
            away_odds: parseFloat(moneyline.values.find(v => v.value === 'Away')?.odd || 0),
            draw_odds: parseFloat(moneyline.values.find(v => v.value === 'Draw')?.odd || null)
        };
    }

    // Find spread odds (Asian Handicap / Spread)
    const spread = bookmaker.bets.find(bet => 
        bet.name === 'Asian Handicap' ||
        bet.name === 'Spread'
    );
    
    if (spread && spread.values && spread.values.length > 0) {
        normalized.spread = {
            spread_value: parseFloat(spread.values[0].value),
            home_odds: parseFloat(spread.values[0].odd),
            away_odds: parseFloat(spread.values[1]?.odd || 0)
        };
    }

    // Find total odds (Goals Over/Under / Totals)
    const total = bookmaker.bets.find(bet => 
        bet.name === 'Goals Over/Under' ||
        bet.name === 'Totals' ||
        bet.name === 'Over/Under'
    );
    
    if (total && total.values && total.values.length > 0) {
        const totalValue = total.values[0].value.replace(/[^0-9.]/g, '');
        normalized.total = {
            total_value: parseFloat(totalValue),
            over_odds: parseFloat(total.values.find(v => v.value.includes('Over'))?.odd || 0),
            under_odds: parseFloat(total.values.find(v => v.value.includes('Under'))?.odd || 0)
        };
    }

    return normalized;
};

module.exports = {
    normalizeSoccerEvent,
    normalizeBasketballEvent,
    normalizeBaseballEvent,
    normalizeFootballEvent,
    normalizeOdds,
    mapSoccerStatus,
    mapBasketballStatus,
    mapBaseballStatus,
    mapFootballStatus
};