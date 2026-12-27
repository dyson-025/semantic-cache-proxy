# Semantic Cache Proxy

A backend LLM API proxy that reduces repeated LLM inference calls using exact-match and semantic caching.

Semantic Cache Proxy intercepts chat completion requests, checks whether a previous response can be reused, and calls the LLM provider only when a suitable cached response is unavailable.

## Architecture

```mermaid
flowchart TD
    A[Client] --> B[Fastify API]
    B --> C[Redis Exact Cache]
    C -->|Hit| Z[Return Response]
    C -->|Miss| D[Ollama Embeddings]
    D --> E[PostgreSQL + pgvector]
    E -->|Similarity >= 0.90| Z
    E -->|No Suitable Match| F[Concurrency Coordination]
    F --> G[Groq API]
    G --> H[Store Response]
    H --> E
    H --> C
    C --> Z
```

## Features

- **Exact caching:** Redis-based response retrieval for identical requests.
- **Semantic caching:** PostgreSQL and pgvector-based nearest-neighbour retrieval.
- **Similarity threshold:** Configurable threshold, currently `0.90`.
- **LLM integration:** Groq API for generating responses on cache misses.
- **Local embeddings:** Ollama with `nomic-embed-text`.
- **Two-level caching:** Redis exact cache followed by PostgreSQL semantic cache.
- **Concurrency control:** In-process single-flight and Redis distributed locks.
- **Generation configuration matching:** Cache lookup considers model and generation settings.
- **Degraded operation:** PostgreSQL cache retrieval remains available when Redis is unavailable.
- **Automated tests and evaluation:** Vitest test suite and a semantic retrieval evaluation dataset.
- **Benchmarking:** Autocannon-based Redis benchmark and sequential PostgreSQL/Groq measurements.

## Tech Stack

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| Backend framework | Fastify |
| Exact cache | Redis 7 |
| Semantic database | PostgreSQL 16 |
| Vector search | pgvector |
| Embedding model | Ollama — nomic-embed-text |
| LLM provider | Groq API |
| Concurrency | Single-flight and Redis distributed locks |
| Testing | Vitest |
| Benchmarking | Autocannon |
| Infrastructure | Docker Compose |

## Project Structure

```text
semantic-cache-proxy/
├── src/
│   ├── benchmark/
│   │   └── run-benchmark.ts
│   ├── errors/
│   ├── evaluation/
│   │   ├── dataset.ts
│   │   ├── dataset.test.ts
│   │   ├── run-evaluation.ts
│   │   └── types.ts
│   ├── plugins/
│   │   ├── postgres.ts
│   │   └── redis.ts
│   ├── repositories/
│   │   ├── cache.repository.ts
│   │   ├── redis-cache.repository.ts
│   │   └── redis-lock.repository.ts
│   ├── routes/
│   │   ├── chat.routes.ts
│   │   ├── db.routes.ts
│   │   └── embedding.routes.ts
│   ├── services/
│   │   ├── cache.service.ts
│   │   ├── distributed-lock.service.ts
│   │   ├── embedding.service.ts
│   │   └── llm.service.ts
│   ├── utils/
│   │   ├── similarity.ts
│   │   └── single-flight.ts
│   └── server.ts
├── docker-compose.yml
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

## How It Works

1. A client sends a chat completion request.
2. The proxy constructs a cache key using the request, model, and generation configuration.
3. Redis checks for an exact response match.
4. If Redis misses, the proxy generates an embedding using Ollama.
5. PostgreSQL performs a nearest-neighbour search using cosine distance.
6. If the nearest candidate meets the `0.90` similarity threshold, its response is returned.
7. Otherwise, concurrency coordination prevents unnecessary duplicate generation.
8. Groq generates the response.
9. The generated response and embedding are stored in PostgreSQL and Redis.

## Getting Started

### Prerequisites

- Node.js
- npm
- Docker Desktop
- Ollama
- Groq API key

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd semantic-cache-proxy
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start infrastructure

```bash
docker compose up -d
```

This starts:

| Service | Container | Host Port |
|---|---|---:|
| PostgreSQL + pgvector | semantic-cache-db | 5433 |
| Redis | semantic-cache-redis | 6379 |

### 4. Configure environment variables

Create a `.env` file:

```env
DATABASE_URL=postgresql://semantic_user:semantic_pass@127.0.0.1:5433/semantic_cache
REDIS_URL=redis://localhost:6379
GROQ_API_KEY=your_groq_api_key
```

Never commit your `.env` file.

### 5. Initialize PostgreSQL

Connect to the database:

```bash
docker exec -it semantic-cache-db psql -U semantic_user -d semantic_cache
```

Create the extension, table, and index:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS semantic_cache (
    id BIGSERIAL PRIMARY KEY,
    prompt TEXT NOT NULL,
    embedding VECTOR(768) NOT NULL,
    response TEXT NOT NULL,
    model VARCHAR(100) NOT NULL,
    generation_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS semantic_cache_embedding_idx
ON semantic_cache
USING hnsw (embedding vector_cosine_ops);
```

