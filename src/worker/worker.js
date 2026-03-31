const { Worker } = require("bullmq");
const redis = require("../cache/redis");
const axios = require("axios");
const { summarize } = require("./summarizer");
const db = require("../repository/summary");
const { extractContentFromURL, limitWords } = require("../utils/utility");

async function fetchContent(url, headers) {
  const content = await extractContentFromURL(url, headers);
  console.log("Content:", content);
  const limitedContent = limitWords(content);
  console.log("Limited Content:", limitedContent);
  return limitedContent.text;
}

const worker = new Worker(
  "summarization",
  async (job) => {
    const { id, url, text, headers, cachedKey } = job.data;

    try {
      db.updateJob(id, { status: "processing" });

      let content = text;

      if (url) {
        content = await fetchContent(url, headers);
      }

      const summary = await summarize(content);

      db.updateJob(id, {
        status: "completed",
        summary,
      });

      // Cache result
      await redis.set(`summary:${cachedKey}`, summary, "EX", 60 * 60 * 24);

    } catch (err) {
      db.updateJob(id, {
        status: "failed",
        error: err.message,
      });
      throw err;
    }
  },
  {
    connection: redis,
    lockDuration: 300000,
  }
);

console.log("Worker started...");