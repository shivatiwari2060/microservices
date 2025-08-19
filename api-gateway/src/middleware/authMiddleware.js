require("dotenv").config();

const logger = require("../utils/logger");
const jwt = require("jsonwebtoken");

const validateToken = (req, res, next) => {
  const authHeaders = req.headers["authorization"];
  const token = authHeaders && authHeaders.split(" ")[1];
  if (!token) {
    logger.error("No token provided");
    return res.status(401).json({
      success: false,
      message: "No token provided",
    });
  }
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      logger.error("Invalid token");
      return res.status(429).json({
        success: false,
        message: "Invalid token",
      });
    }
    req.user = user;
    next();
  });
};

module.exports = {
  validateToken,
};
