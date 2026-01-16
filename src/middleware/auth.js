// src/middleware/auth.js

const authenticateFiveM = (req, res, next) => {
    const secret = req.headers['x-api-secret'];
    
    if (!secret || secret !== process.env.API_SECRET) {
        return res.status(401).json({ 
            success: false,
            error: 'Unauthorized - Invalid API secret' 
        });
    }
    
    next();
};

module.exports = { authenticateFiveM };