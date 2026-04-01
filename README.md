# AI-Powered Text Summarization Service

A production-ready asynchronous text summarization service built with Node.js, Express, BullMQ, Redis, and MongoDB. The service uses LangChain with DeepSeek AI to generate concise summaries from text or URLs.

## 🏗️ Architecture Overview

This project follows a **queue-based asynchronous architecture** to handle long-running LLM operations efficiently:

```
Client Request → API → Redis Cache Check → Queue → Worker → LLM → Database → Cache
```

### Key Components

1. **Express API Server** - Handles HTTP requests and responses
2. **BullMQ Queue** - Manages job distribution and processing
3. **Worker Process** - Consumes jobs and processes summarization
4. **Redis** - Caching layer and queue backend
5. **MongoDB** - Persistent job storage
6. **LangChain + DeepSeek** - LLM integration for summarization

---

## 📁 Project Structure

```
src/
├── api/
│   ├── controller.js      # Request handlers
│   └── routes.js          # API route definitions
├── cache/
│   └── redis.js           # Redis client configuration
├── entity/
│   ├── db.js              # MongoDB connection
│   └── summaryTable.js    # Mongoose schema
├── queue/
│   └── queue.js           # BullMQ queue instance
├── repository/
│   └── summary.js         # Database operations
├── utils/
│   └── utility.js         # Helper functions
├── worker/
│   ├── summarizer.js      # LLM summarization logic
│   └── worker.js          # BullMQ worker
└── app.js                 # Application entry point
```

---

## 🔌 API Contract

### Base URL
```
http://localhost:3000
```

### Endpoints

#### 1. Submit Summarization Job

**POST** `/submit`

Submit text or URL for summarization.

**Request Body:**
```json
{
  "text": "Your long text content here...",  // Optional
  "url": "https://example.com/article",     // Optional
  "headers": {                               // Optional custom headers for URL fetch
    "Authorization": "Bearer token"
  }
}
```

**Response (Cache Hit):**
```json
{
  "job_id": "cached",
  "status": "completed",
  "summary": "AI-generated summary...",
  "cached": true
}
```

**Response (New Job):**
```json
{
  "job_id": "d3847366-4e28-405a-9a86-f100622de99d",
  "status": "queued"
}
```

**Validation:**
- At least one of `text` or `url` must be provided
- Returns `400` if both are missing

---

#### 2. Get Job Status

**GET** `/status/:id`

Check the current status of a summarization job.

**Response:**
```json
{
  "job_id": "d3847366-4e28-405a-9a86-f100622de99d",
  "status": "processing",  // queued | processing | completed | failed
  "created_at": "2026-03-31T18:16:07.540Z"
}
```

**Error Response:**
```json
{
  "error": "Not found"
}
```

---

#### 3. Get Job Result

**GET** `/result/:id`

Retrieve the completed summary.

**Response (Success):**
```json
{
  "job_id": "d3847366-4e28-405a-9a86-f100622de99d",
  "original_url": "https://example.com/article",
  "summary": "AI-generated summary of the content...",
  "cached": false
}
```

**Error Responses:**
```json
{
  "error": "Not found"  // Job doesn't exist
}
```

```json
{
  "error": "Not ready"  // Job still processing or failed
}
```

---

## 🗄️ Database Design

### Technology Choice: **MongoDB with Mongoose**

**Why MongoDB?**
- **Flexible Schema**: Job metadata can evolve without migrations
- **Document Model**: Natural fit for job data with nested objects
- **Scalability**: Horizontal scaling for high-volume job processing
- **JSON-Native**: Seamless integration with Node.js/Express

### Job Schema

```javascript
{
  id: String,              // UUID v4 (indexed, unique)
  status: String,          // Enum: queued | processing | completed | failed
  url: String,             // Optional source URL
  text: String,            // Optional source text
  headers: Object,         // Optional custom headers for URL fetch
  summary: String,         // LLM-generated summary
  error: String,           // Error message if failed
  created_at: Date,        // Job creation timestamp
  completed_at: Date,      // Completion timestamp
  failed_at: Date,         // Failure timestamp
  cachedKey: String,       // SHA-256 hash for cache lookup
  createdAt: Date,         // Auto-managed by Mongoose
  updatedAt: Date          // Auto-managed by Mongoose
}
```

**Indexes:**
- `id` field is indexed for fast lookups via `findOne({ id })`

---

## 🔑 Cache Strategy

### Technology Choice: **Redis**

**Why Redis?**
- **In-Memory Speed**: Sub-millisecond response times
- **TTL Support**: Automatic expiration of cached summaries
- **BullMQ Backend**: Dual-purpose (cache + queue storage)
- **Atomic Operations**: Thread-safe cache operations

### Cache Key Design

**Format:**
```
summary:{SHA256_HASH}
```

**Hash Generation:**
```javascript
const crypto = require("crypto");
const contentKey = crypto
  .createHash("sha256")
  .update(text || url)
  .digest("hex");
```

**Why SHA-256?**
- **Deterministic**: Same input always produces same hash
- **Collision-Resistant**: Virtually no hash collisions
- **Fixed Length**: 64-character hex string (256 bits)
- **Content-Based**: Different text/URLs get unique keys

### Cache Behavior

**TTL (Time To Live):** 24 hours (86,400 seconds)

**Cache Flow:**
1. **Submit Request** → Hash content → Check Redis
2. **Cache Hit** → Return cached summary immediately
3. **Cache Miss** → Create job → Process → Store in cache
4. **Expiration** → After 24 hours, cache entry auto-deleted

