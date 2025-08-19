require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const { RateLimiterRedis } = require("rate-limiter-flexible");
const { rateLimit } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");

const postRoutes = require("./routes/post-routes");
const logger = require("./utils/logger");
const redis = require("./utils/redis");
const errorHandler = require("./middleware/errorHandler");
const { connectToRabbitMQ } = require("./utils/rabbitmq");

const app = express();
const PORT = process.env.PORT || 3002;

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    logger.info("Connected to MongoDB successfully");
  })
  .catch((error) => {
    logger.error("Error connecting to MongoDB:", error.message);
  });

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: "http://localhost:5173", // Adjust as needed

    credentials: true, // Allow credentials if needed
  })
);
app.use(express.json());

app.use((req, res, next) => {
  logger.info(`Request Method: ${req.method}, Request URL: ${req.url}`);
  logger.info(`Request Body: ${JSON.stringify(req.body)}`);
  next();
});

// DDOS Proctection and rate Limiting
// const rateLimiter = new RateLimiterRedis({
//   storeClient: redis,
//   keyPrefix: "middleware",
//   points: 10,
//   duration: 1,
// });

// app.use((req, res, next) => {
//   rateLimiter
//     .consume(req.ip)
//     .then(() => {
//       next();
//     })
//     .catch(() => {
//       logger.warn(`Too many requests from ${req.ip}`);
//       res.status(429).json({
//         success: false,
//         message: "Too many requests, Please try again later",
//       });
//     });
// });

// // Ip based rate limiting for sensitive endpoints
// const sensitiveEndPointsLimiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 50, // limit each IP to 50 requests per windowMs
//   standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
//   legacyHeaders: false, // Disable the `X-RateLimit-*` headers
//   handler: (req, res) => {
//     logger.warn(`Too many requests from ${req.ip}`);
//     res.status(429).json({
//       success: false,
//       message: "Too many requests,Please try again later",
//     });
//   },
//   store: new RedisStore({
//     sendCommand: (...args) => redis.call(...args),
//   }),
// });
// routes -> pass redis to routes
app.use(
  "/api/posts",
  // sensitiveEndPointsLimiter,
  // (req, res, next) => {
  //   req.redisClient = redis; // Pass redis client to routes
  //   next();
  // },
  postRoutes
);

// error handler
app.use(errorHandler);

async function startServer() {
  try {
    await connectToRabbitMQ();
    // Start the server
    app.listen(PORT, () => {
      logger.info(`Post service is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Error starting server:", error);
    process.exit(1); // Exit the process with failure code
  }
}
startServer();

// unhandled promise rejection
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1); // Exit the process with failure code
});
