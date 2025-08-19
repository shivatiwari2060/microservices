require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const logger = require("./utils/logger");
const proxy = require("express-http-proxy");

const app = express();
const PORT = process.env.PORT || 3000;
const redis = require("./utils/redis");
const errorHandler = require("./middleware/errorHandler");
const { validateToken } = require("./middleware/authMiddleware");

app.use(helmet());
app.use(
  cors({
    origin: "http://localhost:5173", // React dev server
    credentials: true,
  })
);
app.use(express.json());

// rate limiting middleware

const ratelimitOptions = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many requests,please try again later.",
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
  }),
});

// Apply rate limiting to all routes
app.use(ratelimitOptions);
app.use((req, res, next) => {
  logger.info(`Received ${req.method} request to ${req.url}`);
  logger.info(`Request body: ${JSON.stringify(req.body)}`);
  next();
});

// Proxy routes to the respective services
const proxyOptions = {
  proxyReqPathResolver: (req) => {
    return req.originalUrl.replace(/^\/v1/, "/api");
  },
  proxyErrorHandler: (err, res, next) => {
    logger.error(`proxy error:${err.message}`);
    logger.error(`proxy error stack:${err.stack}`);
    console.log(`proxy error:`, err);

    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: err.message,
    });
  },
};

// setting up proxy for identity service
app.use(
  "/v1/auth",
  proxy(process.env.IDENTITY_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["Content-Type"] = "application/json";
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        ` Response received from identity service: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

// setting up proxy for post-service
app.use(
  "/v1/posts",
  validateToken,
  proxy(process.env.POST_SERVICE_URL, {
    ...proxyOptions,
    parseReqBody: false,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["Content-Type"] = "application/json";
      proxyReqOpts.headers["x-user-id"] = srcReq.user.userId; // Adding user ID to headers
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response received from post service: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

//setting up proxy for media service
app.use(
  "/v1/media",
  validateToken,
  proxy(process.env.MEDIA_SERVICE_URL, {
    ...proxyOptions,
    parseReqBody: false,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["x-user-id"] = srcReq.user.userId; // Adding user ID to headers

      if (!srcReq.headers["content-type"].startsWith("multipart/form-data")) {
        proxyReqOpts.headers["content-type"] = "application/json";
      }

      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response received from  media service:${proxyRes.statusCode}`
      );
      return proxyResData;
    },
    parseReqBody: false, // Disable body parsing for media service
  })
);

// setting up proxy for search-service
app.use(
  "/v1/search",
  validateToken,
  proxy(process.env.SEARCH_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["content-type"] = "application/json";
      proxyReqOpts.headers["x-user-id"] = srcReq.user.userId;
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response received from search service: ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
    parseReqBody: true, // Enable body parsing for search service
  })
);

app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`API Gateway is running 0n http://localhost:${PORT}`);
  logger.info(
    `Identity Service is running on ${process.env.IDENTITY_SERVICE_URL}`
  );
  logger.info(`Post Service is running on ${process.env.POST_SERVICE_URL}`);
  logger.info(`Media Service is running on ${process.env.MEDIA_SERVICE_URL}`);
  logger.info(`Search Service is running on ${process.env.SEARCH_SERVICE_URL}`);
  logger.info(`Redis is running on ${process.env.REDIS_URL} `);
});