**Example:**
```javascript
// Set cache with 24-hour expiration
await redis.set(`summary:${cachedKey}`, summary, "EX", 60 * 60 * 24);

// Get cache
const cached = await redis.get(`summary:${contentKey}`);
```

---

## 📏 Text Processing Limits

### Maximum Word Limit: **10,000 words**

**Why 10,000 words?**
- **LLM Context Window**: Prevents token limit errors
- **Processing Time**: Keeps jobs under 5-minute lock duration
- **Cost Optimization**: Reduces API costs for large documents
- **Quality**: Better summaries from focused content

### Text Truncation

```javascript
function limitWords(text, maxWords = 10000) {
  const words = text.split(/\s+/);
  
  if (words.length <= maxWords) {
    return {
      text,
      truncated: false,
      originalWordCount: words.length,
    };
  }
  
  const limitedText = words.slice(0, maxWords).join(" ");
  
  return {
    text: limitedText,
    truncated: true,
    originalWordCount: words.length,
  };
}
```

**Behavior:**
- Text under 10,000 words → Processed as-is
- Text over 10,000 words → Truncated to first 10,000 words
- Original word count tracked for logging

---

## 🌐 URL Content Extraction

### Technology: **Mozilla Readability + JSDOM**

**Features:**
- Extracts main article content from web pages
- Removes ads, navigation, footers, and clutter
- Handles complex HTML structures
- Respects robots.txt with User-Agent header

**User-Agent:**
```
SummarizationBot/1.0 (Educational Project; Node.js)
```

**Process:**
1. Fetch HTML with axios (10-second timeout)
2. Parse with JSDOM
3. Extract readable content with Readability
4. Limit to 10,000 words
5. Send to LLM for summarization

---

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the project root:

```env
# Server
PORT=3000

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# MongoDB
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/summary

# DeepSeek AI
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_API_KEY=sk-your-api-key-here
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js v18+
- Redis server running
- MongoDB Atlas account or local MongoDB

### Installation

```bash
# Install dependencies
npm install

# Start Redis (if local)
redis-server

# Start the application
npm start
```

### Testing the API

```bash
# Submit a text summarization job
curl -X POST http://localhost:3000/submit \
  -H "Content-Type: application/json" \
  -d '{"text": "Your long text here..."}'

# Check job status
curl http://localhost:3000/status/{job_id}

# Get result
curl http://localhost:3000/result/{job_id}
```

---

## 🔧 Technical Decisions

### 1. **Why BullMQ over direct processing?**
   - **Non-blocking**: API responds immediately
   - **Reliability**: Jobs persist in Redis if worker crashes
   - **Scalability**: Multiple workers can process jobs in parallel
   - **Retry Logic**: Built-in failure handling

### 2. **Why separate worker process?**
   - **Resource Isolation**: LLM calls don't block API
   - **Lock Management**: 5-minute lock duration for long-running jobs
   - **Error Handling**: Worker failures don't crash API server

### 3. **Why hash-based cache keys?**
   - **Deduplication**: Same content gets same summary
   - **Privacy**: Original text not stored in cache key
   - **Efficiency**: Fixed-length keys for fast lookups

### 4. **Why MongoDB over PostgreSQL?**
   - **Schema Flexibility**: Job metadata evolves over time
   - **JSON-Native**: No ORM impedance mismatch
   - **Horizontal Scaling**: Easier sharding for high volume

---

## 📊 Job Lifecycle

```
1. Client submits job
   ↓
2. Check Redis cache (by content hash)
   ↓
3. If cached → Return immediately
   ↓
4. If not cached:
   - Generate UUID
   - Create job in MongoDB (status: queued)
   - Add job to BullMQ queue
   ↓
5. Worker picks up job
   - Update status: processing
   - Fetch URL content (if URL provided)
   - Limit to 10,000 words
   - Send to DeepSeek LLM
   ↓
6. On success:
   - Update status: completed
   - Store summary in MongoDB
   - Cache summary in Redis (24h TTL)
   ↓
7. On failure:
   - Update status: failed
   - Store error message
   - Job moved to failed queue
```

---

## 🛡️ Error Handling

### Worker Lock Duration: **5 minutes (300,000ms)**

Prevents lock renewal errors for long-running LLM calls.

### Retry Strategy

- Failed jobs are moved to BullMQ failed queue
- No automatic retries (prevents duplicate LLM calls)
- Manual retry possible via BullMQ dashboard

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `Provide url or text` | Missing both fields | Include at least one |
| `Not found` | Invalid job ID | Check job ID format |
| `Not ready` | Job still processing | Poll `/status` endpoint |
| `Lock renewal error` | Job exceeds 5 minutes | Increase `lockDuration` |

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `express` | Web framework |
| `bullmq` | Queue management |
| `ioredis` | Redis client |
| `mongoose` | MongoDB ODM |
| `@langchain/openai` | LLM integration |
| `@mozilla/readability` | Content extraction |
| `jsdom` | HTML parsing |
| `axios` | HTTP client |
| `uuid` | Job ID generation |
| `dotenv` | Environment config |

---


## 🤝 Contributing
<img width="528" height="540" alt="Screenshot 2026-04-01 at 1 57 07 PM" src="https://github.com/user-attachments/assets/bc5d286b-9ede-4deb-bad0-bc4a9988d9ae" />

This is an educational project. Feel free to fork and experiment!
