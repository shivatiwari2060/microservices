require("dotenv").config();
const express = require("express");
const app = express();
const cors = require("cors");
const helmet = require("helmet");
const { RateLimiterRedis } = require("rate-limiter-flexible");
const { RedisStore } = require("rate-limit-redis");
const { rateLimit } = require("express-rate-limit");
const mongoose = require("mongoose");
const mediaRoutes = require("./routes/media-routes");
const errorHandler = require("./middleware/errorHandler");
const logger = require("./utils/logger");
const redis = require("./utils/redis");
const { connectToRabbitMQ, consumeEvent } = require("./utils/rabbitmq");
const { handlePostDeleted } = require("./eventHandlers/media-event-handlers");

const PORT = process.env.PORT || 3003;

// connect to mongoose
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    logger.info("Connected to MongoDB");
  })
  .catch((error) => {
    logger.error("Error connecting to MongoDB", error);
  });

app.use(cors());
app.use(helmet());
app.use(express.json());

app.use((req, res, next) => {
  logger.info(`Received ${req.method} request to ${req.url}`);
  logger.info(`Request body:${JSON.stringify(req.body)}`);
  next();
});

// DDOS Protection and rate Limiting

const rateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "middleware",
  points: 10, //10 requests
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
        message: "Too many requests, Please try again Later",
      });
    });
});

// Ip based rate limiting for sensitive endpoints
const sensitiveRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, //15 minutes
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Too many requests from ${req.ip}`);
    return res.status(429).json({
      success: false,
      message: "Too many requests,Please try again later",
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
});

app.use("/api/media", sensitiveRateLimiter, mediaRoutes);

app.use(errorHandler);

// start the server
async function startServer() {
  try {
    await connectToRabbitMQ();

    // consume events from RabbitMQ

    await consumeEvent("post.deleted", handlePostDeleted);
    app.listen(PORT, () => {
      logger.info(`Media service is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Error starting the server:", error);
    process.exit(1); // Exit the process with failure
  }
}
startServer();

// unhandled promise rejection
process.on("unhandledRejection", (reason, promise) => {
  logger.error(`Unhandled Rejection at:${promise},reason:${reason}`);
});
