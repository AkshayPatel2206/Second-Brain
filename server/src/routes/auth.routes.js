const express = require("express");

const {
    register,
    login,
    getMe,
    logout
} = require("../controllers/auth.controller");

const { protect } = require("../middleware/auth.middleware");
const { authLimiter } = require("../middleware/rateLimitMiddleware");
const { validateBody } = require("../middleware/validateMiddleware");
const { registerSchema, loginSchema } = require("../validators/schemas");

const router = express.Router();

router.post("/register", authLimiter, validateBody(registerSchema), register);
router.post("/login", authLimiter, validateBody(loginSchema), login);
router.get("/me", protect, getMe);
router.post("/logout", logout);

module.exports = router;