require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");
const redis = require("./utils/redis");
const { RateLimiterRedis } = require("rate-limiter-flexible");
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const errorHandler = require("./middleware/errorHandler");
const logger = require("./utils/logger");
const { connectToRabbitMQ, consumeEvent } = require("./utils/rabbitmq");
const searchRoutes = require("./routes/search-routes");
const {
  handlePostCreated,
  handlePostDeleted,
} = require("./eventHandlers/search-event-handlers");

const app = express();
const PORT = process.env.PORT || 3004;

//connect to mongodb
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    return logger.info("Connected to MongoDB");
  })
  .catch((error) => logger.error("Error connecting to MongoDB:", error));

//   middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  logger.info(`Received ${req.method} request for ${req.url}`);
  logger.info(`Request body :${JSON.stringify(req.body)}`);
  next();
});

// DDOS protection and rate limiting
const rateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "middleware",
  points: 10, // 10 requests
  duration: 1, //per second
});

app.use((req, res, next) => {
  rateLimiter
    .consume(req.ip)
    .then(() => {
      next();
    })
    .catch(() => {
      logger.warn(`Too many requests from ${req.ip}`);
      res.status(429).json({
        success: false,
        message: "Too many requests, Please try again later",
      });
    });
});

// IP based rate limiting for the sensitive endpoints

const sensitiveRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Too many requests from ${req.ip}`);
    res.status(429).json({
      success: false,
      message: "Too many requests,Please try again later",
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
});
// routes
app.use(
  "/api/search",
  sensitiveRateLimiter,
  (req, res, next) => {
    req.redisClient = redis; // Pass redis client to routes
    next();
  },
  searchRoutes
);
// error handling middleware
app.use(errorHandler);

// start the server
async function startServer() {
  try {
    await connectToRabbitMQ();
    consumeEvent("post.created", handlePostCreated);
    consumeEvent("post.deleted", handlePostDeleted);
    app.listen(PORT, () => {
      logger.info(`Search service is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Error starting the server:", error);
    process.exit(1);
  }
}
startServer();

// unhandled promise rejection
process.on("unhandledRejection", (error) => {
  logger.error("Unhandled promise rejection:", error);
  process.exit(1);
});
