# Smart Maritime Document Extractor (SMDE) — Backend API

A production-grade Node.js service designed for Manning Agencies to automate the extraction and validation of seafarer certification documents (STCW, PEME, SIRB, etc.). Using advanced LLM vision models and a robust PostgreSQL/TypeORM architecture, SMDE ensures data integrity and cross-document compliance.

---

## Core Architecture Decisions

- **Database:** PostgreSQL with TypeORM (Hybrid Flat/JSONB Schema).
- **Reliability:** LLM "Self-Repair" loop, boundary parsing, and confidence-based retries.
- **Jobs:** Persistent async job queue for long-running vision tasks.
- **Compliance:** Cross-document identity and STCW verification via a consolidated validation engine.

For a deep dive into the design strategy and trade-offs, see [ADR.md](./ADR.md).

---

## Quick Start (Local Setup)

### 1. Requirements

- Node.js 24+
- Docker & Docker Compose (for local PostgreSQL)

### 2. Environment Setup

1.  Copy `.env.example` to `.env`:
    ```bash
    cp .env.example .env
    ```
2.  Provide your `LLM_API_KEY` in `.env`.
3.  (Optional) If using your own PostgreSQL instance, update `DATABASE_URL`.

### 3. Spin Up Infrastructure

```bash
docker compose up -d
```

This spins up a containerized PostgreSQL instance pre-configured for the app.

### 4. Install & Run

```bash
npm install
npm run dev
```

The API will be available at `http://localhost:3000`.

---

## API Endpoints

| Method | Path                                | Description                                                                                                      |
| :----- | :---------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/extract`                      | Submit a document (multipart/form-data with `document` field). Supports `?mode=async` (default) or `?mode=sync`. |
| `GET`  | `/api/jobs/:jobId`                  | Poll status of an asynchronous job (`QUEUED` \| `PROCESSING` \| `COMPLETE` \| `FAILED`).                         |
| `GET`  | `/api/sessions/:sessionId`          | Summary of all extractions, majority role detection, and session health.                                         |
| `POST` | `/api/sessions/:sessionId/validate` | Trigger cross-document LLM validation (ID consistency, STCW checks).                                             |
| `GET`  | `/api/sessions/:sessionId/report`   | Retrieve the latest compliance assessment and seafarer profile.                                                  |
| `GET`  | `/api/health`                       | Service and dependency health status.                                                                            |

---

## Key Features

- **Smart Deduplication:** Automatic SHA-256 file hashing to avoid redundant LLM billing.
- **Rate Limiting:** Protects expensive endpoints with RFC-compliant `Retry-After` headers.
- **Robust Extraction:** Automated recovery for malformed LLM outputs and multi-pass "focus" retries for low-confidence images.
- **STCW Ruleset:** Built-in validation prompts covering international maritime document standards.

---

[ADR (Architecture Decision Record)](./ADR.md)

[Code Review Response](./CODE_REVIEW.md)
