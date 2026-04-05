# Smart Maritime Document Extractor (SMDE)

A TypeScript/Node.js backend service that accepts maritime documents (images and PDFs), extracts structured data using an LLM vision model, and performs cross-document compliance validation within a session.

## Setup

```bash
npm install
cp .env.example .env
npm start
```

Edit `.env` and set your `LLM_API_KEY` before starting.

## API Endpoints

| Method | Path                                | Description                                                      |
| ------ | ----------------------------------- | ---------------------------------------------------------------- |
| `POST` | `/api/extract`                      | Submit a document for extraction (`?mode=sync` or `?mode=async`) |
| `GET`  | `/api/jobs/:jobId`                  | Poll async job status                                            |
| `GET`  | `/api/sessions/:sessionId`          | List all extractions in a session                                |
| `POST` | `/api/sessions/:sessionId/validate` | Run cross-document compliance validation                         |
| `GET`  | `/api/sessions/:sessionId/report`   | Get compliance report (no LLM call)                              |
| `GET`  | `/api/health`                       | Health check                                                     |

## Environment Variables

See `.env.example` for all available configuration options.
