const { Queue } = require("bullmq");
const redis = require("../cache/redis");

const summarizationQueue = new Queue("summarization", {
  connection: redis,
});

module.exports = summarizationQueue;