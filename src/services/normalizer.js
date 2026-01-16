// src/services/normalizer.js - THE ODDS API VERSION

// ============================================
// NORMALIZE THE ODDS API EVENT
// ============================================
const normalizeOddsApiEvent = (apiEvent, sportType) => {
    // Determine sport-specific details
    let sport, league;
    
    if (sportType === 'soccer') {
        sport = 'soccer';
        if (apiEvent.sport_key.includes('epl')) league = 'Premier League';
        else if (apiEvent.sport_key.includes('la_liga')) league = 'La Liga';
        else if (apiEvent.sport_key.includes('bundesliga')) league = 'Bundesliga';
        else if (apiEvent.sport_key.includes('serie_a')) league = 'Serie A';
        else if (apiEvent.sport_key.includes('ligue_one')) league = 'Ligue 1';
        else league = 'Soccer';
    } else if (sportType === 'basketball') {
        sport = 'basketball';
        league = 'NBA';
    } else if (sportType === 'baseball') {
        sport = 'baseball';
        league = 'MLB';
    } else if (sportType === 'football') {
        sport = 'football';
        league = 'NFL';
    }

    // Extract odds
    const odds = normalizeOddsApiOdds(apiEvent);

    return {
        api_event_id: apiEvent.id,
        sport: sport,
        league: league,
        home_team: apiEvent.home_team,
        away_team: apiEvent.away_team,
        event_date: apiEvent.commence_time,
        status: determineStatus(apiEvent.commence_time),
        home_score: null,
        away_score: null,
        winner: null,
        odds: odds,
        metadata: {
            sport_key: apiEvent.sport_key,
            sport_title: apiEvent.sport_title
        }
    };
};

// ============================================
// NORMALIZE ODDS FROM THE ODDS API
// ============================================
const normalizeOddsApiOdds = (apiEvent) => {
    const normalized = {
        moneyline: null,
        spread: null,
        total: null
    };

    if (!apiEvent.bookmakers || apiEvent.bookmakers.length === 0) {
        return normalized;
    }

    // Use first bookmaker's odds
    const bookmaker = apiEvent.bookmakers[0];

    // Find H2H (Moneyline) market
    const h2hMarket = bookmaker.markets.find(m => m.key === 'h2h');
    if (h2hMarket && h2hMarket.outcomes) {
        const homeOutcome = h2hMarket.outcomes.find(o => o.name === apiEvent.home_team);
        const awayOutcome = h2hMarket.outcomes.find(o => o.name === apiEvent.away_team);
        const drawOutcome = h2hMarket.outcomes.find(o => o.name === 'Draw');

        normalized.moneyline = {
            home_odds: homeOutcome ? parseFloat(homeOutcome.price) : 0,
            away_odds: awayOutcome ? parseFloat(awayOutcome.price) : 0,
            draw_odds: drawOutcome ? parseFloat(drawOutcome.price) : null
        };
    }

    // Find Spreads market
    const spreadsMarket = bookmaker.markets.find(m => m.key === 'spreads');
    if (spreadsMarket && spreadsMarket.outcomes && spreadsMarket.outcomes.length >= 2) {
        const homeOutcome = spreadsMarket.outcomes.find(o => o.name === apiEvent.home_team);
        const awayOutcome = spreadsMarket.outcomes.find(o => o.name === apiEvent.away_team);

        if (homeOutcome) {
            normalized.spread = {
                spread_value: parseFloat(homeOutcome.point),
                home_odds: parseFloat(homeOutcome.price),
                away_odds: awayOutcome ? parseFloat(awayOutcome.price) : 0
            };
        }
    }

    // Find Totals (Over/Under) market
    const totalsMarket = bookmaker.markets.find(m => m.key === 'totals');
    if (totalsMarket && totalsMarket.outcomes && totalsMarket.outcomes.length >= 2) {
        const overOutcome = totalsMarket.outcomes.find(o => o.name === 'Over');
        const underOutcome = totalsMarket.outcomes.find(o => o.name === 'Under');

        if (overOutcome && underOutcome) {
            normalized.total = {
                total_value: parseFloat(overOutcome.point),
                over_odds: parseFloat(overOutcome.price),
                under_odds: parseFloat(underOutcome.price)
            };
        }
    }

    return normalized;
};

// ============================================
// DETERMINE EVENT STATUS
// ============================================
const determineStatus = (commenceTime) => {
    const eventTime = new Date(commenceTime).getTime();
    const now = Date.now();
    
    if (now < eventTime) {
        return 'upcoming';
    } else if (now >= eventTime && now < eventTime + (3 * 60 * 60 * 1000)) {
        return 'live'; // Within 3 hours of start
    } else {
        return 'finished';
    }
};

// ============================================
// DETERMINE WINNER (HELPER)
// ============================================
const determineWinner = (homeScore, awayScore) => {
    if (homeScore === null || awayScore === null) return null;
    if (homeScore > awayScore) return 'home';
    if (awayScore > homeScore) return 'away';
    return 'draw';
};

module.exports = {
    normalizeOddsApiEvent,
    normalizeOddsApiOdds,
    determineStatus,
    determineWinner
};