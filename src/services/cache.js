// src/services/cache.js
const NodeCache = require('node-cache');

// Cache with configurable TTL
const cache = new NodeCache({ 
    stdTTL: parseInt(process.env.CACHE_TTL) || 60,
    checkperiod: 120,
    useClones: false
});

// Cache statistics
let cacheHits = 0;
let cacheMisses = 0;

module.exports = {
    get: (key) => {
        const value = cache.get(key);
        if (value !== undefined) {
            cacheHits++;
        } else {
            cacheMisses++;
        }
        return value;
    },
    
    set: (key, value, ttl) => {
        return cache.set(key, value, ttl || parseInt(process.env.CACHE_TTL) || 60);
    },
    
    del: (key) => cache.del(key),
    
    flush: () => cache.flushAll(),
    
    stats: () => ({
        ...cache.getStats(),
        hits: cacheHits,
        misses: cacheMisses,
        hitRate: cacheHits / (cacheHits + cacheMisses) || 0
    })
};