require("dotenv").config();
const express = require("express");
const app = express();
const mongoose = require("mongoose");
const logger = require("./utils/logger");
const helmet = require("helmet");
const cors = require("cors");
const { RateLimiterRedis } = require("rate-limiter-flexible");
const redis = require("./utils/redis");
const { rateLimit } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const routes = require("./routes/identity-service");
const errorHandler = require("./middleware/errorHandler");

// connect to database
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    logger.info("Connected to MongoDB.");
  })
  .catch((error) => logger.error("Error connecting to MongoDB:", error));

// middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173", // React dev server
    credentials: true, // Allow cookies to be sent with requests
  })
);
app.use(express.json());

app.use((req, res, next) => {
  logger.info(`Received  ${req.method} request to ${req.url}`);
  logger.info(`Request body: ${JSON.stringify(req.body)}`);
  next();
});

// DDOS Proctection and rate limiting
const rateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "middleware",
  points: 10, // 10 requests
  duration: 1, //per second
});
app.use((req, res, next) => {
  rateLimiter
    .consume(req.ip)
    .then(() => next())
    .catch(() => {
      logger.warn(`Too many requests from ${req.ip}`);
      res.status(429).json({
        success: false,
        message: "Too many requests, please try again later.",
      });
    });
});

// Ip based rate limiting for sensitive endpoints
const sensitiveEndPointsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 requests per windowMs
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res) => {
    logger.warn(
      `Too many requests from ${req.ip} to sensitive endpoint ${req.originalUrl}`
    );
    res.status(429).json({
      success: false,
      message: "Too many requests,please try again later.",
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
});

// apply this sensitiveEndPointsLimiter to our routes
app.use("/api/auth/register", sensitiveEndPointsLimiter);

// routes
app.use("/api/auth", routes);

// error handler
app.use(errorHandler);
// start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  logger.info(`Server is running on http://localhost:${PORT}`);
});

// unhandled promise rejection
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
});
