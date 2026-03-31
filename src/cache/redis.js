const IORedis = require("ioredis");
require("dotenv").config();

const redis = new IORedis({
  host: process.env.REDIS_HOST,
  port: process.env.REDIS_PORT,
  maxRetriesPerRequest: null,
});

module.exports = redis;