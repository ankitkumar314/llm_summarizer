const { v4: uuidv4 } = require("uuid");
const queue = require("../queue/queue");
const db = require("../repository/summary");
const redis = require("../cache/redis");
const { hashContent } = require("../utils/utility");

exports.submitJob = async (req, res) => {
  const { url, text, headers } = req.body;

  if (!url && !text) {
    return res.status(400).json({ error: "Provide url or text" });
  }

  const contentKey = hashContent(text || url);

  // Check cache
  const cached = await redis.get(`summary:${contentKey}`);
  if (cached) {
    return res.json({
      job_id: "cached",
      status: "completed",
      summary: cached,
      cached: true,
    });
  }

  const jobId = uuidv4();

  const job = {
    id: jobId,
    status: "queued",
    url,
    text,
    created_at: new Date().toISOString(),
    headers,
    cachedKey: contentKey,
  };

 const resp = await db.createJob(job);
 console.log("resp", resp);

  await queue.add("summarize", job);

  res.json({
    job_id: jobId,
    status: "queued",
  });
};

exports.getStatus = async (req, res) => {
  const job = await db.getJob(req.params.id);

  if (!job) return res.status(404).json({ error: "Not found" });

  res.json({
    job_id: job.id,
    status: job.status,
    created_at: job.created_at,
  });
};

exports.getResult = async (req, res) => {
  const job = await db.getJob(req.params.id);

  if (!job) return res.status(404).json({ error: "Not found" });

  if (job.status !== "completed") {
    return res.status(400).json({ error: "Not ready" });
  }

  res.json({
    job_id: job.id,
    original_url: job.url,
    summary: job.summary,
    cached: false,
  });
};