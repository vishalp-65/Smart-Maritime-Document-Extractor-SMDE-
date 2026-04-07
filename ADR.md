# Architecture Decision Record (ADR)

This document records the key architectural decisions made for the Smart Maritime Document Extractor (SMDE) Backend API.

## 1. Database: PostgreSQL with TypeORM (Hybrid Schema)
- **Decision**: Use PostgreSQL as the primary database with TypeORM for object mapping.
- **Rationale**: PostgreSQL provides robust JSONB support alongside standard relational tables. We chose a hybrid approach:
    - **Flat Columns**: Store frequently queried fields (names, dates, IDs) in indexed columns for fast lookup.
    - **JSONB Columns**: Store complex structures (flags, raw LLM fields) for flexibility without migrations.
- **Benefit**: High query performance for session reports while maintaining the ability to capture unpredictable LLM output variations.

## 2. LLM Provider and Vision Processing
- **Decision**: Use OpenRouter as a gateway to vision models (e.g., GPT-4o, Claude 3.5 Sonnet).
- **Rationale**: OpenRouter allows switching models via environment variables without code changes. VISION models are used for the initial "read" step.
- **Reliability**: A custom parsing logic handles malformed JSON from the LLM. If the initial parse fails, a "Self-Repair" loop triggers a second clean-up call to the LLM.

## 3. Asynchronous Job Queue with Startup Recovery
- **Decision**: Use an in-memory queue for immediate processing, backed by PostgreSQL for persistence.
- **Rationale**: Fully managed queues (like Redis) add infrastructure overhead. Our implementation stores the document binary data in a `bytea` column temporarily.
- **Robustness**: On server startup, the system scans for `QUEUED` or `PROCESSING` jobs in the database and re-enqueues them. This prevents data loss during server restarts or crashes.

## 4. Multi-Stage Validation Pipeline
- **Decision**: Split the process into **Extraction** (per document) and **Validation** (across all session documents).
- **Rationale**: Cross-document checks (like comparing names on a Passport vs a Medical cert) require the full context of multiple documents.
- **Heuristic**: If the primary extraction reports "LOW" confidence, the system automatically runs a second "Focused" prompt to improve accuracy.

## 5. Security and API Integrity
- **Decision**: Use Zod for runtime request validation and Express Rate Limit for cost protection.
- **Rationale**: Vision LLM calls are expensive. Rate limiting prevents API abuse. Zod ensures that only correctly formatted requests reach the business logic.
- **Endpoints**: `/api/extract` is the entry point for documents. Results are queried via `/api/jobs` or retrieved in bulk via `/api/reports`.