Exit using `\q`.

### 6. Start Ollama

Pull the embedding model:

```bash
ollama pull nomic-embed-text
```

Ensure the Ollama service is running and accessible.

### 7. Start the application

Development:

```bash
npm run dev
```

Production build:

```bash
npm run build
npm start
```

The API listens on port `3000`.

## API Documentation

### Chat Completions

`POST /v1/chat/completions`

Request:

```json
{
  "model": "openai/gpt-oss-20b",
  "messages": [
    {
      "role": "user",
      "content": "Explain how binary search works."
    }
  ],
  "temperature": 0
}
```

Response example:

```json
{
  "model": "openai/gpt-oss-20b",
  "content": "Binary search is an efficient searching algorithm...",
  "usage": {},
  "cache_hit": true,
  "similarity": 1,
  "cache_layer": "redis"
}
```

Response fields:

| Field | Description |
|---|---|
| `model` | Requested model |
| `content` | Generated or cached response |
| `usage` | Provider usage information |
| `cache_hit` | Whether a cached response was returned |
| `similarity` | Semantic similarity score, otherwise null |
| `cache_layer` | Cache layer serving the response |

### Health Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /health` | Application health |
| `GET /db-health` | PostgreSQL connectivity |

## Testing

Run the complete test suite:

```bash
npm test
```

Or:

```bash
npx vitest run
```

Build TypeScript:

```bash
npm run build
```

## Benchmark Results

Local benchmark results from the V1 implementation:

| Metric | Result |
|---|---:|
| Redis exact-cache requests | 4,736 |
| Redis throughput | 473.6 req/s |
| Redis average latency | 1.56 ms |
| Redis p99 latency | 4 ms |
| PostgreSQL semantic-hit average latency | 23.43 ms |
| PostgreSQL semantic-hit p95 latency | 25.35 ms |
| Groq cache-miss average latency | 1,529.35 ms |

All measured requests in these benchmark runs completed without errors.

**Benchmark notes:** These are local measurements using a small test workload. Redis and PostgreSQL measurements used different request methods, so their throughput should not be directly compared. They are not production capacity guarantees.

## Semantic Cache Evaluation

The evaluation dataset contains 50 test cases:

| Category | Cases |
|---|---:|
| Exact matches | 10 |
| Paraphrases | 15 |
| Related but different questions | 15 |
| Unrelated questions | 10 |
| **Total** | **50** |

Top-1 nearest-candidate evaluation at a threshold of `0.90`:

| Metric | Result |
|---|---:|
| Accuracy | 72% |
| Precision | 83.33% |
| Recall | 45.45% |
| False-positive rate | 7.14% |
| True positives | 10 |
| False positives | 2 |
| True negatives | 26 |
| False negatives | 12 |

The evaluation uses an in-memory candidate-pool simulation. It is not a production traffic hit-rate measurement or a direct PostgreSQL HNSW benchmark.

## Limitations and Trade-offs

- Semantic similarity does not guarantee that two prompts require the same answer.
- Related but different questions can produce false-positive cache hits.
- A high threshold reduces false positives but can reject valid paraphrases.
- Semantic retrieval currently uses Top-1 nearest-candidate selection.
- When Redis is unavailable, PostgreSQL cache hits remain available, but cross-process duplicate generation protection is reduced.
- LLM provider failures can affect cache-miss requests.
- Evaluation is based on a relatively small, manually constructed dataset.

## Future Improvements

- Improve semantic retrieval quality and false-positive handling.
- Expand evaluation with a larger and more diverse dataset.
- Add cache observability and operational metrics.
- Explore adaptive similarity thresholds.
- Improve LLM provider failure handling.

## Project Status

**Version 1 — Core implementation complete.**

V1 includes exact caching, semantic caching, LLM fallback, concurrency coordination, automated tests, benchmarking, and degraded Redis operation.