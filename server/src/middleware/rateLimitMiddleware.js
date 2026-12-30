
const { rateLimit } = require("express-rate-limit");

const createLimiter = (windowMs, limit) => {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        handler: (req, res) => {
            return res.status(429).json({
                success: false,
                message: "Too many requests, please try again later.",
            });
        },
    });
};

const authLimiter = createLimiter(
    15 * 60 * 1000,
    15
);

const aiLimiter = createLimiter(
    10 * 60 * 1000,
    30
);

const apiLimiter = createLimiter(
    15 * 60 * 1000,
    200
);

module.exports = {
    authLimiter,
    aiLimiter,
    apiLimiter,
};
