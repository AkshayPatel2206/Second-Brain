const jwt = require("jsonwebtoken");

const protect = (req,res,next) => {
    try {
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Not authenticated. Please login."
            });
        }
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;
        next()
    } catch (error) {
        console.log("JWT Error:", error.message);
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
        
    }
}
module.exports = { protect };