// This file is responsible for creating a Redis client instance
// using the ioredis library and exporting it for use in other parts of the application.
require("dotenv").config();

const Redis = require("ioredis");
const redis = new Redis(process.env.REDIS_URL);
module.exports = redis;
